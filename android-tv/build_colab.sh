#!/usr/bin/env bash
set -euo pipefail

# Skrip build APK SZ Keliling Bali (Android TV) untuk Google Colab (tanpa PC!)
# Cache SDK & Gradle disimpan di /content/drive/MyDrive/sz-tv-cache bila Drive terpasang.

ROOT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ -d "/content/drive/MyDrive" ]; then
  CACHE_DIR="/content/drive/MyDrive/sz-tv-cache"
else
  CACHE_DIR="/tmp/sz-tv-cache"
fi
mkdir -p "$CACHE_DIR"

echo "=== [1/4] Menyiapkan Java 17 ==="
if ! command -v java >/dev/null 2>&1 || ! java -version 2>&1 | grep -q '17\.'; then
  apt-get update -qq
  apt-get install -y -qq openjdk-17-jdk unzip wget >/dev/null
fi
export JAVA_HOME="$(dirname "$(dirname "$(readlink -f "$(which javac)")")")"
export PATH="$JAVA_HOME/bin:$PATH"

echo "=== [2/4] Menyiapkan Android SDK 34 ==="
export ANDROID_SDK_ROOT="$CACHE_DIR/android-sdk"
export ANDROID_HOME="$ANDROID_SDK_ROOT"
CMDLINE_DIR="$ANDROID_SDK_ROOT/cmdline-tools/latest"
if [ ! -x "$CMDLINE_DIR/bin/sdkmanager" ]; then
  mkdir -p "$ANDROID_SDK_ROOT/cmdline-tools"
  wget -q -O /tmp/cmdline-tools.zip "https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip"
  unzip -q -o /tmp/cmdline-tools.zip -d /tmp/cmdline-tools-extract
  rm -rf "$CMDLINE_DIR"
  mv /tmp/cmdline-tools-extract/cmdline-tools "$CMDLINE_DIR"
  rm -rf /tmp/cmdline-tools.zip /tmp/cmdline-tools-extract
fi
export PATH="$CMDLINE_DIR/bin:$ANDROID_SDK_ROOT/platform-tools:$PATH"
(yes || true) | sdkmanager --sdk_root="$ANDROID_SDK_ROOT" --licenses >/dev/null
if [ ! -d "$ANDROID_SDK_ROOT/platforms/android-34" ]; then
  sdkmanager --sdk_root="$ANDROID_SDK_ROOT" "platforms;android-34" "build-tools;34.0.0"
fi

echo "=== [3/4] Menyiapkan Gradle 8.7 ==="
GRADLE_BIN="$CACHE_DIR/gradle-8.7/bin/gradle"
if [ ! -x "$GRADLE_BIN" ]; then
  wget -q -O /tmp/gradle.zip "https://services.gradle.org/distributions/gradle-8.7-bin.zip"
  unzip -q -o /tmp/gradle.zip -d "$CACHE_DIR"
  rm -f /tmp/gradle.zip
fi
export GRADLE_USER_HOME="$CACHE_DIR/gradle-home"
mkdir -p "$GRADLE_USER_HOME"

echo "=== [4/4] Mem-build APK Release SZ Keliling Bali (Android TV) ==="
cd "$ROOT_DIR"
"$GRADLE_BIN" assembleRelease --no-daemon

APK_OUT="$ROOT_DIR/app/build/outputs/apk/release/app-release.apk"
echo "=== SELESAI! ==="
ls -lh "$APK_OUT"
if [ -d "/content/drive/MyDrive" ]; then
  cp "$APK_OUT" "/content/drive/MyDrive/SZ-Keliling-Bali-MiTV.apk"
  echo "Salinan tersimpan di Google Drive: MyDrive/SZ-Keliling-Bali-MiTV.apk"
fi
