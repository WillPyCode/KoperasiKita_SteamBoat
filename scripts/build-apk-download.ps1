# Build APK Android dengan API produksi lalu siapkan halaman unduh + QR.
# Jalankan dari root proyek:  powershell -ExecutionPolicy Bypass -File scripts\build-apk-download.ps1
# Opsional: -ApiBaseUrl "http://10.0.2.2:3000" untuk build emulator/lokal.

param(
  [string]$ApiBaseUrl = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$android = Join-Path $root "DemoKoperasiKita"

$env:JAVA_HOME = "C:\Program Files\Android\Android Studio\jbr"
$env:ANDROID_HOME = "C:\Users\asus\AppData\Local\Android\Sdk"
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME

Push-Location $android
try {
  if ($ApiBaseUrl -ne "") {
    & .\gradlew.bat assembleDebug "-PapiBaseUrl=$ApiBaseUrl" --console=plain
  } else {
    & .\gradlew.bat assembleDebug --console=plain
  }
  if ($LASTEXITCODE -ne 0) { throw "Gradle build gagal (exit $LASTEXITCODE)." }
} finally {
  Pop-Location
}

$apkSrc = Join-Path $android "app\build\outputs\apk\debug\app-debug.apk"
$downloadDir = Join-Path $root "frontend-web\public\download"
New-Item -ItemType Directory -Force -Path $downloadDir | Out-Null
Copy-Item $apkSrc (Join-Path $downloadDir "koperasikita.apk") -Force

Push-Location $root
try {
  node scripts\generate-apk-qr.js
  npm.cmd run build
} finally {
  Pop-Location
}

Write-Host "Selesai: frontend-web/public/download/koperasikita.apk + qr-apk.png" -ForegroundColor Green
