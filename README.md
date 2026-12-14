# Monthly Planner Android

Android packaging of [Mashik-Niyojan-Patrak](https://github.com/adityasalavi/Mashik-Niyojan-Patrak), retaining its Marathi screens, saved plans, annual references, editing, and CSV/Word/PDF export.

The Android APK runs inference locally with the quantized **Qwen3 0.6B** model. It does not contain a Gemini key and does not send planning prompts or references to a server. PDF and image references are read locally using PDF text extraction and Marathi/English OCR. Local-model speed and Marathi output quality vary by phone; verify generated lesson titles and learning outcomes against your official school references.

## Get the APK

Each push to `main` and each manual run of **Build Android APK** downloads the model, builds a debug APK, and uploads `monthly-planner-android-apk` as a workflow artifact. Download `app-debug.apk` from the completed workflow run. The APK includes the model, so it is large; model weights are fetched during the build rather than committed to this repository.

The APK is debug-signed for testing and direct sideloading. A Play Store release requires a production signing key and release configuration.

## Build locally

Requirements: Node.js 22+, Java 21, Android SDK, Python 3.12+, and the Android SDK platform/build tools used by the Gradle project.

```sh
npm ci --ignore-scripts
python -m pip install huggingface_hub
npm run build:android
cd android
./gradlew assembleDebug
```

The APK is written to `android/app/build/outputs/apk/debug/app-debug.apk`.

The regular web app remains available with `npm run dev`; that web server continues to use its existing `GEMINI_API_KEY` backend configuration. The Android app uses the on-device model instead.
