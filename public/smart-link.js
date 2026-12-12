/* Download button link (advertisement).

   On page load and when a download box opens, the site asks /api/offers for the
   best AdBlueMedia offer for this visitor's country and device. When a button
   is tapped, that offer opens in a new tab. When there is no offer (no API key,
   the API fails, or no offer for this visitor), the fixed smart link below
   opens instead. The photo or sheet still saves in both cases.

   window.open stays inside the tap handler so the browser allows the new tab. */
(function () {
  'use strict';

  var FALLBACK = 'https://one.hoprly.com/s?p=o0J7HgE7kg6Aucj&s1=SUBID1HERE&s2=SUBID2HERE';
  var TIMEOUT = 4000;

  var state = { url: null, country: '', offer: '', source: 'none', loaded: false };

  var visitorId = '';
  try {
    visitorId = localStorage.getItem('pr_subid2') || '';
    if (!visitorId) {
      visitorId = Math.random().toString(36).slice(2, 10);
      localStorage.setItem('pr_subid2', visitorId);
    }
  } catch (e) {
    visitorId = Math.random().toString(36).slice(2, 10);
  }

  function fallbackUrl() {
    return FALLBACK
      .replace('SUBID1HERE', encodeURIComponent(state.country || ''))
      .replace('SUBID2HERE', encodeURIComponent(visitorId));
  }

  function refresh() {
    if (typeof fetch !== 'function') return Promise.resolve();
    var controller = typeof AbortController === 'function' ? new AbortController() : null;
    var timer = controller ? setTimeout(function () { controller.abort(); }, TIMEOUT) : 0;
    var options = { cache: 'no-store' };
    if (controller) options.signal = controller.signal;

    return fetch('/api/offers?s2=' + encodeURIComponent(visitorId), options)
      .then(function (response) { return response.ok ? response.json() : null; })
      .then(function (value) {
        if (value && typeof value === 'object') {
          state = {
            url: typeof value.url === 'string' && value.url ? value.url : null,
            country: typeof value.country === 'string' ? value.country : '',
            offer: typeof value.offer === 'string' ? value.offer : '',
            source: value.source === 'offer' ? 'offer' : 'none',
            loaded: true
          };
        }
      })
      .catch(function () { /* keep the last known result */ })
      .then(function () { if (timer) clearTimeout(timer); });
  }

  function open() {
    var url = state.url || fallbackUrl();
    if (!url) return false;
    try { window.open(url, '_blank', 'noopener,noreferrer'); } catch (e) { /* blocked tab */ }
    return true;
  }

  window.__prSmartLink = {
    open: open,
    refresh: refresh,
    current: function () { return { enabled: true, url: state.url || fallbackUrl(), source: state.source, country: state.country }; }
  };

  refresh();
})();
