/* Instant print/download popups + cleanup of ad slots that returned nothing.
   The app prepares the 300 DPI sheet (canvas render + PNG encode) before it
   opens its popup, which is why the box felt slow on phones. Here the popup is
   revealed on the click itself; the app still does the real work afterwards. */
(function () {
  var printModal = document.getElementById('printAdModal');
  var downloadModal = document.getElementById('downloadModal');

  function reveal(modal) {
    if (!modal) return;
    modal.classList.remove('hidden');
    modal.removeAttribute('aria-hidden');
    document.body.style.overflow = 'hidden';
    setTimeout(check, 1200);
  }

  function hide(modal) {
    if (!modal) return;
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  }

  /* Close controls for the print popup, so it is always dismissable even if
     the app never gets as far as registering its own handlers. */
  if (printModal) {
    var printHome = document.getElementById('printAdModalHome');
    var printClose = document.getElementById('printAdModalClose');
    if (printHome) {
      printHome.addEventListener('click', function () {
        hide(printModal);
        window.location.href = '/';
      });
    }
    if (printClose) {
      printClose.addEventListener('click', function () { hide(printModal); });
    }
    printModal.addEventListener('click', function (event) {
      if (event.target === printModal) hide(printModal);
    });
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    var button = target.closest('#confirmPrintPdf, #confirmDownloadSheet');
    if (!button || button.disabled) return;
    reveal(button.id === 'confirmPrintPdf' ? printModal : downloadModal);
  }, true);

  /* An ad zone that renders no creative leaves a large blank block that sits
     over the page and swallows taps. A slot that is on screen and still holds
     nothing visible is collapsed; slots inside closed views or dialogs are
     left alone and checked again once they become visible. */
  var slots = Array.prototype.slice.call(document.querySelectorAll('.pr-ad'));
  if (!slots.length) return;

  function filled(slot) {
    var media = slot.querySelectorAll('iframe, img, ins, video, canvas, embed, object');
    for (var i = 0; i < media.length; i++) {
      var box = media[i].getBoundingClientRect();
      if (box.width > 20 && box.height > 20) return true;
    }
    return false;
  }

  function check() {
    for (var i = 0; i < slots.length; i++) {
      var slot = slots[i];
      if (slot.classList.contains('pr-ad-empty')) continue;
      if (!slot.getClientRects().length) continue;
      if (!filled(slot)) slot.classList.add('pr-ad-empty');
    }
  }

  setTimeout(check, 2500);
  var ticks = 0;
  var timer = setInterval(function () {
    check();
    if (++ticks >= 60) clearInterval(timer);
  }, 2000);
})();
