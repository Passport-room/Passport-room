/* Passport Room cookie notice
 *
 * Accept all / Reject all buttons record the visitor's choice about cookies.
 *   accepted -> Firebase anonymous visitor identity allowed to start; the decision is
 *              remembered so the banner does not appear again.
 *   rejected -> visitor identity and non-essential cookies are not used.
 * The footer "Cookie settings" link reopens the notice, so the text and the
 * current choice stay visible at any time.
 */
(function () {
  var KEY = "pr_cookie_consent";
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function set(v) { try { localStorage.setItem(KEY, v); } catch (e) {} }

  function apply(v) {
    window.dispatchEvent(new CustomEvent("pr:consent", { detail: v }));
    if (v === "accepted") window.dispatchEvent(new CustomEvent("pr:accepted"));
    else window.dispatchEvent(new CustomEvent("pr:rejected"));
    // Google Consent Mode v2: tell AdSense whether storage/personalization is allowed.
    try {
      if (typeof window.gtag === "function") {
        var granted = v === "accepted";
        window.gtag("consent", "update", {
          "ad_storage": granted ? "granted" : "denied",
          "ad_user_data": granted ? "granted" : "denied",
          "ad_personalization": granted ? "granted" : "denied",
          "analytics_storage": granted ? "granted" : "denied"
        });
      }
    } catch (e) {}
  }

  var css = [
    "#prCookie{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:560px;margin:0 auto;",
    "background:linear-gradient(150deg,rgba(126,82,208,0.3),rgba(46,24,84,0.78));",
    "backdrop-filter:blur(20px) saturate(150%);-webkit-backdrop-filter:blur(20px) saturate(150%);",
    "border:1px solid rgba(196,165,255,0.25);color:#f1ecff;border-radius:18px;padding:16px 18px;",
    "box-shadow:inset 0 1px 0 rgba(240,228,255,0.14),0 10px 30px rgba(0,0,0,.35);",
    "font:14px/1.5 Inter,system-ui,sans-serif}",
    "#prCookie h2{margin:0 0 8px;font:700 15px/1.35 Inter,system-ui,sans-serif;color:#f6f2ff}",
    "#prCookie p{margin:0 0 12px}",
    "#prCookie a{color:#c4b5fd;text-decoration:underline}",
    "#prCookie .prCookieActions{display:flex;gap:10px;flex-wrap:wrap}",
    "#prCookie .prCookieBtn{flex:0 1 auto;min-width:120px;border-radius:12px;padding:11px 22px;font:600 14px Inter,system-ui,sans-serif;",
    "cursor:pointer;transition:transform .18s ease,box-shadow .18s ease,background .18s ease,border-color .18s ease}",
    "#prCookie .prCookieBtn:active{transform:translateY(1px)}",
    "#prCookie .prCookieBtn:focus-visible{outline:2px solid #d8c7ff;outline-offset:2px}",
    "#prCookie .prCookieAccept{border:1px solid transparent;color:#fff;",
    "background:linear-gradient(150deg,#7c3aed,#a855f7 55%,#c084fc);",
    "box-shadow:inset 0 1px 0 rgba(250,245,255,0.4),0 10px 30px -10px rgba(147,51,234,0.65)}",
    "#prCookie .prCookieAccept:hover{background:linear-gradient(150deg,#8b5cf6,#b06cf8 55%,#c98dfd)}",
    "#prCookie .prCookieReject{border:1px solid rgba(196,165,255,0.35);color:#f1ecff;background:rgba(46,24,84,0.4)}",
    "#prCookie .prCookieReject:hover{background:rgba(46,24,84,0.7)}",
    "#prCookie .prCookieNote{margin:12px 0 0;color:#d5cbe9;font-size:12px}",
    "@media (max-width:460px){#prCookie .prCookieActions{flex-direction:column}#prCookie .prCookieBtn{flex:1 1 auto;width:100%}}",
    ".prCookieLink{display:inline-block;margin-top:10px;background:none;border:0;padding:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit}",
  ].join("");

  function hide() {
    var el = document.getElementById("prCookie");
    if (el) el.remove();
  }

  function decide(v) {
    set(v);
    apply(v);
    hide();
  }

  function show() {
    if (document.getElementById("prCookie")) return;
    var choice = get();
    var d = document.createElement("div");
    d.id = "prCookie";
    d.setAttribute("role", "dialog");
    d.setAttribute("aria-modal", "false");
    d.setAttribute("aria-labelledby", "prCookieTitle");
    d.setAttribute("aria-describedby", "prCookieText");
    d.innerHTML =
      '<h2 id="prCookieTitle">Cookies and ads</h2>' +
      '<p id="prCookieText">We use essential storage to keep the site working and to remember this choice. ' +
      "By clicking <strong>Accept all</strong> you agree with all our " +
      '<a href="/terms-of-service">Terms of Service</a> and ' +
      '<a href="/privacy-policy">Privacy Policy</a>' +
      ". Firebase may assign a persistent visitor ID to recognise this browser; a random name and visit counts stay on your device. " +
      "Google AdSense may use cookies (including the DoubleClick cookie) to show ads based on your visits. Your photos never leave your device.</p>" +
      '<div class="prCookieActions">' +
      '<button class="prCookieBtn prCookieAccept" type="button">Accept all</button>' +
      '<button class="prCookieBtn prCookieReject" type="button">Reject all</button>' +
      "</div>" +
      (choice
        ? '<p class="prCookieNote">You already agreed to our terms and policies. Clicking OK confirms it again.</p>'
        : "");
    d.querySelector(".prCookieAccept").onclick = function () { decide("accepted"); };
    d.querySelector(".prCookieReject").onclick = function () { decide("rejected"); };
    document.body.appendChild(d);
    var first = d.querySelector(".prCookieAccept");
    if (first) first.focus();
  }

  function init() {
    var st = document.createElement("style");
    st.textContent = css;
    document.head.appendChild(st);

    // Append under the copyright line, as the footer designs place it.
    var foot = document.querySelector(".pgFooter, .siteFooter") || document.querySelector(".pgFooter nav");
    if (foot) {
      var l = document.createElement("button");
      l.type = "button";
      l.className = "prCookieLink";
      l.textContent = "Cookie settings";
      l.onclick = show;
      foot.appendChild(l);
    }

    var stored = get();
    if (!stored) show();
    else apply(stored);
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
