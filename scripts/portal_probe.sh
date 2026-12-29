#!/usr/bin/env bash
# Read-only ADB diagnostics for Meta Portal 2 / Android devices.
# Does NOT root, flash, modify PortalHub, or uninstall Immortal Launcher.
set -euo pipefail

echo "=== ADB Devices ==="
adb devices -l

echo "=== Device Model & SDK ==="
adb shell getprop ro.product.model
adb shell getprop ro.build.version.release
adb shell getprop ro.build.version.sdk
adb shell getprop ro.product.cpu.abi

echo "=== Display & Memory ==="
adb shell wm size
adb shell wm density
adb shell cat /proc/meminfo | head -n 5

echo "=== WebView Package ==="
adb shell dumpsys webviewupdate | head -n 20
