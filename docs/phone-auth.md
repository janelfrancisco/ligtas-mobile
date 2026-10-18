# Resident phone registration and login

Residents choose Email registration or Phone registration. Phone registration requires a full name, selected barangay and Philippine mobile number. An SMS code verifies the number before a RESIDENT profile is saved. Phone accounts sign in with SMS and do not use a password. Existing email/legacy mobile-password login remains available. Matching a contact number never merges an email account automatically.

## Required activation

- Enable Firebase Authentication > Phone and allow SMS delivery to the Philippines (PH). Live verification SMS requires the Blaze plan and a billing account; enabling it is an owner decision. No billing or SMS provider changes were made by this implementation.
- The Firebase Android app package is com.anonymous.ligtasmobile. Download its google-services.json to the repository root or provide GOOGLE_SERVICES_JSON as an EAS file environment variable. Keep the administrator service-account key out of the mobile application.
- Register the SHA-1 and SHA-256 fingerprints for the actual signing key used by the installed build. Local debug, EAS development/preview, and Play signing keys can differ.
- Deploy firestore.rules after running npm run test:rules. The new resident-create branch requires the exact phone_number claim issued by Firebase; a contact number alone cannot authorize profile creation.
- Create and install a new Android development or preview APK. Native Firebase SMS verification cannot run in Expo Go. Email continues working there. A JavaScript export alone is not an APK.
- iOS requires its own Firebase app, bundle identifier, GoogleService-Info.plist and platform phone-auth configuration before building.

## Build and test

Use npm ci, then npx eas-cli build --platform android --profile preview after native Firebase and signing configuration is ready. The development profile uses expo-dev-client. Existing generated android/ios folders must be updated through Expo prebuild in a clean checkout; do not delete hand-edited native folders blindly.

For a no-SMS test, configure fictional numbers in the Firebase console and use their configured test codes in an installed build. Do not disable app verification in production.

Test valid registration, wrong code, expired code, resend delay, changed number, repeated login, interrupted profile creation, and email-login regression. A phone profile must not be saved before Firebase verifies the number. Existing names, roles, barangays and household membership must survive repeated SMS login. Test on a real device with Play Integrity/reCAPTCHA enabled before calling live SMS production-ready.
