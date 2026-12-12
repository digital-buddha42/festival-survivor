-- Makes your private key for reading tester feedback. Paste this into Supabase > SQL Editor > New query and press Run.
-- The result shows the key ONCE. Copy it into 1Password right away: only a scrambled version is stored, so it can't be shown again.
-- Never paste the key into a chat. Claude asks for it through a private form instead.
--
-- To make a new key later, run this again (and to cancel every key, run:  delete from public.admin_keys;).
with t as (select replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '') as k),
     ins as (insert into public.admin_keys (key_hash) select encode(sha256(convert_to(k, 'utf8')), 'hex') from t returning 1)
select k as "YOUR PRIVATE KEY (copy it now, it is shown only once)" from t;
