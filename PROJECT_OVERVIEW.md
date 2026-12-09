# MamAmie — Project Overview

> A calm, private, AI-assisted companion for every stage of motherhood: planning a pregnancy, being pregnant, the postpartum ("fourth trimester") months, and life after a pregnancy loss.

This document explains **what** we are building, **how** it is built, and **why each piece matters in real life**. For what comes next, see [ROADMAP.md](ROADMAP.md).

---

## 1. The problem

Women planning a pregnancy, expecting or recovering after birth juggle a lot of health information, usually scattered across paper reports, WhatsApp photos, memory and several apps:

- Which scans and tests are due this week, and what should I ask the doctor?
- Is this blood pressure reading normal?
- Has the baby moved enough today? Are these contractions real labour?
- Am I eating enough iron, folate and protein?
- Where is that lab report from three weeks ago?
- Is this symptom something to look up, or something to go to hospital for?

Most apps answer only one of these, push generic content, show baby milestones to someone who has just lost a pregnancy, and treat health data carelessly. **MamAmie brings everything together, changes with the user's stage, and puts safety and privacy first.**

---

## 2. What we are making

| Part | What it is | Where |
|---|---|---|
| **Android app** | The everyday app, React Native + Expo | `mamamie-mobile/` |
| **Web app** | The same app in the browser, with a desktop layout | built from `mamamie-mobile/` into `website/app` |
| **Website** | Home page, privacy policy, terms, Android download | `website/`, live at https://mamamie.vercel.app |
| **Cloud backend** | Accounts, backup and sync, file storage, AI | `supabase/` |

### 2.1 Built around the user's stage

Everything in MamAmie follows the stage chosen during setup (`mamamie-mobile/src/models/stages.js`):

| | Planning | Pregnant | Postpartum | After a loss |
|---|---|---|---|---|
| **Home** | Cycle day and fertile window, preconception tips | Week, baby's size, next scan, trimester roadmap | Weeks since birth, recovery | "Be gentle with yourself"; no counters or milestones |
| **Track tabs** | Overview, Cycle, Vitals, Nutrition, Exercise | Overview, Vitals, Kicks (from week 28), Nutrition, Exercise, Contractions (from week 20) | Overview, Vitals, Nutrition, Exercise | Overview, Vitals, Nutrition |
| **Quick log** | Period, water, food, symptoms… | Kicks, contractions, water, food… | Feeding & diapers, water, food… | Gentle check-in, water, food… |
| **Circle** | Preconception checklist, cycle, fertility basics, when to see a doctor | Warning signs, hospital bag, signs of labour, birth preferences, Trigger Shield | Feeding, diapers, recovery check-in, baby's vaccines | Mood and body check-ins, breathing exercise, how the body heals, helpline |
| **Daily habits** | Folic acid, water, movement, sleep | Prenatal vitamin, walking, water, sunlight | Fluids, rest, Kegels, gentle walk | Rest, a warm meal, reaching out |
| **Care calendar** | — | Scans, tests and visits from the due date | 2-week and 6-week checkups | A follow-up two weeks after the loss |

**Moving between stages takes one step.** Buttons on Home, Profile and Circle ("I'm pregnant!", "My baby is here", "I've had a pregnancy loss", "I'm ready to try again") ask only for the one new date. The tabs, habits and care calendar then change on their own, and nothing already logged is lost. Going from planning to pregnant reuses the tracked last period; going from a loss to a new pregnancy turns the Trigger Shield on by default.

**After a loss**, baby milestones, size comparisons, kick prompts and pregnancy reminders are hidden everywhere, including in AI answers. The same **Trigger Shield** can be switched on during a pregnancy after a loss.

### 2.2 Screens and features

The phone app has a bottom bar: **Home · Track · + Log · Vault · Ask · Circle**, plus Setup and Profile. In a wide browser window the web app uses a sidebar, two-column pages and centred dialogs instead.

#### Setup — "get to know you"
- Steps depend on the stage. Planning asks about cycle tracking, how long she has been trying and folic acid; pregnancy asks for the due date and history; postpartum asks about the birth and feeding; after a loss, setup is four short, gentle steps.
- **Scan a medical report**: on-device text recognition reads an antenatal card and *suggests* answers. Nothing is applied until she confirms.
- **Connect a smartwatch** through Android Health Connect.

#### Home — "today at a glance"
- Greeting, stage line and a week card with today highlighted.
- A stage hero card (pregnancy progress, cycle day, recovery, or a gentle message after a loss).
- Weekly insight with "when to call your doctor" guidance.
- The next visit or test, today's care routine, hydration, stage-specific tools and an affirmation.

