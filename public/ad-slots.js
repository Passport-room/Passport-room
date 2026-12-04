/* Passport Room ad placements.

   Download ads run in a small sandboxed frame so vendor code cannot cover the
   download controls, open popups, or navigate the Passport Room page. Only the
   first download dialog opened in a tab gets the ad.

   The loading screen uses its VAST player first. The same contained ad frame
   is used there only when the VAST request or its media fails. */
(function () {
  'use strict';

  var adSrc = 'https://juvenilechoice.com/bEXeV.sAdxGelh0XYLWLcW/LefmX9_uMZUU/l/kPPJTlco2qNpz/Q/1INOjjUItdNTzaYO3oN/DeU/2PODQa';
  var adSeenKey = 'pr-download-video-seen-v1';
  var adShownInMemory = false;

  function hasSeenDownloadAd() {
    if (adShownInMemory) return true;
    try {
      adShownInMemory = window.sessionStorage.getItem(adSeenKey) === '1';
    } catch (e) { /* session storage may be unavailable */ }
    return adShownInMemory;
  }

  function markDownloadAdSeen() {
    adShownInMemory = true;
    try { window.sessionStorage.setItem(adSeenKey, '1'); } catch (e) { /* best effort */ }
  }

  function adDocument() {
    return '<!doctype html><html><head><meta charset="utf-8">' +
      '<meta name="viewport" content="width=device-width,initial-scale=1">' +
      '<style>html,body{width:100%;height:100%;margin:0;overflow:hidden}</style>' +
      '</head><body><script>(function(){var d=document,s=d.createElement("script"),' +
      'l=d.currentScript||d.scripts[d.scripts.length-1];s.settings={};s.src="' + adSrc + '";' +
      's.async=true;s.referrerPolicy="no-referrer-when-downgrade";' +
      'l.parentNode.insertBefore(s,l);})();<\/script></body></html>';
  }

  function createAdFrame(className) {
    var frame = document.createElement('iframe');
    frame.className = className;
    frame.setAttribute('sandbox', 'allow-scripts');
    frame.setAttribute('title', 'Advertisement video');
    frame.setAttribute('loading', 'lazy');
    frame.referrerPolicy = 'no-referrer-when-downgrade';
    frame.srcdoc = adDocument();
    return frame;
  }

  function loadZone(slot) {
    if (!slot || slot.getAttribute('data-pr-zone-loaded')) return;
    var zone = slot.getAttribute('data-pr-zone');
    if (zone !== 'sheetdl' && zone !== 'photodl') return;
    slot.setAttribute('data-pr-zone-loaded', '1');

    if (hasSeenDownloadAd()) {
      slot.classList.add('pr-ad-empty');
      return;
    }
    markDownloadAdSeen();
    slot.classList.remove('pr-ad-empty');

    var wrap = document.createElement('div');
    wrap.className = 'pr-contained-ad';
    var frame = createAdFrame('pr-contained-ad-frame');
    var close = document.createElement('button');
    close.type = 'button';
    close.className = 'pr-contained-ad-close';
    close.setAttribute('aria-label', 'Close advertisement');
    close.textContent = 'CLOSE';
    close.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      frame.srcdoc = '';
      frame.remove();
      wrap.remove();
      slot.setAttribute('data-pr-zone-dismissed', '1');
      slot.classList.add('pr-ad-empty');
    });
    wrap.appendChild(frame);
    wrap.appendChild(close);
    slot.appendChild(wrap);
  }

  window.__prAdSlot = loadZone;

  /* Inject once when either download dialog is opened. */
  ['downloadModal', 'sheetDownloadModal'].forEach(function (id) {
    var modal = document.getElementById(id);
    if (!modal) return;
    function sync() {
      if (modal.classList.contains('hidden')) return;
      var slot = modal.querySelector('[data-pr-zone]');
      if (slot) loadZone(slot);
    }
    if (window.MutationObserver) {
      new MutationObserver(sync).observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
    sync();
  });

  /* ------------------------------------------------------------------
     Video (VAST 3.0) zone for the loading screen
     ------------------------------------------------------------------ */
  var host = document.querySelector('[data-pr-vast]');
  var view = document.getElementById('processingView');
  var player = null;
  var fallbackFrame = null;
  var fallbackTimer = 0;
  var requestController = null;

  function txt(node) {
    return node ? String(node.textContent || '').trim() : '';
  }

  function track(urls) {
    for (var i = 0; i < urls.length; i++) {
      if (!urls[i]) continue;
      try { new Image().src = urls[i]; } catch (e) { /* tracking is best effort */ }
    }
  }

  function parseVast(xml) {
    var doc = new DOMParser().parseFromString(xml, 'text/xml');
    var inlines = doc.querySelectorAll('Ad > InLine, Ad InLine');
    var ads = [];
    for (var i = 0; i < inlines.length; i++) {
      var inline = inlines[i];
      var linear = inline.querySelector('Linear');
      if (!linear) continue;
      var files = linear.querySelectorAll('MediaFile');
      var mp4 = [];
      for (var j = 0; j < files.length; j++) {
        var f = files[j];
        if ((f.getAttribute('type') || '').indexOf('video/mp4') !== 0) continue;
        var src = txt(f);
        if (src) mp4.push({ w: parseInt(f.getAttribute('width'), 10) || 0, src: src });
      }
      if (!mp4.length) continue;
      mp4.sort(function (a, b) { return a.w - b.w; });
      var pick = mp4[mp4.length - 1];
      for (var k = 0; k < mp4.length; k++) {
        if (mp4[k].w >= 480) { pick = mp4[k]; break; }
      }
      ads.push({
        src: pick.src,
        click: txt(linear.querySelector('ClickThrough')),
        impression: [].map.call(inline.querySelectorAll('Impression'), txt),
        start: [].map.call(linear.querySelectorAll('Tracking[event="start"]'), txt),
        complete: [].map.call(linear.querySelectorAll('Tracking[event="complete"]'), txt)
      });
    }
    return ads;
  }

  function clearFallbackTimer() {
    if (fallbackTimer) clearTimeout(fallbackTimer);
    fallbackTimer = 0;
  }

  function removePlayer() {
    if (player && player.video) {
      try {
        player.video.pause();
        player.video.removeAttribute('src');
        player.video.load();
      } catch (e) { /* ignore */ }
    }
    if (player && player.wrap && player.wrap.parentNode) player.wrap.parentNode.removeChild(player.wrap);
    player = null;
  }

  function teardown() {
    clearFallbackTimer();
    if (requestController) {
      try { requestController.abort(); } catch (e) { /* ignore */ }
      requestController = null;
    }
    removePlayer();
    if (fallbackFrame && fallbackFrame.parentNode) fallbackFrame.parentNode.removeChild(fallbackFrame);
    fallbackFrame = null;
    if (host) host.removeAttribute('data-pr-vast-state');
  }

  function showFallback() {
    if (!host) return;
    if (view && view.classList.contains('hidden')) { teardown(); return; }
    clearFallbackTimer();
    if (requestController) {
      try { requestController.abort(); } catch (e) { /* ignore */ }
      requestController = null;
    }
    removePlayer();
    if (fallbackFrame) return;
    host.setAttribute('data-pr-vast-state', 'fallback');
    var slot = host.closest('.pr-ad');
    if (slot) slot.classList.remove('pr-ad-empty');
    fallbackFrame = createAdFrame('pr-vast-fallback-frame');
    host.appendChild(fallbackFrame);
  }

  function build(ads) {
    var wrap = document.createElement('div');
    wrap.className = 'pr-vast-player';

    var video = document.createElement('video');
    video.muted = true;
    video.defaultMuted = true;
    video.setAttribute('muted', '');
    video.setAttribute('playsinline', '');
    video.setAttribute('webkit-playsinline', '');
    video.preload = 'auto';
    video.loop = false;
    wrap.appendChild(video);

    var sound = document.createElement('button');
    sound.type = 'button';
    sound.className = 'pr-vast-sound';
    sound.textContent = 'Sound off';
    wrap.appendChild(sound);

    var playBtn = document.createElement('button');
    playBtn.type = 'button';
    playBtn.className = 'pr-vast-play';
    playBtn.textContent = 'Play video';
    playBtn.hidden = true;
    wrap.appendChild(playBtn);

    sound.addEventListener('click', function (event) {
      event.stopPropagation();
      video.muted = !video.muted;
      sound.textContent = video.muted ? 'Sound off' : 'Sound on';
      if (!video.muted) { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
    });

    playBtn.addEventListener('click', function (event) {
      event.stopPropagation();
      playBtn.hidden = true;
      var p = video.play();
      if (p && p.catch) p.catch(function () { playBtn.hidden = false; });
    });

    /* Ad clicks stay separate from the page's download controls. */
    video.addEventListener('click', function () {
      if (ads[current] && ads[current].click) {
        window.open(ads[current].click, '_blank', 'noopener');
      }
    });

    var slot = host.closest('.pr-ad');
    if (slot) slot.classList.remove('pr-ad-empty');
    host.appendChild(wrap);
    player = { wrap: wrap, video: video };

    var current = 0;
    var failed = [];

    function load() {
      var ad = ads[current];
      if (!ad) return;
      video.src = ad.src;
      track(ad.impression);
      track(ad.start);
      var p = video.play();
      if (p && p.catch) p.catch(function () { playBtn.hidden = false; });
    }

    video.addEventListener('ended', function () {
      track(ads[current].complete);
      current = (current + 1) % ads.length;
      load();
    });

    video.addEventListener('error', function () {
      failed.push(current);
      if (failed.length >= ads.length) { showFallback(); return; }
      current = (current + 1) % ads.length;
      load();
    });

    load();
  }

  function startVideo() {
    if (!host || host.getAttribute('data-pr-vast-state')) return;
    var url = host.getAttribute('data-pr-vast');
    if (!url) return;
    host.setAttribute('data-pr-vast-state', 'loading');
    requestController = typeof AbortController === 'function' ? new AbortController() : null;
    var options = { credentials: 'omit', cache: 'no-store' };
    if (requestController) options.signal = requestController.signal;
    fallbackTimer = setTimeout(function () {
      if (host && host.getAttribute('data-pr-vast-state') === 'loading') showFallback();
    }, 3500);

    fetch(url, options)
      .then(function (res) {
        if (!res.ok) throw new Error('VAST ' + res.status);
        return res.text();
      })
      .then(function (xml) {
        if (!host || host.getAttribute('data-pr-vast-state') !== 'loading') return;
        if (!host.isConnected || (view && view.classList.contains('hidden'))) { teardown(); return; }
        var ads = parseVast(xml);
        if (!ads.length) { showFallback(); return; }
        clearFallbackTimer();
        requestController = null;
        host.setAttribute('data-pr-vast-state', 'playing');
        build(ads);
      })
      .catch(function () {
        if (host && host.getAttribute('data-pr-vast-state') === 'loading') showFallback();
      });
  }

  if (host) {
    function syncVideo() {
      var visible = view ? !view.classList.contains('hidden') : true;
      if (visible) startVideo();
      else teardown();
    }
    if (view && window.MutationObserver) {
      new MutationObserver(syncVideo).observe(view, { attributes: true, attributeFilter: ['class'] });
    }
    syncVideo();
  }

  /* Collapse any other ad zone that did not receive a creative. */
  var slots = Array.prototype.slice.call(document.querySelectorAll('.pr-ad'));

  function filled(slot) {
    var media = slot.querySelectorAll('iframe, img, ins, video, canvas, embed, object');
    for (var i = 0; i < media.length; i++) {
      var el = media[i];
      if ((el.tagName === 'IFRAME' || el.tagName === 'IMG') && el.getAttribute('src')) return true;
      var box = el.getBoundingClientRect();
      if (box.width > 20 && box.height > 20) return true;
    }
    return false;
  }

  function check() {
    var now = Date.now();
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      if (slot.querySelector('[data-pr-vast-state]')) continue;
      if (!slot.getClientRects().length) {
        slot.removeAttribute('data-pr-seen');
        continue;
      }
      if (filled(slot)) {
        slot.classList.remove('pr-ad-empty');
        continue;
      }
      var seen = Number(slot.getAttribute('data-pr-seen') || 0);
      if (!seen) { slot.setAttribute('data-pr-seen', String(now)); continue; }
      if (now - seen < 8000) continue;
      slot.classList.add('pr-ad-empty');
    }
  }

  setTimeout(check, 3000);
  var ticks = 0;
  var timer = setInterval(function () {
    check();
    if (++ticks >= 90) clearInterval(timer);
  }, 2000);
})();