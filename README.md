# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Layout

This is an npm workspaces monorepo:

- `apps/mobile`: the Expo app (`@scaly/mobile`)
- `apps/server`: the Hono API server (`@scaly/server`). The mobile app
  imports its `AppType` for a typed client (`apps/mobile/src/api/client.ts`),
  and only ever with `import type`.

## Get started

1. Install dependencies from the repo root

   ```bash
   npm install
   ```

2. Start the app and/or the server

   ```bash
   npm run mobile
   npm run server
   ```

`npm test`, `npm run typecheck` and `npm run lint` at the root run across all
workspaces.

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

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

## Notation harness

Use the local browser harness to iterate on VexFlow rendering without the React Native WebView layer.

1. Install deps if needed:

   ```bash
   npm install
   ```

2. Start the harness:

   ```bash
   npm run notation:harness
   ```

3. Open the local Vite URL and switch between Range staff / Practice staff renderers.

Range rendering source lives in `src/notation/range.ts`, practice rendering source lives in `src/notation/practice.ts`, and the harness app lives in `tools/notation-harness`.

## Join the community

Join our community of developers creating universal apps.

- [Expo on GitHub](https://github.com/expo/expo): View our open source platform and contribute.
- [Discord community](https://chat.expo.dev): Chat with Expo users and ask questions.
