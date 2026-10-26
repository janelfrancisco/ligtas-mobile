# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Resolution timestamp update — 26 October 2026

The report review service now preserves earlier verification/review timestamps
when transitioning to Resolved and records a separate `resolvedAt` timestamp.
Repeated decisions do not reset response times. Pending or rejected reports must
be verified before resolution. Returning to Pending clears obsolete timing
values. Existing incomplete history is not assigned invented dates. There are
no changes to mobile screens or native dependencies.

The paired website adds **Mark Resolved** in Reports Management. Web resolution
uses the authenticated backend and works with the website/backend update.
For direct mobile Firestore resolution writes, apply the mobile source update
and deploy the included rules to the same project with an authorized account:

```powershell
cd F:\Ligtas\ligtas-mobile
npx firebase deploy --only firestore:rules --project ligtas-d7a4c
```

Rules continue to enforce the official's barangay scope and atomic road-report
mirrors. Resolution must use the server request timestamp and cannot overwrite
previous verification/review timestamps. Ordinary legacy verification/rejection
writes without a resolution field remain compatible. This task tested the rules
locally and did not deploy them to your live project.

Validation: 59 service tests, TypeScript checking and 15 Firestore emulator tests
pass. Emulator checks used `demo-ligtas-tests` and Java 21. Service tests were run
as `node --import tsx --test tests/*.test.ts` in this environment to avoid a local
CLI IPC restriction; the normal npm test command is unchanged.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## Project notes

- [Emergency module note](docs/emergency-module-note.md)

## Get a fresh project

When you're ready, run:

```bash
npm run reset-project
```

This command will move the starter code to the **app-example** directory and create a blank **app** directory where you can start developing.

## Learn more

To learn more about developing your project with Expo, look at the following resources:

- [Expo documentation](https://docs.expo.dev/): Learn fundamentals, or go into advanced topics with our [guides](https://docs.expo.dev/guides).
- [Learn Expo tutorial](https://docs.expo.dev/tutorial/introduction/): Follow a step-by-step tutorial where you'll create a project that runs on Android, iOS, and the web.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
