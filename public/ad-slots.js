/* Passport Room ad placements.

   Every creative loads inside ad-frame.html, which runs the network's own
   snippet inside a contained frame (separate document, sandboxed without
   allow-top-navigation). Vendor code therefore cannot navigate Passport Room,
   open popunders on page clicks, or touch this page's listeners.

   The frame reports the creative size back; we scale it to fit the slot, so
   the whole ad - video included - is visible and centered, never cropped.

   Each slot is mounted fresh every time its box opens and torn down when it
   closes: no once-per-visit or once-per-tab limits. The frame only reports
   ready after real playback, and reports prAdFailed when the network returns
   no fill, the file 403s/404s, CORS blocks it, or mobile autoplay is blocked.
   Either signal, or the timeout below, swaps in the in-house banner so the
   box is never an empty black rectangle. */
(function () {
  'use strict';

  var ZONES = {
    /* maxW: 0 means "as wide as the slot"; maxH caps the scaled height. */
    hero: { maxW: 0, maxH: 340, fallbackH: 250 },
    proc: { maxW: 400, maxH: 320, fallbackH: 196 },
    photodl: { maxW: 0, maxH: 280, fallbackH: 210 },
    sheetdl: { maxW: 0, maxH: 280, fallbackH: 210 }
  };

  var READY_TIMEOUT = 6000;
  var MAX_SCALE = 1.6;

  /* Optional branded loop. Drop an MP4 at public/ad-fallback.mp4 and set the
     path here to use it as the fallback creative; left empty, the animated
     in-house banner (pure CSS + SVG, no network) is used. */
  var FALLBACK_MP4 = '';

  var states = {};
  var seq = 0;

  function frameUrl(name, token) {
    return 'ad-frame.html?z=' + encodeURIComponent(name) + '&t=' + encodeURIComponent(token);
  }

  /* ------------------------------------------------------------------
     Fallback creative styling. Kept here so the ad slot is self-contained
     and an empty box can never show as a black panel.
     ------------------------------------------------------------------ */
  var FALLBACK_CSS = [
    '.pr-ad-fallback.pr-adfa{position:absolute;inset:0;display:block;padding:0;overflow:hidden;',
    'color:#fff;background:#140f26;isolation:isolate;}',
    '.pr-adfa-bg{position:absolute;inset:0;z-index:0;overflow:hidden;',
    'background:radial-gradient(130% 120% at 15% 0%,#3a1f6e 0%,#1d1537 46%,#0d1b33 100%);}',
    '.pr-adfa-orb{position:absolute;display:block;border-radius:50%;filter:blur(18px);opacity:.72;}',
    '.pr-adfa-orb-a{width:58%;aspect-ratio:1;left:-14%;top:-32%;background:#7c4dff;',
    'animation:prAdfaDriftA 9s ease-in-out infinite;}',
    '.pr-adfa-orb-b{width:52%;aspect-ratio:1;right:-12%;bottom:-38%;background:#1fb6ff;',
    'animation:prAdfaDriftB 11s ease-in-out infinite;}',
    '.pr-adfa-sheen{position:absolute;inset:-40% -60%;display:block;opacity:.35;',
    'background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.55) 50%,transparent 62%);',
    'animation:prAdfaSheen 5.5s linear infinite;}',
    '.pr-adfa-body{position:relative;z-index:1;display:flex;flex-direction:column;align-items:center;',
    'justify-content:center;gap:6px;height:100%;padding:12px 14px;box-sizing:border-box;text-align:center;}',
    '.pr-adfa-art{width:44px;height:52px;flex:0 0 auto;border-radius:8px;padding:3px;',
    'background:rgba(255,255,255,.1);box-shadow:0 6px 18px rgba(0,0,0,.35),inset 0 0 0 1px rgba(255,255,255,.22);',
    'animation:prAdfaBob 5s ease-in-out infinite;}',
    '.pr-adfa-kicker{font-size:11px!important;letter-spacing:.16em!important;text-transform:uppercase;',
    'opacity:.82;font-weight:700!important;}',
    '.pr-adfa-head{margin-top:2px;font-family:var(--font-display,inherit);font-size:15px;font-weight:700;',
    'line-height:1.2;max-width:24ch;text-wrap:balance;}',
    '.pr-adfa-sub{font-size:11.5px;line-height:1.4;color:#d8cffb;max-width:30ch;}',
    '.pr-adfa-cta{display:inline-block;margin-top:8px;padding:8px 16px;border-radius:999px;',
    'font-size:11px;font-weight:800;letter-spacing:.06em;text-transform:uppercase;text-decoration:none;',
    'color:#160f2c;background:linear-gradient(180deg,#ffffff 0%,#e6dcff 100%);',
    'box-shadow:0 6px 20px rgba(124,77,255,.45);animation:prAdfaPulse 2.6s ease-in-out infinite;}',
    '.pr-adfa-cta:hover,.pr-adfa-cta:focus-visible{color:#160f2c;filter:brightness(1.06);}',
    '.pr-adfa-note{font-size:10px;letter-spacing:.04em;color:rgba(216,207,251,.78);}',
    '.pr-adfa-mp4{position:absolute;inset:0;z-index:0;width:100%;height:100%;object-fit:cover;',
    'opacity:0;transition:opacity .35s linear;}',
    '.pr-ad-fallback.pr-adfa-has-mp4 .pr-adfa-mp4{opacity:.42;}',
    '.pr-ad-fallback.pr-adfa-has-mp4 .pr-adfa-bg{opacity:.45;}',
    '@keyframes prAdfaDriftA{0%,100%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(14%,10%,0) scale(1.12)}}',
    '@keyframes prAdfaDriftB{0%,100%{transform:translate3d(0,0,0) scale(1.05)}50%{transform:translate3d(-12%,-9%,0) scale(.94)}}',
    '@keyframes prAdfaSheen{0%{transform:translateX(-38%) rotate(4deg)}100%{transform:translateX(38%) rotate(4deg)}}',
    '@keyframes prAdfaBob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}',
    '@keyframes prAdfaPulse{0%,100%{box-shadow:0 6px 20px rgba(124,77,255,.45)}50%{box-shadow:0 8px 26px rgba(124,77,255,.8)}}',
    '@media (prefers-reduced-motion:reduce){',
    '.pr-adfa-orb,.pr-adfa-sheen,.pr-adfa-art,.pr-adfa-cta{animation:none!important}}'
  ].join('');

  function injectFallbackStyles() {
    if (typeof document === 'undefined') return;
    if (document.getElementById('pr-ad-fallback-styles')) return;
    var style = document.createElement('style');
    style.id = 'pr-ad-fallback-styles';
    style.textContent = FALLBACK_CSS;
    (document.head || document.documentElement).appendChild(style);
  }

  function markReady(name, width, height) {
    var state = states[name];
    if (!state || state.cw || state.fallback) return;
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
     banner zones, which build their box themselves.

     The loading screen (proc) is deliberately excluded: its player wraps the
     video in a full-size element immediately, so the wrapper's offset size
     says nothing about whether a frame ever painted. For proc, only the
     frame's explicit prAdReady (real playback) or prAdFailed counts. */
  function measure(name) {
    var state = states[name];
    if (!state || !state.frame || state.cw) return;
    if (name === 'proc') return;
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

  /* Polished, animated Passport Room promo. Fills the whole slot, so the box
     under "ADVERTISEMENT" is never empty or black. */
  function fallbackBanner() {
    injectFallbackStyles();

    var banner = document.createElement('div');
    banner.className = 'pr-ad-fallback pr-adfa';
    banner.setAttribute('role', 'complementary');
    banner.setAttribute('aria-label', 'Passport Room');

    var art =
      '<svg class="pr-adfa-art" viewBox="0 0 44 52" fill="none" aria-hidden="true">' +
      '<rect x="1" y="1" width="42" height="50" rx="7" stroke="rgba(255,255,255,.55)" stroke-width="1.5"/>' +
      '<circle cx="22" cy="20" r="8" fill="rgba(255,255,255,.9)"/>' +
      '<path d="M8 45c1.6-7.6 7.2-11.5 14-11.5S34.4 37.4 36 45z" fill="rgba(255,255,255,.82)"/>' +
      '<path d="M28 12h6M31 9v6" stroke="#7c4dff" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>';

    banner.innerHTML =
      '<span class="pr-adfa-bg" aria-hidden="true">' +
      '<span class="pr-adfa-orb pr-adfa-orb-a"></span>' +
      '<span class="pr-adfa-orb pr-adfa-orb-b"></span>' +
      '<span class="pr-adfa-sheen"></span>' +
      '</span>' +
      '<div class="pr-adfa-body">' +
      art +
      '<span class="pr-ad-fallback-title pr-adfa-kicker">Passport Room</span>' +
      '<span class="pr-adfa-head">Perfect passport photos, made free</span>' +
      '<span class="pr-ad-fallback-sub pr-adfa-sub">300 DPI &middot; 120+ country sizes &middot; made on your device</span>' +
      '<a class="pr-ad-fallback-cta pr-adfa-cta" href="/" rel="noopener">Make my photo &mdash; free</a>' +
      '<span class="pr-adfa-note">No sign-up &middot; never uploaded</span>' +
      '</div>';

    if (FALLBACK_MP4) {
      var vid = document.createElement('video');
      vid.className = 'pr-adfa-mp4';
      vid.src = FALLBACK_MP4;
      vid.muted = true;
      vid.defaultMuted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.autoplay = true;
      vid.setAttribute('muted', '');
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', '');
      vid.setAttribute('aria-hidden', 'true');
      vid.addEventListener('playing', function () {
        banner.classList.add('pr-adfa-has-mp4');
      });
      vid.addEventListener('error', function () {
        if (vid.parentNode) vid.parentNode.removeChild(vid);
        banner.classList.remove('pr-adfa-has-mp4');
      });
      banner.appendChild(vid);
      var play = vid.play();
      if (play && play.catch) play.catch(function () { /* animation stays */ });
    }

    return banner;
  }

  /* Swap the empty frame for the in-house banner. Idempotent. */
  function showFallback(name) {
    var state = states[name];
    if (!state || state.fallback) return;
    if (state.timer) { clearTimeout(state.timer); state.timer = 0; }
    if (state.poll) { clearInterval(state.poll); state.poll = 0; }
    if (state.frame) {
      /* Point the frame at about:blank first so a pending creative request is
         dropped instead of decoding off-screen on a phone. */
      try { state.frame.src = 'about:blank'; } catch (e) { /* ignore */ }
      if (state.frame.parentNode) state.frame.parentNode.removeChild(state.frame);
      state.frame = null;
    }
    var limits = ZONES[name] || {};
    state.fallback = fallbackBanner();
    state.stage.style.width = '100%';
    state.stage.style.height = (limits.fallbackH || 200) + 'px';
    state.stage.appendChild(state.fallback);
    if (state.slot) {
      state.slot.classList.remove('pr-ad-empty');
      state.slot.setAttribute('data-pr-ad-state', 'fallback');
    }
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
    stage.style.height = name === 'proc' ? '100%' : '0px';

    var frame = document.createElement('iframe');
    frame.className = 'pr-ad-frame';
    frame.setAttribute('title', 'Advertisement');
    frame.setAttribute('scrolling', 'no');
    frame.setAttribute('loading', 'eager');
    /* Scripts, its own cookies and popups on a direct ad click - but no
       allow-top-navigation, so it can never redirect Passport Room. */
    frame.setAttribute(
      'sandbox',
      name === 'proc'
        ? 'allow-scripts allow-popups allow-forms'
        : 'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms'
    );
    frame.referrerPolicy = 'no-referrer-when-downgrade';
    if (name === 'proc') {
      frame.style.width = '100%';
      frame.style.height = '100%';
      frame.style.transform = 'none';
    }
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
    if (name !== 'proc') {
      state.poll = setInterval(function () {
        if (states[name] !== state) { clearInterval(state.poll); return; }
        if (state.cw) { clearInterval(state.poll); return; }
        measure(name);
      }, 300);
      state.timer = setTimeout(function () {
        if (states[name] === state) showFallback(name);
      }, READY_TIMEOUT);
    }
  }

  window.addEventListener('message', function (event) {
    var data = event.data;
    if (!data || typeof data !== 'object') return;

    var token = data.prAdReady || data.prAdFailed;
    if (!token) return;

    for (var name in states) {
      if (!Object.prototype.hasOwnProperty.call(states, name)) continue;
      var state = states[name];
      if (!state || !state.frame) continue;
      if (state.token !== token) continue;
      if (event.source !== state.frame.contentWindow) continue;

      /* The frame verified playback, or told us the creative is dead
         (no fill / 403 / 404 / CORS / autoplay blocked / stalled). */
      if (data.prAdFailed) showFallback(name);
      else markReady(name, data.width, data.height);
      return;
    }
  });

  /* Keep the ad fitted when the window or the dialog is resized. */
  window.addEventListener('resize', function () {
    for (var name in states) {
      if (Object.prototype.hasOwnProperty.call(states, name) && states[name]) fit(name);
    }
  });

  window.__prAds = { mount: mount, destroy: destroy, fallback: showFallback };
  window.__prAdSlot = function (slot) {
    if (slot && slot.getAttribute) mount(slot.getAttribute('data-pr-zone'), true);
  };

  /* ---------------- zones ---------------- */

  /* Home banner above the upload box: one fresh load per page view. */
  mount('hero');

  /* ---------------- loading-screen video slider ----------------

     The provider's own snippet, injected once, straight into the page exactly
     as supplied - no frame and no box around it. It renders itself the way the
     provider normally does (a floating overlay near the bottom of the screen
     with its own close button), so the whole slider is visible and never
     cropped or scaled.

     It is injected as soon as this file runs, i.e. while the loading screen is
     showing, and is deliberately NOT tied to that screen: closing the loading
     screen leaves the slider running until the visitor uses the provider's own
     close button. */
  (function loadingSlider() {
    if (window.__prLoadingSlider) return;
    window.__prLoadingSlider = true;
    try {
      (function (aups) {
        var d = document,
            s = d.createElement('script'),
            l = d.currentScript || d.scripts[d.scripts.length - 1];
        s.settings = aups || {};
        s.src = "\/\/juvenilechoice.com\/brXzVOs_d.GxlJ0wYOWfcS\/pePmI9iueZDUblJkxPjTZcw2PNIzVQF1sNTjUUEtmN-zCYS3-NoD\/UI2kOxQI";
        s.async = true;
        s.referrerPolicy = 'no-referrer-when-downgrade';
        l.parentNode.insertBefore(s, l);
      })({});
    } catch (e) { /* a blocked slider must not break the page */ }
  })();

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
