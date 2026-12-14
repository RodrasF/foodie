---
name: android-emulator-expo-test-win
description: >-
  Run, visually verify, and inspect Expo / React Native apps on a local Windows
  Android emulator using Android SDK tools, ADB, and Expo Go. Use when the user
  asks to test an Expo app on the Android emulator on Windows, verify Android
  navigation bars or safe-area insets (gesture vs 3-button), or capture emulator
  screenshots and UI bounds on Windows.
---

# Testing Expo Apps on Local Android Emulator (Windows)

Use this runbook when testing Foodie (or another Expo app) on a local Android Virtual Device (AVD) on Windows.

## 1. Locate Android SDK and Check Devices

`ANDROID_HOME`, `adb.exe`, and `emulator.exe` may not be in the default shell `PATH`. Reference `%LOCALAPPDATA%\Android\Sdk` explicitly:

```powershell
$sdk = "$env:LOCALAPPDATA\Android\Sdk"
$adb = "$sdk\platform-tools\adb.exe"
$emu = "$sdk\emulator\emulator.exe"

& $adb devices -l
& $emu -list-avds
```

## 2. Boot the Emulator and Wait for Boot Completion

If no emulator is online, launch an AVD as a background daemon (outside the sandbox):

```powershell
& "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -avd <AVD_NAME> -no-audio -no-boot-anim
```

Wait until boot finishes:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb wait-for-device
while ((& $adb shell getprop sys.boot_completed).Trim() -ne "1") { Start-Sleep -Seconds 2 }
```

## 3. Start Metro and Force-Load the Fresh Bundle in Expo Go

Start Expo as a background daemon with `ANDROID_HOME` and `platform-tools` in `PATH`:

```powershell
$env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk"
$env:PATH = "$env:ANDROID_HOME\platform-tools;$env:PATH"
npx expo start --android --port 8081
```

If Expo Go restores a stale snapshot or fails to reach the LAN IP, bind localhost over ADB and relaunch Expo Go directly against `127.0.0.1:8081`. Avoid unquoted `&` query separators in Android's `/system/bin/sh`:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb -s emulator-5554 reverse tcp:8081 tcp:8081
& $adb -s emulator-5554 shell am force-stop host.exp.exponent
& $adb -s emulator-5554 shell am start -a android.intent.action.VIEW -d "exp://127.0.0.1:8081" host.exp.exponent
```

Verify in the Metro log that bundling succeeded (`Android Bundled ...`).

## 4. Capture Binary-Safe Screenshots and UI Bounds

Do not redirect `adb exec-out screencap -p > file.png` in PowerShell (PowerShell redirection can corrupt binary PNGs). Capture on-device and pull instead:

```powershell
$adb = "$env:LOCALAPPDATA\Android\Sdk\platform-tools\adb.exe"
& $adb -s emulator-5554 shell screencap -p /sdcard/screen.png
& $adb -s emulator-5554 pull /sdcard/screen.png "<scratch_dir>\screen.png"
& $adb -s emulator-5554 shell uiautomator dump /sdcard/ui.xml
& $adb -s emulator-5554 pull /sdcard/ui.xml "<scratch_dir>\ui.xml"
```

Always inspect captured PNGs visually with `read_file` and cross-check element bounds (`[left,top][right,bottom]`) in `ui.xml` against `android:id/navigationBarBackground`.

## 5. Toggle Gesture vs. 3-Button Navigation

To verify bottom safe-area insets in both Android navigation modes:

```powershell
# Switch to 3-button navigation
& $adb -s emulator-5554 shell cmd overlay enable com.android.internal.systemui.navbar.threebutton

# Restore gesture navigation
& $adb -s emulator-5554 shell cmd overlay disable com.android.internal.systemui.navbar.threebutton
& $adb -s emulator-5554 shell cmd overlay enable com.android.internal.systemui.navbar.gestural
```

## 6. Clean Up

Remove temporary `/sdcard/` captures, stop the Metro daemon, and shut down the emulator cleanly once finished:

```powershell
& $adb -s emulator-5554 shell rm -f /sdcard/screen.png /sdcard/ui.xml
& $adb -s emulator-5554 emu kill
```
