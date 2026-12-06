# Cloud sync setup (Supabase, free plan) – step by step on a phone

Signing in is optional. The QBank works fully without it, and progress always stays in the browser too.
You do this once. It takes about 10 minutes. Everything below works in a phone browser (Safari or Chrome).
Supabase moves menus around from time to time, so if a label differs slightly, look for the nearest match.

> **Never use, copy or paste the `service_role` key or any "secret" key (`sb_secret_...`).**
> The app only needs the **Project URL** and the **anon public** key (or the **publishable** key, `sb_publishable_...`).
> Those two are meant to be public: the row-level security below makes sure each person can read and write only their own row.

---

## 1. Create the account and project

1. Open **https://supabase.com** and tap **Start your project** / **Sign up**.
   Sign up with **the same email address you will use to sign in to the QBank**.
   (Supabase's built-in email service only sends sign-in links to the email addresses of people on your Supabase team.)
2. When asked, create an **organization**: any name, plan **Free**.
3. Tap **New project**:
   - **Name:** `qbank`
   - **Database password:** tap **Generate a password** and save it somewhere. The app never needs it.
   - **Region:** the one closest to you.
   - Tap **Create new project** and wait 1–2 minutes until the project dashboard appears.

## 2. Create the table and the security rules (SQL)

1. In the project, open the menu (☰, top left on a phone) and tap **SQL Editor**.
2. Tap **New query** (or **+**), delete any example text, and paste **all** of this:

```sql
-- Year 2 QBank cloud sync: one row per user. Each user can only read and write their own row.
create table if not exists public.qbank_progress (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb       not null default '{}'::jsonb,
  rev        bigint      not null default 1,
  updated_at timestamptz not null default now()
);

alter table public.qbank_progress enable row level security;

revoke all on public.qbank_progress from anon;
grant select, insert, update on public.qbank_progress to authenticated;

create policy "Read own progress" on public.qbank_progress
  for select to authenticated
  using ((select auth.uid()) = user_id);

create policy "Insert own progress" on public.qbank_progress
  for insert to authenticated
  with check ((select auth.uid()) = user_id);

create policy "Update own progress" on public.qbank_progress
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
```

3. Tap **Run**. It should say **Success. No rows returned**.
4. Check: menu → **Table Editor** → `qbank_progress`. It should be marked **RLS enabled**, not "Unrestricted".

## 3. Tell Supabase where the site lives (needed for the sign-in link)

1. Menu → **Authentication** → **URL Configuration**.
2. **Site URL:** `https://24shahm.github.io/MMC-Bank/` → **Save**.
3. **Redirect URLs** → **Add URL** → `https://24shahm.github.io/MMC-Bank/**` → **Save**.
   (Optional, for testing on a computer: also add `http://localhost:8000/**`.)
4. Menu → **Authentication** → **Sign In / Providers** (sometimes just **Providers**): check that **Email** is enabled. It is on by default.

Optional, to sign in with a 6-digit code as well as the link (useful for the home-screen app on an iPhone, see step 6):
menu → **Authentication** → **Emails** (or **Email Templates**) → **Magic Link**. Add this line to the message body and save:
`<p>Or type this code in the app: {{ .Token }}</p>`
If the dashboard doesn't let you edit templates on the free plan, skip this step. The link alone works.

## 4. Copy the Project URL and the anon key

1. On the project's home page, tap the **Connect** button near the top. It shows the **Project URL**
   (`https://xxxxxxxxxxxx.supabase.co`) and the public key.
   You can also find them here:
   - **Project URL:** menu → **Project Settings** → **Data API** (or **API**) → **Project URL**.
   - **Key:** menu → **Project Settings** → **API Keys**. Use either:
     - the **Publishable key** (starts with `sb_publishable_`), or
     - on the **Legacy API keys** tab: the key labelled **anon** / **public** (a long text starting with `eyJ`).
2. Do **not** copy anything labelled **secret** or **service_role**.

## 5. Put them in the repo (GitHub on your phone)

1. Open **https://github.com/24Shahm/MMC-Bank/blob/main/supabase-config.js** in your phone browser (signed in to GitHub).
2. Tap the **pencil** (✏️ Edit) icon. If you don't see it, tap **⋯** and choose **Edit file**.
3. Fill in the two values between the quotes:

```js
window.QBANK_SUPABASE = {
  url: 'https://xxxxxxxxxxxx.supabase.co',
  anonKey: 'eyJ...or sb_publishable_...',
  google: false
};
```

4. Tap **Commit changes…** → keep **Commit directly to the main branch** → **Commit changes**.
5. Wait about a minute for GitHub Pages to update.

(Or paste the URL and the anon/publishable key to Claude and ask for them to be committed. Both values are safe to share. **Never** share the service_role or secret key.)

## 6. Sign in

1. Open **https://24shahm.github.io/MMC-Bank/** → **Settings** → **Account**. If it still says "not set up", reload the page once or twice so the new settings load.
2. Type your email → **Email me a sign-in link**.
3. Open the email **on the same phone** and tap the link. It opens the QBank signed in. The first sync merges
   what is on this device with your cloud copy. The badge at the top shows **Synced**.
4. Do the same on every other device. Their progress is merged too. Nothing is overwritten: for each question,
   flag, note, studied lecture, review card and block, the newest change wins.

**iPhone home-screen app:** an app added to the home screen keeps its own storage, separate from Safari, so a link
opened in Safari signs in Safari, not the home-screen app. Either use the 6-digit code (see the optional step in section 3) by typing it
into the app, or use the site in Safari.

## 7. Optional: "Continue with Google"

1. Go to **https://console.cloud.google.com** → create a project → **APIs & Services** → **OAuth consent screen** → External → fill in the app name and your email → save.
2. **APIs & Services** → **Credentials** → **Create credentials** → **OAuth client ID** → type **Web application**.
   - **Authorized JavaScript origins:** `https://24shahm.github.io`
   - **Authorized redirect URIs:** `https://xxxxxxxxxxxx.supabase.co/auth/v1/callback` (your Project URL + `/auth/v1/callback`)
   - Create, then copy the **Client ID** and **Client secret**.
3. Supabase → **Authentication** → **Sign In / Providers** → **Google** → enable, paste the Client ID and Client secret → **Save**.
   (The Google client secret goes only into the Supabase dashboard, never into the repo.)
4. In `supabase-config.js` change `google: false` to `google: true` and commit. The **Continue with Google** button appears in Settings → Account.

## 8. Make your account the owner (access to every account)

Do this **after you have signed in to the QBank once** (so your account exists).
SQL Editor → **New query** → paste all of this, change `YOUR_EMAIL@example.com` to the email you sign in with, → **Run**:

```sql
-- Owners: listed here, added only from this SQL editor (the app cannot add anyone).
create table if not exists public.qbank_owners (
  user_id uuid primary key references auth.users (id) on delete cascade
);
alter table public.qbank_owners enable row level security;
revoke all on public.qbank_owners from anon, authenticated;

create or replace function public.qbank_is_owner()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.qbank_owners o where o.user_id = (select auth.uid())) $$;
revoke all on function public.qbank_is_owner() from public, anon;
grant execute on function public.qbank_is_owner() to authenticated;

-- Owners can read, change and delete every user's progress row.
grant delete on public.qbank_progress to authenticated;
drop policy if exists "Owner reads all progress" on public.qbank_progress;
drop policy if exists "Owner updates all progress" on public.qbank_progress;
drop policy if exists "Owner deletes progress" on public.qbank_progress;
create policy "Owner reads all progress" on public.qbank_progress
  for select to authenticated using ((select public.qbank_is_owner()));
create policy "Owner updates all progress" on public.qbank_progress
  for update to authenticated using ((select public.qbank_is_owner())) with check ((select public.qbank_is_owner()));
create policy "Owner deletes progress" on public.qbank_progress
  for delete to authenticated using ((select public.qbank_is_owner()));

-- Summary of every account for the Owner panel (returns nothing for non-owners).
create or replace function public.qbank_owner_overview()
returns table (user_id uuid, email text, updated_at timestamptz, answered bigint, attempts bigint, correct bigint, blocks integer, bytes integer)
language sql stable security definer set search_path = ''
as $$
  select p.user_id, u.email::text, p.updated_at,
    (select count(*) from jsonb_each(case when jsonb_typeof(p.data->'q') = 'object' then p.data->'q' else '{}'::jsonb end) e where (e.value->>0)::int > 0),
    (select coalesce(sum((e.value->>0)::bigint), 0) from jsonb_each(case when jsonb_typeof(p.data->'q') = 'object' then p.data->'q' else '{}'::jsonb end) e),
    (select coalesce(sum((e.value->>1)::bigint), 0) from jsonb_each(case when jsonb_typeof(p.data->'q') = 'object' then p.data->'q' else '{}'::jsonb end) e),
    case when jsonb_typeof(p.data->'blocks') = 'array' then jsonb_array_length(p.data->'blocks') else 0 end,
    octet_length(p.data::text)
  from public.qbank_progress p
  left join auth.users u on u.id = p.user_id
  where public.qbank_is_owner()
  order by p.updated_at desc
$$;
revoke all on function public.qbank_owner_overview() from public, anon;
grant execute on function public.qbank_owner_overview() to authenticated;

-- Make YOUR account the owner:
insert into public.qbank_owners (user_id)
select id from auth.users where email = 'YOUR_EMAIL@example.com'
on conflict do nothing;

select * from public.qbank_owners;  -- should show 1 row
```

The last line should show one row. If it shows none, the email doesn't match: check **Authentication → Users** for the exact address you signed in with.
Then reload the QBank → **Settings → Account**: you'll see an **Owner** badge and an **Owner: all accounts** panel
(every user, questions used, % correct, blocks, last sync) and **Download all cloud data**.
Other users stay limited to their own row. To add another owner later, run only the `insert …` lines with their email.
To remove one: `delete from public.qbank_owners where user_id = (select id from auth.users where email = '...');`

---

## How the sync behaves

- Saves to the cloud about 4 seconds after a change, right away when a block or daily review ends, and when you leave or hide the page.
- Badge at the top: **Synced**, **Syncing…**, **Offline**, or **Sync error**. Tap it to open Settings → Account.
- Offline: changes are kept on the device and marked as waiting. They upload when the connection returns (or the next time you open the app).
- Two devices saving at the same moment don't overwrite each other: every write checks the version number, and if
  the cloud copy changed in the meantime the app merges first and saves again.
- **Erase all progress** while signed in also empties the cloud copy, and your other devices once they sync.
  Erasing while signed out only affects that device, and your cloud data comes back when you sign in again.
- Signing out keeps your progress on the device.

## Troubleshooting

| Message | Fix |
|---|---|
| "Too many emails for now" / `email rate limit exceeded` | The free built-in email allows about 2 sign-in emails per hour, and only to your Supabase team's addresses. Wait, or add your own SMTP under Authentication → Emails → SMTP. |
| Link opens but says "Sign-in failed… expired" | Links work once and expire. Ask for a new one and open it on the same device. |
| "the qbank_progress table is missing" | Run the SQL in section 2 again. |
| "the database refused access" | Row-level security policies are missing. Run the SQL in section 2 again. |
| Sign-in link opens the wrong page | Check Site URL and Redirect URLs in section 3. |
| Everything stops working after a long break | Free projects pause after about a week without use. Open the Supabase dashboard and tap **Restore project**. Your progress stays on your device in the meantime. |
