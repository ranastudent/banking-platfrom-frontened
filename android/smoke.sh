#!/bin/bash
# Run inside a booted emulator: install the APK, open it, keep the evidence.
mkdir -p smoke
adb install -r public/downloads/bank-demo.apk > smoke/install.txt 2>&1
adb logcat -c
adb shell monkey -p com.reduanul.bankdemo -c android.intent.category.LAUNCHER 1 > smoke/launch.txt 2>&1
sleep 45
adb logcat -d -b crash > smoke/crash.txt
adb logcat -d | grep -iE "bankdemo|androidbrowserhelper|AndroidRuntime|TWALauncher|OriginVerifier|digital_asset" > smoke/log.txt
adb shell dumpsys activity activities | grep -E "ResumedActivity|bankdemo" > smoke/top.txt
adb shell pm list packages | grep -i chrome > smoke/browsers.txt
adb exec-out screencap -p > smoke/screen.png
