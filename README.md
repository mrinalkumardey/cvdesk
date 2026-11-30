# CVDesk — instant A4 CV generator

**Live at [cvdesk.in](https://cvdesk.in)** — a mobile-first, zero-build static
app that turns a short form into a print-ready, ATS-friendly A4 CV. Vanilla HTML5
+ CSS3 + ES modules; no framework, no bundler, no `node_modules`. Deploy by
dragging the folder onto Netlify or Vercel.

| Template | Regular price | Launch offer (charged) | Default palette & ideal for |
| --- | --- | --- | --- |
| **Fresher Clean** (`fresher_clean`) | ₹30 | **₹15** (50% off) | **Violet Sunrise** — students & freshers, single column, photo, education table, academic projects |
| **Structured Pro** (`modern_grid`) | ₹49 | **₹20** (59% off) | **Emerald Oasis** — all-rounders, 32% deep-teal sidebar + 68% main column |
| **Executive Experience** (`executive_corp`) | ₹99 | **₹25** (75% off) | **Midnight Gold** — experienced, navy header, competency grid, chronological roles |

Every template can use any of the five palettes; the table lists each layout's
default. The smart layout switcher and palette picker both live in the preview
modal.

## Features

- Sticky header with **Find my CV** (Payment ID + mobile, or `?token=…`).
- **Five-step data-first wizard at every width** — Details → Summary →
  Experience → Education → Skills. Phones show one screen at a time; desktop adds
  a sticky step rail beside the form. No horizontal card carousels anywhere.
- **Sticky progress strip** with the current step and a completion meter.
  Completed sections get a check in the desktop rail; the final Skills screen
  ends with **Preview & Choose Layout**.
- **Smart default layout**: the first preview auto-selects **Fresher Clean** for
  a fresher profile or zero work roles, **Structured Pro** for one clean role,
  and **Executive Experience** for two roles or a role with achievements /
  certifications. The recommendation is explained in plain language and can be
  overridden freely.
- **Live layout switcher in the preview**: three compact tabs show the template
  name, launch-offer price, struck regular price and a subtle **Best fit** badge
  on the smart pick. Tapping a tab updates the draft, re-renders the watermarked
  canvas, refreshes the overflow warning and updates the Pay CTA. Keyboard and
  ARIA support are built in.
- **Launch-offer pricing:** regular ₹30 / ₹49 / ₹99, current offer **₹15 / ₹20 /
  ₹25**; the offer price is the amount charged and all prices include taxes.
- **Five print-friendly palettes** printed straight into the CV: Violet Sunrise
  (indigo/coral), Emerald Oasis (emerald/amber), Midnight Gold (navy/gold),
  Rose Quartz (rose/copper) and Sandstone (terracotta/olive).
  Light tinted header panels, coloured rules, chips, zebra tables and
  declaration cards carry the theme; saturated ink is reserved for text and thin
  rules, so the PDF stays crisp without heavy ink coverage.
- **Preview colour picker**: all five palette cards sit directly in the preview
  footer — between **Back to edit** and **Pay** on desktop, and in a compact row
  above the buttons on phones. Selecting a card rebuilds the watermarked preview
  in place and stores the choice in the draft, paid record and PDF. The ↺ button
  resets to the layout's signature palette.
- **Back / Continue on every screen.** Continue validates only the current
  screen; the final Preview validates everything, paints an inline summary and
  jumps to the first screen that needs attention. Errors are scoped, so a new
  screen never opens with stale red text.
- **Reset** in the sticky bar (a compact icon on phones, labelled on wider
  screens) opens a styled confirmation. **Start over** clears the local draft,
  cancels any pending autosave, drops a `?token=` from the URL and returns to the
  Details step; paid CVs stay available through **Find my CV**. The locked
  receipt’s “Start a new CV” button uses the same dialog.
- **Details**: full name, phone, email, an optional target role (printed as the
  CV headline when filled), photo and a collapsed **More details** sub-panel for
  father's name, date of birth and the complete Indian address (Vill/Ward,
  landmark, post office, town, district, state/UT, PIN) with a live one-line
  address preview. The LinkedIn / Portfolio fields stay visible and editable on
  every layout; Fresher Clean’s renderer simply omits them from the output.
