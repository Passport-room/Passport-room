/* Passport Room consent state
 *
 * There is no cookie banner and no "Cookie settings" button. The home page
 * shows a short legal notice under the upload card: "By continuing, you agree
 * to our Terms of Service and acknowledge our Privacy Policy." Continued use
 * of the site after that notice is the consent action.
 *
 * Essential storage always runs. Optional visitor identity (Firebase
 * anonymous authentication), visitor statistics and advertising start only
 * after this file dispatches "pr:consent" with "accepted". That happens on
 * the first deliberate interaction (tap, click or key press) or at once when
 * a choice was saved earlier. Nothing optional starts before that.
 */
(function () {
  var KEY = "pr_cookie_consent";
  var done = false;

  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function apply(v) {
    if (done) return;
    done = true;
    window.dispatchEvent(new CustomEvent("pr:consent", { detail: v }));
    window.dispatchEvent(new CustomEvent(v === "accepted" ? "pr:accepted" : "pr:rejected"));
  }

  function accept() {
    if (done) return;
    set("accepted");
    apply("accepted");
  }

  function init() {
    if (get() === "accepted") { apply("accepted"); return; }

    /* The notice is visible; the first real interaction counts as continuing. */
    var events = ["pointerdown", "touchend", "keydown"];
    function first() {
      events.forEach(function (name) { document.removeEventListener(name, first, true); });
      accept();
    }
    events.forEach(function (name) { document.addEventListener(name, first, true); });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
