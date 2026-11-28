<div align="center">
<img width="1200" height="475" alt="GHBanner" src="https://ai.google.dev/static/site-assets/images/share-ais-513315318.png" />
</div>

# Run and deploy your AI Studio app

This contains everything you need to run your app locally.

View your app in AI Studio: https://ai.studio/apps/58b902da-daf7-44f6-a501-e3838d806d14

## Run Locally

**Prerequisites:**  [Android Studio](https://developer.android.com/studio)


1. Open Android Studio
2. Select **Open** and choose the directory containing this project
3. Allow Android Studio to fix any incompatibilities as it imports the project.
4. Run the app on an emulator or physical device

No API key is needed: the app has no Gemini/AI calls, so `GEMINI_API_KEY` is not
read anywhere in the source. The shop data syncs to Firestore through the
Firebase project in `app/google-services.json` (sign-in happens in the app).

Before publishing a release build, replace the debug signing config in
`app/build.gradle.kts` with your own keystore (see `PROJECT_AUDIT/BUG_REPORT.md`,
BUG-03). If you have already published your app in AI Studio, please
[request upload key reset](https://support.google.com/googleplay/android-developer/answer/9842756#zippy=%2Crequest-an-upload-key-reset)
in Google Play Console.
