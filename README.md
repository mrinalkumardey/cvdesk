# CVDesk — instant A4 CV generator

**Live at [cvdesk.in](https://cvdesk.in)** — a mobile-first, zero-build static
app that turns a short form into a print-ready, ATS-friendly A4 CV. Vanilla HTML5
+ CSS3 + ES modules; no framework, no bundler, no `node_modules`. Deploy by
dragging the folder onto Netlify or Vercel.

| Template | Tier | Preview | Signature palette & ideal for |
| --- | --- | --- | --- |
| **Fresher Clean** (`fresher_clean`) | **Free** | Clean thumbnail, clean PDF | **Violet Sunrise** — students & freshers, single column, photo, education table, academic projects |
| **Structured Pro** (`modern_grid`) | **₹15** | Watermarked thumbnail | **Emerald Oasis** — all-rounders, 32% tinted sidebar + 68% main column |
| **Executive Experience** (`executive_corp`) | **₹25** | Watermarked thumbnail | **Midnight Gold** — experienced, bold header bar, competency grid, chronological roles |
| **Tech Split** (`tech_split`) | **₹25** | Watermarked thumbnail | **Graphite Teal** — rounded dark rail, photo/initials badge, compact contact strip |
| **Vanguard Crest** (`vanguard_crest`) | **₹25** | Watermarked thumbnail | **Heritage Navy** — top-left shield crest, right profile/contact block, single-column timeline |
| **Executive Navy** (`executive_navy`) | **₹25** | Watermarked thumbnail | **Deep Navy Slate** — light slate monogram rail, ruled navy sections, tinted contact pill, node timeline |
| **Centered Executive** (`centered_exec`) | **₹25** | Watermarked thumbnail | **Platinum Cobalt** — centered avatar/header, three-column achievements strip, full-width dividers |

Each layout always renders in its own signature palette; there is no colour
picker. The seven templates are compared side by side in the preview modal and
prices are enforced server-side (see `TEMPLATE_PRICES_PAISE`).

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
- **Seven-template comparison grid**: one tap on *Preview & Choose Layout* opens
  a grid of all seven layouts, each rendered with the user's **own form data** as
  a low-resolution thumbnail (420 px on phones, 520 px on desktop). Paid layouts
  (₹15 / ₹25) carry a baked-in watermark; **Fresher Clean previews completely
  clean**. The grid is **two columns on mobile**, three on tablets and four on
  wide screens, so every card stays readable without a second inspect modal. Price
  pills are colour-coded per tier (green **Free**, amber **₹15**, cobalt **₹25**)
  with the smart **Best fit** badge beside them. The selected layout renders
  first; the rest fill in progressively and are cached by a hash of the submitted
  data.
- **Single-tap selection with a tier-aware CTA**: tapping a card highlights it,
  stores the choice in the draft and updates the footer button to **Download
  PDF** (Free), **Pay ₹15 & Download PDF** (Structured Pro) or **Pay ₹25 &
  Download PDF** (premium). `← Back to edit` returns straight to the form — there
  is no intermediate preview step.
- **Free + paid layouts:** **Fresher Clean** downloads free with no card.
  **Structured Pro** is a one-time **₹15**; **Executive Experience**, **Tech
  Split**, **Vanguard Crest**, **Executive Navy** and **Centered Executive** are
  **₹25** each, taxes included. Full-resolution PDFs are always clean; only the
  paid comparison thumbnails (₹15 / ₹25) carry the watermark, while Fresher Clean
  previews clean.
- **Nine print-friendly palettes** in total, each applied as a layout's fixed
  signature theme: Violet Sunrise (indigo/coral), Emerald Oasis (emerald/amber),
  Midnight Gold (navy/gold), Rose Quartz (rose/copper), Sandstone
  (terracotta/olive), Graphite Teal, Heritage Navy, Deep Navy Slate and Platinum
  Cobalt. Light tinted panels, coloured rules, chips, zebra tables and
  declaration cards carry the theme; saturated ink is reserved for text and thin
  rules, so the PDF stays crisp without heavy ink coverage.
- **No colour picker**: the preview grid never asks the user to choose a colour.
  Every layout keeps its best-matched palette everywhere — preview, paid record
  and PDF — and legacy drafts that stored a `paletteId` are rendered in the
  layout's signature palette.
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
- On-demand preview: the selected template is rendered off-screen and rasterised
  to a canvas. The **comparison grid renders all seven layouts with the user's own
  data as low-resolution thumbnails (420–520 px wide)**; paid layouts get a
  diagonal watermark, a footer strip and a template badge baked into the pixels so
  the previews cannot be cleaned up in DevTools, while the free **Fresher Clean**
  card renders clean. The full-resolution PDF export never goes through the
  watermark path and is always clean. A shared fit guard keeps the CV on one page:
  short content gets a gentle comfort pass, long content is tightened through three
  density steps, and the PDF export uses the same class.
- **Free downloads skip payment.** Fresher Clean generates the clean PDF instantly
  and keeps your draft in the builder so you can edit and download again at no
  cost. **Structured Pro (₹15)** and the five **₹25** layouts run through the
  Razorpay flow (live checkout), producing a one-page A4 PDF,
  a Reference ID, WhatsApp sharing and a read-only locked receipt view.
- Drafts auto-save to `localStorage`; reloading resumes at the first incomplete
  screen. A draft is deleted automatically `CONFIG.draftRetentionMinutes`
  (30 minutes) after the last edit — and the clearing is announced with a toast
  — so a return visit days later starts clean instead of repopulating the form.
  Paid records are never expired and can be recovered later.
- Step 1 opens with a compact, professional trust pitch: ATS-friendly layouts,
  five guided auto-saved steps, WhatsApp-shareable PDFs, **one free layout** and
  trust chips (Easy Download, no card for the free CV, free preview, secure
  checkout). It stays readable at 360px and never scrolls sideways.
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
- **Pricing:** **Fresher Clean** is **free** (no card, watermarked preview only).
  **Structured Pro** is **₹15** and **Executive Experience**, **Tech Split**,
  **Vanguard Crest**, **Executive Navy** and **Centered Executive** are **₹25**
  each, **inclusive of applicable taxes** — the price shown on the button is the
  amount charged at checkout, and the server price map is the source of truth.
- **Digital delivery:** Fresher Clean downloads the clean A4 PDF immediately. The
  paid layouts download the clean A4 PDF after a verified payment. Nothing is
  shipped.
- **Refund rule (paid layouts only):** no refund after successful CV generation.
  For a technical error, request a refund by email within 24 hours with payment
  proof and relevant case proof — see `terms.html#refund-cancellation`. Fresher
  Clean involves no payment.

`contact.html`, `privacy.html` and `terms.html` are plain HTML with no app
JavaScript, so they render even with scripts disabled, and they share the same
CSS tokens and footer as the builder.

## File structure

```
index.html            single-page wizard + modals + repeatable blueprints
contact.html          support channels, payment/refund help, business details
privacy.html          drafts, paid records, payments, retention, deletion
terms.html            terms, tax-inclusive pricing, digital delivery, refund policy
css/style.css         app chrome, preview comparison grid, footer, policy pages
css/templates.css     A4 sheet, seven template layouts + palette tokens, @media print
css/palettes.css      nine print-friendly CV palettes (.cv-palette--*)
js/config.js          live/demo switch, site URL, Supabase/Razorpay keys, CDN URLs, limits
js/palettes.js        palette registry, per-layout signature palette defaults
js/templates.js       template registry (7 layouts) + palette-aware HTML renderers
js/cropper.js         in-place 300×300 JPEG cropper/compressor
js/preview-guard.js   html2canvas loader, thumbnail raster (paid layouts watermarked), 1-page fit/fill guard
js/storage.js         draft/records persistence (localStorage ⇄ Supabase)
js/app.js             wizard controller, validation, comparison grid, payments, PDF export
supabase/functions/create-order/index.ts    Razorpay order creation (server-side price)
supabase/functions/verify-payment/index.ts  Razorpay signature + payment/amount check
supabase/functions/_shared/payments.ts      shared price map, HMAC, CORS + auth helpers
logo.png              brand mark + any-size favicon source
favicon-64.png        64px tab icon
apple-touch-icon.png  180px opaque iOS icon
og-image.png          1200×630 social preview
robots.txt            crawl rules + sitemap location
sitemap.xml           public URLs for search engines
netlify.toml          Netlify publish dir + /supabase/* block
.editorconfig         UTF-8 + CRLF guard so source files are never mis-encoded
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

All source files are UTF-8 without a BOM, and `.editorconfig` pins the charset
for editors that honour it (line endings vary by file: app pages CRLF, SEO
landing pages LF). Never re-save `css/`, `js/` or the HTML pages as ANSI /
Windows-1252: that once turned the full-width plus/minus, the check mark and
every em dash in `css/style.css` into runs of Latin-1 characters. The `content`
values are now CSS escapes (`\FF0B`, `\2212`, `\2713`), which survive any
encoding accident.

## Deploy

The production target is **Netlify** with **Cloudflare** managing DNS for
`cvdesk.in`.

1. In Netlify, import the GitHub repository. `netlify.toml` supplies the publish
   directory (`.`); leave the build command empty. Netlify needs no environment
   variables — the Razorpay secret and the Supabase service key live in Supabase
   Function secrets, and only the publishable key ships in `js/config.js`.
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
5. Indexing: `netlify.toml` no longer sends `X-Robots-Tag: noindex` — live
   checkout is on, so `robots.txt` and `sitemap.xml` are public. Re-add a
   `[[headers]]` block with that tag only if you ever deploy a staging copy that
   must stay out of search results.

`robots.txt` points crawlers at `https://cvdesk.in/sitemap.xml`; the canonical
and Open Graph tags already reference `https://cvdesk.in/`.

**Vercel alternative:** import the repo, framework preset **Other**, empty build
command, output directory `.`.

## Configuration (`js/config.js`)

```js
const RAZORPAY_KEY_ID = '';      // public key id (rzp_live_… / rzp_test_…)
const SUPABASE_URL = '';         // https://<project>.supabase.co
const SUPABASE_PUBLISHABLE_KEY = ''; // sb_publishable_… (safe to ship)

demoMode: FORCE_DEMO_MODE || !LIVE_PAYMENTS_READY, // derived, see below
razorpay: { keyId: RAZORPAY_KEY_ID, createOrderFn: 'create-order', verifyFn: 'verify-payment' }
```

Use the **publishable key** (`sb_publishable_…`), never the secret key. It is
sent in the `apikey` header for REST, RPC and Storage calls via the shared
`supabaseHeaders()` helper, so the app does not depend on the legacy anon JWT.

**Live checkout is on.** `FORCE_DEMO_MODE` is `false` in `js/config.js`, the
Razorpay key id is a live key and the Supabase project is provisioned, so the
Executive/premium CTAs charge the real tier price. The prerequisites, all in
place: `create-order` + `verify-payment` deployed, `RAZORPAY_KEY_ID` /
`RAZORPAY_KEY_SECRET` set as function secrets, and the `save_cv_record`,
`lookup_cv`, `lookup_cv_by_token` RPCs created with `cv_records` behind RLS.

`CONFIG.demoMode` is still derived: clear any of the three public values and it
falls back to the simulated flow automatically (no money moves, `DEMO-…` ids).
Set `FORCE_DEMO_MODE = true` to simulate on a fully configured project — useful
for staging, never for production.

### Redeploy the functions after any price or layout change

`js/templates.js` (browser) and `supabase/functions/_shared/payments.ts` (server)
both define the tier prices, and the server is the source of truth. When the two
drift, checkout answers **“This layout does not require payment.”** for a layout
the comparison grid is happily selling — that is what a stale deployment looks
like, and it silently breaks every newly priced layout.

```bash
node tools/check-prices.mjs        # fails when the two maps disagree
supabase functions deploy create-order verify-payment
```

`create-order` distinguishes a genuinely free layout from an id this deployment
has never seen (`"…is not available for checkout yet…"`, logged with the id), so
a stale deploy shows up in the function logs instead of masquerading as “free”.


**Never** put `RAZORPAY_KEY_SECRET` in `js/config.js` — it belongs only in
Supabase Function secrets. Template caps and PDF tuning (`scale`, JPEG quality,
A4 size) also live in this file.

## Download & payment flow

**Free layout (Fresher Clean)** — `handlePay()` detects a free template via
`isFreeTemplate()` and calls `handleFreeDownload()`: there is no gateway call, no
stored record and no watermark. The clean PDF downloads immediately and the draft
stays in the builder, so the user can edit and download again at no cost.

**Paid layouts (Structured Pro ₹15 · Executive Experience, Tech Split, Vanguard
Crest, Executive Navy, Centered Executive ₹25)**

1. `initiatePayment(cvData, templateId)` in `js/app.js`.
2. **Demo mode** resolves `{ ok, paymentId: 'DEMO-YYYYMMDD-XXXXX', referenceId, amount }`.
3. **Live mode**:
   - `create-order` (Supabase Edge Function) creates a Razorpay order from the
     **server-side** price map and returns `{ id, amount, currency }`. The browser
     cannot change the amount.
   - Razorpay Checkout opens with that order. The `handler` posts the three
     Razorpay ids to `verify-payment`.
   - `verify-payment` recomputes the HMAC-SHA256 signature, fetches the payment
     and order from Razorpay and checks the status and amount. **Nothing unlocks
     until it returns `{ verified: true }`.**
4. On success the record is saved (`is_paid = true`, `is_locked = true`), the draft
   is cleared, the PDF downloads immediately and the view becomes read-only.
5. `downloadPdf()` mounts the paid sheet off-screen, rasterises it with
   **html2canvas** (pinned to `scrollX/scrollY = 0`) and places the image at
   `(0, 0, 210mm, ≈296.4mm)` with **jsPDF**. html2pdf is intentionally not used:
   it clones the sheet into its own centred overlay, which shifted the capture
   and left the CV in the top-left corner of the page.

### Payment backend (`supabase/functions/`)

| File | Purpose |
| --- | --- |
| `create-order/index.ts` | Creates a Razorpay order with the **server-side** price (`TEMPLATE_PRICES_PAISE`: Structured Pro ₹15 = 1500 paise, the five premium layouts ₹25 = 2500 paise); rejects free layouts and amount tampering. |
| `verify-payment/index.ts` | Recomputes the HMAC-SHA256 signature, fetches the payment + order from Razorpay, captures an `authorized` payment (requires `captured`), checks the amount, then returns `{ verified: true, reference_id, amount }`. |
| `_shared/payments.ts` | CORS/JSON helpers, price map, HMAC + constant-time compare, Razorpay Basic-auth helper. |

Deploy once with the Supabase CLI:

```bash
supabase login
supabase link --project-ref <your-project-ref>
supabase secrets set RAZORPAY_KEY_ID=rzp_live_xxx RAZORPAY_KEY_SECRET=xxx
supabase functions deploy create-order --no-verify-jwt
supabase functions deploy verify-payment --no-verify-jwt
```

`--no-verify-jwt` keeps the functions callable from the static site using the
publishable key in the `apikey` header (no user JWT required). They stay safe: the
Razorpay **secret** lives only in the function environment, and `verify-payment`
only succeeds for a genuine, captured payment whose signature and amount check
out. If you later add Supabase Auth, you can deploy without the flag and send the
signed-in user's access token instead.

`create-order` returns `{ error: … }` with a 4xx/5xx status on failure, and the
browser surfaces that message instead of a bare status code.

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
  templateId: 'fresher_clean' | 'modern_grid' | 'executive_corp' | 'tech_split'
            | 'vanguard_crest' | 'executive_navy' | 'centered_exec',
  paletteId: '',                                // always blank: layouts use their signature palette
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

- **Watermarking is a deterrent, not DRM.** Every paid comparison thumbnail is a
  flat canvas with the watermark baked into the pixels, so it cannot be removed
  with CSS/DevTools, but the renderer is public JS and the draft lives in the
  user's own `localStorage`. A determined user can re-render their own data. Real
  enforcement = generate and serve the PDF server-side (Supabase Edge Function)
  only after a verified payment webhook. The free Fresher Clean preview and every
  full-resolution PDF download are intentionally unwatermarked.
- All user text is HTML-escaped in `js/templates.js`; photos must be well-formed
  `data:image/(jpeg|png|webp);base64,…` URLs, otherwise they are dropped.
- Only the Supabase **publishable** key (`sb_publishable_…`) and the public
  Razorpay **key id** belong in `js/config.js`. The Razorpay **key secret** and the
  Supabase **secret** key stay server-side (function secrets / backend only).
- Because the PDF renderer is public JS, payment is enforced by the *server*
  signature/amount check in `verify-payment`; a determined user can still render
  their own data client-side. For hard enforcement, generate the PDF server-side
  after the verified webhook.
- `localStorage` recovery works on the same device/browser only. Cross-device
  recovery needs the Supabase project configured.
- In demo mode the simulated payment is logged to the console, naming the exact
  `js/config.js` values that would switch that build to live Razorpay.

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
    draft (reloading starts fresh) and leaves paid Executive records under **Find my CV**.
11. Reload → the draft restores and the wizard resumes at the first incomplete
    screen (or the last screen when everything is complete). Set `meta.savedAt`
    in `cvdesk.draft.v1` to more than 30 minutes ago and reload → the form opens
    empty, the key is deleted and the “draft was cleared” toast explains why.
12. Empty required data → Preview shows the inline summary, opens the first bad
    screen and focuses the field. Fix everything → the comparison grid fills with
    all seven thumbnails rendered from that data (never blank or sample layouts),
    each balanced to one A4 page with the fill/density classes the PDF reuses. The
    six paid cards are watermarked; **Fresher Clean is clean** (no diagonal tiles,
    no footer strip, no badge).
13. Smart default cases: fresher / zero roles → Fresher Clean; one clean role →
    Structured Pro; two roles or one role with achievements/certifications →
    Executive Experience. The **Best fit** badge and rationale line match.
14. Preview → **two columns at 360 px**, three at 700 px and four at 1200 px. Every
    card shows its thumbnail, name, a colour-coded price pill (green **Free**,
    amber **₹15**, cobalt **₹25**) with the **Best fit** badge beside it, and a
    one-line layout note (`Simple | Best for Fresher`, `Focused Skills | 2-3 Years
    Experience`, …). The selected layout renders first and the status line counts
    up to “All seven previews are ready”. Keyboard arrows move focus, Space/Enter
    selects.
15. Tap each card in turn → the card highlights, the draft stores the choice, the
    offer line changes, and the CTA becomes **Download PDF** (Fresher Clean),
    **Pay ₹15 & Download PDF** (Structured Pro) or **Pay ₹25 & Download PDF**
    (Executive Experience / Tech Split / Vanguard Crest / Executive Navy /
    Centered Executive). Nothing else re-renders and no second modal opens.
16. Free layout → the CTA reads **Download PDF**; tapping it downloads
    `Firstname_Lastname_CV.pdf` immediately with no payment prompt, keeps the draft
    in the builder and shows a success toast. Edit a field and download again — it
    still costs nothing and produces a clean one-page PDF.
17. ₹15 / ₹25 layouts (live Razorpay) → the CTA opens checkout for exactly the
    tier price, the paid PDF has exactly one A4 page and no watermark, and the
    locked receipt’s Download again, WhatsApp and Copy reference ID work. “Start
    a new CV” opens the same reset dialog. For a no-charge rehearsal, flip
    `FORCE_DEMO_MODE` to `true` locally and use `DEMO-…` ids. If any paid card
    answers **“This layout does not require payment.”**, the deployed functions
    are stale — run `node tools/check-prices.mjs` and redeploy them.
18. Find my CV → Payment ID + checkout mobile restores a paid CV; a `?token=…` link
    unlocks automatically. Fresher Clean CVs are not stored.
19. Check 320, 360, 390, 414, 768, 1024 and 1440 px: no horizontal scroll, the
    photo sheet only appears below 600 px, the desktop rail sits beside the form,
    the reset control fits the strip, the tier chips and note stay readable at
    360 px, and the floating footer never covers the crop controls.
20. Keyboard-only pass: Tab through the wizard, reset dialog focus/cancel, focus
    trap in the photo sheet, Escape closes it and returns focus to **Upload
    photo**. In the preview grid arrow keys move between cards, Space/Enter selects,
    and Escape closes the modal back to the form.

## Browser support

Modern evergreen browsers (Chrome, Edge, Firefox, Safari 15+). Pinch-zoom,
`navigator.share({ files })`, `Intl` date formatting and canvas/JPEG export are
used with graceful fallbacks. Web Share with files needs HTTPS or `localhost`.


