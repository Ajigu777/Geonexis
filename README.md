# GeoNexis Academy website

HTML, CSS, vanilla JavaScript and Supabase. No build step.

## Setup
1. Create a **new** Supabase project.
2. In the SQL Editor, paste and run all of `supabase/schema.sql` once.
   For an existing project, run `supabase/migrations/20261231_homepage_content.sql`, `supabase/migrations/20261231_blog_posts.sql`, and `supabase/migrations/20270101_status_lookup_security.sql` in the SQL Editor.
3. Authentication settings: turn **off** new user sign-ups. Then add your own user under Authentication > Users (auto-confirm it).
4. Run, with your email:
   `insert into admins select id from auth.users where email = 'YOU@EXAMPLE.COM';`
5. Put your Project URL and **publishable** key in `js/config.js`. Never use the secret key.

## Run locally
From this folder: `python -m http.server 8000`, then open http://localhost:8000
(Opening the files by double-click will not work.)

## Open your first course
1. Sign in at `/admin/login.html`.
2. Settings: add your WhatsApp number and contacts.
   Use the Homepage sections in Settings to edit homepage copy and add approved testimonials. Testimonial media accepts a direct HTTPS image URL or YouTube/Vimeo video URL. Course counts and available cohorts update from the Courses and Cohorts sections.
3. Cohorts: create one with fee, seats, Paystack link and WhatsApp group link.
4. Courses: set a course to **Coming soon** to show it in the homepage upcoming section, where visitors can join its waitlist. Create an active cohort with a start date to show that planned date there. When registration is ready, set the course status to **Open**; its cohort will move to the available-cohorts section with the start date and fee.
5. Blog: create an article in Admin > Blog, save it as a draft while editing, then set it to **Published** to make it visible on `/blog.html`.

Contact form submissions are saved for the academy and open WhatsApp with the message prefilled. The visitor must press Send in WhatsApp.
6. Register as a test student, upload a receipt, then approve it in Approvals.

## Deploy
Import the folder into Vercel (framework preset: Other, no build command). Serve it from the domain root.

## Before launch
- Replace the placeholders in the privacy, terms and refunds text (`js/public.js`, `legal`) and have it reviewed.
- Test that a signed-out visitor cannot read `registrations` or `cohort_private`.
- Always confirm payment and amount in Paystack before approving.

## Known limits
- Public contact and waitlist forms have no CAPTCHA or rate limit, so spam is possible. Registration-status lookups lock an email for 15 minutes after 10 incorrect codes within 15 minutes.
- New registration codes use 128 bits of randomness. Existing codes remain valid and are not rotated.
- Do not change a cohort's fee after people register: revenue uses the current fee.
- Admin password reset is done in the Supabase dashboard.
- Courses and cohorts cannot be deleted from the admin; set them to closed or inactive.
"# Geonexis" 
