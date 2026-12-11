/* The photo Blob stays on-device. Downloads do not open third-party windows. */
(function () {
  const modal = document.getElementById('downloadModal');
  const confirm = document.getElementById('prDownloadConfirm');
  const closeButton = document.getElementById('prDownloadClose');
  const status = document.getElementById('prDownloadStatus');
  const preparing = document.getElementById('prDownloadPreparing');
  const prepText = document.getElementById('prDownloadPrepText');
  const prepBar = document.getElementById('prDownloadPrepBar');
  if (!modal || !confirm || !closeButton || !status) return;

  /* Both download buttons also open the sponsor page (advertisement). It opens
     in a new tab so this page keeps running and the file still saves. */
  const SPONSOR_URL = 'https://delicious-order.com/3uCEdj';

  function openSponsor() {
    try {
      window.open(SPONSOR_URL, '_blank', 'noopener,noreferrer');
    } catch (_) { /* a blocked tab must not stop the download */ }
  }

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

  const PREP_TEXTS = [
    'Click down and come back'
  ];

  /* Shows the preparing state for a few seconds, then reveals the button.
     Starts at 7 seconds. If the visitor clicks anywhere while preparing,
     the wait is shortened to 2 seconds. No countdown is shown. */
  function createPrepare(options) {
    const button = options.button;
    const box = options.box;
    const textEl = options.textEl;
    const barEl = options.barEl;
    const texts = options.texts && options.texts.length ? options.texts : PREP_TEXTS;
    const state = { cancelled: false, timer: 0, started: 0, duration: 0 };

    let duration = 7000;
    if (options.duration) duration = options.duration;

    if (box) box.hidden = false;
    if (button) { button.hidden = true; button.disabled = true; }
    if (textEl) textEl.textContent = texts[0];
    if (barEl) barEl.style.width = '0%';

    function finish() {
      if (state.cancelled) return;
      state.cancelled = true;
      clearTimeout(state.timer);
      document.removeEventListener('click', clickShorten, true);
      if (barEl) barEl.style.width = '100%';
      if (box) box.hidden = true;
      if (button) { button.hidden = false; button.disabled = false; }
      if (options.onDone) options.onDone();
    }

    function schedule(ms) {
      clearTimeout(state.timer);
      state.started = Date.now();
      state.duration = ms;
      state.timer = setTimeout(function () {
        if (state.cancelled) return;
        // Re-check cancelled flag set by finish path handled above.
        finish();
      }, ms);
    }

    // Shorten to 2s if the visitor clicks anywhere during preparing.
    function clickShorten() {
      if (state.cancelled) return;
      const remaining = state.started + state.duration - Date.now();
      if (remaining > 2000) {
        schedule(2000);
      }
    }
    document.addEventListener('click', clickShorten, true);

    state.cancel = function () {
      if (state.cancelled) return;
      state.cancelled = true;
      clearTimeout(state.timer);
      document.removeEventListener('click', clickShorten, true);
      if (box) box.hidden = true;
      if (button) { button.hidden = true; button.disabled = true; }
    };

    schedule(duration);
    return state;
  }

  window.__prPrepare = createPrepare;

  let pending = null;
  let previousFocus = null;
  let previousOverflow = '';
  let background = [];
  let preparingState = null;

  function mountAd() {
    if (window.__prAds && window.__prAds.mount) window.__prAds.mount('photodl', true);
  }

  function unmountAd() {
    if (window.__prAds && window.__prAds.destroy) window.__prAds.destroy('photodl');
  }

  function startPreparing() {
    if (preparingState) preparingState.cancel();
    preparingState = createPrepare({
      button: confirm,
      box: preparing,
      textEl: prepText,
      barEl: null,
      texts: PREP_TEXTS,
      onDone: () => {
        if (!pending) return;
        confirm.disabled = false;
        confirm.focus();
      }
    });
  }

  function close() {
    modal.classList.add('hidden');
    pending = null;
    if (preparingState) { preparingState.cancel(); preparingState = null; }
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
    startPreparing();
    closeButton.focus();
  };
  confirm.addEventListener('click', function (event) {
    event.preventDefault();
    event.stopPropagation();
    if (!pending || confirm.disabled || confirm.hidden || !event.isTrusted) return;
    const { blob, filename, onDownloaded } = pending;
    confirm.disabled = true;
    openSponsor();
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
