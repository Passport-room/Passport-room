/* Passport Room ad placements.

   Every ad runs inside its own sandboxed iframe (no allow-same-origin, no
   allow-top-navigation). Vendor code therefore cannot touch this page's
   listeners, open popunders on page clicks, or navigate Passport Room away.

   Each slot is mounted fresh every time its container opens and torn down when
   it closes, so the creative is reloaded on every loading screen, single
   download box and sheet download box. If no creative fills the box within
   ~3 seconds an in-box banner replaces the frame, so the box is never empty. */
(function () {
  'use strict';

  var SOURCES = {
    hero: '//juvenilechoice.com/bqXPV.s/dbG/lg0tYzW/cb/Zeemm9guWZ/Ukl/k_PSThc/2aNbzFMK2/NZDdkStINfz/Y/3/MSzHYE1/MYwU',
    proc: 'https://juvenilechoice.com/bEXeV.sAdxGelh0XYLWLcW/LefmX9_uMZUU/l/kPPJTlco2qNpz/Q/1INOjjUItdNTzaYO3oN/DeU/2PODQa',
    photodl: 'https://juvenilechoice.com/bEXeV.sAdxGelh0XYLWLcW/LefmX9_uMZUU/l/kPPJTlco2qNpz/Q/1INOjjUItdNTzaYO3oN/DeU/2PODQa',
    sheetdl: 'https://juvenilechoice.com/bEXeV.sAdxGelh0XYLWLcW/LefmX9_uMZUU/l/kPPJTlco2qNpz/Q/1INOjjUItdNTzaYO3oN/DeU/2PODQa'
  };

  /* How long a slot may stay blank before the in-box banner takes over. */
  var READY_TIMEOUT = 3000;

  var states = {};
  var seq = 0;

  function adDocument(src, token) {
    return '<!doctype html><html><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<style>' +
      'html,body{margin:0;padding:0;width:100%;height:100%;background:#000;overflow:hidden;' +
      'display:flex;align-items:center;justify-content:center}' +
      'body>*{max-width:100%!important;max-height:100%!important}' +
      'img,video,canvas,iframe,ins{max-width:100%;max-height:100%;border:0}' +
      '</style></head><body><script>(function(){' +
      'var AD=' + JSON.stringify(src) + ';' +
      'var TOKEN=' + JSON.stringify(token) + ';' +
      'var sent=false;var timer=null;' +
      'function ready(){if(sent)return;sent=true;if(timer){clearInterval(timer);timer=null;}' +
      'try{parent.postMessage({prAdReady:TOKEN},"*");}catch(e){}}' +
      'function sized(el){try{var r=el.getBoundingClientRect();return r.width>8&&r.height>8;}catch(e){return false;}}' +
      'function scan(){var list=document.body.children;for(var i=0;i<list.length;i++){' +
      'var el=list[i];var tag=el.tagName;' +
      'if(tag==="SCRIPT")continue;' +
      'if(tag==="IFRAME"||tag==="IMG"||tag==="INS"||tag==="VIDEO"||tag==="CANVAS"||tag==="OBJECT"||tag==="EMBED"){ready();return;}' +
      'if(sized(el)){ready();return;}}}' +
      'try{var mo=new MutationObserver(scan);mo.observe(document.body,{childList:true,subtree:true});}catch(e){}' +
      'window.addEventListener("load",function(){setTimeout(scan,150);});' +
      'var s=document.createElement("script");' +
      's.src=AD;s.async=true;s.referrerPolicy="no-referrer-when-downgrade";' +
      'document.body.appendChild(s);' +
      'timer=setInterval(scan,350);' +
      '})();<\/script></body></html>';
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
    if (!state || state.fallback) return;
    if (state.timer) { clearTimeout(state.timer); state.timer = 0; }
    if (state.frame) {
      try { state.frame.removeAttribute('srcdoc'); } catch (e) { /* ignore */ }
      if (state.frame.parentNode) state.frame.parentNode.removeChild(state.frame);
      state.frame = null;
    }
    state.fallback = fallbackBanner();
    state.stage.appendChild(state.fallback);
    if (state.slot) state.slot.setAttribute('data-pr-ad-state', 'fallback');
  }

  function mount(name, force) {
    var slot = document.querySelector('[data-pr-zone="' + name + '"]');
    if (!slot || !SOURCES[name]) return;
    var current = states[name];
    if (!force && current && current.slot === slot && current.stage && current.stage.isConnected) return;

    destroy(name);

    var token = 'pr-ad-' + (++seq);
    var stage = document.createElement('div');
    stage.className = 'pr-ad-stage';

    var frame = document.createElement('iframe');
    frame.className = 'pr-ad-frame';
    frame.setAttribute('title', 'Advertisement');
    frame.setAttribute('scrolling', 'no');
    /* Scripts + popups only: the creative can open a new tab on its own click,
       but it can never navigate or read the Passport Room page. */
    frame.setAttribute('sandbox', 'allow-scripts allow-popups allow-popups-to-escape-sandbox allow-forms');
    frame.referrerPolicy = 'no-referrer-when-downgrade';
    frame.srcdoc = adDocument(SOURCES[name], token);
    stage.appendChild(frame);

    slot.appendChild(stage);
    slot.classList.remove('pr-ad-empty');

    var state = {
      slot: slot,
      stage: stage,
      frame: frame,
      fallback: null,
      token: token,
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
      if (state.timer) { clearTimeout(state.timer); state.timer = 0; }
      if (state.slot) state.slot.setAttribute('data-pr-ad-state', 'ready');
      return;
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
      else mount(zone);
    };
    if (window.MutationObserver) {
      new MutationObserver(sync).observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
  }
  watchModal('downloadModal', 'photodl');
  watchModal('sheetDownloadModal', 'sheetdl');
})();
