# Supabase setup (leaderboard + sync)

1. Create a free project at https://supabase.com (New project, any name, pick a region near you, save the database password in 1Password).
2. Open **SQL Editor > New query**, paste all of `setup.sql`, press **Run**. It should say "Success".
3. In **Project Settings > API** copy the **Project URL** and the **anon public** key.
4. In the GitHub repo, **Settings > Secrets and variables > Actions**: add a *variable* `SUPABASE_URL` (the Project URL) and a *secret* `SUPABASE_ANON_KEY` (the anon key).
5. Re-run the deploy workflow. The Leaderboard and Sync buttons appear on the title screen.

The anon key is designed to be public (it ships inside the game). It can only call the four functions in `setup.sql`; the tables themselves are locked.
