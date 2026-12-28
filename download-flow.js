/* The photo Blob stays on-device. Only the final download button inside the
   download dialog opens the ad smartlink in a new tab. The file saves at once. */
(function () {
  const modal = document.getElementById('downloadModal');
  const confirm = document.getElementById('prDownloadConfirm');
  const closeButton = document.getElementById('prDownloadClose');
  const status = document.getElementById('prDownloadStatus');
  if (!modal || !confirm || !closeButton || !status) return;

  /* Adsterra smartlink. Opens in a new tab so this page keeps running and the
     file still saves. */
  const SMARTLINK = 'https://araplhn.org/4/328d7b1d6d6970ce725e6417475b9a88';

  function openSmartlink() {
    try {
      window.open(SMARTLINK, '_blank', 'noopener,noreferrer');
    } catch (_) { /* a blocked tab must not stop the download */ }
  }
  window.__prOpenSmartlink = openSmartlink;

  /* Only the final download buttons inside the download dialogs open the
     smartlink: Download Your Picture and Download Print Sheet. The buttons
     on the result page and the editor only open their download box. */
  document.addEventListener('click', function (event) {
    const target = event.target;
    if (!target || !target.closest) return;
    const button = target.closest('#prDownloadConfirm, #sheetDownloadConfirm');
    if (button && !button.disabled) openSmartlink();
  }, true);

  /* Every export gets a fresh filename, so no two downloads ever share a name. */
  function uniqueName(name) {
    const base = String(name || 'passport-photo');
    const dot = base.lastIndexOf('.');
    const stem = dot > 0 ? base.slice(0, dot) : base;
    const ext = dot > 0 ? base.slice(dot) : '.png';
    const token = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return stem + '-' + token + ext;
  }
  window.__prUniqueName = uniqueName;

  let pending = null;
  let previousFocus = null;
  let previousOverflow = '';
  let background = [];

  function mountAd() {
    if (!window.__prAds || !window.__prAds.mount) return;
    window.__prAds.mount('photodl');
    window.__prAds.mount('photodl2');
  }

  function unmountAd() {
    if (!window.__prAds || !window.__prAds.destroy) return;
    window.__prAds.destroy('photodl');
    window.__prAds.destroy('photodl2');
  }

  function close() {
    modal.classList.add('hidden');
    pending = null;
    unmountAd();
    document.body.style.overflow = previousOverflow;
    background.forEach(([element, wasInert]) => { element.inert = wasInert; });
    background = [];
    previousFocus?.focus?.();
    return true;
  }
  window.__prCloseDownload = close;
  window.__prQueueDownload = function (blob, filename, onDownloaded) {
    if (!(blob instanceof Blob) || !blob.size) return;
    if (modal.classList.contains('hidden')) {
      previousFocus = document.activeElement;
      previousOverflow = document.body.style.overflow;
      // Prevent focus from escaping the dialog.
      const app = document.getElementById('app');
      background = Array.from((app || document.body).children)
        .filter(element => element !== modal && !element.contains(modal))
        .map(element => [element, element.inert]);
      background.forEach(([element]) => { element.inert = true; });
    }
    pending = { blob, filename: uniqueName(filename), onDownloaded };
    status.textContent = '';
    document.body.style.overflow = 'hidden';
    modal.classList.remove('hidden');
    mountAd();
    /* Show the download button at once. No waiting or "come back" message. */
    confirm.hidden = false;
    confirm.disabled = false;
    closeButton.focus();
  };
  confirm.addEventListener('click', function (event) {
    event.preventDefault();
    event.stopPropagation();
    if (!pending || confirm.disabled || confirm.hidden || !event.isTrusted) return;
    const { blob, filename, onDownloaded } = pending;
    confirm.disabled = true;
    /* The smartlink opens from the document click listener above. */
    try {
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      link.remove();
      // Safari and slow mobile devices need time to consume the Blob URL.
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      close();
      try { window.dispatchEvent(new CustomEvent('pr:photo-created')); } catch (_) {}
      try { onDownloaded?.(); } catch (_) { /* analytics must not affect export */ }
    } catch (_) {
      status.textContent = 'Your image could not be downloaded. Please try again.';
      confirm.disabled = false;
    }
  });
  closeButton.addEventListener('click', close);
  modal.addEventListener('click', event => { if (event.target === modal) close(); });
  modal.addEventListener('keydown', event => {
    if (event.key === 'Escape') { event.preventDefault(); close(); }
    if (event.key === 'Tab') {
      const controls = Array.from(modal.querySelectorAll('button:not(:disabled):not([hidden]), a[href], iframe, [tabindex="0"]'))
        .filter(element => element.getClientRects().length);
      const first = controls[0];
      const last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault(); first?.focus();
      }
    }
  });
})();
