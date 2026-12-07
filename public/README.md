Passport Room — Vercel static website

Extract the ZIP first. Deploy this folder with index.html and vercel.json at the root.
Use Vercel framework preset Other, leave the build command empty, and set output directory to .
No installation or build step is required.

No advertising network is installed. Every ad container is an empty, labelled
placeholder (class pr-ad-placeholder) that marks where a banner will be placed:
  hero    - homepage, above the upload box (728x90 desktop / 320x50 mobile)
  photodl - single-photo download dialog (300x250)
  sheetdl - print-sheet download dialog (300x250)
Banner code goes in ad-slots.js and ad-frame.html, in the marked AD CODE blocks.
No ad scripts, verification tags or ads.txt are present.

Visitor profile update — 19 October 2026
The existing Firebase project passport-48389 is used; no private key is included.
Accepting cookies starts Firebase Anonymous Authentication. The top-bar profile
shows the real Firebase UID and a random display name. The Firebase SDK stores
and renews the browser session; local visitor counts/dates are not sent to a database.
The banner has one OK button: clicking it agrees to the terms and privacy policy and starts authentication.
Firebase accounts already created remain in Firebase until the operator deletes them.
Anonymous accounts can be reviewed in Firebase Console → Authentication → Users.
Anonymous database writes are currently denied by the project's rules. This update
therefore does not promise a remotely stored activity log or change database rules.
The old unauthenticated remote tracker startup has been disabled.
Do not make the database publicly writable. Reviews retain their existing rules.
Advertising placements are empty placeholders until a network is connected. The
custom cookie notice is a plain "agree to our terms" notice, not a certified
consent management platform; ad delivery terms will follow the chosen network.

Admin panel update — 21 October 2026
Added /admin (read-only; Firebase Email/Password sign-in + /admins/{uid} allowlist).
See ADMIN-SETUP.md and database.rules.json. No secrets are included.


Update - 24 October 2026 (tracking fix)

1. IMPORTANT: open Firebase Console -> Realtime Database -> Rules, paste the full
   contents of database.rules.json from this ZIP and click Publish. The previous
   rules denied most counter writes, which froze the customer number, visitor,
   visit, photo and daily totals. The new file grants every path the site uses
   (public counter increments are +1-only; customers stay admin-readable).
   Keep Anonymous sign-in enabled in Authentication -> Sign-in method.
2. Review names: both review forms no longer ask for a name. The name comes from
   the visitor profile, and profile names are now words only (no numbers).
   Existing stored profiles are upgraded automatically on next visit.
3. The "free forever" notice now appears 1.5 seconds after the cookie box.
4. Admin panel "Sync public stats" now writes each /stats child separately
   (the rules grant admin writes per child).

Purple liquid glass theme — 2 November 2026
Added liquid-glass.css, a theme-only override stylesheet now linked last on every page
(home, about, features, contact, privacy, terms, stats, admin). It recolors the UI to a
purple liquid glass look (blurred translucent panels, violet aurora background, glass
buttons and inputs). No content, markup structure, scripts or settings were changed.
