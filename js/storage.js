/**
 * CVDesk — persistence layer.
 *
 * Two interchangeable backends behind one promise-based API:
 *   1. Local demo (localStorage): always available, used when CONFIG.supabase
 *      is blank. Drafts survive reloads on the same device, but only for
 *      CONFIG.draftRetentionMinutes (default 30) after the last write — after
 *      that the draft is deleted instead of repopulating the form.
 *   2. Supabase (PostgreSQL JSON column + Storage bucket): enabled by filling
 *      CONFIG.supabase.url / publishableKey. Lookups go through SECURITY DEFINER
 *      RPCs so the table is never openly selectable (see README.md for the SQL).
 *
 * Payments are verified server-side in production; this module only stores the
 * resulting record.
 */
import { CONFIG, isSupabaseConfigured, supabaseHeaders } from './config.js';

const SCHEMA_VERSION = 2;
const DRAFT_KEY = CONFIG.storageKeys.draft;
const RECORDS_KEY = CONFIG.storageKeys.records;
const LEGACY_KEY_SETS = CONFIG.legacyStorageKeys;

/** A draft not written for this long is deleted on the next load. */
const DRAFT_TTL_MS = Math.max(1, Number(CONFIG.draftRetentionMinutes) || 30) * 60 * 1000;

/* ------------------------------ rename migration --------------------------- */

/**
 * Carries drafts/records written by the earlier CVGenie / CVStudio builds over
 * to the current CVDesk keys. Sets are tried newest first and every legacy key
 * is left untouched as a safety net.
 */
function migrateLegacyStorage() {
  try {
    LEGACY_KEY_SETS.forEach((legacy) => {
      if (!localStorage.getItem(DRAFT_KEY) && localStorage.getItem(legacy.draft)) {
        localStorage.setItem(DRAFT_KEY, localStorage.getItem(legacy.draft));
      }
      if (!localStorage.getItem(RECORDS_KEY) && localStorage.getItem(legacy.records)) {
        localStorage.setItem(RECORDS_KEY, localStorage.getItem(legacy.records));
      }
    });
  } catch (error) {
    console.warn('[storage] Legacy CV data could not be migrated', error);
  }
}

migrateLegacyStorage();

/* --------------------------------- helpers -------------------------------- */

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (error) {
    console.warn('[storage] Could not read', key, error);
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (error) {
    // Most common cause: quota exceeded after a large photo was added.
    console.warn('[storage] Could not write', key, error);
    return false;
  }
}

export function normalizeMobile(value) {
  const digits = String(value || '').replace(/\D/g, '');
  return digits.length > 10 ? digits.slice(-10) : digits;
}

