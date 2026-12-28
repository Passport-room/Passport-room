Passport Room — Vercel static website

Extract the ZIP first. Deploy this folder with index.html and vercel.json at the root.
Use Vercel framework preset Other, leave the build command empty, and set output directory to .
No installation or build step is required.

Advertising is served by Adsterra. All banner slots use one 320x50 iframe banner snippet
(key 6c8160f0e3e2be5ae6abe47272f687da) inside ad-frame.html. Slots: the home hero banner,
inside the upload box below "Choose photo", the bottom of the loading screen, the result
(photo review) page above and below the download buttons, and two banners in each download
dialog (one directly below the dialog download button, one at the bottom).
Only the final download buttons inside the download dialogs open the smartlink
(https://araplhn.org/4/328d7b1d6d6970ce725e6417475b9a88) in a new tab.
Old ad-network settings, video ads, waiting screens and verification meta tags were removed.

Visitor profile update — 19 October 2026
The existing Firebase project passport-48389 is used; no private key is included.
Accepting cookies starts Firebase Anonymous Authentication. The top-bar profile
shows the real Firebase UID and a random display name. The Firebase SDK stores
and renews the browser session; local visitor counts/dates are not sent to a database.
The site shows no cookie banner: continuing to use it, as the upload-card notice states, starts authentication.
Firebase accounts already created remain in Firebase until the operator deletes them.
Anonymous accounts can be reviewed in Firebase Console → Authentication → Users.
Anonymous database writes are currently denied by the project's rules. This update
therefore does not promise a remotely stored activity log or change database rules.
The old unauthenticated remote tracker startup has been disabled.
Do not make the database publicly writable. Reviews retain their existing rules.
Advertising is now served by Adsterra. The custom cookie notice is a plain
"agree to our terms" notice, not a certified consent management platform; ad
delivery terms are governed by Adsterra.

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
3. A small static "Free Forever" pill sits at the top of the upload card; the large notice is removed.
4. Admin panel "Sync public stats" now writes each /stats child separately
   (the rules grant admin writes per child).

Purple liquid glass theme — 2 November 2026
Added liquid-glass.css, a theme-only override stylesheet now linked last on every page
(home, about, features, contact, privacy, terms, stats, admin). It recolors the UI to a
purple liquid glass look (blurred translucent panels, violet aurora background, glass
buttons and inputs). No content, markup structure, scripts or settings were changed.
