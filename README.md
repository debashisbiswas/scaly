# Scaly

A practice app for scales and other exercises, built with Expo, plus a small
API server for accounts and sync.

## Layout

This is an npm workspaces monorepo:

- `apps/mobile`: the Expo app (`@scaly/mobile`). Routes live in `src/app`
  (expo-router); local data is SQLite through Drizzle (`src/db`).
- `apps/server`: the Hono API server (`@scaly/server`), with Postgres through
  Drizzle and better-auth for Sign in with Apple. The app imports its
  `AppType` for a typed client (`apps/mobile/src/api/client.ts`), and only
  ever with `import type`, so server code stays out of the app bundle.

## Setup

1. Install dependencies from the repo root:

   ```bash
   npm install
   ```

2. Start a local Postgres (Docker, on port 5433) and set up the server:

   ```bash
   npm run db:up
   cp apps/server/.env.example apps/server/.env   # then set BETTER_AUTH_SECRET
   npm run db:migrate -w @scaly/server
   ```

3. Start the server and the app:

   ```bash
   npm run server
   npm run mobile
   ```

The app uses native modules (Sign in with Apple, `@expo/ui`, Liquid Glass),
so it needs a [development build](https://docs.expo.dev/develop/development-builds/introduction/)
rather than Expo Go: `npm run ios -w @scaly/mobile` builds and installs one.

In development the app talks to the server on port 3000 of whichever host it
reached Metro on, so simulators and devices on the same network work without
configuration. Set `EXPO_PUBLIC_API_URL` to point it elsewhere. Release builds
use `https://scaly-api.fly.dev`.

`nix develop` gives a shell with `flyctl`; everything else comes from npm.

## Everyday commands

From the repo root, across all workspaces:

```bash
npm test
npm run typecheck
npm run lint
npm run format
```

The server's database tests are skipped unless `DATABASE_URL` is set, e.g.
run them from `apps/server` with its `.env` loaded.

## Database migrations

Both apps use Drizzle. After changing a `src/db/schema.ts`, generate a
migration in that app:

```bash
npm run db:generate -w @scaly/mobile   # or -w @scaly/server
```

- The app applies its migrations on launch (`drizzle/migrations.js`).
- The server's are applied by `npm run db:migrate -w @scaly/server` locally,
  and automatically on deploy (Fly's `release_command`); a failed migration
  cancels the deploy.

Migrations that have shipped (to TestFlight or production) must not be edited;
add a new one instead.

## Deploying

```bash
npm run deploy:server   # Fly; runs server migrations first
npm run testflight -w @scaly/mobile
```

Deploy the server before shipping an app build that depends on new server
routes or tables.

## Sync

Everything is saved on the device first and synced in the background once
signed in: on launch and sign-in, when the app returns to the foreground,
a few seconds after a local change, and every 30 seconds while the app is in
the foreground and online. The home screen's ⋯ menu shows when it last synced.

- **Practice ratings** are an append-only log. Syncing is a union: the device
  pushes ratings the server lacks and pulls new ones by a server-assigned
  sequence cursor.
- **Flows** sync whole: the most recently updated version wins. Deleting a
  flow leaves a tombstone so the deletion reaches other devices, and order is
  a fractional index per flow, so moving a flow only changes that flow.
- Data made while signed out belongs to the first account that signs in on
  that device.

## Notation

Staffs render inside WebViews. Practice exercises are generated as MusicXML
and drawn with OpenSheetMusicDisplay (`src/core/music`), from a vendored copy
that `npm run vendor:osmd -w @scaly/mobile` refreshes. The range picker and
slur pattern staffs use VexFlow, loaded from a CDN (`src/notation`).
