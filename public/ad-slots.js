/* Passport Room ad placements — PLACEHOLDER ONLY.

   No advertising network is installed in this file. Every slot below is an
   empty, labelled box that marks exactly where a banner will be placed.

   AD PLACEMENTS
   -------------
   hero    — homepage, above the photo upload box (see index.html)
   photodl — single-photo download dialog
   sheetdl — print-sheet download dialog

   RECOMMENDED SIZE (Adsterra)
   ---------------------------
   hero    728x90 leaderboard on desktop / 320x50 mobile banner
   photodl 300x250 medium rectangle (dialog body is 480px wide)
   sheetdl 300x250 medium rectangle (dialog body is 480px wide)

   300x250 works on desktop, tablet and phone, so it is the safe default for
   every slot if only one size is used.

   WHEN THE ADS ARE ADDED
   ----------------------
   1. Paste the network's snippet for each zone inside ad-frame.html, in the
      marked "AD CODE" block at the top of its script.
   2. Re-enable the loader in mount() below (the section marked ADSTERRA) or
      link the snippet directly. Nothing else on the page needs to change.
*/
(function () {
  'use strict';

  var ZONES = {
    hero: {
      size: '728 × 90 desktop · 320 × 50 mobile',
      label: 'Homepage banner'
    },
    photodl: {
      size: '300 × 250',
      label: 'Single photo download'
    },
    sheetdl: {
      size: '300 × 250',
      label: 'Print sheet download'
    }
  };

  /* Fill in a missing placeholder in case the markup was edited. */
  function ensurePlaceholder(slot, name) {
    if (!slot || !ZONES[name]) return null;
    var box = slot.querySelector('.pr-ad-placeholder');
    if (box) return box;
    box = document.createElement('div');
    box.className = 'pr-ad-placeholder';
    box.setAttribute('data-ad-placement', name);
    box.innerHTML =
      '<span class="pr-ad-placeholder-title">Ad space</span>' +
      '<span class="pr-ad-placeholder-size">' + ZONES[name].size + '</span>';
    slot.appendChild(box);
    return box;
  }

  function mount(name) {
    var slot = document.querySelector('[data-pr-zone="' + name + '"]');
    if (!slot) return;
    ensurePlaceholder(slot, name);
    slot.setAttribute('data-pr-ad-state', 'placeholder');

    /* ------------------------------------------------------------------
       ADSTERRA: banner code goes here once the network is connected.
       Request the zone, then render the snippet inside the box, e.g.

         var box = slot.querySelector('.pr-ad-placeholder');
         box.innerHTML = '<script ...invoke.js ...><\/script>';

       Nothing in this file should ever contact a network until then.
       ------------------------------------------------------------------ */
  }

  function destroy(name) {
    var slot = document.querySelector('[data-pr-zone="' + name + '"]');
    if (slot) slot.removeAttribute('data-pr-ad-state');
  }

  /* Public API kept for download-flow.js and print-popup.js. */
  window.__prAds = { mount: mount, destroy: destroy, zones: ZONES };
  window.__prAdSlot = function (slot) {
    if (slot && slot.getAttribute) mount(slot.getAttribute('data-pr-zone'));
  };

  function init() {
    for (var name in ZONES) {
      if (Object.prototype.hasOwnProperty.call(ZONES, name)) mount(name);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
