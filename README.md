# My Money Manager – Android

A bilingual (English/Arabic) salary, bills and savings planner. The dashboard always shows one combined monthly transfer amount.

## Included in this revision
- Wallet-style app header icon (replacing the old Bitcoin symbol).
- English / Arabic language switch with RTL layout.
- Bills overview on the first screen: number of bills, each bill name and its monthly reserve, with show/hide and Add Bill controls.
- Bill categories and icons, individual Save Bill button, payment checklist and payment history.
- Bills with monthly, 3-month, 6-month, yearly or custom payment frequencies.
- Changing a bill's frequency automatically sets its next due date from today's date using the selected interval; the date can still be edited manually.
- Correct monthly reserve calculation: (amount due minus money already saved) divided by the remaining contribution months in that payment cycle. Example: 19,000 SAR due every 3 months with 4,750 SAR already saved requires 4,750 SAR per month.
- Each recorded monthly transfer advances that bill's contribution cycle, keeping the planned monthly amount consistent through the cycle. Marking the bill paid resets the contribution cycle and advances the due date by its frequency.
- Monthly installments, emergency savings, extra savings and one combined transfer total.
- WhatsApp share of the monthly plan and all bill reserves.
- Google Drive backup through Android's share sheet when supported; otherwise downloads a JSON backup for manual upload. This is a manual backup, not automatic cloud sync.
- Local data storage and JSON backup/restore.

## Build APK with GitHub Actions
1. Upload the contents of this folder to the repository root, keeping `.github/workflows/build-android.yml`.
2. Open the repository's Actions tab.
3. Run **Build Android APK** or push a commit to `main`.
4. Download the `My-Money-Manager-APK` artifact from the successful run.
5. Extract it and install `app-debug.apk` on your Android phone.

## Notes
- Google Drive automatic background sync is not enabled. Direct sync requires a Google Cloud OAuth client ID and consent-screen configuration.
- WhatsApp sharing opens WhatsApp with a prefilled message; the user chooses the recipient and sends it.
- The app does not connect to a bank or execute transfers.
- Data is stored locally on the device. Export a backup regularly.


## Monthly transfer notification

The Android app can schedule a recurring local notification for the first day of each month (default 9:00 AM, phone local time). It includes the current combined monthly transfer amount. On Android 13+, the app requests notification permission. The reminder amount is refreshed whenever the app's saved financial data changes; if the user changes their plan while the app is closed, the notification will show the most recently saved amount from the last time the app was open.


## V4 Google Drive two-way sync setup

V4 adds Google Drive synchronization using the Drive API `appDataFolder` scope. The app requests only `https://www.googleapis.com/auth/drive.appdata`; its sync file is hidden from the normal Drive file list and is accessible only to this app.

### Required Google Cloud setup (before sync can connect)

1. In Google Cloud Console, create/select a project and enable **Google Drive API**.
2. Configure the OAuth consent screen / Google Auth Platform. Add your own Google account as a test user while the app is in testing mode.
3. Create a **Web application OAuth client ID**. Enter that public client ID in the app's Google Drive section. Do not put a client secret in the app or repository.
4. Create an **Android OAuth client** for package `com.mymoneymanager.personal` and the SHA-1 fingerprint of the certificate used to sign the APK. The Android client must match the actual APK signing certificate.
5. Rebuild the APK after changing OAuth configuration.

### Sync behavior and limits

- Local data remains available offline in local storage.
- When connected, the app uploads after edits (debounced), downloads when opened/resumed, and offers **Sync now**.
- If both this device and Drive changed after the previous sync, the app asks which copy to keep.
- Access tokens are held in memory, not written into the app's financial-data JSON.
- This is foreground synchronization: it runs while the app is open/resumed and online. It does **not** guarantee background synchronization while Android has fully closed the app.
- The sync file is stored in Google's hidden `appDataFolder`. Google notes that this folder is app-specific and is removed if the app is uninstalled from the user's Drive; keep an additional exported backup for safety.

### Important compatibility note

This V4 source keeps the existing Capacitor 6 project and uses the Capacitor 6 Google Auth community plugin to avoid a major Capacitor upgrade in the same change. That plugin's upstream repository is archived/virtually archived. For a public production release, migrate to a maintained Credential Manager-based authentication plugin and complete Google's OAuth app verification as applicable.


### Stable debug signing key for OAuth testing

The private repository includes `android-debug.keystore` solely so repeated GitHub Actions debug builds use the same certificate fingerprint for Google OAuth testing. Keep this repository private and do not reuse this debug key for a production/Play Store release. The workflow prints the SHA-1/SHA-256 fingerprint before building. Use that SHA-1 when creating the Android OAuth client. If the keystore is lost or replaced, the Android OAuth client fingerprint must be updated.

The Android OAuth client ID and Web OAuth client ID are configured in `capacitor.config.json` under `plugins.GoogleAuth`. The Web OAuth Client ID can also be entered in the app's Drive settings. Replace the two placeholder IDs with the actual IDs from the same Google Cloud project before expecting sign-in to work.
