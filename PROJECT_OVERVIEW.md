# MamAmie — Project Overview

> A calm, private, AI-assisted companion for the whole maternal journey: planning a pregnancy, being pregnant, and the postpartum ("fourth trimester") months — including gentle support after a loss.

This document explains **what** we are building, **how** it is built, and **why each piece matters in real life**.

---

## 1. The problem

Expecting and new mothers juggle a lot of health information, usually scattered across paper reports, WhatsApp photos, memory and several apps:

- Which scans and tests are due this week, and what should I ask the doctor?
- Is this blood pressure reading normal for pregnancy?
- Has the baby moved enough today? Are these contractions real labour?
- Am I eating enough iron, folate and protein?
- Where is that lab report from three weeks ago?
- Is this symptom something to Google, or something to go to hospital for?

Most apps answer only one of these, many push generic content, and few treat health data with real care. **MamAmie brings it together in one place, personalised to the mother's stage and week, with safety and privacy built in.**

---

## 2. What we are making

The repository has three parts:

| Folder | What it is |
|---|---|
| `mamamie-mobile/` | The Android app (React Native + Expo) the mother uses every day |
| `backend/` | A small, secure server for accounts, cloud backup/sync, file storage and AI features |
| `stitch_screens/` | The original UI designs (made in Google Stitch) that the app's look follows |

### 2.1 App screens and features

The app has a bottom navigation bar: **Home · Track · + Log · Vault · Ask · Circle**, plus Onboarding and Profile.

#### Onboarding — "get to know you"
A step-by-step flow (Welcome → About you → Your journey → Health → History → Lifestyle → Reminders → Connected devices → Summary).
- Collects stage (planning / pregnant / postpartum), due date or last period date, conditions, past complications, allergies, diet, and reminder preferences.
- **Scan a medical report** during onboarding: on-device text recognition reads the report and *suggests* answers (e.g. "Gestational diabetes", "Penicillin allergy"). Nothing is applied until the user confirms, because OCR can be wrong.
- **Connect a smartwatch** via Android Health Connect.

**Real-life use:** a mother sets up the app once in a few minutes, often just by scanning her latest antenatal card, and everything afterwards is personalised to her.

#### Home — "today at a glance"
- Greeting by time of day, current **week and day of pregnancy**, trimester, and baby-size comparison ("Week 24 — size of an ear of corn").
- **Next care visit** (scan, test or appointment) with a countdown.
- **Today's care routine** — daily habits with progress.
- Quick tiles for Kick Counter, Contraction Timer, Symptom Log and Scan Lab Report.
- Weekly insight and journey cards.

**Real-life use:** opening the app each morning tells her exactly what matters today without searching.

#### Track — "my health over time"
Modes: **Overview, Vitals, Fetal Movement, Nutrition & Water, Exercise, Contractions**.
- **Calendar + day timeline** of every entry (appointments, symptoms, doses, meals, notes).
- **Auto-generated clinical care plan**: routine visits, scans and tests from the standard ACOG / WHO schedule (dating scan at 8 weeks, anomaly scan, glucose test, etc.), each with its purpose and *questions to ask the doctor*. Built from her due date — no dates are invented if she hasn't given one.
- **Vitals trend charts** (blood pressure, heart rate, SpO₂, sleep, steps, HRV, temperature) with shaded healthy ranges and pregnancy-specific warning lines (e.g. 140/90 mmHg).
- **Personalised exercise plan** (see §3.4).

**Real-life use:** she can show her doctor a 2-week BP trend instead of "I think it was fine", and never miss a scheduled test.

#### + Log — quick actions
One tap to log: **Water, Food, Kick session, Contraction, Symptom, Medication dose, Journal note, Weight**.
- **Kick counter** — count to 10 movements and see how long it took.
- **Contraction timer** — start/stop each wave; shows count in the last hour, average length and average gap (helps decide when to go to hospital).
- **Food scanner** — photograph a meal or describe it; AI estimates calories, protein, iron, folate, calcium etc. against pregnancy daily needs, flags foods to be careful with, and suggests pairings (e.g. iron + vitamin C).

**Real-life use:** logging takes seconds, so it actually gets done — even at 3 a.m. during early labour.

