# Supabase setup (leaderboard, sync and tester feedback)

1. Create a free project at https://supabase.com (New project, any name, pick a region near you, save the database password in 1Password).
2. Open **SQL Editor > New query**, paste all of `setup.sql`, press **Run**. It should say "Success".
3. In **Project Settings > API** copy the **Project URL** and the **anon public** key.
4. In the GitHub repo, **Settings > Secrets and variables > Actions**: add a *variable* `SUPABASE_URL` (the Project URL) and a *secret* `SUPABASE_ANON_KEY` (the anon key).
5. Re-run the deploy workflow. The Leaderboard and Sync buttons appear on the title screen.

The anon key is designed to be public (it ships inside the game). It can only call the four functions in `setup.sql`; the tables themselves are locked.

## Tester feedback
Testers use the 💬 FEEDBACK button in the game. After pulling an update that adds it, open **SQL Editor > New query**, paste all of `setup.sql` again and press **Run** (it is safe to re-run). Reports land in **Table Editor > feedback**: sort by `created_at`, `kind` is bug / idea / other, `contact` is optional, and `context` shows where in the game they were (venue, screen, stats, device, version).

## Letting Claude read the feedback (private)
Reports stay private: the tables allow no public reads. Only someone holding your secret admin key can read them, and even then testers' player codes are hidden (each shows as a 6-character `who` tag).
1. Re-run all of `setup.sql` in the SQL Editor (safe to re-run).
2. Paste `make-admin-key.sql` into a new query and run it **once**. It prints a long key. Copy it into 1Password right away: it is never shown again, and Supabase keeps only a scrambled copy.
3. Never paste the key into chat. When Claude asks, it opens a secure form (header name `x-admin-key`, host `bgkulaadqsmknicekvph.supabase.co`) where you paste it.
4. Lost or leaked? Run `delete from public.admin_keys;` to cancel every key, then run `make-admin-key.sql` again for a new one.
Ten wrong guesses in ten minutes locks everyone out for a while, including the real key.