export function makeToken() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `tok-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}

export function isRemoteEnabled() {
  return isSupabaseConfigured();
}

/* ---------------------------------- drafts -------------------------------- */

/** Last-write time (ms) of a stored draft, or 0 when it has no usable stamp. */
function draftSavedAt(draft) {
  const candidates = [draft?.meta?.savedAt, draft?.meta?.updatedAt, draft?.meta?.createdAt];
  for (const value of candidates) {
    const time = Date.parse(value);
    if (Number.isFinite(time)) return time;
  }
  return 0;
}

/**
 * True once a draft has been left untouched for CONFIG.draftRetentionMinutes
 * (default 30). A draft with no timestamp cannot be proven fresh — those were
 * written by builds that cached for ever — so they expire as well.
 */
export function isDraftExpired(draft, now = Date.now()) {
  const savedAt = draftSavedAt(draft);
  return !savedAt || now - savedAt > DRAFT_TTL_MS;
}

/**
 * Cheap check for whether a stale draft held anything a user would miss. An
 * untouched visit still writes an empty draft on `pagehide`, and those must not
 * trigger a “your draft was cleared” message.
 */
function draftHadContent(draft) {
  const personal = draft?.personal || {};
  const has = (value) => String(value || '').trim() !== '';
  return Boolean(
    has(personal.fullName) ||
      has(personal.phone) ||
      has(personal.email) ||
      has(personal.photo) ||
      has(personal.linkedin) ||
      has(draft?.summary) ||
      (Array.isArray(draft?.skills) && draft.skills.length > 0) ||
      (Array.isArray(draft?.languages) && draft.languages.length > 0) ||
      (Array.isArray(draft?.experience?.items) &&
        draft.experience.items.some((item) => has(item?.title) || has(item?.company))) ||
      (Array.isArray(draft?.projects) && draft.projects.some((item) => has(item?.title)))
  );
}

/**
 * Returns the stored draft together with what happened to it, so the UI can
 * explain why the form opened empty. `hadContent` only describes a draft that
 * was dropped for being stale.
 * @returns {{ draft: object|null, expired: boolean, hadContent: boolean }}
 */
export function loadDraftWithStatus() {
  const draft = readJSON(DRAFT_KEY, null);
  if (!draft || typeof draft !== 'object') return { draft: null, expired: false, hadContent: false };

  // v1 (pre-CVDesk) drafts are upgraded in app.js mergeWithDefaults().
  if (draft.schemaVersion !== 1 && draft.schemaVersion !== SCHEMA_VERSION) {
    return { draft: null, expired: false, hadContent: false };
  }

  // Retention guard: an old draft must not repopulate the form, and deleting it
  // also frees the photo it was holding in localStorage.
  if (isDraftExpired(draft)) {
    const hadContent = draftHadContent(draft);
    clearDraft();
    return { draft: null, expired: true, hadContent };
  }

  return { draft, expired: false, hadContent: false };
}

/** Returns the saved draft or null when absent, unsupported or expired. */
export function loadDraft() {
  return loadDraftWithStatus().draft;
}

/**
 * Writes the draft and stamps when it was last touched, so retention never
 * depends on the caller remembering to update `meta`. The stamp goes on a copy
 * to keep storage bookkeeping out of the in-memory CV data.
 */
export function saveDraft(cvData) {
  if (!cvData) return false;
  const payload = {
    ...cvData,
    meta: { ...(cvData.meta || {}), savedAt: new Date().toISOString() }
  };
  return writeJSON(DRAFT_KEY, payload);
}

export function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_KEY);
    return true;
  } catch {
    return false;
  }
}

/* -------------------------------- Supabase -------------------------------- */

async function remoteRpc(functionName, body) {
  const base = CONFIG.supabase.url.replace(/\/+$/, '');
  const response = await fetch(`${base}/rest/v1/rpc/${functionName}`, {
    method: 'POST',
    headers: supabaseHeaders({ 'Content-Type': 'application/json' }),
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    throw new Error(`Supabase ${functionName} failed (${response.status})`);
  }

  const data = await response.json();
  return Array.isArray(data) ? data[0] : data;
}

/** Maps snake_case (Supabase) and camelCase payloads onto one record shape. */
export function normalizeRecord(row) {
  if (!row || typeof row !== 'object') return null;

  const record = {
    payment_id: String(row.payment_id || row.paymentId || '').trim(),
    reference_id: String(row.reference_id || row.referenceId || '').trim(),
    download_token: String(row.download_token || row.downloadToken || '').trim(),
    template_id: row.template_id || row.templateId || CONFIG.defaultTemplateId,
    amount: Number(row.amount || 0),
    provider: row.provider || 'demo',
    mobile: normalizeMobile(row.mobile || ''),
    cv_data: row.cv_data || row.cvData || null,
    is_paid: row.is_paid !== false,
    is_locked: row.is_locked !== false,
    created_at: row.created_at || row.createdAt || new Date().toISOString()
  };

  if (!record.payment_id || !record.cv_data) return null;
  return record;
}

/* -------------------------------- records --------------------------------- */

/**
 * Persists a paid CV record.
 * @param {object} input { payment_id, reference_id, download_token, template_id,
 *                         amount, provider, mobile, cv_data }
 * @returns {Promise<object>} normalized record
 */
export async function saveCVRecord(input = {}) {
  const payload = {
    payment_id: String(input.payment_id || '').trim(),
    reference_id: String(input.reference_id || '').trim(),
    download_token: String(input.download_token || makeToken()).trim(),
    template_id: input.template_id || CONFIG.defaultTemplateId,
    amount: Number(input.amount || 0),
    provider: input.provider || 'demo',
    mobile: normalizeMobile(input.mobile || input.cv_data?.personal?.phone || ''),
    cv_data: input.cv_data || null,
    is_paid: true,
    is_locked: true,
    created_at: new Date().toISOString()
  };

  if (!payload.payment_id) throw new Error('A payment ID is required to save this CV.');
  if (!payload.cv_data) throw new Error('CV data is required to save this CV.');

  if (isRemoteEnabled()) {
    try {
      const saved = normalizeRecord(await remoteRpc('save_cv_record', { p_payload: payload }));
      if (saved) return saved;
    } catch (error) {
      // Never lose a paid CV just because the network hiccuped.
      console.warn('[storage] Supabase save failed, keeping a local copy:', error);
    }
  }

  const database = readJSON(RECORDS_KEY, {});
  database[payload.payment_id] = payload;
  writeJSON(RECORDS_KEY, database);
  return normalizeRecord(payload);
}

/**
 * Looks up a paid CV by Payment ID + the mobile number used at checkout.
 * @returns {Promise<object|null>}
 */
export async function fetchLockedCV({ paymentId, mobile } = {}) {
  const id = String(paymentId || '').trim();
  const phone = normalizeMobile(mobile);
  if (!id || !phone) {
    throw new Error('Payment ID and mobile number are both required.');
  }

  if (isRemoteEnabled()) {
    try {
      const remote = normalizeRecord(await remoteRpc('lookup_cv', { p_payment_id: id, p_mobile: phone }));
      if (remote) return remote;
    } catch (error) {
      console.warn('[storage] Supabase lookup failed, trying this device:', error);
    }
  }

  const database = readJSON(RECORDS_KEY, {});
  const match = Object.values(database)
    .map(normalizeRecord)
    .find(
      (record) =>
        record &&
        record.payment_id.toUpperCase() === id.toUpperCase() &&
        record.mobile === phone
    );

  return match || null;
}

/** Unlocks a record from the ?token=… link in a payment message. */
export async function fetchCVByToken(token) {
  const clean = String(token || '').trim();
  if (!clean) return null;

  if (isRemoteEnabled()) {
    try {
      const remote = normalizeRecord(await remoteRpc('lookup_cv_by_token', { p_token: clean }));
      if (remote) return remote;
    } catch (error) {
      console.warn('[storage] Supabase token lookup failed, trying this device:', error);
    }
  }

  const database = readJSON(RECORDS_KEY, {});
  return (
    Object.values(database)
      .map(normalizeRecord)
      .find((record) => record && record.download_token === clean) || null
  );
}

/** Public recovery link for a paid record (used in the success panel). */
export function buildRecoveryUrl(record) {
  const token = record?.download_token;
  if (!token || typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  url.hash = '';
  url.search = '';
  url.searchParams.set('token', token);
  return url.toString();
}

/**
 * Optional: mirrors the generated PDF into the Supabase Storage bucket so it can
 * be re-served without regenerating. Silently returns null when Supabase is not
 * configured, so the download flow never depends on it.
 */
export async function uploadPdfBlob(record, blob) {
  if (!isRemoteEnabled() || !blob || !record?.payment_id) return null;

  const base = CONFIG.supabase.url.replace(/\/+$/, '');
  const slug =
    String(record.cv_data?.personal?.fullName || 'cv')
      .replace(/[^a-z0-9]+/gi, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'cv';
  const path = `${record.payment_id}/${slug}-cv.pdf`;

  try {
    const response = await fetch(
      `${base}/storage/v1/object/${CONFIG.supabase.pdfBucket}/${encodeURI(path)}`,
      {
        method: 'POST',
        headers: supabaseHeaders({
          'Content-Type': 'application/pdf',
          'x-upsert': 'true'
        }),
        body: blob
      }
    );
    if (!response.ok) throw new Error(`Storage upload failed (${response.status})`);
    return path;
  } catch (error) {
    console.warn('[storage] PDF mirror skipped:', error);
    return null;
  }
}