- **Photo sheet**: the cropper is a bottom sheet on phones and an inline panel on
  desktop. Drag/pinch/zoom, Reset and Use photo; **Cancel restores the previous
  photo**. Export is always a 300×300 px JPEG under ~80 KB. The upload control is
  a real button (keyboard accessible) and the sheet traps focus and closes on
  Escape.
- **Summary**: 5 sample chips, a live `0 / 700` counter and a single line of
  guidance.
- **Experience**: choose **Student / Fresher** or **Working professional**. Roles
  become collapsible cards with a one-line summary (“Sales Executive · Reliance
  Retail · 2022 – 2024”) and optional key achievements. Freshers see academic
  project cards instead.
- **Education ladder**: starts empty — tap 10th/SSC, 12th/Intermediate,
  Graduation, Post-Graduation or Computer Certification to add only the levels
  you completed. Each card is collapsible with the right school/college/institute
  label and a percentage **or** CGPA score. Removed levels keep their answers and
  return as “add back” tiles.
- **Skills & languages**: nine ready-made skill chips plus free text (capped at
  12), the Indian language combobox with per-language proficiency, certificates
  and a collapsible declaration (on by default, editable).
- On-demand preview: the template is rendered off-screen, rasterised to a canvas
  and **watermarked in the pixels** (four diagonal watermark lines, a footer strip
  and a template badge). The whole A4 sheet is scaled to fit the preview box in
  both directions — no clipped edges, no scrollbars. A shared fit guard keeps the
  CV on one page: short content gets a gentle comfort pass, long content is
  tightened through three density steps, and the paid PDF uses the same class.
- Demo payment with `DEMO_MODE`, then a crisp one-page A4 PDF download, a
  Reference ID, WhatsApp sharing and a read-only locked receipt view.
- Drafts auto-save to `localStorage`; reloading resumes at the first incomplete
  screen. Paid records can be recovered later.
- Step 1 opens with a compact, professional trust pitch: ATS-friendly layouts,
  five guided auto-saved steps, WhatsApp-shareable PDFs, the lowest cost,
  a struck regular price and trust chips (no sign-up, no card to start, free
  preview, secure checkout). It stays readable at 360px and never scrolls
  sideways.
- A site footer links **Contact**, **Privacy**, **Terms** and the refund policy,
  shows the support email, phone, hours and registered address, and sits clear of
  the fixed wizard bar. The brand mark is the real `logo.png` icon at 36px.
  Below 768px the brand sits on its own row and the policy links and support
  details pair into a compact two-column grid under muted **Policies** /
  **Support** labels; the footer reserves the bar's height (plus the phone's
  safe-area inset) so nothing is crowded when scrolled to the bottom.

## Policies, pricing & refunds

- **Brand:** CVDesk, a product of Pixara Solutions.
- **Support:** hello@cvdesk.in · +91 88110 08135 (9:00 AM – 4:00 PM) ·
  Lakhimpur, Assam, 787001.
- **Pricing:** launch offer **₹15 / ₹20 / ₹25** per template (regular ₹30 / ₹49 /
  ₹99), **inclusive of applicable taxes**. The offer price is the amount shown on
  the Pay button and charged at checkout; regular prices are shown for comparison.
- **Digital delivery:** a watermarked preview is shown before payment; the clean
  A4 PDF downloads immediately after a verified payment. Nothing is shipped.
- **Refund rule:** no refund after successful CV generation. For a technical
  error, request a refund by email within 24 hours with payment proof and
  relevant case proof — see `terms.html#refund-cancellation`.

`contact.html`, `privacy.html` and `terms.html` are plain HTML with no app
JavaScript, so they render even with scripts disabled, and they share the same
CSS tokens and footer as the builder.

