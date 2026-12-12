# Kotoba

A focused Japanese vocabulary learning PWA with two-direction flashcards, independent FSRS schedules, kana practice, difficult-word tracking, local progress backup, and optional Supabase synchronization.

## Run locally

```powershell
npm install
npm run dev
```

Open `http://localhost:3000`.

## Environment variables

Copy `.env.example` to `.env.local`. Supabase variables are optional for the local-first MVP:

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`

## Dataset

The repository includes 1,000 entries in `src/data/vocabulary.json`.

- Vocabulary definitions and readings: JMdict through `jmdict-simplified`, version `3.6.2+20261208010459`.
- Licence: JMdict/EDRDG is used under Creative Commons Attribution-ShareAlike 3.0.
- Example sentences in this seed are original concise identification sentences generated for the MVP (`これは…です）。` They are not Tatoeba entries or native-speaker recordings.
- CEJC/NINJAL was researched as the requested primary-frequency reference, but this seed does not claim CEJC frequency rankings because they were not mechanically incorporated.
- Native audio assets are not bundled. Playback uses browser Japanese text-to-speech.

JMdict attribution: The Electronic Dictionary Research and Development Group (EDRDG).

## Generate and validate

```powershell
npm run seed:vocabulary
npm run test:vocabulary
```

The seed script requires the downloaded JMdict source JSON referenced by its source path.

## Supabase

Apply `supabase/migrations/20261212000000_initial_schema.sql` with the Supabase CLI:

```powershell
npx supabase login
npx supabase link --project-ref <project-ref>
npx supabase db push
```

The migration adds private progress, review history, kana progress and settings tables with Row Level Security.

## Validation

```powershell
npm run test:vocabulary
npm run lint
npm run build
```