#### Track — "my health over time"
- **Calendar and day timeline** of everything logged.
- **Care plan** from established schedules (ACOG / WHO for pregnancy), each item with its purpose and questions to ask the doctor. No dates are invented without the user's dates.
- **Vitals**: blood pressure, heart rate, SpO₂, sleep, steps, HRV, temperature, from the user's own readings, scans of a BP monitor, or her smartwatch. Warning lines at 140/90. **No sample data is ever shown**; empty charts say so.
- **Cycle tracker** (planning): cycle day, next period, fertile window, learned cycle length, clearly labelled as estimates.
- **Exercise plan** (see §3.4).

#### + Log — quick actions
Water, food (photo or description, with an AI nutrition estimate), symptoms, medicine doses, journal and voice notes, weight, plus kicks and contractions in pregnancy, period in planning and baby care after birth. Water resets each day.

#### Vault — "my medical folder"
Reports, photos and prescriptions; medication schedules with *Taken / Skip*; "Explain" sends a report title to Ask. Files can be backed up to private cloud storage.

#### Ask — the AI companion
- A warm assistant that knows the stage, week and conditions, with suggested questions for each stage.
- **On-device safety screening runs before any AI call.** Reported red flags (bleeding, trouble breathing, chest pain, severe headache with vision changes, the baby not moving, seizures, thoughts of self-harm) immediately show an urgent warning with a call button. It tells "I am bleeding" apart from "what if I bleed".
- It never diagnoses, prescribes or works out doses.

#### Circle — a guide for each stage
See the table in §2.1.

#### Profile
Answers from setup, stage changes, cloud backup, privacy policy and terms, and *Clear all MamAmie data*.

#### SOS
On every screen. Opens the phone's dialler for **112** (emergency), **108** (ambulance) and **Tele-MANAS 14416** (mental health support).

#### Accounts (optional)
Email and password with email confirmation, password reset by email, sync across devices, and account deletion that erases the cloud copy.

### 2.3 The website

- Home page with real app screenshots, features, stages, safety, privacy and FAQ.
- **Download area that adapts to the device**: an Android phone sees the download button and install steps; a laptop sees a QR code to open the page on a phone, plus "use in the browser"; an iPhone is pointed to the web app.
- **Log in** opens the web app; privacy policy and terms pages.

---

## 3. How it is built

### 3.1 Tech stack

| Layer | Technology |
|---|---|
| App | React Native 0.88, **Expo SDK 58**, **Expo Router**, JavaScript; react-native-web for the browser |
| UI | Design system from Google Stitch ([DESIGN.md](mamamie-mobile/docs/DESIGN.md)): Plus Jakarta Sans, rose and sage palette, `react-native-svg` charts |
| On-device storage | AsyncStorage (one store per area); the sign-in session in the phone's secure storage (`expo-secure-store`); IndexedDB for files in the browser |
| On-device ML | Google ML Kit text recognition for reports |
| Device features | Camera, image and document picker, local notifications, **Android Health Connect** |
| Backend | **Supabase**: Postgres with row-level security, Auth, a private Storage bucket, Edge Functions (Deno, TypeScript, Zod) |
| AI | **Groq** first, **Google Gemini** as fallback, with rule-based answers when neither is reachable |
| Hosting | **Vercel** for the website and web app |
| Quality | ESLint, **Jest** unit tests, GitHub Actions on every pull request |

### 3.2 App structure

```
mamamie-mobile/src/
  app/          routes only (Expo Router): (main)/index, track, log, vault, ask, circle, profile,
                onboarding, auth, reset-password, edit-profile
  features/     one folder per feature: screens and their parts (home, track, circle, stage, cycle, …)
  components/   shared UI: Header, BottomNav, SideNav, Sheet, TrendChart, layout, forms, ui
  stores/       saved state, one store per area (journal, health, hydration, vault, sync, auth, …)
  services/     logic: API, dates, cycle, care calendar, safety screening, sync, notifications, legal links
  models/       data shapes and option lists, including stages.js (what each stage shows)
  utils/        report OCR parsing and profile hints
```

Rules: one job per file; screens never touch storage directly; every record has a stable ID; dates are stored as local day keys (`yyyy-MM-dd`) so entries never move between days. Files ending in `.web.js` replace their phone versions in the browser.

### 3.3 Local-first with cloud sync

1. **Everything is saved on the device first.** The app works offline and without an account.
2. With an account, the **sync engine** hashes each record, pushes only what changed, and pulls other devices' changes using a server cursor.
3. Conflicts resolve by **last write wins**; deletions travel as **tombstones**.
4. Writes go through one Postgres function, `sync_push`, which locks the user's row so two devices syncing at once never clash. Each account can read only its own rows.
5. Voice notes and Ask conversations never leave the device.