## File structure

```
index.html            single-page wizard + modals + repeatable blueprints
contact.html          support channels, payment/refund help, business details
privacy.html          drafts, paid records, payments, retention, deletion
terms.html            terms, tax-inclusive pricing, digital delivery, refund policy
css/style.css         app chrome, step-1 pitch, preview layout/colour pickers, footer, policy pages
css/templates.css     A4 sheet, template layout + palette tokens, @media print
css/palettes.css      five print-friendly CV palettes (.cv-palette--*)
js/config.js          DEMO_MODE, site URL, Supabase/Razorpay keys, CDN URLs, limits
js/palettes.js        palette registry, defaults and resolved palette classes
js/templates.js       template registry + palette-aware HTML renderers
js/cropper.js         in-place 300×300 JPEG cropper/compressor
js/preview-guard.js   html2canvas loader, watermarked raster preview, 1-page fit/fill guard
js/storage.js         draft/records persistence (localStorage ⇄ Supabase)
js/app.js             wizard controller, validation, payments, palette picker, PDF export
logo.png              brand mark + any-size favicon source
favicon-64.png        64px tab icon
apple-touch-icon.png  180px opaque iOS icon
og-image.png          1200×630 social preview
robots.txt            crawl rules + sitemap location
sitemap.xml           public URLs for search engines
netlify.toml          Netlify publish directory + temporary demo noindex header
.gitignore            local secrets, dependencies and OS noise
```

## Run locally

ES modules do not load from `file://`, so use any static server:

```bash
cd path/to/CV
python -m http.server 5173
# open http://localhost:5173
```

`npx serve .` or the VS Code Live Server extension work too. The app shows a
warning banner if it detects `file://`.

## Deploy

The production target is **Netlify** with **Cloudflare** managing DNS for
`cvdesk.in`.

1. In Netlify, import the GitHub repository. `netlify.toml` supplies the publish
   directory (`.`); leave the build command empty. No environment variables are
   needed for the demo.
2. Add `cvdesk.in` in Netlify → Domain management. Netlify also adds
   `www.cvdesk.in`; set the apex as the primary domain.
3. In Cloudflare DNS, remove the old parked apex A/AAAA records and the old
   `www` CNAME, then use the targets shown in Netlify's pending DNS panel:
   - `CNAME @` → `apex-loadbalancer.netlify.com` (DNS only)
   - `CNAME www` → `<your-site>.netlify.app` (DNS only)
   - Cloudflare flattens the apex CNAME. Use the High-Performance Edge target
     instead if Netlify's dashboard shows one.
4. Let Netlify issue HTTPS before enabling the Cloudflare proxy. If the orange
   cloud is enabled later, set Cloudflare SSL/TLS to **Full (strict)** and test
   for redirect loops.
5. `netlify.toml` currently sends `X-Robots-Tag: noindex, nofollow` so the
   demo checkout cannot be indexed. Remove that header block only after the
   paid Razorpay/Supabase flow is live.

`robots.txt` points crawlers at `https://cvdesk.in/sitemap.xml`; the canonical
and Open Graph tags already reference `https://cvdesk.in/`.

**Vercel alternative:** import the repo, framework preset **Other**, empty build
command, output directory `.`.

## Configuration (`js/config.js`)

```js
demoMode: true,                 // simulated payment, no money moves
supabase: { url: '', anonKey: '' },
razorpay: { keyId: '', createOrderFn: 'create-order', verifyFn: 'verify-payment' }
```

Set `demoMode: false` **and** fill the Supabase + Razorpay values to switch to the
live flow. Template caps and PDF tuning (`scale`, JPEG quality, A4 size) also live
in that file.

## Payment flow

1. `initiatePayment(cvData, templateId)` in `js/app.js`.
2. Demo mode resolves `{ ok, paymentId: 'DEMO-YYYYMMDD-XXXXX', referenceId, amount }`.
3. Live mode calls the `create-order` Edge Function, opens Razorpay Checkout, then
   calls `verify-payment`. **Nothing unlocks until the signature is verified.**
