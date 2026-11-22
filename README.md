# Orbit

Orbit is a responsive app storefront with an admin-only publishing panel, searchable catalog, app detail views, demo purchase flow, and personal library. The catalog starts empty; an admin uploads each package and sets its price.

## Sign-in setup

Sign-in supports Supabase Auth email/password and Google OAuth. To configure it:

1. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from your Supabase project's API settings. The publishable/anon key is intended for browser use; never put a service-role key in the frontend.
2. Enable the Email provider under **Supabase Dashboard → Authentication → Providers** and configure email confirmation to match your account-creation flow. To enable Google sign-in, configure the Google OAuth client in Google Cloud and enter its client ID and secret in the Supabase Google provider settings.
3. Assign trusted `app_metadata.role` values (`admin` or `publisher`) using the Supabase dashboard or a secure server-side admin API. Admin access also requires a confirmed email matching `VITE_ORBIT_ADMIN_EMAIL` (defaults to `sanjaikumarb@gmail.com`). Never assign privileged roles from client-editable user metadata.
4. Create a public Supabase Storage bucket named `avatars`. Configure public reads and allow authenticated users to upload to their own `/<user-id>/...` paths. Profile images are limited to 2 MB in the app.
5. Restart the Vite dev server after changing `.env.local`.

The app's authentication session and profile name are managed by Supabase. Users whose provider does not supply a name are prompted to complete their profile after signing in. Store listings, uploaded package files, purchases, reviews, and role-based actions currently remain in browser memory and reset on refresh; the UI role checks are not server authorization. A production store needs persistent database and object storage, server-enforced admin permissions, Row Level Security policies, payment verification, and protected app downloads.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`.

## Demo purchase and download flow

Purchases are simulated in the browser so you can preview the purchase-gated experience. Apps stay locked until the demo checkout completes; owned apps then appear in Your library. For apps uploaded during the current session, download returns the uploaded package file.

This is not production payment security. A real store must process payments through a payment provider, verify purchase events on a server, and only then authorize delivery of a real app package from protected storage. Client-side state alone must never be used to authorize paid downloads.
"# orbit1" 
