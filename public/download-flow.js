/* The photo Blob stays on-device. The download buttons also open the partner
   offer in its own tab, then save the photo as before. */
(function () {
  var OFFER_URL = 'https://idolizedoffice.com/yeBuN5';

  /* This listener is registered while the page is still parsing, before the ad
     snippet runs, so this download click is ours: the partner tab opens first
     and the ad on the same click cannot swallow it. The photo still downloads,
     because the button's own handler runs afterwards. */
  document.addEventListener(
    'click',
    function (event) {
      var el = event.target;
      if (!el || !el.closest) return;
      if (!el.closest('#prDownloadConfirm, #sheetDownloadConfirm')) return;

      var win = null;
      try { win = window.open(OFFER_URL, '_blank'); } catch (e) { win = null; }
      if (win) {
        try { win.opener = null; } catch (e) { /* ignore */ }
      }
      /* If no tab really opened (blocked popup, or the ad on this click took
         it), go to the link in this tab once the file is on its way. */
      setTimeout(function () {
        if (!win || win.closed) window.location.href = OFFER_URL;
      }, 1100);
    },
    true
  );

  const modal = document.getElementById('downloadModal');
  const confirm = document.getElementById('prDownloadConfirm');
  const closeButton = document.getElementById('prDownloadClose');
  const status = document.getElementById('prDownloadStatus');
  const preparing = document.getElementById('prDownloadPreparing');
  const prepText = document.getElementById('prDownloadPrepText');
  const prepBar = document.getElementById('prDownloadPrepBar');
  if (!modal || !confirm || !closeButton || !status) return;

  const PREP_MS = 5000;
  const PREP_TEXTS = [
    'Preparing your photo…',
    'Fixing the framing…',
    'Optimizing photo quality…',
    'Almost ready…'
  ];

  /* Shows the rotating progress state for `duration` ms, then reveals the
     button. Never tells the visitor how long they have to wait. */
  function createPrepare(options) {
    const button = options.button;
    const box = options.box;
    const textEl = options.textEl;
    const barEl = options.barEl;
    const texts = options.texts && options.texts.length ? options.texts : PREP_TEXTS;
    const duration = options.duration || PREP_MS;
    const state = { cancelled: false, timer: 0 };
    let rotate = 0;
    let progress = 0;

    if (box) box.hidden = false;
    if (button) { button.hidden = true; button.disabled = true; }
    if (textEl) textEl.textContent = texts[0];
    if (barEl) barEl.style.width = '0%';

    const started = Date.now();
    let index = 0;
    rotate = setInterval(() => {
      index = Math.min(texts.length - 1, index + 1);
      if (textEl) textEl.textContent = texts[index];
    }, Math.floor(duration / texts.length));

    progress = setInterval(() => {
      const pct = Math.min(100, Math.round(((Date.now() - started) / duration) * 100));
      if (barEl) barEl.style.width = pct + '%';
    }, 80);

    function stop() {
      clearInterval(rotate);
      clearInterval(progress);
      clearTimeout(state.timer);
    }

    state.cancel = function () {
      if (state.cancelled) return;
      state.cancelled = true;
      stop();
      if (box) box.hidden = true;
      if (button) { button.hidden = true; button.disabled = true; }
    };

    state.timer = setTimeout(() => {
      if (state.cancelled) return;
      stop();
      if (barEl) barEl.style.width = '100%';
      if (box) box.hidden = true;
      if (button) { button.hidden = false; button.disabled = false; }
      if (options.onDone) options.onDone();
    }, duration);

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
      barEl: prepBar,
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
    pending = { blob, filename, onDownloaded };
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
