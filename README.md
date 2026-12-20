# 📚 Bookworm Buddies

A cozy, mobile-first website for running shared book clubs.

- Sign in with an email link (no passwords)
- Find a book by title or ISBN (free Open Library API), including chapters when known
- Create a club: the reading is split evenly and meeting dates are picked for you
- Invite friends with a link or a 6-character code
- Tick off each meeting's reading and see who's caught up
- A short discussion under each meeting
- "Copy schedule" for group chats

Built with **Next.js** (website), **Supabase** (sign-in + database + row-level security) and **Vercel** (hosting).

## Settings (environment variables)

Copy `.env.example` to `.env.local` and fill in two values from
Supabase → **Project Settings → API**:

```
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...
```

Both are public by design: what each person can see or change is enforced inside
the database by row-level security. The secret "service role" key is never used.

## Database

Run `supabase/migrations/0001_init.sql` once in Supabase → **SQL Editor**.

## Commands

| Command | What it does |
|---|---|
| `npm run dev` | Run the site on your computer at http://localhost:3000 |
| `npm test` | Test the schedule maths and the Open Library parsing |
| `npm run test:rls` | Test the security rules in a throwaway local Postgres (needs Postgres installed) |
| `npm run build` | Build for production (Vercel runs this) |

## Where things live

- `src/lib/schedule.ts`: splitting the reading and picking dates
- `src/lib/openlibrary.ts`: book search
- `supabase/migrations/0001_init.sql`: tables and security rules
- `src/app/`: the pages (`page.tsx` = My clubs, `clubs/new`, `clubs/[id]`, `join/[code]`, `login`)
