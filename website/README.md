# MamAmie website

Plain HTML, CSS and JavaScript (no framework), live at https://mamamie.vercel.app.

| File | What it is |
|---|---|
| `index.html` | Home page: hero with app screenshots, features, stages, safety, privacy, download area, FAQ |
| `privacy.html`, `terms.html` | Privacy policy and terms of use |
| `styles.css` | All styles, using the app's colours from `mamamie-mobile/src/constants/theme.js` |
| `script.js` | Device detection, the Android download link, the QR code, scroll effects and stage tabs |
| `assets/` | Logo, fonts and app screenshots (`assets/screens/`) |
| `vendor/toqr.js` | Small QR code library (MIT, see `toqr-LICENSE.md`) |
| `app/` | **Built, not committed.** The web app, produced by `npm --prefix mamamie-mobile run build:web` |

## How the download area works

`index.html` sets `data-device` to `android`, `ios` or `desktop` before the page draws, and blocks marked `only-android`, `only-ios` or `only-desktop` show only on that device.

- **Android phone:** a download button and install steps.
- **Laptop or desktop:** a QR code of the page (shown only when the site is online, since a phone can't open `localhost`) and "use it in the browser".
- **iPhone:** a link to the web app.

### Turning on the Android download

1. Build the APK: `cd mamamie-mobile`, then `npx eas-cli@latest build --profile preview --platform android`.
2. Put the APK somewhere public, for example as a file on a GitHub release.
3. Set `APK_URL` at the top of `script.js` to that link. Until then, the button says "Android app soon".

## Preview locally

```powershell
npm --prefix mamamie-mobile run build:web
python -m http.server 5500 --directory website
```

Then open http://localhost:5500 (the app is at http://localhost:5500/app/).

## Hosting on Vercel

`vercel.json` in the repository's main folder tells Vercel to:

- install the app's packages and run the web build;
- serve this `website` folder, with the app at `/app`;
- send every unknown `/app/...` address to the app, so refreshing any screen works;
- add security headers, and cache the app's versioned files for a year.

Vercel deploys `main` automatically. The project needs two environment variables, the same as `mamamie-mobile/.env.local`: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Updating the screenshots

The home page shows real app screens with sample data (the page says so). To refresh them, open the web app at a phone width (390 × 844), set up a sample profile, and save each screen as a `.webp` file in `assets/screens/` with the same names.

## Before launch

Fill in the highlighted `[contact email]` and `[name]` placeholders in `privacy.html` and `terms.html`, and have both reviewed by a lawyer.