#### Vault — "my medical folder"
- Tabs: **Reports & Docs, Photos, Medications**.
- Upload photos or PDFs of reports and prescriptions; optionally backed up to the cloud.
- **"Explain"** button sends a document title to the Ask assistant to learn which numbers matter.
- Medication & supplement schedules with *Taken / Skip* dose tracking.

**Real-life use:** at any hospital visit, every past report and the full medication history are on her phone.

#### Ask — the AI companion
- **Ask Chat**: a warm, evidence-grounded assistant that knows her stage, week and conditions.
- **Guidance**: curated cards (hydration & Braxton Hicks, iron + vitamin C, when to escalate).
- **On-device safety screening runs *before* any AI call**: if she describes red-flag symptoms (bleeding, chest pain, trouble breathing, severe headache with vision changes, baby not moving, seizures…) the app immediately shows **"Urgent Assessment Recommended"** with a **Call Emergency (112)** button. It distinguishes "I have bleeding" from "what if I have bleeding".
- The AI never diagnoses, prescribes or calculates doses; every answer carries a disclaimer.

**Real-life use:** reliable answers to everyday worries at any hour, while real emergencies are pushed to real care instantly.

#### Circle — postpartum & loss support
- **Postpartum Healing**: day/week since birth, recovery guidance, lochia tracking (Rubra / Serosa / spotting), **feeding tracker** (left/right breast timers, bottle volume), **diaper log**, and the Indian **Universal Immunisation Programme (UIP) vaccine schedule** for the baby, generated from the birth date.
- **Quiet Loss Support**: a gentle space after pregnancy loss with mood check-ins ("Heavy & Quiet", "Tender Waves", "Gentle Glimmers"). A **Trigger Shield** hides baby milestones, size comparisons and kick prompts everywhere — including in AI replies.

**Real-life use:** the app stays useful *after* delivery, when many mothers feel most alone, and is sensitive to those who have lost a baby.

#### Profile & reminders
- Edit profile, cloud backup on/off, change password, delete account (erases all synced data).
- **Privacy-safe reminders**: lock-screen notifications never show symptoms, drug names or pregnancy details ("A gentle reminder to check your daily routine").

---

## 3. How we are making it

### 3.1 Tech stack

| Layer | Technology |
|---|---|
| Mobile app | React Native 0.88, **Expo SDK 58**, **Expo Router** (file-based navigation), JavaScript |
| UI | Custom design system from Google Stitch — Plus Jakarta Sans, rose + sage palette, `react-native-svg` charts |
| On-device storage | AsyncStorage (one persisted store per domain), tokens in the OS keystore via `expo-secure-store` |
| On-device AI/ML | Google ML Kit text recognition (OCR) for reports |
| Device integrations | Camera & image picker, document picker, local notifications, **Android Health Connect** |
| Backend | Node.js 20, **Fastify 5**, TypeScript, **Zod** validation |
| Database | **Prisma** ORM — SQLite in development, Postgres-ready for production |
| Auth | JWT access tokens (15 min) + rotating refresh tokens (60 days), bcrypt password hashing |
| Security | Helmet headers, CORS allow-list, rate limiting, reuse-detection on refresh tokens |
| AI models | **Groq** (preferred) and **Google Gemini** as fallback, with multi-model cascades |
| Testing | Vitest API tests for the backend |

### 3.2 App architecture

```
mamamie-mobile/src/
  app/          routes only (Expo Router): (main)/index, track, log, vault, ask, circle, profile, onboarding, auth
  features/     one folder per feature: screens + their components
  components/   shared UI: Header, BottomNav, TrendChart, Sheet, ui.js
  stores/       persisted state, one per domain (journal, health, food, hydration, vault, sessions, sync, auth…)
  services/     logic: API client, pregnancy dating, clinical schedule, safety screening, sync, notifications…
  models/       plain data shapes and enums
  utils/        OCR parsing, report → profile hints
```

Rules we follow: one responsibility per file; screens never touch storage directly; every record has a stable ID; dates are stored as local day keys (`yyyy-MM-dd`) so entries never jump days across time zones.

### 3.3 Local-first with cloud sync

