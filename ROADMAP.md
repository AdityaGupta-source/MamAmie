# MamAmie Roadmap

Where MamAmie stands, what must happen before real users, and where it goes next. Last updated: 9 December 2026.

For what the app does and how it is built, see [PROJECT_OVERVIEW.md](PROJECT_OVERVIEW.md).

---

## Done

### App
- [x] Setup that changes with the stage: planning, pregnant, postpartum, after a loss
- [x] Home, Track, Quick log, Vault, Ask and Circle, each tailored to the stage
- [x] One-step stage changes ("I'm pregnant!", "My baby is here", "I've had a loss", "Ready to try again")
- [x] Care calendars from established schedules (pregnancy, postpartum, a follow-up after a loss)
- [x] Cycle tracker with fertile-window estimates
- [x] Vitals from the user's own readings, BP-monitor scans and Health Connect; no sample data anywhere
- [x] On-device emergency screening before any AI call; SOS dials 112, 108 and Tele-MANAS 14416
- [x] Trigger Shield after a loss and for pregnancies after a loss
- [x] AI food analysis, chat and exercise plans with safety limits
- [x] Water resets daily; feeding and diaper counts are per day
- [x] User's initial as the avatar (no stock photos)

### Web
- [x] The same app in the browser, with a desktop layout (sidebar, two columns, centred dialogs)
- [x] Website with a device-aware download area and QR code
- [x] Privacy policy and terms (DPDP Act 2023), linked from the site and the app
- [x] Hosted on Vercel at https://mamamie.vercel.app

### Backend and accounts
- [x] Supabase: row-level security, locked sync function, private file storage, AI usage limits
- [x] Email and password accounts, email confirmation, password reset, account deletion
- [x] Sync across devices (journal, schedules, doses, sessions, meals, readings, profile)

### Engineering
- [x] Unit tests for safety screening, dates, cycle, care calendars, sync and stages
- [x] GitHub Actions on every pull request: lint, tests, web build, function type check
- [x] Old Node.js backend removed (kept in Git history)

---

## Before real users (must do)

| # | Task | Why it matters |
|---|---|---|
| 1 | **Test sign-in, sync, Vault uploads, AI and account deletion live**, with two test accounts on the website and a phone | None of this has been tested end to end against the live Supabase project. |
| 2 | **Set up our own email sender (SMTP)**, e.g. Resend or Brevo, in Supabase Auth | Supabase's built-in sender only reaches team members, so sign-up and reset emails won't reach real users. |
| 3 | **Add the reset page to Supabase's Redirect URLs** (`https://mamamie.vercel.app/app/reset-password/`) | Password reset links won't open the reset page otherwise. |
| 4 | **Build and release the Android APK** with EAS, host it (e.g. a GitHub release), and set `APK_URL` in `website/script.js` | The website's download button says "coming soon" until then. |
| 5 | **Test phone-only features on a real device**: secure sign-in storage, Vault uploads, Health Connect, reminders, report scanning, the SOS dialler | They have only been built and checked in the browser. |
| 6 | **Fill in the contact email and grievance officer** in the privacy policy and terms, and have a lawyer review both | Required under the DPDP Act; the highlighted gaps must not go live. |
| 7 | **Medical review** of checklists, warning signs, habits, stage guides and emergency phrases by a doctor | The content follows general guidance but has not been clinically reviewed. |
| 8 | **Move Supabase to the Pro plan** | The free plan has no automatic backups and pauses after a week without activity. |

---

## Next (first months after launch)

**Make sync complete**
- Vault files on every device: download files uploaded from another device.
- "Clear all data" also removes uploaded Vault files.
- Sync meals and readings as soon as they change, not only on reopen.

**Make the app easier to trust and keep**
- An "update available" notice inside the APK, since there is no app store to update it.
- Privacy-friendly crash reporting, so errors are found before users report them.
- A custom domain (e.g. `mamamie.in`).
- Export a doctor-friendly PDF summary: readings, medicines, symptoms and upcoming visits.

**Reach more mothers**
- Hindi first, then other Indian languages (the setup already asks for a preferred language).
- Better offline support for the web app (install it to the home screen, work without a connection).

**Engineering**
- Tests for screens and the stage-change flow, not just the logic.
- Run the Supabase SQL migration in CI against a throwaway database.

---

## Later

- **Google developer verification** for apps installed from websites, which Google is rolling out worldwide in 2027. A free limited account covers up to 50 devices; full distribution costs $25. Then consider the Play Store (a one-time $25 fee).
- **iPhone app** (or improve the web app for iPhone until then).
- **Share with my doctor or partner**: a read-only link the user controls and can revoke.
- **Remote reminders** that work even when the app hasn't been opened (only if there is a real need).
- **Baby growth tracking** in postpartum: weight, length and milestones against WHO charts.
- **Community and expert content** reviewed by clinicians, without ads.

---

## Rules that stay true as we grow

- Data stays on the device by default; the cloud is optional.
- No ads, no trackers, no selling of data.
- Medical dates and schedules come from established rules, not AI.
- Urgent symptoms are always sent to real care.
- Only the user's own data is shown.
- Every change keeps the app gentle for someone after a loss.