4. On success the record is saved (`is_paid = true`, `is_locked = true`), the draft
   is cleared, the PDF downloads immediately and the view becomes read-only.
5. `downloadPdf()` mounts the paid sheet off-screen, rasterises it with
   **html2canvas** (pinned to `scrollX/scrollY = 0`) and places the image at
   `(0, 0, 210mm, ≈296.4mm)` with **jsPDF**. html2pdf is intentionally not used:
   it clones the sheet into its own centred overlay, which shifted the capture
   and left the CV in the top-left corner of the page.

Edge Functions (sketch):

```ts
// supabase/functions/verify-payment/index.ts
import { createHmac } from 'node:crypto';

Deno.serve(async (req) => {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();
  const expected = createHmac('sha256', Deno.env.get('RAZORPAY_KEY_SECRET')!)
    .update(`${razorpay_order_id}|${razorpay_payment_id}`)
    .digest('hex');

  if (expected !== razorpay_signature) {
    return Response.json({ verified: false }, { status: 400 });
  }
  // Insert the cv_records row here with the service-role key, then:
  return Response.json({ verified: true, reference_id: `CVG-${Date.now()}` });
});
```

## Supabase schema (PostgreSQL JSON + Storage)

```sql
create extension if not exists pgcrypto;

create table if not exists public.cv_records (
  id uuid primary key default gen_random_uuid(),
  payment_id text not null unique,
  reference_id text,
  download_token uuid not null default gen_random_uuid(),
  template_id text not null,
  amount integer not null check (amount >= 0),
  provider text not null default 'razorpay',
  mobile text not null,
  cv_data jsonb not null,
  is_paid boolean not null default true,
  is_locked boolean not null default true,
  pdf_path text,
  created_at timestamptz not null default now()
);

alter table public.cv_records enable row level security;
-- Intentionally no table policies: anon cannot select or insert directly.
```

```sql
-- Used by js/storage.js saveCVRecord() as a best-effort client backup.
create or replace function public.save_cv_record(p_payload jsonb)
returns public.cv_records
language plpgsql security definer set search_path = public as $$
declare v_row public.cv_records;
begin
  insert into public.cv_records (
    payment_id, reference_id, download_token, template_id, amount,
    provider, mobile, cv_data, is_paid, is_locked
  ) values (
    p_payload->>'payment_id',
    p_payload->>'reference_id',
    coalesce((p_payload->>'download_token')::uuid, gen_random_uuid()),
    p_payload->>'template_id',
    coalesce((p_payload->>'amount')::int, 0),
    coalesce(p_payload->>'provider', 'razorpay'),
    regexp_replace(coalesce(p_payload->>'mobile', ''), '\D', '', 'g'),
    p_payload->'cv_data', true, true
  )
  on conflict (payment_id) do update
    set cv_data = excluded.cv_data
  returning * into v_row;

  return v_row;
end $$;

grant execute on function public.save_cv_record(jsonb) to anon, authenticated;
```

```sql
-- Recovery by Payment ID + the mobile number used at checkout.
create or replace function public.lookup_cv(p_payment_id text, p_mobile text)
returns setof public.cv_records
language sql security definer set search_path = public as $$
  select * from public.cv_records
  where payment_id = p_payment_id
    and is_paid
    and right(regexp_replace(mobile, '\D', '', 'g'), 10)
      = right(regexp_replace(p_mobile, '\D', '', 'g'), 10)
  limit 1;
$$;

-- Recovery from an unguessable ?token= link.
create or replace function public.lookup_cv_by_token(p_token text)
returns setof public.cv_records
language sql security definer set search_path = public as $$
  select * from public.cv_records
  where download_token::text = p_token and is_paid
  limit 1;
$$;

grant execute on function public.lookup_cv(text, text) to anon, authenticated;
grant execute on function public.lookup_cv_by_token(text) to anon, authenticated;
```

