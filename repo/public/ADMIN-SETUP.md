# Passport Room - admin panel setup

The admin panel is a private static page at `/admin`. It is marked `noindex, nofollow` in
`vercel.json` and is not linked from public pages.

## Firebase setup

1. Firebase project `passport-48389` -> Authentication -> Sign-in method: keep **Email/Password**
   enabled for admins and **Anonymous** enabled for the optional visitor feature.
2. Authentication -> Users: confirm the admin account exists.
3. Realtime Database -> Data: set `admins/<ADMIN_UID> = true`.
4. Realtime Database -> Rules: if the live rules match this project's structure, paste
   `database.rules.json` and publish. Review the file before publishing; never make the database
   publicly writable.

## What the panel shows

- **Historical customers**: read-only customer records.
- **Referrals**: read-only "where did you hear about us" records.
- **Legacy reviews**: old review records kept for moderation only. Public review pages, forms and
  widgets were removed in December 2026. Admins can still delete legacy records or manage an
  existing reply. No new public reviews are collected.
- Totals for customers, visitors, photos and legacy reviews.

The old public `/stats` page and rewards screens were removed. A "Sync public stats" control may
remain in the admin script for the old data path, but there is no public stats page to update.
Public URLs such as `/reviews`, `/stats`, `/rewards` and `/founder` redirect in `vercel.json`.

## Deploy

- Framework: Other
- Build command: empty
- Output directory: `.` inside the deployed `public` folder.
