# Orbit

Orbit is a responsive app storefront with an admin-only publishing panel, searchable catalog, app detail views, demo purchase flow, and personal library. The catalog includes a curated set of demo listings; an admin can still upload a custom app package and set its price.

## Admin panel

Verified Firebase users with the `admin` custom claim and the configured admin email can open the **Admin panel**. It provides store metrics, app package publishing, publish/unpublish controls, app removal, and review moderation.

## Sign-in setup

Sign-in supports Firebase Authentication email/password and Google sign-in. To configure it:

1. Copy `.env.example` to `.env.local` and fill in the Firebase web app values from **Firebase Console → Project settings → General → Your apps**.
2. Enable **Email/Password** and **Google** under **Authentication → Sign-in method**. Add the local and deployed hostnames under **Authentication → Settings → Authorized domains**. New email/password accounts must verify their email before using the store.
3. Create or enable the Firebase Storage bucket. For profile images, the following rules allow public reads and restrict uploads to the signed-in user's own folder:

   ```text
   rules_version = '2';
   service firebase.storage {
     match /b/{bucket}/o {
       match /avatars/{userId}/{fileName} {
         allow read: if true;
         allow write: if request.auth != null
           && request.auth.uid == userId
           && request.resource.size < 2 * 1024 * 1024
           && request.resource.contentType.matches('image/.*');
       }
     }
   }
   ```

   These server-side rules complement the 2 MB image validation in the app.
4. Assign `role: "admin"` or `role: "publisher"` as a Firebase custom claim using a trusted Admin SDK environment. Admin access also requires a verified email matching `VITE_ORBIT_ADMIN_EMAIL` (defaults to `sanjaikumarbm@gmail.com`). Never assign privileged claims from client code.
5. Restart the Vite dev server after changing `.env.local`.

The app's authentication session, profile name, and avatar are managed by Firebase. Users whose provider does not supply a name are prompted to complete their profile after signing in. Store listings, uploaded package files, purchases, and reviews currently remain in browser memory and reset on refresh. Role-based UI checks are not server authorization; production publishing and purchasing require server-enforced permissions, persistent data, payment verification, and protected app downloads.

## Run locally

```sh
npm install
npm run dev
```

Create a production build with `npm run build`.

## Deploy to Cloudflare Pages

1. Push this repository to GitHub and create a **Workers & Pages → Create → Pages → Connect to Git** project in Cloudflare.
2. Set the build command to `npm run build` and the build output directory to `dist`. The project is a Vite single-page app; `public/_redirects` keeps client-side routes working on direct visits and refreshes.
3. Add the `VITE_FIREBASE_API_KEY`, `VITE_FIREBASE_AUTH_DOMAIN`, `VITE_FIREBASE_PROJECT_ID`, `VITE_FIREBASE_STORAGE_BUCKET`, `VITE_FIREBASE_MESSAGING_SENDER_ID`, `VITE_FIREBASE_APP_ID`, and `VITE_ORBIT_ADMIN_EMAIL` build environment variables in the Pages project settings. Use the values from `.env.local` / Firebase Console; do not commit `.env.local`. These Firebase web-app settings are client config, not server secrets.
4. In Firebase Console, add the deployed `*.pages.dev` hostname and any custom domain to **Authentication → Settings → Authorized domains**. Enable Google and Email/Password providers, and configure Firebase Storage rules as described above.
5. Trigger a new deployment after changing build environment variables.

## Demo purchase and download flow

Purchases are simulated in the browser so you can preview the purchase-gated experience. Apps stay locked until the demo checkout completes; owned apps then appear in Your library. For apps uploaded during the current session, download returns the uploaded package file.

This is not production payment security. A real store must process payments through a payment provider, verify purchase events on a server, and only then authorize delivery of a real app package from protected storage. Client-side state alone must never be used to authorize paid downloads.
"# orbit1" 
