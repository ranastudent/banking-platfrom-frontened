#!/bin/bash
# Run inside a booted emulator: install the APK, open it, keep the evidence.
mkdir -p smoke
adb install -r public/downloads/bank-demo.apk > smoke/install.txt 2>&1
# Skip Chrome's first-run screens so the site itself can be seen.
adb shell 'echo "_ --disable-fre --no-default-browser-check --no-first-run" > /data/local/tmp/chrome-command-line'
adb shell am set-debug-app --persistent com.android.chrome
adb logcat -c
adb shell monkey -p com.reduanul.bankdemo -c android.intent.category.LAUNCHER 1 > smoke/launch.txt 2>&1
for i in $(seq 1 10); do
  sleep 10
  adb exec-out screencap -p > smoke/t$((i*10)).png
  echo "t=$((i*10)) $(adb shell dumpsys activity activities | grep -m1 topResumedActivity)" >> smoke/timeline.txt
done
adb logcat -d | gzip > smoke/full.log.gz
adb logcat -d -b crash > smoke/crash.txt
adb logcat -d | grep -iE "bankdemo|androidbrowserhelper|AndroidRuntime|TWALauncher|OriginVerifier|digital_asset" > smoke/log.txt
adb shell dumpsys activity activities | grep -E "ResumedActivity|bankdemo" > smoke/top.txt
adb shell pm list packages | grep -i chrome > smoke/browsers.txt
adb exec-out screencap -p > smoke/screen.png
# Open it a second time: the shortcut set-up must not fail on a later start either.
adb shell am force-stop com.reduanul.bankdemo
adb shell monkey -p com.reduanul.bankdemo -c android.intent.category.LAUNCHER 1 >> smoke/launch.txt 2>&1
sleep 20
adb logcat -d -b crash > smoke/crash.txt
adb exec-out screencap -p > smoke/screen2.png
if grep -q "com.reduanul.bankdemo" smoke/crash.txt; then echo "The app crashed"; exit 1; fi