1. **Everything is saved on the phone first** — the app works fully offline and without an account.
2. If the user signs in, a **sync engine** hashes each record, pushes only what changed, and pulls changes from other devices using a server cursor.
3. Conflicts resolve by **last write wins** (by the record's own modified time); deletes are sent as **tombstones** so other devices remove them too.
4. Demo/sample health data is tagged `isDemo` and **never** synced.

### 3.4 Where AI is used — and where it is not

| Feature | How it works |
|---|---|
| Pregnancy dating, baby size, care plan, vaccine schedule | **Deterministic rules**, not AI (Naegele's rule: due date = last period + 280 days; ACOG/WHO and Indian UIP schedules). Medical dates should never be "guessed". |
| Emergency detection | **On-device keyword rules** that run before any AI call — fast, offline and predictable. |
| Report scanning | **On-device OCR** + regex parser that picks out BP, pulse, glucose, haemoglobin and ignores reference ranges like "70–99". |
| Food analysis | Backend AI (Groq/Gemini vision) → nutrition vs. pregnancy RDA. Falls back to rule-based estimates offline. |
| Ask chat | Backend AI with a strict system prompt (no diagnosis, no prescriptions, red-flag escalation) and a short de-identified context (stage, week, conditions). Chats are **never logged or stored** on the server. |
| Exercise plan | **Safety rules decide the limits first** (based on week, BP, symptoms, delivery type); the AI only writes the plan inside those limits and the server never lets it relax them. Only de-identified summaries are sent — no names or journal text. |

API keys for AI live **only on the backend**, never in the app.

### 3.5 Backend API (summary)

`/api/v1/auth/*` (register, login, refresh, logout) · `/me` (profile, password, delete account) · `/sync/pull`, `/sync/push` · `/ai/food-analyze`, `/ai/chat`, exercise plan · `/files` (Vault uploads). Full table in [backend/README.md](backend/README.md).

### 3.6 Design

All screens follow [mamamie-mobile/docs/DESIGN.md](mamamie-mobile/docs/DESIGN.md): "a sanctuary, not a dashboard" — soft rose and sage colours, generous rounding, no harsh borders, reassuring copy. Original mock-ups are in `stitch_screens/`.

### 3.7 Running it locally

```powershell
# backend
cd backend
npm install
copy .env.example .env    # set JWT_SECRET, optionally GROQ_API_KEY / GEMINI_API_KEY
npm run db:migrate
npm run dev               # http://localhost:4000/health

# app (in a second terminal)
cd mamamie-mobile
npm install
npx expo start            # scan the QR code with Expo Go
```

The phone reaches the laptop's backend over the same network (e.g. the phone's hotspot). Health Connect needs an installed development build; in Expo Go the app uses clearly-labelled demo data.

---

## 4. Real-life impact

| Who | How MamAmie helps |
|---|---|
| **First-time mothers** | A week-by-week guide of what's normal, what's due and what to ask the doctor. |
| **High-risk pregnancies** (BP, diabetes, thyroid) | Trend charts with pregnancy-specific thresholds make warning signs visible early and give doctors real data. |
| **Mothers in rural / low-access areas** | Works offline; the safety screen pushes red-flag symptoms to emergency care (112) immediately. |
| **Doctors and midwives** | Patients arrive with organised reports, vitals history, medication adherence and symptom logs. |
| **New mothers postpartum** | Feeding, diaper and recovery tracking plus the baby's vaccine schedule — help in the most exhausting weeks. |
| **Families after a loss** | A respectful, trigger-free space instead of an app that keeps showing baby milestones. |
| **Anyone worried about privacy** | Local-first storage, optional backup, keystore-protected tokens, discreet notifications, no chat logging, one-tap full account deletion. |

### Safety principles
- MamAmie is a **wellness companion, not a medical device** — it never diagnoses, prescribes or doses.
- Emergencies are always escalated to real care.
- Nothing extracted by OCR or AI is applied without the user's review.
- Medical dates and schedules come from established clinical rules, not AI guesses.

---

## 5. Current status and next steps

**Built:** onboarding (with report scan and Health Connect), Home, Track (calendar, care plan, vitals charts, exercise), quick logging (kicks, contractions, food scanner, meds, symptoms, water), Vault, Ask with safety screening, Circle (postpartum & loss), accounts, cloud sync, file uploads, local reminders.

**Next:** remote push notifications, email verification and password reset, production Postgres deployment, a doctor-shareable PDF summary, and continued parity with the iOS version of MamAmie.
