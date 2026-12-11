# Gupta’s Bridal Jewellery for Vercel

This version serves the storefront from Vercel and uses Supabase for persistent catalogue records, product photos and owner authentication. It preserves the scroll-driven opening, the 3–5–5 homepage selection, the full Collections page and product-specific WhatsApp enquiries.

## Supabase setup

1. In your Supabase project, open SQL Editor and run supabase/setup.sql once. It creates the catalogue table and a public bucket for storefront product photos. The table uses RLS and browser visitors cannot write to it. An existing catalogue from the standalone ZIP is stored on that computer and is not migrated automatically.
2. Open Authentication → Users and create the admin user with your email, a unique password, and email confirmation enabled for that user. Disable public registrations if this is a dedicated project with no other users.

## Vercel setup

1. Upload the entire extracted project to GitHub, including vercel.json and the api, site, supabase, and worker directories. Import that repository in Vercel, or connect the existing Vercel project to the updated branch.
2. Select Other as the framework preset. The root directory is the folder containing vercel.json. Keep build and output overrides off so the project uses the settings in that file.
3. Under Settings → Environment Variables, add the keys in .env.example:
   - SUPABASE_URL is your Supabase project URL.
   - SUPABASE_PUBLISHABLE_KEY is the Publishable key or legacy anon key.
   - SUPABASE_SERVER_KEY is the server-only Secret key or legacy service_role key.
   - ADMIN_EMAIL is the exact email of the Supabase Auth user you created.
4. Redeploy. Use username admin and the Supabase user's password at /admin. Camera and gallery uploads accept JPEG, PNG and WebP up to 4 MB.

Do not put Supabase keys or passwords in GitHub. Set the server key only in Vercel environment variables. If a deployment returns a 500 error, open the Vercel project Logs, reload the page and inspect the first failing function entry.
