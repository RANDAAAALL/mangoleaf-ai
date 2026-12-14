# Run the Debug APK on an Android phone

Use this guide to try a code change, test scanning offline or collect diagnostics. Debug uses the **testing** Supabase project. It installs as `com.mangoleaf.ai.debug` and can coexist with the [Production app](RUN_PRODUCTION_APK.md). Each has its own History and backup settings.

## Before you start

- Complete [project setup](../../SETUP.md#install-the-project), including the [Android prerequisites](../../SETUP.md#prerequisites) and [testing settings](../../SETUP.md#configure-environment-variables) in `.env.testing.local`. Use the team's testing project. You do not need Production signing keys.
- Open the repository folder in VS Code. Choose **Terminal > New Terminal** and use **PowerShell**. The repository root contains `package.json` and `android/`.
- Use a phone with Android 8.0 or later and an up-to-date Android System WebView. The phone runs the packaged app. You can leave the website development server off.

## 1. Connect one phone over USB

**Use wired USB debugging.** Both APK installation shortcuts require a physical USB connection. Wireless debugging alone will not work.

1. If **Developer options** is hidden, tap **Build number** seven times and follow any unlock prompt. On Samsung Galaxy phones, look under **Settings > About phone > Software information**. For other phones, see [Android's device setup guide](https://developer.android.com/studio/debug/dev-options).
2. Open **Developer options** and turn on **USB debugging**.
3. Connect one phone directly to the computer with a **USB data cable**. A cable that only charges the phone cannot carry the APK.
4. Unlock the phone and approve **Allow USB debugging?** for your trusted computer. Run the command below. If the prompt appears after the command, approve it and run the command again.
   Find your phone in the list. A ready phone has `device` after its serial number. Emulators may also appear. The installation shortcuts use `adb -d` to select one USB phone. If the phone only charges and never appears, try a known data cable and check [USB troubleshooting](#troubleshooting).

```powershell
bun run android:devices
```

Look for **one USB phone** with status `device`. The list can include emulators. The installation shortcuts select a physical USB phone. Resolve any connection problem [below](#troubleshooting) before continuing.

## 2. Choose one installation method

### Build and install the latest code

**Start here on a fresh clone or after editing code.** Run this from the repository root.

```powershell
bun run android:debug
```

The helper checks the phone and Node.js, prepares the testing web bundle, builds the APK, verifies the packaged files and installs it. The first build may download Gradle dependencies. If a step fails, fix that step and run the same command again.

Keep the phone connected until installation finishes. The helper uses the existing Debug signing key and leaves `ANDROID_USER_HOME` unchanged. If `GRADLE_USER_HOME` is unset, it uses the local cache under `.tools/android-gradle-home/`.

The build includes your current app code. By default it reads the model files and `src/lib/constants.ts` from the latest **local commit**. You do not need to push. For an intentional uncommitted model experiment, use the [working-model procedure](../versions/ANDROID_APK_VERSIONING.md#working-model-debug-build) instead.

### Install an existing Debug APK

Use this only if you already built the exact file you want to test.

```powershell
bun run android:debug:install
```

This installs `android/app/build/outputs/apk/debug/app-debug.apk` as it stands. It skips compilation and package verification. If you edited the app since the build, use the first method.

## 3. Check the app on the phone

Wait for **Debug APK installed. Close and reopen the Debug app to test it.**

1. Open MangoLeaf AI. Look for `-dev` in the APK version and **Diagnostic logs** in **Settings**. If both apps are installed, check these before scanning.
2. Compare the APK and model in the footer and the web bundle in **About** with the [checkout versions](../versions/ANDROID_APK_VERSIONING.md#current-native-identity).
3. Leave backup unset or paused for local testing. Take a new test photo or upload one. Open **History**, reopen the result and confirm it remains available offline. Only fresh Debug results show the class probabilities.
4. For a recorded test, follow the [Android checks](../testing/ANDROID_TESTING.md) and keep the APK hash and matching `packaged-bundle-receipt.json` from the Debug output folder before another build replaces them.

```powershell
Get-FileHash -Algorithm SHA256 -LiteralPath 'android/app/build/outputs/apk/debug/app-debug.apk'
```

## Troubleshooting

| What you see                            | What to do                                                                                                                                    |
| --------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `unauthorized`                          | Unlock the phone, accept the USB debugging prompt and list devices again.                                                                     |
| `offline` or no phone                   | Reconnect with a data cable and check USB debugging. This status describes the USB connection. The phone can be in airplane mode.             |
| More than one USB phone                 | Disconnect the others and list devices again.                                                                                                 |
| ADB missing                             | Install Android SDK Platform-Tools. The Debug helper checks `ANDROID_HOME`, `ANDROID_SDK_ROOT`, `%LOCALAPPDATA%\Android\Sdk` and then `PATH`. |
| Java or SDK error                       | Check [Android prerequisites](../../SETUP.md#prerequisites). Reopen PowerShell after changing environment variables.                          |
| Missing APK or old changes              | Build and install again. If only the model looks old, check which model is committed and whether you opened the Debug app.                    |
| Signature conflict or downgrade refused | Confirm the package, original Debug signing key and version code. Do not uninstall, clear app data or force a downgrade.                      |

If installation succeeds but a scan stalls, use the [Debug diagnostic steps](../../SETUP.md#phone-diagnostics-and-stalled-operations). Keep testing data separate from Production.
