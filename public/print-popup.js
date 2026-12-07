/* Instant print-sheet download and direct print.

   The app builds the 300 DPI sheet canvas and PNG-encodes it inside the click
   handler. That is several seconds of work on a phone, so "Download Print
   Sheet" felt dead and "Directly Print" opened its window long after the tap.

   Here the sheet is rendered and encoded in the background while the print
   editor is open. A tap then only hands over a finished PNG: the download box
   opens and its button is ready immediately, and the print window opens on the
   tap itself. */
(function () {
  'use strict';

  function kit() {
    return window.__prSheetKit || null;
  }

  /* The sheet button also opens the sponsor page (advertisement), in a new tab
     so this page keeps running and the sheet still saves. */
  var SPONSOR_URL = 'https://delicious-order.com/3uCEdj';

  function openSponsor() {
    try {
      window.open(SPONSOR_URL, '_blank', 'noopener,noreferrer');
    } catch (e) { /* a blocked tab must not stop the download */ }
  }

  /* Every print sheet gets a fresh filename, so no two sheets share a name. */
  function uniqueName(name) {
    if (typeof window.__prUniqueName === 'function') return window.__prUniqueName(name);
    var base = String(name || 'passport-sheet');
    var dot = base.lastIndexOf('.');
    var stem = dot > 0 ? base.slice(0, dot) : base;
    var ext = dot > 0 ? base.slice(dot) : '.png';
    var token = Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
    return stem + '-' + token + ext;
  }

  /* ---------- sheet cache ---------- */
  var ids = typeof WeakMap === 'function' ? new WeakMap() : null;
  var nextId = 1;

  function idOf(object) {
    if (!ids || !object) return '0';
    var id = ids.get(object);
    if (!id) { id = nextId++; ids.set(object, id); }
    return String(id);
  }

  function signature() {
    var k = kit();
    if (!k || !k.state) return '';
    try {
      var st = k.state();
      var p = st.p;
      var z = st.z;
      if (!p || !z || !p.spec || !p.layout || !p.slots) return '';
      var slots = [];
      for (var i = 0; i < p.slots.length; i++) {
        var s = p.slots[i];
        slots.push(s ? s.zoom + ',' + s.offsetX + ',' + s.offsetY : '-');
      }
      return [
        z.width, z.height, p.bgColor, idOf(p.cutout),
        p.spec.id || p.spec.label || '',
        JSON.stringify(p.layout.rects),
        slots.join(';')
      ].join('|');
    } catch (e) {
      return '';
    }
  }

  var blob = null;
  var blobSig = '';
  var job = null;
  var jobSig = '';

  function ensure(sig) {
    if (blob && blobSig === sig) return Promise.resolve(blob);
    if (job && jobSig === sig) return job;
    var k = kit();
    if (!k || !sig) return Promise.reject(new Error('The sheet is not ready yet.'));
    var encoded;
    try {
      encoded = k.encode(k.render());
    } catch (e) {
      return Promise.reject(e);
    }
    var chain = encoded.then(function (out) {
      if (job === chain) job = null;
      blob = out;
      blobSig = sig;
      return out;
    }, function (err) {
      if (job === chain) job = null;
      throw err;
    });
    jobSig = sig;
    job = chain;
    return chain;
  }

  /* Warm the cache whenever the sheet changes, while the editor is open. */
  var warm = 0;

  function schedule() {
    var sig = signature();
    if (!sig) return;
    clearTimeout(warm);
    warm = setTimeout(function () {
      var now = signature();
      if (!now || now === blobSig) return;
      var idle = window.requestIdleCallback || function (fn) { return setTimeout(fn, 40); };
      idle(function () {
        var again = signature();
        if (!again || again === blobSig) return;
        ensure(again).catch(function () { /* the tap path reports failures */ });
      });
    }, 300);
  }

  var grid = document.getElementById('a4SlotsGrid');
  if (grid && window.MutationObserver) {
    new MutationObserver(schedule).observe(grid, { childList: true, subtree: true });
  }
  window.addEventListener('pageshow', schedule);

  /* ---------- download box ---------- */
  var sheetModal = document.getElementById('sheetDownloadModal');
  var sheetConfirm = document.getElementById('sheetDownloadConfirm');
  var sheetStatus = document.getElementById('sheetDownloadStatus');
  var sheetClose = document.getElementById('sheetDownloadClose');
  var sheetPreparing = document.getElementById('sheetDownloadPreparing');
  var sheetPrepText = document.getElementById('sheetDownloadPrepText');
  var sheetPrepBar = document.getElementById('sheetDownloadPrepBar');
  var sheetBlob = null;
  var sheetName = '';
  var sheetBusy = false;
  var sheetPrep = null;

  var SHEET_PREP_TEXTS = [
    'Preparing your sheet…',
    'Fixing your sheet…',
    'Optimizing photo quality…',
    'Almost ready…'
  ];

  function setSheetBusy(busy) {
    sheetBusy = busy;
    if (!sheetConfirm) return;
    var label = sheetConfirm.querySelector('span');
    if (label) label.textContent = busy ? 'Preparing your sheet…' : 'Download Print Sheet';
    /* Still inside the 5 second progress state: keep the button hidden. */
    if (sheetConfirm.hidden) return;
    sheetConfirm.disabled = busy || !sheetBlob;
  }

  function mountSheetAd() {
    if (window.__prAds && window.__prAds.mount) window.__prAds.mount('sheetdl', true);
  }

  function unmountSheetAd() {
    if (window.__prAds && window.__prAds.destroy) window.__prAds.destroy('sheetdl');
  }

  function startSheetPreparing() {
    if (sheetPrep) { sheetPrep.cancel(); sheetPrep = null; }
    if (!window.__prPrepare || !sheetPreparing) {
      if (sheetConfirm) sheetConfirm.hidden = false;
      return;
    }
    sheetPrep = window.__prPrepare({
      button: sheetConfirm,
      box: sheetPreparing,
      textEl: sheetPrepText,
      barEl: sheetPrepBar,
      texts: SHEET_PREP_TEXTS,
      onDone: function () {
        if (!sheetConfirm) return;
        sheetConfirm.disabled = sheetBusy || !sheetBlob;
        if (!sheetConfirm.disabled) {
          try { sheetConfirm.focus(); } catch (e) { /* optional */ }
        }
      }
    });
  }

  function openSheet() {
    if (!sheetModal) return;
    sheetModal.classList.remove('hidden');
    sheetModal.removeAttribute('aria-hidden');
    document.body.style.overflow = 'hidden';
    mountSheetAd();
    startSheetPreparing();
    if (sheetClose) sheetClose.focus();
  }

  function closeSheet() {
    if (!sheetModal) return;
    sheetModal.classList.add('hidden');
    sheetBlob = null;
    if (sheetPrep) { sheetPrep.cancel(); sheetPrep = null; }
    unmountSheetAd();
    document.body.style.overflow = '';
  }

  function save(file, name) {
    var url = URL.createObjectURL(file);
    var link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.rel = 'noopener';
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
    try { window.dispatchEvent(new CustomEvent('pr:downloaded', { detail: { filename: name } })); } catch (e) {}
    var k = kit();
    if (k && k.download) { try { k.download(); } catch (e) {} }
  }

  function startSheetDownload() {
    openSheet();
    setSheetBusy(true);
    if (sheetStatus) sheetStatus.textContent = '';
    ensure(signature()).then(function (file) {
      var st = kit().state();
      sheetBlob = file;
      sheetName = uniqueName('passport-sheet-' + st.z.width + 'x' + st.z.height + 'mm.png');
      setSheetBusy(false);
      if (sheetConfirm && !sheetConfirm.hidden) sheetConfirm.focus();
    }, function () {
      sheetBlob = null;
      setSheetBusy(false);
      if (sheetStatus) sheetStatus.textContent = 'Your sheet could not be prepared. Please try again.';
    });
  }

  if (sheetConfirm) {
    sheetConfirm.addEventListener('click', function (event) {
      event.preventDefault();
      event.stopPropagation();
      if (!sheetBlob || sheetBusy || sheetConfirm.hidden) return;
      openSponsor();
      save(sheetBlob, sheetName);
      closeSheet();
      var k = kit();
      if (k && k.closeEditor) { try { k.closeEditor(); } catch (e) {} }
    });
  }
  if (sheetClose) sheetClose.addEventListener('click', closeSheet);
  if (sheetModal) {
    sheetModal.addEventListener('click', function (event) {
      if (event.target === sheetModal) closeSheet();
    });
    sheetModal.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') { event.preventDefault(); closeSheet(); }
    });
  }

  /* ---------- direct print (no ad) ---------- */
  var PREPARING =
    '<!DOCTYPE html><html><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">' +
    '<title>Preparing your print sheet…</title><style>' +
    'html,body{margin:0;height:100%;display:flex;align-items:center;justify-content:center;' +
    'background:#fff;color:#333;font:16px/1.6 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}' +
    '</style></head><body><p>Preparing your print sheet…</p></body></html>';

  function startPrint() {
    /* Open the window inside the tap so it is never treated as a popup. */
    var win = null;
    try { win = window.open('', '_blank'); } catch (e) { win = null; }
    if (win && win.document) {
      try {
        win.document.open();
        win.document.write(PREPARING);
        win.document.close();
      } catch (e) { win = null; }
    }

    ensure(signature()).then(function (file) {
      var k = kit();
      var url = URL.createObjectURL(file);
      setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
      if (win && !win.closed && k.printDoc) {
        try {
          win.document.open();
          win.document.write(k.printDoc(url));
          win.document.close();
          return;
        } catch (e) { /* fall back to the hidden iframe */ }
      }
      if (k.printIframe) k.printIframe(url);
    }, function () {
      if (win && !win.closed) { try { win.close(); } catch (e) {} }
    });
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var download = target.closest('#confirmDownloadSheet');
    var print = download ? null : target.closest('#confirmPrintPdf');
    if (!download && !print) return;
    var k = kit();
    if (!k || !k.render || !k.encode) return;
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();
    if (download) startSheetDownload();
    else startPrint();
  }, true);
})();
