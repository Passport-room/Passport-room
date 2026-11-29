/* HilltopAds.

   Two display zones live inside popups. A zone script that runs while its
   dialog is still hidden builds nothing and never retries, so each zone is
   injected the first time its dialog actually opens.

   The loading screen uses the video (VAST) zone: it is fetched and played only
   while #processingView is on screen, and torn down as soon as it leaves. */
(function () {
  'use strict';

  /* Display zones, exactly as supplied by HilltopAds. */
  var ZONES = {
    sheetdl:
      '\/\/juvenilechoice.com\/bRXBVds.dUG\/lV0\/Y\/WBcE\/Uevm\/9\/u\/ZsUUlPkYP_T-cW2iNSzHQA1bMUDEkptKNlzpYg3KNPD\/UexeMgws',
    photodl:
      '\/\/juvenilechoice.com\/bsXXV.sfdKG\/lO0\/YjWLcE\/we_m\/9Lu-Z\/U_lVkEP\/T\/c\/2TNtzQQ\/1XMMjzUwtjNgzaYi3sNIDxU\/y\/O\/QK'
  };

  function loadZone(slot) {
    if (!slot || slot.getAttribute('data-pr-zone-loaded')) return;
    var src = ZONES[slot.getAttribute('data-pr-zone')];
    if (!src) return;
    slot.setAttribute('data-pr-zone-loaded', '1');
    var s = document.createElement('script');
    s.settings = {};
    s.src = src;
    s.async = true;
    s.referrerPolicy = 'no-referrer-when-downgrade';
    /* Appending (not inserting before) keeps the vendor snippet's
       document.currentScript lookup pointing at this slot. */
    slot.appendChild(s);
  }

  window.__prAdSlot = loadZone;

  /* Inject as soon as a dialog becomes visible, whichever code opened it. */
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
  var player = null;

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

  function teardown() {
    if (!host) return;
    if (player && player.video) {
      try {
        player.video.pause();
        player.video.removeAttribute('src');
        player.video.load();
      } catch (e) { /* ignore */ }
    }
    if (player && player.wrap && player.wrap.parentNode) player.wrap.parentNode.removeChild(player.wrap);
    player = null;
    host.removeAttribute('data-pr-vast-state');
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

    /* The creative itself is the click target for the advertiser page. */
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
      if (p && p.catch) {
        p.catch(function () { playBtn.hidden = false; });
      }
    }

    video.addEventListener('ended', function () {
      track(ads[current].complete);
      current = (current + 1) % ads.length;
      load();
    });

    video.addEventListener('error', function () {
      failed.push(current);
      if (failed.length >= ads.length) { teardown(); return; }
      current = (current + 1) % ads.length;
      load();
    });

    load();
  }

  function startVideo() {
    if (!host || player) return;
    if (host.getAttribute('data-pr-vast-state')) return;
    var url = host.getAttribute('data-pr-vast');
    if (!url) return;
    host.setAttribute('data-pr-vast-state', 'loading');
    var ctrl = typeof AbortController === 'function' ? new AbortController() : null;
    fetch(url, { credentials: 'omit', cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (res) {
        if (!res.ok) throw new Error('VAST ' + res.status);
        return res.text();
      })
      .then(function (xml) {
        /* The loader may have finished while the tag was in flight. The empty
           wrapper is display:none, so visibility is read from the view. */
        if (!host.isConnected || !view || view.classList.contains('hidden')) { teardown(); return; }
        var ads = parseVast(xml);
        if (!ads.length) { teardown(); return; }
        host.setAttribute('data-pr-vast-state', 'playing');
        build(ads);
      })
      .catch(function () { teardown(); });
  }

  var view = document.getElementById('processingView');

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

  /* ------------------------------------------------------------------
     Empty slot clean-up
     An unfilled zone would otherwise leave a tall blank block that looks
     broken and swallows taps. Slots are collapsed only after they have been
     on screen for a while with nothing in them, and un-collapsed again the
     moment a creative appears (networks can fill late).
     ------------------------------------------------------------------ */
  var slots = Array.prototype.slice.call(document.querySelectorAll('.pr-ad'));

  function filled(slot) {
    var media = slot.querySelectorAll('iframe, img, ins, video, canvas, embed, object');
    for (var i = 0; i < media.length; i++) {
      var el = media[i];
      /* A creative inside a collapsed slot has no measurable box, so a real
         source counts as filled even while the slot is hidden. */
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
      /* A video zone manages its own space until it has a creative. */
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
