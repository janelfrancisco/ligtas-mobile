# Local Android release on Windows

Build 8 used Expo 57, React Native 0.86, JDK 21 and Android SDK 36. Install the locked dependencies with `npm ci`. If the Android project is absent, generate it with `npx expo prebuild --platform android`. Keep an existing native project or back it up before generating a replacement.

## Native configuration

1. Keep the Firebase config for `ligtas-d7a4c` in the ignored root `google-services.json`. The Expo config uses that file or the path in `GOOGLE_SERVICES_JSON`. The generated project must copy it to `android/app/google-services.json`. Verify the root Gradle buildscript declares `classpath('com.google.gms:google-services:4.4.4')` and the app applies `com.google.gms.google-services` once. The ignored Android folder may be built directly without running Expo prebuild, so the app-level plugin line must already be present; the root classpath alone is not enough. If regenerating this folder, preserve its local signing configuration and other native changes.
2. If the generated app Gradle script points Hermes at the old React Native SDK path, replace the `hermesCommand` assignment in the app's `react` block with:

   ```groovy
   def hermesPackage = providers.exec {
       workingDir rootDir
       commandLine "node", "--print", "require.resolve('hermes-compiler/package.json')"
   }.standardOutput.asText.get().trim()
   def compiler = new File(new File(hermesPackage).parentFile, "hermesc/win64-bin/hermesc.exe")
   if (!compiler.isFile()) throw new GradleException("Installed Hermes compiler is missing")
   hermesCommand = compiler.absolutePath
   ```

3. If `MainApplication.kt` still imports `ReactNativeHostWrapper`, use the `MainApplication.kt` template from the installed `node_modules/expo/template.tgz` for this Expo version. Keep the package `com.anonymous.ligtasmobile` and any app-specific native changes. The Expo 57 template uses `ExpoReactHostFactory.getDefaultReactHost(context = applicationContext, packageList = PackageList(this).packages)` and retains Expo lifecycle dispatch.
4. Use the original EAS Android keystore and its existing local `credentials.json`. In `android/app/build.gradle`, load the root file with `new groovy.json.JsonSlurper().parse(file("../../credentials.json")).android.keystore`. Populate the release signing config from its `keystorePath`, `keystorePassword`, `keyAlias` and `keyPassword` fields, resolving a relative keystore path against the credential file's directory. Point the release build type at `signingConfigs.release`. Fail if the release credentials are absent. Keep the credential file, keystore, Firebase config, generated Android directory and APKs out of commits.

## Build and verify

Set `JAVA_HOME` and `ANDROID_HOME` to the installed toolchain. Keep the package and version code in sync with `app.json`. Use a higher version code for a future distributed update.

```powershell
$env:NODE_ENV = 'production'
$env:EXPO_PUBLIC_API_URL = 'https://ligtas-backend-1gvt.onrender.com'
Set-Location android
.\gradlew.bat --console=plain :app:createBundleReleaseJsAndAssets --rerun :app:assembleRelease
```

The APK is written to `android/app/build/outputs/apk/release/app-release.apk` relative to the repository root. Check its package and version using `aapt dump badging` and compare the signer digest from `apksigner verify --print-certs` with an original EAS APK. Confirm `google_app_id` and `gcm_defaultSenderId` exist in the release resource table alongside the production API URL; this catches a missing app-level Google Services plugin even when `google-services.json` is present. Smoke test the update on an Android device before distribution.
