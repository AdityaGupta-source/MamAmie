# MamAmie

A calm, private companion for every stage of motherhood: **planning a pregnancy, pregnancy, postpartum, and life after a pregnancy loss**.

MamAmie keeps a mother's care calendar, trackers, medical reports and questions in one place. The whole app changes with her stage, works without an account, and puts safety first: urgent symptoms are caught on the device before any AI is involved.

- **Website and web app:** https://mamamie.vercel.app (the app is at `/app`)
- **Android app:** built with Expo; shared from the website (download link coming with the first APK)

> MamAmie is a wellness companion, not a medical device. It does not diagnose, prescribe or replace a doctor.

## What's in this repository

| Folder | What it is |
|---|---|
| [`mamamie-mobile/`](mamamie-mobile) | The app: React Native + Expo. One codebase for the Android app and the web app. |
| [`supabase/`](supabase) | The cloud backend: database and security rules, sync, file storage, AI and account deletion. |
| [`website/`](website) | The public website: home page, privacy policy and terms. The web app is built into `website/app`. |
| [`stitch_screens/`](stitch_screens) | The original screen designs from Google Stitch. |
| [`.github/workflows/`](.github/workflows) | Automatic checks that run on every pull request. |

## Documentation

| Read this | For |
|---|---|
| [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md) | What MamAmie does, how it is built, and why each part matters |
| [ROADMAP.md](ROADMAP.md) | What is done, what is next, and the longer-term plan |
| [supabase/README.md](supabase/README.md) | Setting up and deploying the backend |
| [website/README.md](website/README.md) | The website, hosting on Vercel and the Android download |
| [mamamie-mobile/docs/DESIGN.md](mamamie-mobile/docs/DESIGN.md) | The design system every screen follows |
| [mamamie-mobile/AGENTS.md](mamamie-mobile/AGENTS.md) | Rules for working on the app code |

## Run it locally

You need Node.js 22 or newer.

```powershell
cd mamamie-mobile
npm install
copy .env.example .env.local      # add your Supabase URL and publishable key
npx expo start                    # scan the QR code with Expo Go, or press w for the browser
```

Without `.env.local` the app still works fully on the device; only sign-in, sync and cloud AI are off.

| Command (in `mamamie-mobile`) | What it does |
|---|---|
| `npm test` | Unit tests (safety screening, dates, cycle, care calendar, sync, stages) |
| `npm run lint` | Lint |
| `npm run build:web` | Builds the web app into `../website/app` |

To preview the website with the web app, build it, then serve the `website` folder:

```powershell
npm --prefix mamamie-mobile run build:web
python -m http.server 5500 --directory website
```

## Deploying

- **Website and web app:** Vercel builds and deploys `main` automatically (see [`vercel.json`](vercel.json)).
- **Backend:** `npx supabase db push` and `npx supabase functions deploy` (see [supabase/README.md](supabase/README.md)).
- **Android app:** built with EAS (`npx eas-cli@latest build --profile preview --platform android`).

## Keys and secrets

- `mamamie-mobile/.env.local` holds the Supabase URL and **publishable** key. Both are safe to ship in the app; row-level security protects the data.
- AI keys (Groq, Gemini) live only in Supabase as function secrets (`supabase/functions/.env`, never committed).
- Never put a Supabase secret or `service_role` key in the app or the website.
