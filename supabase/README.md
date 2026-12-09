# MamAmie on Supabase

Sign-in, backup and sync, Vault files and AI features run on Supabase.

| Piece | Where |
|---|---|
| Tables, security rules, sync, usage limits, file bucket | `migrations/` |
| AI (food, chat, exercise plan) | `functions/ai` + `functions/_shared` |
| Account deletion | `functions/delete-account` |
| Password reset | Supabase Auth; the email link opens `/app/reset-password/` on the website |

## Setup (once)

Run from the repository's main folder.

1. Create a project at supabase.com, region **Mumbai**. Keep the database password private.
2. Copy `mamamie-mobile/.env.example` to `mamamie-mobile/.env.local` and fill in the project URL and
   **publishable** key.
3. Copy `supabase/functions/.env.example` to `supabase/functions/.env` and add your AI keys.
4. Push everything to your project (the project ref is in the dashboard URL):

```powershell
npx supabase login
npx supabase link --project-ref YOUR_PROJECT_REF
npx supabase db push
npx supabase secrets set --env-file supabase/functions/.env
npx supabase functions deploy
```

5. In the dashboard, under Authentication: keep **Confirm email** on, set the minimum password length
   to 8, set **Site URL** to `https://mamamie.vercel.app/app/` (the confirmation link opens it), and add
   `https://mamamie.vercel.app/app/reset-password/` under **Redirect URLs** (password reset links open
   it). For local testing, also add `http://localhost:5500/app/reset-password/`.
6. Restart Expo (`npx expo start --clear`) so it reads `.env.local`.

## Check it works

Use two test accounts.

- Create an account, confirm the email, sign in, add a journal entry, then "Sync now".
- Sign in on a second device or the web app: the entry appears.
- Sign in as the second account: none of the first account's data appears.
- Upload a Vault file; it appears under Storage > vault, inside a folder named by the user id.
- Ask a question; delete the account; its rows and files are gone.

## Before real users

- Set up your own SMTP server (the built-in email sender is heavily rate limited).
- EAS builds do not read `.env.local`: add the two `EXPO_PUBLIC_SUPABASE_*` values as EAS
  environment variables.
- Never set `EXPO_PUBLIC_GEMINI_API_KEY` in a build you share: anyone can read it out of the app.
