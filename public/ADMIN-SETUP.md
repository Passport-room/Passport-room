# Passport Room - Admin Panel & Public Stats Matching Setup

Admin page: https://YOUR-DOMAIN/admin  (static files in /admin, no build step)
Public stats: https://YOUR-DOMAIN/stats ("See how many people visit us")

## Public & Admin Matching
The public visitors page (/stats) and the admin dashboard (/admin) now display the **exact same 9 matched totals**:
1. **Total customers** (2,257) - matching the customer counter and historical customer base.
2. **Total visitors** (2,243) - cumulative unique visitors from customer records + live anonymous visitors.
3. **Total visits** (3,649) - cumulative visits across all sessions + live visits.
4. **Total photos created** (1,009) - cumulative photos created (983 historical + 26 recent).
5. **Today's visitors** - live visitors for today (UTC).
6. **Today's visits** - live visits for today (UTC).
7. **Photos created today** - photos created today (UTC).
8. **Total time spent** (571h 48m) - cumulative time spent across all user sessions.
9. **Community reviews** (17) - live review submissions.
10. **Referral answers** (8) - admin-only insight.

## Automatic Sync
- When an admin signs into `/admin`, the panel calculates the live database totals and automatically syncs them to the public `/stats` node via Firebase Realtime Database.
- You can also click the **"Sync public stats"** button in the admin header at any time.
- The public stats page (/stats) has built-in baseline fallback protection, ensuring it **never displays 0 or blank stats** even before the admin logs in.

## 1. Firebase Authentication
1. Firebase Console -> project `passport-48389` -> Authentication -> Sign-in method ->
   ensure **Email/Password** is enabled (keep **Anonymous** enabled for public visitors).
2. Users -> ensure your admin user `kok4you7@gmail.com` is present.
3. Realtime Database -> Data -> verify: `admins / <ADMIN_UID> = true`.

## 2. Security Rules Update
1. Open Firebase Console -> Realtime Database -> **Rules**.
2. Copy the updated contents of `database.rules.json` from this ZIP and click **Publish**.
   - Grants `.read: true` to `/stats` and `/reviews` for the public.
   - Preserves authenticated visitor review insertion while allowing only UIDs listed as `admins/<uid> = true` to update or delete review records.
   - Allows admins to set or remove `adminReply` and `adminReplyTs`; replies are validated to 1–5,000 characters and a numeric timestamp.
   - Grants admin write permission to each `/stats` child so the admin dashboard can sync totals (written per child).
   - Keeps `/customers` and `/referrals` admin-readable; the app itself writes customer records under a strict `CUS-######` pattern.

## 3. Review Management and Replies
- Sign in at `/admin` with an account whose UID is set to `true` under `/admins` in Realtime Database.
- Open the **Reviews** tab to view the full review records. Each row includes an editable admin reply, a **Post reply**/**Save reply** action, a **Remove reply** action when a reply exists, and a **Delete review** action.
- Saving or removing a reply updates only `adminReply` and `adminReplyTs` on `/reviews/{reviewId}`. The admin page uses the signed-in Firebase user's ID token; Realtime Database rules enforce admin access.
- Deleting requires confirmation and issues a Firebase `DELETE` to `/reviews/{reviewId}.json`. This permanently removes that record. It does not create a public deletion label, placeholder, or message; the review simply disappears from the public list.
- Public replies appear immediately below their review. Longer replies show a small arrow control to expand or collapse the text.

## 4. Download offer link (AdBlueMedia)
- The advertisement that opens when a visitor taps the final photo download button or the print sheet button now comes from AdBlueMedia.
- Add these two environment variables in Vercel → Project → Settings → Environment Variables, then redeploy:
  - `ADBLUEMEDIA_USER_ID` = your AdBlueMedia user ID
  - `ADBLUEMEDIA_API_KEY` = your AdBlueMedia Offers API key
- The site picks the highest payout offer for the visitor's country and device. When there is no offer (no key, API failure, or no offer for that visitor), it opens this smart link instead: `https://one.hoprly.com/s?p=o0J7HgE7kg6Aucj&s1=SUBID1HERE&s2=SUBID2HERE`.
- The API key stays on the server. It is never sent to the browser.

## 5. Deploy
Vercel deployment remains completely unchanged:
- Framework: Other
- Build Command: (empty)
- Output Directory: `.`
