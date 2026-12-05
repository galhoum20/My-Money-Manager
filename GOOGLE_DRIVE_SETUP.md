# Google Drive two-way sync setup

## Google Cloud
1. Open https://console.cloud.google.com/ and create a project.
2. Enable **Google Drive API**.
3. Configure Google Auth Platform consent screen and add your own Google account as a test user.
4. Create a Web application OAuth client ID. This is a public identifier, not a secret.
5. Create an Android OAuth client with package name `com.mymoneymanager.personal` and the SHA-1 of the APK signing certificate.
6. In the app, enter the Web OAuth Client ID in **Google Drive two-way sync**, then tap **Connect Google Drive**.

## Security
- Do not paste a client secret into the app, GitHub, or this repository.
- The app requests only `https://www.googleapis.com/auth/drive.appdata`.
- Financial data is stored in Google's hidden app-specific folder.
- Keep an additional exported JSON backup.

## Sync behavior
- Upload after local edits (short debounce).
- Download/compare when app opens, resumes, or the user taps Sync now.
- Conflicting simultaneous edits trigger a choice between cloud copy and this device's copy.
- Sync is foreground-only; it is not a guaranteed background job while Android has closed the app.

## Android OAuth certificate
The Android OAuth client must match the SHA-1 of the certificate that signs the installed APK. If the APK is rebuilt with a different signing key, update the Android OAuth client or use a stable signing key for future builds.

## OAuth IDs in the project

Replace these placeholders in `capacitor.config.json` under `plugins.GoogleAuth`:
- `androidClientId`: Android OAuth client ID from Google Cloud.
- `serverClientId`: Web application OAuth client ID from Google Cloud.

The workflow copies the repository's stable debug keystore into the runner and prints its SHA-1. Create the Android OAuth client using package `com.mymoneymanager.personal` and the SHA-1 printed in the GitHub Actions log. The app's Google Drive settings field should contain the same Web OAuth Client ID.

Keep the repository private. The included key is only for debug APK testing and must not be used to sign a production release.
