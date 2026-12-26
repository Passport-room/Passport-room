# Passport Room - static website

This folder is the deployable website. `index.html`, `vercel.json`, `ads.txt`, `robots.txt` and
`sitemap.xml` sit at the root. There is no build step for the static pages.

## Deploy on Vercel

1. Import the repository or upload this folder as a project.
2. Framework preset: Other.
3. Build command: leave empty.
4. Output directory: `.` (the folder that contains this README and `index.html`).
5. Keep the existing domain `passport-room.com`, then confirm `https://passport-room.com/ads.txt`
   returns the AdSense line and `https://passport-room.com/sitemap.xml` loads.

Google decides AdSense approval. Deploying this archive and requesting a review does not
guarantee approval.

## What changed in the December 2026 revision

- Removed the rewards programme completely: public pages, API handlers, admin rewards screen,
  setup guide and tests. Old URLs redirect in `vercel.json`.
- Removed thin or off-topic public pages: reviews, visitor statistics, AI roadmap, free-forever,
  parent company, founder/CEO and why-to-use. Old URLs redirect to relevant pages.
- Removed the empty homepage review box, the post-creation survey and unsupported claims such as
  "Trusted by Thousands", "accepted by governments" and "100% free forever".
- Rewrote the country and document pages with document-specific rules, official source links,
  check dates and editing warnings. The 196-country generic table was removed from `/documents`.
- Added practical guides, an editorial standards page and a photo size calculator. The blog index
  now lists 14 guides, each with a check date.
- Updated the homepage, features, about, contact, privacy policy, terms, sitemap and this file to
  match the current site.
- Corrected the AI privacy guidance: many authorities refuse background removal, outfit overlays
  and face enhancement, so those optional tools are marked as unsuitable for those applications.

## Advertising and privacy

- Google AdSense code is in the head of public pages with consent defaults denied.
- `ads.txt` contains the AdSense publisher line.
- `cookie-consent.js` handles the cookie choice; `privacy-policy` describes AdSense, Firebase
  Authentication, Google Fonts, model downloads and hosting logs.
- The app's core image processing runs in the browser. Optional accounts use Firebase
  Authentication under project `passport-48389`.

## Admin panel

`/admin` is private and marked `noindex` in `vercel.json`. It uses Firebase Email/Password
sign-in and an `/admins/{uid}` allowlist. See `ADMIN-SETUP.md`. The public pages do not link to
the admin panel. Legacy review records remain in the database for moderation only; there is no
public review page, public review form, public stats page or rewards system.

## If you paste database rules into Firebase

The current `database.rules.json` keeps rewards removed and retains the existing customer,
visitor and legacy review rules. Copy the whole file into Firebase Realtime Database -> Rules
only if your live rules match the same structure. Database rules are not required for the static
content pages to work.

## Files not needed for deployment

The repository root also has the original TanStack/Vite source, tests and `package.json` used
during development. They are not part of the static site and are not required by Vercel for this
folder. Do not delete `public/` if you are rebuilding from source.
