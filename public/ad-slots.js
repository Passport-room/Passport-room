/* Passport Room ad placements.

   Every creative loads inside ad-frame.html, which runs the network's own
   snippet inside a contained frame (separate document, sandboxed without
   allow-top-navigation). Vendor code therefore cannot navigate Passport Room,
   open popunders on page clicks, or touch this page's listeners.

   The frame reports the creative size back; we scale it to fit the slot, so
   the whole ad - video included - is visible and centered, never cropped.

   Each slot is mounted fresh every time its box opens and torn down when it
   closes: no once-per-visit or once-per-tab limits. If nothing arrives within
   ~5 seconds an in-box banner takes over, so the box is never empty. */
(function () {
  'use strict';

  var ZONES = {
    /* maxW: 0 means "as wide as the slot"; maxH caps the scaled height. */
    hero: { maxW: 0, maxH: 340 },
    proc: { maxW: 400, maxH: 320 },
    photodl: { maxW: 0, maxH: 280 },
    sheetdl: { maxW: 0, maxH: 280 }
  };

  var READY_TIMEOUT = 6000;
  /* The loading screen tries the network player, then its video feed. */
  var PROC_TIMEOUT = 9000;
  var MAX_SCALE = 1.6;

  var states = {};
  var seq = 0;

  function frameUrl(name, token) {
    return (
      'ad-frame.html?z=' +
      encodeURIComponent(name) +
      '&t=' +
      encodeURIComponent(token) +
      '&v=20261207'
    );
  }

  function markReady(name, width, height) {
    var state = states[name];
    if (!state || state.cw) return;
    if (state.timer) { clearTimeout(state.timer); state.timer = 0; }
    state.cw = Math.max(1, Math.round(width || 300));
    state.ch = Math.max(1, Math.round(height || 250));
    if (state.slot) {
      state.slot.classList.remove('pr-ad-empty');
      state.slot.setAttribute('data-pr-ad-state', 'ready');
    }
    fit(name);
  }

  /* Measure the creative straight from the frame's own document. Works for
     every zone, including the video player which builds its box itself. */
  function measure(name) {
    var state = states[name];
    if (!state || !state.frame || state.cw) return;
    var doc;
    try { doc = state.frame.contentDocument; } catch (e) { return; }
    if (!doc || !doc.body) return;
    var kids = doc.body.children;
    for (var i = 0; i < kids.length; i++) {
      var el = kids[i];
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE') continue;
      var w = el.offsetWidth || 0;
      var h = el.offsetHeight || 0;
      if (w > 8 && h > 8) {
        markReady(name, w, h);
        return;
      }
    }
  }

  function fit(name) {
    var state = states[name];
    if (!state || !state.frame || !state.cw) return;
    var limits = ZONES[name];
    var slotW = state.slot.clientWidth || 300;
    var maxW = limits.maxW ? Math.min(limits.maxW, slotW) : slotW;
    if (maxW < 80) maxW = slotW;
    var k = Math.min(maxW / state.cw, limits.maxH / state.ch, MAX_SCALE);
    if (!isFinite(k) || k <= 0) k = 1;

    state.scale = k;
    state.stage.style.width = Math.round(state.cw * k) + 'px';
    state.stage.style.height = Math.round(state.ch * k) + 'px';
    state.frame.style.width = state.cw + 'px';
    state.frame.style.height = state.ch + 'px';
    state.frame.style.transform = 'scale(' + k + ')';
  }

  function destroy(name) {
    var state = states[name];
    if (!state) return;
    states[name] = null;
    if (state.timer) clearTimeout(state.timer);
    if (state.poll) clearInterval(state.poll);
    state.timer = 0;
    state.poll = 0;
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
    if (!state || state.fallback || state.cw) return;
    if (state.timer) { clearTimeout(state.timer); state.timer = 0; }
    if (state.poll) { clearInterval(state.poll); state.poll = 0; }
    if (state.frame) {
      if (state.frame.parentNode) state.frame.parentNode.removeChild(state.frame);
      state.frame = null;
    }
    state.fallback = fallbackBanner();
    state.stage.style.width = '100%';
    state.stage.style.height = '100%';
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
    /* Placeholder height while the creative loads, then the exact ad size. */
    stage.style.width = '100%';
    stage.style.height = '0px';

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
    /* Let the creative start on its own; it is muted, so nothing plays audio. */
    frame.setAttribute('allow', 'autoplay; encrypted-media; fullscreen');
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
      cw: 0,
      ch: 0,
      scale: 1,
      timer: 0
    };
    states[name] = state;
    slot.setAttribute('data-pr-ad-state', 'loading');
    state.poll = setInterval(function () {
      if (states[name] !== state) { clearInterval(state.poll); return; }
      if (state.cw) { clearInterval(state.poll); return; }
      measure(name);
    }, 300);
    state.timer = setTimeout(function () {
      if (states[name] === state) showFallback(name);
    }, name === 'proc' ? PROC_TIMEOUT : READY_TIMEOUT);
  }

  function stateFor(token, source) {
    for (var name in states) {
      if (!Object.prototype.hasOwnProperty.call(states, name)) continue;
      var state = states[name];
      if (!state || !state.frame) continue;
      if (state.token !== token) continue;
      if (source !== state.frame.contentWindow) continue;
      return name;
    }
    return '';
  }

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || typeof data !== 'object') return;
    if (data.prAdReady) {
      var readyName = stateFor(data.prAdReady, event.source);
      if (readyName) markReady(readyName, data.width, data.height);
      return;
    }
    /* The frame gave up quickly: show the in-box banner now, not after 6s. */
    if (data.prAdEmpty) {
      var emptyName = stateFor(data.prAdEmpty, event.source);
      if (emptyName) showFallback(emptyName);
    }
  });

  /* Keep the ad fitted when the window or the dialog is resized. */
  window.addEventListener('resize', function () {
    for (var name in states) {
      if (Object.prototype.hasOwnProperty.call(states, name) && states[name]) fit(name);
    }
  });

  window.__prAds = { mount: mount, destroy: destroy };
  window.__prAdSlot = function (slot) {
    if (slot && slot.getAttribute) mount(slot.getAttribute('data-pr-zone'), true);
  };

  /* ---------------- zones ---------------- */

  /* Home banner above the upload box: one fresh load per page view. */
  mount('hero');

  /* Loading screen: mount on open, tear down on close, every generation. */
  var procView = document.getElementById('processingView');
  if (procView) {
    var syncProc = function () {
      if (procView.classList.contains('hidden')) destroy('proc');
      else mount('proc', true);
    };
    if (window.MutationObserver) {
      new MutationObserver(syncProc).observe(procView, { attributes: true, attributeFilter: ['class'] });
    }
    syncProc();
  }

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
})();
