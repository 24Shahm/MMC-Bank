// Cloud sync settings (optional). Leave url/anonKey empty to keep the app local-only.
// Both values are meant to be public: the anon / publishable key only allows what the
// row-level security rules allow (each signed-in user can read and write only their own row).
// NEVER put the service_role key or a secret key (sb_secret_...) here.
// See SUPABASE_SETUP.md for where to find these.
window.QBANK_SUPABASE = {
  url: 'https://dskniuzrfhgpngkaljio.supabase.co',
  anonKey: 'sb_publishable_gyGg19WwwAjclZGlJB-L7A_0PKFwJT2', // publishable key (safe to be public)
  google: false // set to true after you enable Google sign-in in Supabase (optional)
};
