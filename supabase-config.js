// Cloud sync settings (optional). Leave url/anonKey empty to keep the app local-only.
// Both values are meant to be public: the anon / publishable key only allows what the
// row-level security rules allow (each signed-in user can read and write only their own row).
// NEVER put the service_role key or a secret key (sb_secret_...) here.
// See SUPABASE_SETUP.md for where to find these.
window.QBANK_SUPABASE = {
  url: '',      // e.g. 'https://abcdefghijklmnop.supabase.co'
  anonKey: '',  // the "anon public" key (eyJ...) or the publishable key (sb_publishable_...)
  google: false // set to true after you enable Google sign-in in Supabase (optional)
};
