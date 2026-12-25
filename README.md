# BingePulse

BingePulse is a TV and movie tracker for watchlists, episode progress, schedules, and community reviews. The live app is [bingepulse.vercel.app](https://bingepulse.vercel.app).

## Features

- Track shows and movies with library statuses and episode check-ins
- Mobile tab bar for Shows, Movies, Discover, Schedule, and Profile
- Diary logging with season/episode pickers and rewatch support
- Private watchlists by default, with an optional public profile
- Cloud sync via Firebase Auth and Firestore
- Optional Trakt OAuth connect when API keys are configured

## Local development

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment

See `.env.example` for required TMDB/Firebase values and optional Trakt, OMDb, Gemini, and YouTube keys.

Trakt connect degrades cleanly when `TRAKT_CLIENT_ID` / `TRAKT_CLIENT_SECRET` are missing.

## Firestore rules

Rules live in `firestore.rules`. Deploy them with the Firebase CLI after changing follows, comment edits, or public-profile fields:

```bash
npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes
```

Vercel deploys the Next.js app only; it does not publish Firestore rules.

## Tests

```bash
npm test
```

## Deploy

Push to `master` on [kiran-bhavani/tv-tracking](https://github.com/kiran-bhavani/tv-tracking). Vercel builds and publishes the production site.
