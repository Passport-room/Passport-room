/* Passport Room Adsterra banner slots.

   Every banner slot loads one 320x50 Adsterra iframe creative inside
   ad-frame.html. The frame has its own document, so each slot keeps its own
   atOptions object and the creatives cannot clash.

   Zones:
     hero     - banner above the photo upload box
     proc     - banner at the bottom of the loading screen
     preview  - desktop banner at the bottom of the result (photo review) page
     photodl  - banner inside the single-photo download dialog
     sheetdl  - banner inside the print-sheet download dialog

   Download dialog zones mount when their dialog opens and tear down when it
   closes. There are no video ads and no pop-under scripts.
*/
(function () {
  'use strict';

  var ZONES = ['hero', 'proc', 'preview', 'photodl', 'sheetdl'];
  var states = {};

  function mount(name) {
    if (ZONES.indexOf(name) < 0) return;
    var slot = document.querySelector('[data-pr-zone="' + name + '"]');
    if (!slot) return;
    var current = states[name];
    if (current && current.slot === slot && current.frame && current.frame.isConnected) return;

    destroy(name);

    var frame = document.createElement('iframe');
    frame.className = 'pr-ad-frame';
    frame.title = 'Advertisement';
    frame.setAttribute('scrolling', 'no');
    frame.setAttribute('loading', 'eager');
    /* Scripts, its own cookies and popups on a direct ad click. No
       allow-top-navigation, so the creative cannot redirect this page. */
    frame.setAttribute(
      'sandbox',
      'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms'
    );
    frame.referrerPolicy = 'no-referrer-when-downgrade';
    frame.style.width = '320px';
    frame.style.height = '50px';
    frame.style.border = '0';
    frame.style.display = 'block';
    frame.src = 'ad-frame.html?z=' + encodeURIComponent(name);

    slot.appendChild(frame);
    slot.classList.remove('pr-ad-empty');
    states[name] = { slot: slot, frame: frame };
  }

  function destroy(name) {
    var state = states[name];
    if (!state) return;
    states[name] = null;
    if (state.frame && state.frame.parentNode) state.frame.parentNode.removeChild(state.frame);
  }

  window.__prAds = { mount: mount, destroy: destroy };
  window.__prAdSlot = function (slot) {
    if (slot && slot.getAttribute) mount(slot.getAttribute('data-pr-zone'));
  };

  mount('hero');
  mount('proc');
  mount('preview');

  /* Safety net for download dialogs opened some other way. */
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
