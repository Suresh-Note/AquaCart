# AquaCart

AquaCart is an Android storefront for water purifiers, parts and service bookings. Customers shop at retail prices. Approved dealers use the same catalog with wholesale pricing and bulk quantities. Both use cash on delivery.

[**Download AquaCart.apk**](https://github.com/Suresh-Note/AquaCart/releases/latest/download/AquaCart.apk) for Android 7 or newer on ARM phones. Tap the downloaded file to install the interview build, then open AquaCart.

[Open the live admin panel](https://aquacart-9ca16.vercel.app). Admin access requires an authorized account. The demo credentials below work only with the local Firebase emulators.

**Recording an APK purchase?** Open the live admin panel and choose **Orders**. Search by the full order ID from the phone. Click a row to compare the full ID, items, amount and status. The panel opened by `Start-AquaCart.bat` uses separate local test data.

The Expo app and Next.js dashboard share Firebase Authentication and Firestore. The server checks buyer permissions, calculates order totals and manages order updates. The standalone APK connects to the deployed API without Expo Go or a development server.

## Android updates

If you have 0.2.0 or earlier, install the latest APK over your existing copy once. Open the app and allow notifications. Beginning with 0.2.1, AquaCart checks GitHub on launch and resume (up to once per 15 minutes) and schedules a background check every six hours. Android may delay checks for battery or network reasons. Each phone displays one local alert per new release. These alerts work independently of order messages and login.

Tap the alert or use **Check for updates** on the sign-in screen or under **Account**. Choose **Update** to download. If Android asks for permission, allow AquaCart to install apps from this source and return to AquaCart. Confirm **Update** in the Android installer. You can turn the permission off afterwards. Declining alerts leaves manual checks available.

For maintainers, increase both `expo.version` and `android.versionCode` in `mobile-app/app.json`. Build with the same signing certificate, then publish a stable GitHub release tagged `vX.Y.Z` with the signed asset named `AquaCart.apk` and mark it latest. The installer verifies GitHub's SHA-256 digest, package name, version and signer. This sideloaded interview build uses a test signing certificate. Keep signing material out of Git.

## Explore the app

- Search the catalog from **Home**, swipe the featured products or open **Categories**. Sort by price or name. Tap a heart to save a product to the wishlist for this account on this phone.
- Open a product to zoom in, choose the quantity and add it to **Cart**. Tap **Add address** to enter a delivery address, pick a map pin and continue to the cart. Review the amount before placing a cash-on-delivery order.
- Use the box icon or **Account** to open **My orders**. Customers can also open **Service** to request a visit or check a booking.
- To apply for wholesale access, choose **Dealer → Create a new account**, use a separate email and submit the business name. In the admin panel, open **Dealers** and review the application. A customer email on the Dealer tab prompts the user to switch accounts or continue as a customer.
- In version 0.2.2, an approved dealer sees their business name, order count and cart value on **Wholesale**. Tap **+5** or **+10** to add units without leaving the list, or **Choose quantity** for an exact amount. Tap the cart to review the wholesale subtotal before checkout.
- Switch between light and dark mode in the header. The app respects the device's reduced-motion preference for its custom transitions.

## Configuration for a fresh checkout

The local demo uses the Firebase emulators. For a connected build, create a file named `.env` in the repository root. The blank entries below are placeholders. Keep real credentials outside Git.

```dotenv
EXPO_PUBLIC_API_URL=https://aquacart-9ca16.vercel.app
GOOGLE_APPLICATION_CREDENTIALS=
FIREBASE_SERVICE_ACCOUNT_JSON=
EMAILJS_SERVICE_ID=
EMAILJS_TEMPLATE_ID=
EMAILJS_PUBLIC_KEY=
EMAILJS_PRIVATE_KEY=
TEXTBEE_DEVICE_ID=
TEXTBEE_API_KEY=
```

The Android build needs the HTTPS origin and its Firebase client configuration. Only the Next.js server needs the provider keys and Firebase Admin credentials. Use a service account file path locally or a private JSON environment variable on the server. The local demo credentials have no access to the live project.

## Run the local demo on Windows

Use Node.js 22.13+ or 24 LTS, Android Studio with JDK 21 and Android SDK Platform-Tools. The first launch downloads missing packages and emulator files. Choose one launcher from the AquaCart folder.

| Device | Launcher | Preparation |
| --- | --- | --- |
| Android phone | **Open-AquaCart-on-Phone.bat** | Install [Expo Go for SDK 54](https://expo.dev/go?sdkVersion=54). Connect one unlocked phone by USB, enable USB debugging and allow this PC. The launcher opens the app without a QR code. |
| Android virtual device | **Start-AquaCart.bat** | Create a virtual device in Android Studio. The launcher prefers `AquaCart_API_34` and uses software graphics. |

Keep the original launcher open. Double-click **Start-AquaCart.bat** again to reopen the dashboard and Expo Go using the running demo. If Android is still booting, let the first launch finish. Press Enter in the original launcher to save data in `.firebase/local-demo` and stop the servers.

Sign into the [local dashboard](http://127.0.0.1:3000) with **admin@aquacart.test** and **AquaCartLocal123!**. This account only works with the local Firebase emulators. Register a separate customer on Android. Both clients use **demo-aquacart**.

### Cash on delivery

1. Create a customer account and finish the profile. Open KENT Pearl, add two purifiers, enter a delivery address and choose a pin. Map tiles require internet.
2. Tap **Review order** and check the total. **Go back** leaves the cart editable. **Place order** creates a processing order with cash due on delivery. There is no card payment.
3. Compare the same `AC-` ID in **My orders** and the admin dashboard. If the connection fails after submitting, open Orders first. **Retry same order** reuses the stored checkout ID.
4. As admin, mark the order packed and shipped. Select **Confirm cash and delivery** after collecting cash. The app displays **Cash collected · Delivered**. Open **Notifications** for the push, email and SMS previews at each stage.
5. Try dealer approval, referral redemption and service scheduling as described below. Local demo data stays on this PC. Metro, Next.js, Firestore and Auth use ports 8081, 3000, 8080 and 9099.

### Phone access without scanning a code

**During development**, double-click `Open-AquaCart-on-Phone.bat` with USB debugging enabled. If Expo Go shows its welcome screen, choose **Enter URL manually** and use `exp://127.0.0.1:8081` only while the launcher is running with USB forwarding. Stop and restart the launcher after updating source, configuration or rules. Use the matching Expo Go version in the table above.

**For the standalone interview APK**, deploy the admin panel and its API first. Configure the Firebase Admin and notification credentials on the server. Publish the matching rules and verify the live admin account. Then follow these steps.

1. Register Android package `in.aquacart.shopping` in the same Firebase project. Put the matching Android client file in `mobile-app/google-services.json` on the build PC.
2. Set `EXPO_PUBLIC_API_URL` in the project root `.env` to the public HTTPS origin of your admin panel, without `/api` or a login path. This public URL is bundled in the app. Keep provider keys and service-account files on the server.
3. Install Android SDK platform 36, Build-Tools 36, NDK 27.1.12297006 and CMake 3.22.1 using Android Studio. Run **Build-AquaCart-APK.bat** on the PC. It refreshes the photos, prepares the native app, assembles the release variant, checks the APK signature and verifies the embedded JavaScript bundle. The first Gradle build needs internet.
4. Install the resulting `AquaCart.apk` on Android. Open AquaCart from its icon with the PC disconnected. The app saves the Firebase sign-in session. Account operations, current prices, order sync, map tiles and service bookings require an internet connection. Confirm receipt of push, email and SMS on your own test accounts.
5. Use this APK for interview testing only. The generated Expo project uses its default test signing configuration. Configure your own persistent release signing key before Play Store distribution. Rebuild after changing the API origin or app code.

### Automated checks

Stop both launchers first. Run these commands in PowerShell from the project root. Skip the install step if dependencies are already present. If npm reports a locked Next.js SWC file, stop the running AquaCart admin server before reinstalling.

```powershell
.\project-env.ps1 -Install
. .\project-env.ps1
npm.cmd --prefix mobile-app run typecheck
npm.cmd --prefix mobile-app run bundle
npm.cmd --prefix admin-panel run typecheck
npm.cmd --prefix admin-panel run build
npm.cmd --prefix firebase test
npm.cmd --prefix firebase run test:http
```

The HTTP test starts a temporary Next.js server, checks all catalog image URLs, places retail and wholesale orders, schedules service, exercises referrals and checks notifications through cash collection. The test databases are separate from saved demo data. The Expo export checks JavaScript bundling. FCM requires a native Android build.

## Parts 1–7 · Shopping, service bookings and order updates

AquaCart uses Firebase email/password authentication and Cloud Firestore in the project `mobile-app-9ca16`. The Android app and Next.js admin panel use the same Firebase project. Its configuration is public client metadata. Authorization is enforced by [Firestore rules](firebase/firestore.rules).

Customers can create an account, finish their profile, edit their name and browse the retail catalog. Dealers enter a business name and wait for a decision. The app watches the account document and opens the wholesale catalog when an administrator approves the application. If registration is interrupted, signing in again resumes the unfinished profile.

See [requirements.txt](requirements.txt) for the tools and dependencies.

### Windows project environment

In PowerShell at the project root, run `.\project-env.ps1 -Install` to restore the three locked npm dependency trees. In each new terminal, run `. .\project-env.ps1` (including the leading dot and space) to make Java, Android platform tools, the emulator, and the project's Firebase CLI available for that session. The script uses Android Studio's bundled JDK and the per-user Android SDK by default. Set `JAVA_HOME` or `ANDROID_HOME` before running it if your installations are elsewhere.

### Native phone rehearsal with Firebase and live notifications

Use this mode only when ready for a real Firebase session and delivery to your own test contacts. The Next.js server runs on your PC. The USB connection forwards its port to the phone.

1. Configure the root `.env`. Next.js reads server settings from this file on startup. Existing shell and Next.js settings take precedence. Keep private keys outside the mobile app and out of source control. Use either `GOOGLE_APPLICATION_CREDENTIALS` pointing to a private service-account JSON file outside the source tree, or `FIREBASE_SERVICE_ACCOUNT_JSON` containing the JSON. Relative credential paths resolve from the AquaCart root.
2. Use project `mobile-app-9ca16`, the rules and first admin described below, and the Android client file `mobile-app/google-services.json`. Complete the notification settings under Part 7. Use a clean terminal without emulator overrides and stop other AquaCart servers.
3. Run `node check-setup.mjs` to identify missing settings without contacting providers or printing keys. This checks the configuration only. Then connect a USB debugging phone and run `.\project-env.ps1 -PhoneTest`. Select that phone if Expo prompts. The command starts Next.js and builds the native Android app locally.
4. Open **Account** and **Order alerts**, register the phone and save the SMS number. Use an accessible customer email. Place a cash-on-delivery order and verify actual delivery on each channel before recording. Never record private credentials or share `.env`, Firebase exports or service account files.

### App polish and referral demo

- Turn on **Dark mode** in the app header. Reopen the app to check that the preference persists on the device. Buttons and product details animate unless the device requests reduced motion.
- Open a product with a photo and tap **Zoom**. Double-tap, pinch or use the zoom buttons to magnify the image up to 4×. Drag to inspect a detail and use **Reset** to restore the full view.
- Sign in and open **Account → Invite friends**. Select **Share my code** to open the Android share sheet. On a second account enter that ten-character code and tap **Use invite code**. Return to the first account and tap **Refresh** to see the count increase.

Referrals need the current admin server with the authenticated POST route at */api/referrals*. Rebuild the server if running a previously built version. The server stores referral accounts and code lookups in Firestore and credits the inviter once per redeeming account. Self-referrals and direct reciprocal invites are rejected. The count is informational and does not affect order totals. Run **npm test** in the **firebase** folder with Java available to exercise the emulator tests.

### Admin dashboard

For manual development outside the local launcher, start the admin server in a second terminal. The manual defaults use the configured Firebase project.

```sh
cd admin-panel
npm ci
npm run dev
```

Open [the local dashboard](http://localhost:3000). Sign in with an authorized Firebase account to see cash-on-delivery orders appear automatically and review dealer applications. The service desk receives customer bookings and can schedule and complete them. Use `npm run build` to check a production build.

### First administrator

Create the intended account through AquaCart with an email and password you control. The Firebase project owner can find its UID under **Authentication > Users**. In the Firebase console, create `admins/{UID}` with the Boolean field `enabled` set to `true`. Verify the intended account and UID first. Setting the field to `false` revokes access. App clients cannot create or edit these grants.

### Firebase setup and isolated testing

The default database uses the Mumbai region (`asia-south1`). Enable Email/Password under Authentication. The rules in `firebase/firestore.rules` allow users to read their own profile and edit their name. Dealer status starts pending and only a granted administrator can decide an application. Other collections are closed unless explicitly covered by rules.

From the `firebase` directory, run `npm ci` and `npm test` with Java 21+ on PATH. The tests launch Auth and Firestore emulators against `demo-aquacart`. To run the apps against those emulators, run `npm run emulators` in that directory, set `EXPO_PUBLIC_FIREBASE_EMULATOR_HOST=10.0.2.2` for the Android emulator. Set `NEXT_PUBLIC_FIREBASE_EMULATOR_HOST=127.0.0.1`, `FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099` and `FIRESTORE_EMULATOR_HOST=127.0.0.1:8080` for Next.js. Restart both apps. Leave those variables unset for the live project.

To publish future rules changes from the `firebase` directory, use an authorized Firebase CLI account and run `npx firebase deploy --only firestore:rules --project mobile-app-9ca16 --config ../firebase.json`.

### Checks

#### Part 3 · Place one order

KENT Pearl costs ₹6,499 retail. A shopper confirms the cart, delivery text and map pin. The server authenticates the buyer, validates the pricing tier, recomputes the total and writes the order and its confirmation event in one transaction. An attempt ID scoped to the buyer prevents duplicates. Only a granted admin may advance delivery and confirm cash collection. [Product photo source](https://www.gwsro.com/kent-pearl-water-purifiers.html)

#### Part 4 · Dealer shopping

1. Register through **Dealer** and submit a business name. The app shows **Pending approval**. In the web panel, open **Dealers** and approve or reject the application. The signed-in dealer sees the decision automatically.
2. An approved dealer can open the KENT Pearl listing, enter a quantity from 1 to 50, and tap **Add to cart**. In the cart, tap the quantity between **?** and **+**, enter the new quantity, and tap **Update cart quantity**. The sample wholesale price is ₹5,499 per purifier. Five units total ₹27,495. Customers see the same purifier at ₹6,499 each and can order up to 10.
3. Place a cash-on-delivery order and return to **Dealer order history**. The order uses the original unit price and quantity. The admin's orders table shows the same ID with **Wholesale** pricing. A rejected dealer sees **Application rejected**.

The server reads the buyer's profile for each quote and checks approval again when it creates the order. To override the sample wholesale price, a project operator can set the integer field `unitPricePaise` on `dealerPrices/kent-pearl` in Firestore. Use a positive amount below 649900 paise. A price change before checkout prompts the buyer to review it. Existing orders retain their original prices. Part 3 orders without a pricing tier appear as retail.

The dealer decision API uses the same Firebase Admin configuration as checkout. The emulator suite checks dealer approval and rejection, wholesale bulk pricing, changed prices and private history.

#### Part 5 · Catalog, cart and delivery

The catalog contains 12 purifiers, 12 dispensers, 12 pumps, 12 filters and 12 spares. Search by name or choose a category. Open a product for its photo, description, account-specific unit price and quantity. All INR prices are illustrative. Android bundles the photos to avoid a network request per product. Run `node mobile-app/sync-catalog.mjs` after changing the admin catalog images. Each record includes the source listing for its image. [Catalog data](firebase/seed/products.json)

Add products to the same cart and adjust or remove individual lines. Enter the delivery address, open **Choose location on map**, tap a location and confirm **Use this pin**. The map initially opens in Chennai. Opening or panning it does not select an address. The Android WebView loads Leaflet from the AquaCart backend and street tiles over the internet. Map tiles require connectivity. [OpenStreetMap tile policy](https://operations.osmfoundation.org/policies/tiles/)

Checkout saves each product's quantity and unit price, the total, the written address and the pin in one Firestore order. The buyer can see them in **My orders**. The orders dashboard shows the address and a link to the pin. Earlier incomplete checkouts are visible in the buyer’s history only.

The bundled catalog works with an empty emulator. To populate an already running local Firestore emulator, run the following from the project root after installing the admin dependencies. The seed creates missing public product and private dealer-price records and preserves existing operator prices.

```powershell
$env:FIRESTORE_EMULATOR_HOST = '127.0.0.1:8080'
node firebase/seed/seed-products.mjs demo-aquacart
```

#### Part 6 · Service bookings

Sign in as a customer, open **Service**, and enter the product or model, the issue, a preferred date and the service address. Submission returns an `SB-` reference and displays the request in **My bookings**. Customers can book service even if the purifier was purchased elsewhere.

In the admin panel, open **Service desk** to see incoming requests. **Schedule visit** changes a requested booking to scheduled. **Mark completed** closes a scheduled visit. The customer sees each change through a Firestore listener. Only the customer who submitted the booking and authorized admins can read it.

Run `npm test` from `firebase` to exercise both milestones alongside the account and order tests. The live Firebase project needs the updated rules before the new booking listeners can read data.

#### Part 7 · Fulfillment and order alerts

The buyer first sees **Cash on delivery · Processing**. Status updates are visible to the buyer through a Firestore listener. Cash is recorded only after the admin confirms receipt at delivery.

Order confirmation and each fulfillment change create a notification record in the same Firestore transaction as the order update. Open **Notifications** on an order to see each channel's result. **Retry pending channels** retries pending, failed or unconfigured channels and preserves accepted sends. After an ambiguous provider response or interrupted dispatch, check the provider's activity before using **Resend unconfirmed**. Provider acceptance records the handoff. Verify receipt on the phone or in the inbox for the live demo.

| Channel | Configuration |
| --- | --- |
| Android push | Register Android package `in.aquacart.shopping` in the same Firebase project. Place its Android client configuration at `mobile-app/google-services.json` or set `GOOGLE_SERVICES_JSON` to its file path. Enable the FCM HTTP v1 API and grant the backend service account permission to send. From `mobile-app`, use `npx expo run:android --device` to build and install the native app. Sign in, open **Order alerts**, tap **Enable push on this phone**, and allow notifications. The most recently enabled Android device receives that account's alerts. Expo Go still runs the shopping app. [Expo notifications](https://docs.expo.dev/versions/latest/sdk/notifications/) · [Firebase Cloud Messaging](https://firebase.google.com/docs/cloud-messaging/send/admin-sdk) |
| Email | Connect the sender in EmailJS. In **Account → Security**, choose Server-side or Hybrid API access. Set the service ID, template ID, public key and any required private key in the server environment. Set **To Email** to `{{to_email}}`, **Subject** to `{{subject}}`, and **From Name** to AquaCart. Paste [emailjs-order.html](emailjs-order.html) into the HTML editor or use `{{message}}` for a plain email. The recipient is the buyer's Firebase Auth email. [EmailJS server setup](https://www.emailjs.com/docs/examples/nodejs/) · [Send API](https://www.emailjs.com/docs/rest-api/send/) |
| SMS | Connect a sending Android phone and SIM to textbee, then set `TEXTBEE_API_KEY` and `TEXTBEE_DEVICE_ID` on the backend. Under **Order alerts**, the buyer can save a number including its country code, or clear it to turn texts off. An accepted textbee request records the SMS batch ID. [textbee sending guide](https://textbee.dev/docs/sending-sms/sending-sms) |

For an EmailJS preview, set `order_id` to a sample ID, `order_status` to `packed`, `order_step` to `2`, and `order_progress` to `50`. Add a subject and message. The backend sets these values from the order stage. On Vercel production, it also sets `has_art` and `drop_url` when the production hostname is available. Check that `/aquacart-drop.gif` opens without signing in. Other environments use a CSS droplet. All details remain readable with animation and images disabled.

See the root `.env` for the variable names. Restart the backend after configuring providers and publish the project rules when enabling the live admin notification view. [Firestore rules](firebase/firestore.rules)

For a credential-free run, execute `npm test` in `firebase`. The suite uses Firebase emulators and local receivers for the three provider adapters. It checks live status changes, duplicate and unauthorized updates, shared-device registration, SMS opt-out, a rejected SMS followed by a successful retry, and incomplete provider acknowledgments. The local launchers show **Local preview only**. Manually started emulators without the demo flag show **Needs setup**.

## Prepare a source folder

Run `node prepare-handoff.mjs` in the project root. The script prints the path to a new AquaCart folder inside `.aquacart`. Each run creates a fresh copy. It contains the app, panel, Firebase rules and seed data, tests, images, launchers and lockfiles. The generated `.env` has blank values. The script leaves installed packages, build outputs, logs, Firebase account exports and local credential files behind. Review the folder before sharing it.

## Interview recording checklist

Rehearse on the recording device. Aim for 2 minutes 40 seconds and keep the recording under 3 minutes. Local previews are for practice. The original assignment asks for a test-card transaction. This version deliberately uses cash on delivery and leaves that five-point item out. Show the real cash-on-delivery workflow and actual notification receipts on the deployed panel.

| Time | Show |
| --- | --- |
| 0:00–0:25 | Arrange the phone, admin panel and Firestore side by side. Log in, scroll through the catalog, open a product and demonstrate zoom or dark mode. |
| 0:25–0:45 | Add to cart and select the delivery address on the map. |
| 0:45–1:25 | Confirm a cash-on-delivery order. Show the new processing status and the same order ID on the phone, auto-updating admin panel and Firestore. Keep the sync segment continuous at normal speed and hold each ID for about five seconds. |
| 1:25–1:45 | Show the alerts actually received on the test devices. Identify any channel awaiting configuration. |
| 1:45–2:15 | Approve a dealer, sign in as that dealer and show wholesale pricing, a bulk order and its history. |
| 2:15–2:40 | Show a customer service request in the service desk. Update the booking and show the new status on Android. |

Keep the two source folders separate. Before sharing, verify that the video and project links are viewable without signing in. Use the Round 1 form in the invitation email.
