/* Passport Room Adsterra banner slots.

   Every banner slot loads one 320x50 Adsterra iframe creative inside
   ad-frame.html. The frame has its own document, so each slot keeps its own
   atOptions object and the creatives cannot clash.

   Zones:
     hero         - banner above the photo upload box
     drop         - banner inside the upload box, below "Choose photo"
     proc         - banner at the bottom of the loading screen
     resultTop    - banner above the result download buttons
     resultBottom - banner below the result "Processed in" line
     photodl      - banner at the bottom of the single-photo download dialog
     photodl2     - second banner directly below the dialog download button
     sheetdl      - banner at the bottom of the print-sheet download dialog
     sheetdl2     - second banner directly below the dialog download button

   Download dialog zones mount when their dialog opens and tear down when it
   closes. There are no video ads and no pop-under scripts.
*/
(function () {
  'use strict';

  var ZONES = [
    'hero', 'drop', 'proc', 'resultTop', 'resultBottom',
    'photodl', 'photodl2', 'sheetdl', 'sheetdl2'
  ];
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
  mount('drop');
  mount('proc');
  mount('resultTop');
  mount('resultBottom');

  /* Safety net for download dialogs opened some other way. */
  function watchModal(id, zones) {
    var modal = document.getElementById(id);
    if (!modal) return;
    var sync = function () {
      var hidden = modal.classList.contains('hidden');
      zones.forEach(function (zone) {
        if (hidden) destroy(zone);
        else mount(zone);
      });
    };
    if (window.MutationObserver) {
      new MutationObserver(sync).observe(modal, { attributes: true, attributeFilter: ['class'] });
    }
  }
  watchModal('downloadModal', ['photodl', 'photodl2']);
  watchModal('sheetDownloadModal', ['sheetdl', 'sheetdl2']);
})();