Storage bucket for the optional PDF mirror:

```sql
insert into storage.buckets (id, name, public)
values ('cv-pdfs', 'cv-pdfs', false)
on conflict (id) do nothing;

create policy "service role writes cv pdfs"
on storage.objects for insert to service_role
with check (bucket_id = 'cv-pdfs');
```

Notes:

- Lookups require **both** the Payment ID and the last 10 digits of the mobile
  number, or the unguessable `download_token`, so the table is not enumerable.
- For a hardened production setup, insert records inside `verify-payment` with the
  service-role key and remove the anon grant on `save_cv_record`. The client
  already falls back to a local copy if the RPC is rejected.
- Add rate limiting (Supabase Edge Function or a reverse proxy) if you expose the
  lookup RPCs publicly.

## Data contract (`cvData`)

```js
{
  schemaVersion: 2,
  templateId: 'fresher_clean' | 'modern_grid' | 'executive_corp',
  paletteId: 'violet' | 'emerald' | 'midnight' | 'rose' | 'sandstone' | '',
                                                // '' = the template's default palette
  personal: {
    fullName,
    targetRole, phone, email,              // targetRole optional everywhere; links blanked on Fresher Clean
    fatherName, dob,                       // dob is yyyy-mm-dd, printed as "12 Mar 2002"
    address: { village, landmark, postOffice, town, district, state, pin },
    linkedin, portfolio, photo
  },
  summary: '',
  experience: { isFresher: false, items: [{ title, company, start, end, current, bullets: [] }] },
  projects: [{ title, year, bullets: [] }],     // rendered only when isFresher
  education: [                                  // one slot per level, `removed` hides a card
    { level: 'ssc',                  institution, course, year, scoreMode: 'percent' | 'cgpa', score, removed: false },
    { level: 'hsc',                  … },
    { level: 'graduation',           … },
    { level: 'postGraduation',       … },
    { level: 'computerCertification', … }
  ],
  skills: [],                                   // strings, capped at 12
  languages: [{ name, level }],                 // level: Native | Fluent | Intermediate | Basic
  certifications: [],                           // printed on all three templates, under the skills
  declaration: { enabled: true, text: '' },
  meta: { createdAt, updatedAt, is_paid, is_locked, payment }
}
```

`js/templates.js` only ever reads this object, so adding a template means adding one
`render(cvData)` function to the registry — nothing else changes. Legacy v1 drafts
(single `city`, free-form education array, string languages) are normalised by
`mergeWithDefaults()` in `js/app.js`; drafts and paid records saved under the old
`cvgenie.*` or `cvstudio.*` keys are copied to the `cvdesk.*` keys once on first
load (newest set first), so nothing is lost across the renames.

## Security notes — read before going live

- **Watermarking is a deterrent, not DRM.** The preview is a flat canvas with the
  watermark baked into the pixels, so it cannot be removed with CSS/DevTools, but
  the renderer is public JS and the draft lives in the user's own `localStorage`.
  A determined user can re-render their own data. Real enforcement = generate and
  serve the PDF server-side (Supabase Edge Function) only after a verified payment
  webhook.
- All user text is HTML-escaped in `js/templates.js`; photos must be well-formed
  `data:image/(jpeg|png|webp);base64,…` URLs, otherwise they are dropped.
- Only the Supabase **anon** key belongs in `js/config.js`. Never ship the service
  role key or Razorpay secret.
- `localStorage` recovery works on the same device/browser only. Cross-device
  recovery needs the Supabase project configured.
- The demo payment is clearly logged to the console (`DEMO_MODE is on`).

## QA checklist (Chrome DevTools mobile emulation)

1. At 360×640 the Step 1 trust pitch is readable without horizontal scrolling;
   target role, LinkedIn and Portfolio stay visible and enabled on every
   template. Continue reaches all five form screens.
2. Details → Continue without a name, phone or email stays on Details and paints
   only those errors. Leave the target role blank → Details still counts as
   complete. Fill the rest, Continue → Summary opens clean (no stale red text).
