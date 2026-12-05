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
