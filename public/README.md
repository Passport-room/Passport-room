Passport Room — Vercel static website

Extract the ZIP first. Deploy this folder with index.html and vercel.json at the root.
Use Vercel framework preset Other, leave the build command empty, and set output directory to .
No installation or build step is required.

Advertising is served by Monetag. Four placements run, each in its own sandboxed frame
(public/ad-frame.html, mounted by public/ad-slots.js): the home banner (zone 12426111),
the loading-screen box (zone 12426111), the single-photo download box (zone 12426281) and
the print-sheet download box (zone 12426317). Both download buttons hand the visitor to
https://uplcm.com/4/12426340 after saving the file.
Monetag site verification uses the meta tag
  <meta name="monetag" content="3e73e908cb2c0ba0adc1b73f8c0dddcd" />
in the head of every page. All previously added verification tags (including the old
HilltopAds one) have been removed.

After deployment, request verification in your Monetag account. Monetag decides
approval; deployment to your Vercel account cannot be guaranteed by this archive.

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
Advertising is now served by Monetag. The custom cookie notice is a plain
"agree to our terms" notice, not a certified consent management platform; ad
delivery terms are governed by Monetag.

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