3. Upload a photo → on a phone the crop bottom sheet opens with focus on **Use
   photo**; drag/zoom update the thumbnail; **Cancel** or Escape restores the
   previous photo and closes the sheet; **Use photo** stores a square image under
   80 KB.
4. Open **More details** → the address preview updates as town/village/PIN are
   typed; a 5-digit PIN is rejected on Preview.
5. Summary → the counter updates and a sample chip fills the textarea; Continue
   without 40 characters stays on the screen with one inline error.
6. Experience → Student/Fresher hides roles and shows academic projects; Working
   professional restores roles. Add a role and check the collapsed summary line
   (“Job title · Company · dates”); the 4-role cap disables the add button.
7. Education → the five add tiles are visible; adding Graduation creates a card
   with college labels; Percentage ↔ CGPA changes the placeholder; Remove sends
   the level back to the add tiles with its answers kept.
8. Skills → three chips + one language satisfy Continue; the 12-skill cap disables
   the remaining presets; declaration text is editable when the toggle is on.
9. Back from Skills → Education, then Continue returns to Skills. The final
   action reads **Preview & Choose Layout**.
10. Reset (the ↺ icon in the strip, labelled “Reset” from 600 px) opens the
    confirmation with **Keep editing** focused. Cancel restores focus to Reset.
    **Start over** empties every field, returns to Details, clears the stored
    draft (reloading starts fresh) and leaves paid records under **Find my CV**.
11. Reload → the draft restores and the wizard resumes at the first incomplete
    screen (or the last screen when everything is complete).
12. Empty required data → Preview shows the inline summary, opens the first bad
    screen and focuses the field. Fix everything → the watermarked preview fits
    the A4 sheet in both axes, with fill/density classes that the paid PDF reuses.
13. Smart default cases: fresher / zero roles → Fresher Clean; one clean role →
    Structured Pro; two roles or one role with achievements/certifications →
    Executive Experience. The **Best fit** badge and rationale line match.
14. Preview → three layout tabs show name, offer price, struck regular price and
    update the canvas, overflow warning and Pay CTA on tap. Keyboard arrows move
    focus; Space/Enter selects. The five palette cards sit directly in the footer
    between **Back to edit** and **Pay**. Choose **Rose Quartz** → the watermarked
    CV recolours in place, the selected card updates, the draft stores
    `paletteId` and the paid PDF uses the same palette. Reload → the palette is
    restored. The ↺ button returns to the layout's signature palette.
15. Pay (demo) → the charged amount matches the launch offer (₹15/₹20/₹25), not
    the regular price; the PDF downloads as `Firstname_Lastname_CV.pdf` with
    exactly one A4 page; locked receipt Download again, WhatsApp and Copy
    reference ID work. “Start a new CV” opens the same reset dialog.
16. Find my CV → Payment ID + checkout mobile restores the locked CV; a
    `?token=…` link unlocks automatically.
17. Check 320, 360, 390, 414, 768, 1024 and 1440 px: no horizontal scroll, the
    photo sheet only appears below 600 px, the desktop rail sits beside the form,
    the reset control fits the strip, the layout tabs and offer line stay readable
    at 360 px, the palette cards stay between Back/Pay on desktop and wrap above
    them below 700 px, and the floating footer never covers the crop controls.
18. Keyboard-only pass: Tab through the wizard, reset dialog focus/cancel, focus
    trap in the photo sheet, Escape closes it and returns focus to **Upload
    photo**. In Preview, arrow keys move between layout tabs, Space/Enter selects,
    then Tab to the palette cards and do the same; the ↺ button resets the colour.

## Browser support

Modern evergreen browsers (Chrome, Edge, Firefox, Safari 15+). Pinch-zoom,
`navigator.share({ files })`, `Intl` date formatting and canvas/JPEG export are
used with graceful fallbacks. Web Share with files needs HTTPS or `localhost`.


