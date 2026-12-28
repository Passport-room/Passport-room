/* Passport Room consent state
 *
 * The site shows no cookie popup and no "Cookie settings" button. A short
 * notice next to the photo upload card states that continuing means agreeing
 * to the Terms of Service and Privacy Policy, so continued use is the consent.
 *
 * This script only records and broadcasts that state. It sets no cookies and
 * loads no advertising code; the Firebase visitor identity, visitor totals and
 * review writes keep working through the same "pr:consent" events as before.
 */
(function () {
  var KEY = "pr_cookie_consent";
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function apply(v) {
    window.dispatchEvent(new CustomEvent("pr:consent", { detail: v }));
    if (v === "accepted") window.dispatchEvent(new CustomEvent("pr:accepted"));
    else window.dispatchEvent(new CustomEvent("pr:rejected"));
  }

  function init() {
    var choice = get();
    if (!choice) {
      // Continued use of the site is the consent stated in the upload notice.
      set("accepted");
      choice = "accepted";
    }
    apply(choice);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
