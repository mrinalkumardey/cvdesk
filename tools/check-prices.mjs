/**
 * CVDesk — layout price guard.
 *
 * js/templates.js (browser) and supabase/functions/_shared/payments.ts (server)
 * each define what a layout costs. When the two drift, checkout fails in the
 * worst possible way: the server answers "This layout does not require payment."
 * for a layout the UI is happily selling.
 *
 * Run it before deploying the Edge Functions:
 *
 *     node tools/check-prices.mjs
 *
 * Exit code 1 means the client and server price maps disagree.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { TEMPLATES } = await import(pathToFileURL(join(root, 'js', 'templates.js')).href);

const serverSource = readFileSync(
  join(root, 'supabase', 'functions', '_shared', 'payments.ts'),
  'utf8'
);

const block = serverSource.match(/TEMPLATE_PRICES_PAISE[^=]*=\s*\{([\s\S]*?)\};/);
if (!block) {
  console.error('check-prices: TEMPLATE_PRICES_PAISE not found in payments.ts');
  process.exit(1);
}

const serverPrices = new Map();
for (const match of block[1].matchAll(/([a-z0-9_]+)\s*:\s*(\d+)/g)) {
  serverPrices.set(match[1], Number(match[2]));
}

const problems = [];
const freeIds = [];

for (const template of TEMPLATES) {
  const paise = serverPrices.get(template.id);

  if (template.free || Number(template.price) <= 0) {
    freeIds.push(template.id);
    if (paise) {
      problems.push(
        `${template.id}: free in js/templates.js but charged ${paise} paise on the server`
      );
    }
    continue;
  }

  const expected = Number(template.price) * 100;
  if (!paise) {
    problems.push(
      `${template.id}: Rs ${template.price} in js/templates.js but missing from TEMPLATE_PRICES_PAISE`
    );
  } else if (paise !== expected) {
    problems.push(
      `${template.id}: Rs ${template.price} (${expected} paise) in js/templates.js but ${paise} paise on the server`
    );
  }
}

for (const id of serverPrices.keys()) {
  if (!TEMPLATES.some((template) => template.id === id)) {
    problems.push(`${id}: priced on the server but not defined in js/templates.js`);
  }
}

if (problems.length) {
  for (const problem of problems) console.error(`  FAIL  ${problem}`);
  console.error(
    `\ncheck-prices: ${problems.length} mismatch(es). Align the two maps before deploying.`
  );
  process.exit(1);
}

console.log(
  `check-prices: OK - ${serverPrices.size} paid layouts match js/templates.js (${
    freeIds.join(', ') || 'none'
  } free).`
);
