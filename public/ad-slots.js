/* Passport Room ad placements (Monetag vignette).

   Every creative loads inside ad-frame.html, which runs the Monetag snippet
   for that placement inside a contained frame (separate document, sandboxed
   without allow-top-navigation). Vendor code therefore cannot navigate
   Passport Room or touch this page's listeners.

   Three placements:
   - loading screen: a full-screen overlay that opens every single time the
     loading screen does and stays until the visitor closes it;
   - single-photo download box and print-sheet download box: in-box banners.

   There is no site-wide ad tag any more: nothing on the page can send a
   visitor to another site. The only outbound hand-off is the direct link on
   the two download buttons.

   Each slot is mounted fresh every time it opens and torn down when it
   closes: no once-per-visit or once-per-tab limits. If no creative arrives
   within a few seconds an in-box banner takes over, so the slot is never empty. */
(function () {
  'use strict';

  var ZONES = {
    proc: true,
    photodl: true,
    sheetdl: true
  };

  var READY_TIMEOUT = 7000;

  var states = {};
  var seq = 0;

  function frameUrl(name, token) {
    return 'ad-frame.html?z=' + encodeURIComponent(name) + '&t=' + encodeURIComponent(token);
  }

  function markReady(name) {
    var state = states[name];
    if (!state || state.ready) return;
    state.ready = true;
    if (state.timer) { clearTimeout(state.timer); state.timer = 0; }
    if (state.fallback) {
      if (state.fallback.parentNode) state.fallback.parentNode.removeChild(state.fallback);
      state.fallback = null;
    }
    if (state.slot) {
      state.slot.classList.remove('pr-ad-empty');
      state.slot.setAttribute('data-pr-ad-state', 'ready');
    }
  }

  function destroy(name) {
    var state = states[name];
    if (!state) return;
    states[name] = null;
    if (state.timer) clearTimeout(state.timer);
    state.timer = 0;
    state.frame = null;
    state.fallback = null;
    if (state.stage && state.stage.parentNode) state.stage.parentNode.removeChild(state.stage);
    if (state.slot) {
      state.slot.classList.remove('pr-ad-empty');
      state.slot.removeAttribute('data-pr-ad-state');
    }
  }

  function fallbackBanner() {
    var banner = document.createElement('div');
    banner.className = 'pr-ad-fallback';
    banner.setAttribute('role', 'presentation');

    var title = document.createElement('span');
    title.className = 'pr-ad-fallback-title';
    title.textContent = 'Passport Room';

    var sub = document.createElement('span');
    sub.className = 'pr-ad-fallback-sub';
    sub.textContent = 'Free, private passport & visa photos — 300 DPI, made on your device';

    var cta = document.createElement('span');
    cta.className = 'pr-ad-fallback-cta';
    cta.textContent = 'Passport & visa sizes';

    banner.appendChild(title);
    banner.appendChild(sub);
    banner.appendChild(cta);
    return banner;
  }

  function showFallback(name) {
    var state = states[name];
    if (!state || state.fallback || state.ready) return;
    if (state.timer) { clearTimeout(state.timer); state.timer = 0; }
    /* Keep the frame mounted: a creative that arrives late still shows. */
    state.fallback = fallbackBanner();
    state.stage.appendChild(state.fallback);
    if (state.slot) state.slot.setAttribute('data-pr-ad-state', 'fallback');
  }

  function mount(name, force) {
    var slot = document.querySelector('[data-pr-zone="' + name + '"]');
    if (!slot || !ZONES[name]) return;
    var current = states[name];
    if (!force && current && current.slot === slot && current.stage && current.stage.isConnected) return;

    destroy(name);

    var token = 'pr-ad-' + (++seq) + '-' + name;
    var stage = document.createElement('div');
    stage.className = 'pr-ad-stage';

    var frame = document.createElement('iframe');
    frame.className = 'pr-ad-frame';
    frame.setAttribute('title', 'Advertisement');
    frame.setAttribute('scrolling', 'no');
    frame.setAttribute('loading', 'eager');
    /* Scripts, its own cookies and popups on a direct ad click - but no
       allow-top-navigation, so it can never redirect Passport Room. */
    frame.setAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms'
    );
    frame.referrerPolicy = 'no-referrer-when-downgrade';
    frame.src = frameUrl(name, token);
    stage.appendChild(frame);

    slot.appendChild(stage);
    slot.classList.remove('pr-ad-empty');

    var state = {
      slot: slot,
      stage: stage,
      frame: frame,
      fallback: null,
      token: token,
      ready: false,
      timer: 0
    };
    states[name] = state;
    slot.setAttribute('data-pr-ad-state', 'loading');
    state.timer = setTimeout(function () {
      if (states[name] === state) showFallback(name);
    }, READY_TIMEOUT);
  }

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || typeof data !== 'object' || !data.prAdReady) return;
    for (var name in states) {
      if (!Object.prototype.hasOwnProperty.call(states, name)) continue;
      var state = states[name];
      if (!state || !state.frame) continue;
      if (state.token !== data.prAdReady) continue;
      if (event.source !== state.frame.contentWindow) continue;
      markReady(name);
      return;
    }
  });

  window.__prAds = { mount: mount, destroy: destroy };
  window.__prAdSlot = function (slot) {
    if (slot && slot.getAttribute) mount(slot.getAttribute('data-pr-zone'), true);
  };

  /* ---------------- zones ---------------- */

  /* Download boxes: their own scripts mount/unmount them on open/close. This
     observer is a safety net (e.g. the dialog opened some other way). */
  function watchModal(id, zone) {
    var modal = document.getElementById(id);
    if (!modal) return;
    var sync = function () {
      if (modal.classList.contains('hidden')) destroy(zone);
      else mount(zone, true);
    };
    if (window.MutationObserver) {
      new MutationObserver(sync).observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
  }
  watchModal('downloadModal', 'photodl');
  watchModal('sheetDownloadModal', 'sheetdl');

  /* Loading screen: one fresh vignette every single time the visitor reaches
     the loading screen. The overlay is a sibling of #processingView (not a
     child), so the loading screen finishing does not hide it - it stays until
     the visitor closes it. */
  var loadingOverlay = document.getElementById('prLoadingAd');
  var loadingClose = document.getElementById('prLoadingAdClose');

  function closeLoadingAd() {
    destroy('proc');
    if (loadingOverlay) loadingOverlay.classList.add('hidden');
  }

  if (loadingClose) loadingClose.addEventListener('click', closeLoadingAd);

  (function watchProcessing() {
    var view = document.getElementById('processingView');
    if (!view || !loadingOverlay) return;
    var sync = function () {
      /* Only react to the loading screen opening; closing it leaves the ad up. */
      if (view.classList.contains('hidden')) return;
      loadingOverlay.classList.remove('hidden');
      /* Fresh load each time: no once-per-visit or once-per-session limit. */
      mount('proc', true);
    };
    if (window.MutationObserver) {
      new MutationObserver(sync).observe(view, { attributes: true, attributeFilter: ['class'] });
    }
  })();
})();