### 3.4 Where AI is used, and where it is not

| Feature | How it works |
|---|---|
| Pregnancy dating, baby size, care plans, vaccine schedule, cycle estimates | **Fixed rules**, never AI: due date = last period + 280 days; ACOG/WHO, postpartum and Indian UIP schedules; ovulation ≈ 14 days before the next period. |
| Emergency detection | **On-device phrase rules** that run before any AI call: fast, offline and predictable. Covered by unit tests. |
| Report scanning | **On-device OCR** and a parser that picks out BP, pulse, glucose and haemoglobin and ignores reference ranges. |
| Food analysis | Edge Function AI (Groq/Gemini vision) compares a meal with daily needs. Rule-based estimate offline. |
| Ask chat | Edge Function AI with a strict system prompt and a short context (stage, week, conditions). Chats are not stored on the server. |
| Exercise plan | **Safety rules set the limits first** (week, blood pressure, symptoms, birth type); the AI only writes a plan inside them. |

AI keys exist only as Supabase function secrets. Each account is limited to 20 AI requests a minute and 200 a day.

### 3.5 Backend

Details and setup: [supabase/README.md](supabase/README.md).

- **Auth:** email and password, email confirmation, password reset (the link opens `/app/reset-password/` on the website, on any device).
- **Database:** `sync_records` (read own rows only) and `sync_push()` for writes; `ai_usage` for limits.
- **Storage:** private `vault` bucket, one folder per user, 10 MB per file, up to 300 files.
- **Edge Functions:** `ai` (food analysis, chat, exercise plan) and `delete-account`.

### 3.6 Web app and hosting

- `npm run build:web` exports the app into `website/app`, with each screen getting its own `index.html` so refreshing works on a static host.
- Wide windows get a desktop layout (`components/layout.js`, `components/SideNav.js`): sidebar, pages up to 1,120 px wide, two-column cards, centred dialogs.
- Vercel builds `main` on every merge (`vercel.json`), serves `website/`, and sends security headers.

### 3.7 Quality checks

- **Unit tests** (`npm test`): safety screening, pregnancy and postpartum dates, the cycle tracker, care calendars, sync logic and stage rules. The tests already caught one real gap: "I can't breathe" was not being flagged.
- **GitHub Actions** (`.github/workflows/ci.yml`) on every pull request: lint, tests, a web build, and a type check of the Edge Functions.

### 3.8 Design

All screens follow [DESIGN.md](mamamie-mobile/docs/DESIGN.md): "a sanctuary, not a dashboard": soft rose and sage, generous rounding, no harsh borders, reassuring words. Original mock-ups are in `stitch_screens/`.

---

## 4. Privacy and safety

**Privacy**
- No account needed; data stays on the device by default.
- Cloud backup is optional; row-level security keeps each account's data to itself.
- No ads, no trackers, no selling of data.
- Lock-screen reminders never show symptoms, medicines or pregnancy details.
- Deleting the account erases synced records and files.
- Published [privacy policy](website/privacy.html) and [terms](website/terms.html), written for India's DPDP Act 2023.

**Safety principles**
- A **wellness companion, not a medical device**: no diagnoses, prescriptions or doses.
- Emergencies are always sent to real care: on-device screening and SOS call buttons.
- Nothing read by OCR or AI is applied without the user confirming it.
- Medical dates and schedules come from established rules, not AI.
- Only the user's own data is shown; there is no sample data posing as real readings.

---

## 5. Real-life impact

| Who | How MamAmie helps |
|---|---|
| **Women planning a pregnancy** | A preconception checklist, folic acid reminders, cycle and fertile-window estimates, and when to see a doctor. |
| **First-time mothers** | A week-by-week guide to what's normal, what's due and what to ask. |
| **High-risk pregnancies** (BP, diabetes, thyroid) | Real trend charts with warning lines make problems visible early and give doctors real data. |
| **Mothers with limited access to care** | Works offline; red-flag symptoms lead straight to 112. |
| **Doctors and midwives** | Patients arrive with organised reports, readings, medicine history and symptom logs. |
| **New mothers** | Feeding, diapers, recovery check-ins and the baby's vaccine schedule in the hardest weeks. |
| **Families after a loss** | A quiet space without baby milestones, with recovery guidance and a helpline. |

---

## 6. Status

**Built:** everything in §2 and §3, live on the web at https://mamamie.vercel.app. **Not yet done:** the first Android APK release, our own email sender for sign-up and reset emails, a doctor's review of the medical content, and device testing of phone-only features. The full plan is in [ROADMAP.md](ROADMAP.md).
