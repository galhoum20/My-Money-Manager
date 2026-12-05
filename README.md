# My Money Manager (Android)

An offline-first Android salary allocation app. The home screen always combines all active allocations into **one monthly transfer amount**.

## Features
- One monthly transfer total, with salary and spendable balance.
- Bills with configurable payment frequency: monthly, every 3 months, every 6 months, yearly, or a custom number of months.
- Per-bill next due date, existing bill-specific savings balance, payment checklist, and payment history. Marking a bill paid advances its next due date by its frequency.
- Monthly installments with remaining months; they stop contributing when completed.
- Monthly and yearly emergency-fund contributions.
- Monthly and yearly extra-savings contributions.
- Separate tracked balances for bills, installments, emergency savings, and extra savings.
- Monthly transfer history and JSON backup/restore.
- Local device storage. No bank connection and no automatic bank transfers.

## Bill calculation
For each bill, the app reserves the remaining amount needed for the next payment divided by the number of monthly contributions remaining until its due date. Existing savings assigned to that bill reduce the reserve. For example, a 2,400 SAR payment due every 3 months normally requires 800 SAR per month when no money has yet been saved for it.

## Build an APK with GitHub Actions
1. Create a new GitHub repository.
2. Upload the contents of this folder to the repository (keep the `.github/workflows/build-android.yml` path).
3. Open the repository's **Actions** tab.
4. Select **Build Android APK** and tap **Run workflow** (or push to `main`).
5. When the workflow finishes, open its run and download the **My-Money-Manager-APK** artifact.
6. Extract the downloaded ZIP and install `app-debug.apk` on your Android phone. Android may ask you to allow installation from that source.

## Important notes
- Tap **Record this month's transfer** only after you have actually transferred the money. It updates the tracked fund balances and reduces installment durations by one month.
- When recording a transfer, the app allocates the bill reserve to each bill's own saved balance. Mark a bill paid only after you have paid it; this reduces that bill's saved balance and advances the next due date.
- Data is stored locally on the device. Export a JSON backup regularly, especially before changing phones or uninstalling the app.
- This project source has been updated, but the APK still needs to be built and tested on an Android device.
