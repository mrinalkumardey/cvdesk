/**
 * CVDesk — UI state controller.
 *
 * Owns the draft, the wizard flow (template → form → preview → free download or
 * paid download → locked receipt), validation, repeatable blocks, payments and
 * PDF export. Fresher Clean and Structured Pro download free; only Executive
 * Experience goes through payment. All rendering of the CV itself is delegated
 * to js/templates.js.
 */
import { CONFIG, isRazorpayConfigured, supabaseHeaders } from './config.js';
import {
  listTemplates,
  getTemplate,
  renderTemplate,
  priceLabel,
  isFreeTemplate,
  discountPercent,
  escapeHtml
} from './templates.js';
import { PALETTES, getPalette, resolvePaletteId } from './palettes.js';
import { createCropper } from './cropper.js';
import { renderPreview, mountPrintNode, clearHost, loadScript, loadHtml2Canvas } from './preview-guard.js';
import * as store from './storage.js';

/* ------------------------------- constants -------------------------------- */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;
const YEAR_RE = /^(19|20)\d{2}$/;
const PIN_RE = /^\d{6}$/;
const LIST_FIELDS = new Set(['certifications']);

const SUMMARY_SAMPLES = {
  allRounder:
    'Motivated and detail-oriented graduate eager to apply strong communication, problem-solving, and quick-learning skills to contribute to a dynamic team.',
  growth:
    'Enthusiastic fresher with a strong academic foundation, adaptable mindset, and eagerness to take on new challenges and deliver reliable results from day one.',
  action:
    'Self-driven fresher seeking an entry-level opportunity to learn fast, support daily operations, and grow alongside a progressive organization.',
  teamwork:
    'Dedicated and disciplined graduate with strong interpersonal skills, ready to bring fresh energy, accuracy, and a positive work ethic to a fast-paced workplace.',
  oneLine: 'Quick-learning graduate ready to turn academic knowledge into practical workplace results.'
};

/** Ready-made skills offered as one-tap chips in the Skills section. */
const SKILL_PRESETS = [
  'MS Office',
  'MS Excel',
  'Computer Application',
  'Tally',
  'Good Communication',
  'Team Work',
  'Sales',
  'Problem Solving Mindset',
  'Adaptability'
];

/** Main languages of India, filtered live by the language combobox. */
const LANGUAGE_NAMES = [
  'Assamese',
  'Bengali',
  'Bodo',
  'Dogri',
  'English',
  'Gujarati',
  'Hindi',
  'Kannada',
  'Kashmiri',
  'Konkani',
  'Maithili',
  'Malayalam',
  'Manipuri',
  'Marathi',
  'Nepali',
  'Odia',
  'Punjabi',
  'Sanskrit',
  'Santali',
  'Sindhi',
  'Tamil',
  'Telugu',
  'Urdu'
];

const LANGUAGE_LEVELS = ['Native', 'Fluent', 'Intermediate', 'Basic'];

/** Address field order used when the full address is printed on the CV. */
const ADDRESS_PARTS = [
  ['village', 'Vill / Ward'],
  ['landmark', 'Landmark'],
  ['postOffice', 'Post office'],
  ['town', 'Town'],
  ['district', 'District'],
  ['state', 'State'],
  ['pin', 'PIN']
];

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry'
];

/**
 * The Indian education ladder, always offered in this order. `course` is the
 * board / stream / degree field that the level needs on the CV. Every level can
 * be removed from the form, so a person who never studied PG simply drops it.
 */
const EDUCATION_LEVELS = [
  {
    key: 'ssc',
    label: '10th / SSC',
    institutionLabel: 'School name',
    institutionPlaceholder: "St. Xavier's High School",
    courseLabel: 'Board',
    coursePlaceholder: 'CBSE',
    courseOptions: ['CBSE', 'ICSE', 'State Board', 'NIOS']
  },
  {
    key: 'hsc',
    label: '12th / Intermediate',
    institutionLabel: 'College / School name',
    institutionPlaceholder: 'Rampur Junior College',
    courseLabel: 'Stream',
    coursePlaceholder: 'Science',
    courseOptions: ['Science', 'Commerce', 'Arts', 'Vocational']
  },
  {
    key: 'graduation',
    label: 'Graduation',
    institutionLabel: 'College name',
    institutionPlaceholder: 'Pune University',
    courseLabel: 'Degree',
    coursePlaceholder: 'B.Com',
    courseOptions: ['B.A.', 'B.Com', 'B.Sc', 'B.Tech', 'BBA', 'BCA', 'B.Ed']
  },
  {
    key: 'postGraduation',
    label: 'Post-Graduation',
    institutionLabel: 'College name',
    institutionPlaceholder: 'Mumbai University',
    courseLabel: 'Degree',
    coursePlaceholder: 'M.Com',
    courseOptions: ['M.A.', 'M.Com', 'M.Sc', 'M.Tech', 'MBA', 'MCA']
  },
  {
    key: 'computerCertification',
    label: 'Computer Certification',
    institutionLabel: 'Institute name',
    institutionPlaceholder: 'MS-CIT Institute, Nashik',
    courseLabel: 'Certificate / Course',
    coursePlaceholder: 'MS-CIT',
    courseOptions: ['CCC', 'MS-CIT', 'DCA', 'ADCA', 'Tally Prime', 'O Level', 'Advanced Excel', 'Typing']
  }
];

const REPEATER_CONFIG = {
  experience: {
    templateId: 'tpl-experience-item',
    label: 'Experience',
    limit: CONFIG.limits.experience,
    listKey: 'experienceList',
    addKey: 'btnAddExperience',
    limitKey: 'experienceLimit',
    items: () => state.cvData.experience.items,
    create: () => newExperience()
  },
  projects: {
    templateId: 'tpl-project-item',
    label: 'Project',
    limit: CONFIG.limits.projects,
    listKey: 'projectsList',
    addKey: 'btnAddProject',
    limitKey: 'projectsLimit',
    items: () => state.cvData.projects,
    create: () => newProject()
  }
};

const state = {
  templateId: CONFIG.defaultTemplateId,
  cvData: createEmptyData(),
  wizardStep: 0,
  locked: null,
  preview: null,
  pdf: null,
  paying: false,
  previewBusy: false,
  previewRequest: 0,
  recoveryToken: ''
};

const els = {};
let saveTimer = null;
let lastFocused = null;
/** False until the user taps a template tab in the preview switcher. */
let userPickedTemplate = false;

/* --------------------------------- helpers -------------------------------- */

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function wait(ms) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function clean(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function cleanList(values) {
  const seen = new Set();
  return (Array.isArray(values) ? values : [])
    .map((value) => clean(value))
    .filter((value) => {
      const key = value.toLowerCase();
      if (!value || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
}

function hasContent(item, keys) {
  return keys.some((key) => clean(item?.[key]) !== '');
}

function parseTags(value) {
  return cleanList(String(value || '').split(/[,;\n]/));
}

function getPath(object, path) {
  return path.split('.').reduce((acc, key) => (acc == null ? undefined : acc[key]), object);
}

function setPath(object, path, value) {
  const keys = path.split('.');
  const last = keys.pop();
  const target = keys.reduce((acc, key) => {
    if (!acc[key] || typeof acc[key] !== 'object') acc[key] = {};
    return acc[key];
  }, object);
  target[last] = value;
}

function readControl(control) {
  if (control.type === 'checkbox') return control.checked;
  if (LIST_FIELDS.has(control.dataset.field)) return parseTags(control.value);
  return control.value;
}

/* -------------------------------- defaults -------------------------------- */

function createEmptyData() {
  const now = new Date().toISOString();
  return {
    schemaVersion: 2,
    templateId: CONFIG.defaultTemplateId,
    /** Survives reloads so a manual layout choice is never silently overridden. */
    templatePicked: false,
    paletteId: '',
    personal: {
      fullName: '',
      targetRole: '',
      phone: '',
      email: '',
      fatherName: '',
      dob: '',
      address: {
        village: '',
        landmark: '',
        postOffice: '',
        town: '',
        district: '',
        state: '',
        pin: ''
      },
      linkedin: '',
      portfolio: '',
      photo: ''
    },
    summary: '',
    experience: { isFresher: false, items: [] },
    projects: [],
    // A fresh CV starts with no qualification cards — the user adds the levels
    // they have actually completed from the “Add a qualification” chips.
    education: createEducationBlocks({ keepHidden: true }),
    skills: [],
    languages: [],
    certifications: [],
    declaration: { enabled: true, text: CONFIG.declarationText },
    meta: { createdAt: now, updatedAt: now }
  };
}

function newExperience() {
  return { id: uid(), title: '', company: '', start: '', end: '', current: false, bullets: [] };
}

function newProject() {
  return { id: uid(), title: '', year: '', bullets: [] };
}

/**
 * One slot per qualification, always in Indian education order. `removed` keeps
 * a level's answers in the draft while hiding it from the form and the CV, so a
 * new CV can start empty (`keepHidden: true`) and the user adds what they studied.
 */
function createEducationBlocks({ keepHidden = false } = {}) {
  return EDUCATION_LEVELS.map((level) => ({
    id: uid(),
    level: level.key,
    institution: '',
    course: '',
    year: '',
    scoreMode: 'percent',
    score: '',
    removed: keepHidden
  }));
}

function educationLevel(key) {
  return EDUCATION_LEVELS.find((level) => level.key === key) || EDUCATION_LEVELS[0];
}

function isEducationTouched(item) {
  return ['institution', 'course', 'year', 'score'].some((key) => clean(item?.[key]) !== '');
}

/** Turns "78%" / "8.1 CGPA" / "CGPA 8.1" from old drafts into mode + value. */
function parseLegacyScore(value) {
  const text = clean(value);
  if (!text) return { mode: 'percent', value: '' };
  const numeric = text.replace(/[^\d.]/g, '');
  if (/cgpa|gpa/i.test(text)) return { mode: 'cgpa', value: numeric };
  return { mode: 'percent', value: numeric || text };
}

/** Normalises `[{ name, level }]` and legacy `['Hindi (native)']` lists. */
function normalizeLanguages(saved) {
  if (!Array.isArray(saved)) return [];
  return saved
    .map((entry) => {
      if (entry && typeof entry === 'object') {
        return { name: clean(entry.name), level: clean(entry.level) };
      }
      const text = clean(entry);
      if (!text) return null;
      const match = text.match(/^(.*?)\s*\(([^)]+)\)$/);
      if (match) {
        const level = LANGUAGE_LEVELS.find(
          (item) => item.toLowerCase() === match[2].trim().toLowerCase()
        );
        return { name: clean(match[1]), level: level || clean(match[2]) };
      }
      return { name: text, level: '' };
    })
    .filter((entry) => entry && entry.name)
    .slice(0, CONFIG.limits.languages);
}

/**
 * Rebuilds the education ladder from any stored draft shape.
 *
 * Every level always exists in the state so a level added later (e.g. Computer
 * Certification) shows up for existing drafts; the saved `removed` flag decides
 * which cards the form actually shows.
 */
function mergeEducation(saved) {
  const blocks = createEducationBlocks();
  if (!Array.isArray(saved) || !saved.length) return blocks;

  const byLevel = new Map();
  const legacy = [];
  saved.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    if (EDUCATION_LEVELS.some((level) => level.key === item.level)) byLevel.set(item.level, item);
    else legacy.push(item);
  });

  // Drafts written before the fixed ladder listed qualifications freely.
  ['graduation', 'postGraduation', 'hsc', 'ssc', 'computerCertification'].forEach((key) => {
    if (!legacy.length || byLevel.has(key)) return;
    byLevel.set(key, { ...legacy.shift(), level: key });
  });

  return blocks.map((block) => {
    const item = byLevel.get(block.level);
    if (!item) return block;
    const hasMode = item.scoreMode === 'percent' || item.scoreMode === 'cgpa';
    const parsed = parseLegacyScore(item.score);
    return {
      ...block,
      id: item.id || block.id,
      institution: clean(item.institution),
      course: clean(item.course || item.degree),
      year: clean(item.year),
      scoreMode: hasMode ? item.scoreMode : parsed.mode,
      score: hasMode ? clean(item.score) : parsed.value,
      removed: Boolean(item.removed)
    };
  });
}

/** Merges personal details, including the v1 “City / State” field. */
function mergePersonal(base, saved) {
  const source = saved && typeof saved === 'object' ? saved : {};
  const address = { ...base.address };
  if (source.address && typeof source.address === 'object') {
    ADDRESS_PARTS.forEach(([key]) => {
      if (source.address[key] != null) address[key] = String(source.address[key]);
    });
  }
  if (!clean(address.town) && clean(source.city)) {
    const [town, ...rest] = String(source.city).split(',');
    address.town = clean(town);
    if (!clean(address.state) && rest.length) address.state = clean(rest.join(','));
  }
  return {
    ...base,
    ...source,
    fatherName: clean(source.fatherName),
    dob: clean(source.dob),
    address
  };
}

/** Merges an older/partial draft onto the current schema. */
function mergeWithDefaults(draft) {
  const base = createEmptyData();
  if (!draft || typeof draft !== 'object') return base;

  return {
    ...base,
    ...draft,
    schemaVersion: 2,
    templatePicked: Boolean(draft.templatePicked),
    paletteId: typeof draft.paletteId === 'string' ? draft.paletteId : '',
    personal: mergePersonal(base.personal, draft.personal),
    experience: {
      ...base.experience,
      ...(draft.experience || {}),
      items: Array.isArray(draft.experience?.items) ? draft.experience.items : []
    },
    projects: Array.isArray(draft.projects) ? draft.projects : [],
    education: mergeEducation(draft.education),
    skills: Array.isArray(draft.skills) ? draft.skills.map((skill) => clean(skill)).filter(Boolean) : [],
    languages: normalizeLanguages(draft.languages),
    certifications: Array.isArray(draft.certifications) ? draft.certifications : [],
    declaration: { ...base.declaration, ...(draft.declaration || {}) },
    meta: { ...base.meta, ...(draft.meta || {}) }
  };
}

/* --------------------------------- elements ------------------------------- */

function cacheElements() {
  const map = {
    fatalBanner: 'fatal-banner',
    wizard: 'wizard',
    wizardBar: 'wizard-bar',
    wizardStepLabel: 'wizard-step-label',
    wizardProgress: 'wizard-progress',
    wizardProgressbar: 'wizard-progressbar',
    wizardRail: 'wizard-rail',
    formAlert: 'form-alert',
    btnNext: 'btn-next',
    btnBack: 'btn-back',
    btnDetailsContinue: 'btn-continue-details',
    btnReset: 'btn-reset',
    btnResetCancel: 'btn-reset-cancel',
    btnResetConfirm: 'btn-reset-confirm',
    form: 'cv-form',
    autosave: 'autosave-status',
    fresherToggle: 'fresher-toggle',
    experienceBlock: 'experience-block',
    projectsBlock: 'projects-block',
    experienceList: 'experience-list',
    projectsList: 'projects-list',
    btnAddExperience: 'btn-add-experience',
    btnAddProject: 'btn-add-project',
    experienceLimit: 'experience-limit',
    projectsLimit: 'projects-limit',
    eduList: 'education-list',
    eduAdd: 'education-add',
    eduAddWrap: 'education-add-wrap',
    eduAddLabel: 'education-add-label',
    stateSelect: 'addrState',
    dobInput: 'dob',
    pitchOffer: 'pitch-offer',
    photoInput: 'photo-input',
    btnPhotoUpload: 'btn-photo-upload',
    photoPreview: 'photo-preview',
    photoPlaceholder: 'photo-placeholder',
    btnPhotoRemove: 'btn-photo-remove',
    photoEditor: 'photo-editor',
    photoBackdrop: 'photo-backdrop',
    btnPhotoCancel: 'btn-photo-cancel',
    cropperCanvas: 'cropper-canvas',
    cropperZoom: 'cropper-zoom',
    cropperReset: 'cropper-reset',
    cropperError: 'cropper-error',
    btnPhotoApply: 'btn-photo-apply',
    skillPresets: 'skill-presets',
    skillSelected: 'skill-selected',
    skillInput: 'skill-input',
    skillCount: 'skill-count',
    btnAddSkill: 'btn-add-skill',
    languageCombo: 'language-combo',
    languageInput: 'language-input',
    languageList: 'language-listbox',
    languageSelected: 'language-selected',
    summary: 'summary',
    summaryCount: 'summary-count',
    addressPreview: 'address-preview',
    declarationEnabled: 'declaration-enabled',
    declarationField: 'declaration-field',
    declarationText: 'declaration-text',
    btnPreview: 'btn-preview',
    btnPay: 'btn-pay',
    previewStage: 'preview-stage',
    previewWarning: 'preview-warning',
    previewTplName: 'preview-tpl-name',
    previewBody: 'preview-body',
    previewBusy: 'preview-busy',
    previewOffer: 'preview-offer',
    previewLayouts: 'preview-layouts',
    previewLayoutReason: 'preview-layout-reason',
    previewLayoutStatus: 'preview-layout-status',
    paletteGrid: 'palette-grid',
    btnPaletteDefault: 'btn-palette-default',
    paletteStatus: 'palette-status',
    renderHost: 'render-host',
    pdfHost: 'pdf-host',
    btnRecover: 'btn-recover',
    recoveryPayment: 'recovery-payment',
    recoveryMobile: 'recovery-mobile',
    recoveryError: 'recovery-error',
    recoveryHint: 'recovery-hint',
    btnRecoverySearch: 'btn-recovery-search',
    lockedPanel: 'locked-panel',
    lockedSummary: 'locked-summary',
    lockedMeta: 'locked-meta',
    btnDownloadAgain: 'btn-download-again',
    btnShareWhatsapp: 'btn-share-whatsapp',
    btnCopyRef: 'btn-copy-ref',
    btnNewCv: 'btn-new-cv',
    toasts: 'toasts'
  };

  Object.entries(map).forEach(([key, id]) => {
    els[key] = document.getElementById(id);
  });
}

/* ----------------------------------- init --------------------------------- */

function init() {
  cacheElements();
  if (window.location.protocol === 'file:') showFileProtocolWarning();

  populateStateOptions();
  applyDateLimits();
  restoreDraft();
  renderPitchOffer();
  renderTemplateSwitcher();
  renderPalettePicker();
  bindTemplateSwitcher();
  bindFormEvents();
  bindPersona();
  bindWizard();
  initHeroShowcase();
  bindRepeaters();
  bindEducation();
  bindSkillPicker();
  bindLanguagePicker();
  bindPhoto();
  bindSummarySamples();
  bindModals();
  bindActions();
  bindPalettePicker();
  setupErrorDescriptions();

  selectTemplate(state.cvData.templateId || CONFIG.defaultTemplateId, { silent: true });
  hydrateForm(state.cvData);
  refreshWizardStatus();
  goToStep(resumeStep(), { focus: false, scroll: false });

  els.autosave.textContent = hasAnyProgress() ? 'Saved ✓' : '';
  handleRecoveryToken();
  flushDraftOnUnload();

  if (CONFIG.demoMode) {
    console.info(
      '[CVDesk] Demo payments are on — no money moves. Fill RAZORPAY_KEY_ID, SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in js/config.js, then deploy the create-order and verify-payment functions to switch the Executive layout to live Razorpay.'
    );
  } else {
    console.info('[CVDesk] Live Razorpay payments are enabled for the Executive layout.');
  }
}

/** Fills the State / UT select from the bundled Indian state list. */
function populateStateOptions() {
  if (!els.stateSelect) return;
  const fragment = document.createDocumentFragment();
  INDIAN_STATES.forEach((state) => {
    const option = document.createElement('option');
    option.value = state;
    option.textContent = state;
    fragment.appendChild(option);
  });
  els.stateSelect.appendChild(fragment);
}

/** Date of birth can never be in the future. */
function applyDateLimits() {
  if (!els.dobInput) return;
  const today = new Date();
  els.dobInput.max = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(
    today.getDate()
  ).padStart(2, '0')}`;
}

function showFileProtocolWarning() {
  if (!els.fatalBanner) return;
  els.fatalBanner.hidden = false;
  els.fatalBanner.innerHTML =
    'This page must be served over HTTP — ES modules are blocked on <code>file://</code>. Run <code>python -m http.server 5173</code> inside the project folder, then open <code>http://localhost:5173</code>.';
}

function restoreDraft() {
  const draft = store.loadDraft();
  state.cvData = draft ? mergeWithDefaults(draft) : createEmptyData();

  // Seed one work card so the form is immediately usable.
  if (!state.cvData.experience.isFresher && !state.cvData.experience.items.length) {
    state.cvData.experience.items.push(newExperience());
  }

  state.templateId = state.cvData.templateId || CONFIG.defaultTemplateId;
  userPickedTemplate = Boolean(state.cvData.templatePicked);
}

/* --------------------------- pricing & templates -------------------------- */

/** Text shown on the preview CTA (Pay for Executive, download for free layouts). */
function ctaLabel(template = getTemplate(state.templateId)) {
  return isFreeTemplate(template) ? 'Download PDF — Free' : `Pay ${priceLabel(template.price)} & Download PDF`;
}

/** True when a saved/built record came from a free layout download. */
function isFreeRecord(record) {
  return Boolean(record) && (record.provider === 'free' || Number(record.amount) <= 0);
}

function updateOfferUI(template = getTemplate(state.templateId)) {
  if (els.previewOffer) {
    if (isFreeTemplate(template)) {
      els.previewOffer.innerHTML =
        '<strong>Free layout</strong> · download instantly, no payment needed';
    } else {
      const percent = discountPercent(template);
      els.previewOffer.innerHTML = `Launch offer <strong>${priceLabel(
        template.price
      )}</strong> · regular <s>${priceLabel(template.listPrice)}</s> · ${percent}% off · taxes included`;
    }
  }
  if (els.btnPay) {
    els.btnPay.title = isFreeTemplate(template)
      ? 'Free download — no payment needed.'
      : `Launch offer ${priceLabel(template.price)} (regular ${priceLabel(
          template.listPrice
        )}). Taxes included.`;
  }
}

/** Pitch bar: a clean, free-first promo line with no per-layout pricing. */
function renderPitchOffer() {
  if (!els.pitchOffer) return;
  const freeCount = listTemplates().filter(isFreeTemplate).length;
  if (!freeCount) return;

  els.pitchOffer.innerHTML = `
    <span class="pitch__offer-tag">Free</span>
    <span class="pitch__offer-price"><strong>Unlimited Download</strong></span>`;
}

function filledWorkRoles(cvData) {
  if (cvData?.experience?.isFresher) return [];
  return (cvData?.experience?.items || []).filter(
    (role) =>
      hasContent(role, ['title', 'company', 'start', 'end']) ||
      (Array.isArray(role?.bullets) && role.bullets.some((bullet) => clean(bullet) !== ''))
  );
}

/** Compact signals used by the smart-default engine and its visible rationale. */
function analyzeProfile(cvData) {
  const isFresher = Boolean(cvData?.experience?.isFresher);
  const roles = isFresher ? [] : filledWorkRoles(cvData);
  const achievementCount = roles.reduce(
    (total, role) =>
      total +
      (Array.isArray(role?.bullets)
        ? role.bullets.filter((bullet) => clean(bullet) !== '').length
        : 0),
    0
  );
  const certificationCount = Array.isArray(cvData?.certifications)
    ? cvData.certifications.filter((item) => clean(item) !== '').length
    : 0;

  return {
    isFresher,
    roles,
    roleCount: roles.length,
    achievementCount,
    certificationCount
  };
}

function recommendationFor(cvData = state.cvData) {
  const signals = analyzeProfile(cvData);

  if (signals.isFresher) {
    return {
      templateId: 'fresher_clean',
      reason: 'a fresher profile puts education and projects in the spotlight.',
      signals
    };
  }

  if (!signals.roleCount) {
    return {
      templateId: 'fresher_clean',
      reason: 'no work history yet, so a clean single-column layout keeps the focus on you.',
      signals
    };
  }

  if (signals.roleCount >= 2) {
    return {
      templateId: 'executive_corp',
      reason: `${signals.roleCount} work roles fit a full career chronology.`,
      signals
    };
  }

  if (signals.achievementCount) {
    return {
      templateId: 'executive_corp',
      reason: 'measurable achievements deserve the executive layout.',
      signals
    };
  }

  if (signals.certificationCount) {
    return {
      templateId: 'executive_corp',
      reason: 'your certifications get a dedicated block in the executive layout.',
      signals
    };
  }

  return {
    templateId: 'modern_grid',
    reason: 'one clear role, with skills and contact details easy to scan.',
    signals
  };
}

/** Public helper required by the preview flow. */
function recommendTemplate(cvData) {
  return recommendationFor(cvData).templateId;
}

/** Price markup for a layout tab (Free for the free layouts). */
function templatePriceMarkup(template) {
  if (isFreeTemplate(template)) {
    return '<span class="layout-tab__price layout-tab__price--free">Free</span>';
  }
  return `<span class="layout-tab__price">${priceLabel(template.price)} <s>${priceLabel(
    template.listPrice
  )}</s></span>`;
}

/** Accessible price description for a layout tab. */
function templateAriaPrice(template) {
  if (isFreeTemplate(template)) return 'free download';
  return `launch offer ${priceLabel(template.price)}, regular ${priceLabel(
    template.listPrice
  )}, ${discountPercent(template)}% off`;
}

function renderTemplateSwitcher() {
  if (!els.previewLayouts) return;

  els.previewLayouts.innerHTML = listTemplates()
    .map(
      (template) => `
      <button class="layout-tab" type="button" role="radio" aria-checked="false" tabindex="-1"
        id="preview-layout-${template.id}" data-template-id="${template.id}"
        aria-label="${escapeHtml(template.name)} — ${templateAriaPrice(template)}">
        <span class="layout-tab__name">${escapeHtml(template.name)}</span>
        <span class="layout-tab__meta">
          ${templatePriceMarkup(template)}
          <span class="layout-tab__badge" data-layout-badge hidden>Best fit</span>
        </span>
      </button>`
    )
    .join('');

  refreshTemplateSwitcher();
}

/** Paints selection, the smart-suggested badge and its visible rationale. */
function refreshTemplateSwitcher() {
  const recommendation = recommendationFor(state.cvData);
  const recommendedTemplate = getTemplate(recommendation.templateId);

  if (els.previewLayouts) {
    els.previewLayouts.querySelectorAll('[data-template-id]').forEach((tab) => {
      const template = getTemplate(tab.dataset.templateId);
      const selected = template.id === state.templateId;
      const recommended = template.id === recommendation.templateId;

      tab.classList.toggle('is-selected', selected);
      tab.setAttribute('aria-checked', String(selected));
      tab.tabIndex = selected ? 0 : -1;
      tab.disabled = state.previewBusy || state.paying;
      tab.setAttribute(
        'aria-label',
        `${template.name} — ${templateAriaPrice(template)}${recommended ? ', best fit' : ''}`
      );

      const badge = tab.querySelector('[data-layout-badge]');
      if (badge) {
        badge.hidden = !recommended;
        badge.title = recommended ? `Recommended: ${recommendation.reason}` : '';
      }
    });
  }

  if (els.previewLayoutReason) {
    els.previewLayoutReason.textContent = `Best fit: ${recommendedTemplate.name} — ${recommendation.reason}`;
  }
}

function selectTemplate(templateId, { silent = false, picked = null } = {}) {
  const template = getTemplate(templateId);
  state.templateId = template.id;
  state.cvData.templateId = template.id;

  if (picked !== null) {
    userPickedTemplate = Boolean(picked);
    state.cvData.templatePicked = Boolean(picked);
  }

  if (els.previewTplName) els.previewTplName.textContent = template.name;
  if (els.btnPay) els.btnPay.textContent = ctaLabel(template);

  updateOfferUI(template);
  refreshTemplateSwitcher();
  setPaletteUI();
  refreshWizardStatus();

  if (!silent) markSaved();
}

function bindTemplateSwitcher() {
  if (!els.previewLayouts) return;

  els.previewLayouts.addEventListener('click', (event) => {
    const tab = event.target.closest('[data-template-id]');
    if (!tab || tab.disabled) return;
    selectPreviewTemplate(tab.dataset.templateId);
  });
  els.previewLayouts.addEventListener('keydown', handleTemplateSwitcherKeys);
}

/** Radio-group keyboard pattern: arrows/Home/End move the roving focus. */
function handleTemplateSwitcherKeys(event) {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(event.key) || !els.previewLayouts) return;

  const tabs = [...els.previewLayouts.querySelectorAll('[data-template-id]')];
  const index = tabs.indexOf(document.activeElement);
  if (index === -1) return;

  event.preventDefault();
  let next = index;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % tabs.length;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    next = (index - 1 + tabs.length) % tabs.length;
  }
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = tabs.length - 1;

  tabs.forEach((tab, tabIndex) => {
    tab.tabIndex = tabIndex === next ? 0 : -1;
  });
  tabs[next]?.focus();
}

/* ---------------------------------- wizard -------------------------------- */

const WIZARD_STEPS = ['Details', 'Summary', 'Experience', 'Education', 'Skills'];

/** Screens in DOM order (0 = details, 4 = skills). */
function wizardSteps() {
  return [...document.querySelectorAll('[data-wizard-step]')].sort(
    (a, b) => Number(a.dataset.wizardStep) - Number(b.dataset.wizardStep)
  );
}

function stepOfElement(element) {
  const step = element?.closest?.('[data-wizard-step]');
  return step ? Number(step.dataset.wizardStep) : 0;
}

/**
 * Shows one screen, updates the progress strip and footer, and optionally
 * scrolls/focuses the new screen heading.
 */
function goToStep(step, { focus = true, scroll = true } = {}) {
  const steps = wizardSteps();
  if (!steps.length) return;

  const index = Math.max(0, Math.min(steps.length - 1, Number(step) || 0));
  state.wizardStep = index;

  // The landing hero, CTA and birds belong to the first screen only.
  document.body.classList.toggle('is-form-step', index !== 0);

  // Step 1 renders Continue inside the Details card; later steps use the fixed bar.
  document.body.classList.toggle('is-first-step', index === 0);

  steps.forEach((element) => {
    const active = Number(element.dataset.wizardStep) === index;
    element.hidden = !active;
    element.classList.toggle('is-active', active);
  });

  document.querySelectorAll('[data-go-step]').forEach((button) => {
    const active = Number(button.dataset.goStep) === index;
    button.classList.toggle('is-current', active);
    if (active) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });

  if (els.wizardStepLabel) {
    els.wizardStepLabel.textContent = `Step ${index + 1}/${steps.length} · ${WIZARD_STEPS[index] || ''}`;
  }
  if (els.btnBack) els.btnBack.hidden = index === 0;
  if (els.btnNext) {
    els.btnNext.hidden = index === steps.length - 1;
    els.btnNext.textContent = 'Continue';
  }
  if (els.btnPreview) {
    els.btnPreview.hidden = index !== steps.length - 1;
  }

  hideFormAlert();
  refreshWizardStatus();
  syncHeroStepUI(index);

  if (scroll) {
    window.requestAnimationFrame(() => {
      steps[index].scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }
  if (focus) {
    window.setTimeout(() => {
      steps[index].querySelector('.wizard__title')?.focus({ preventScroll: true });
    }, 180);
  }
}

/** Continue: validate only this screen, then advance. */
function wizardNext() {
  if (state.wizardStep >= WIZARD_STEPS.length - 1) {
    handlePreview();
    return;
  }

  const result = validate({ reveal: false, scope: state.wizardStep });
  const stepErrors = result.errors.filter((error) => stepForError(error) === state.wizardStep);

  if (stepErrors.length) {
    focusError(stepErrors[0]);
    toast(
      `Please fix ${stepErrors.length} highlighted ${stepErrors.length === 1 ? 'field' : 'fields'}.`,
      'error'
    );
    return;
  }

  goToStep(state.wizardStep + 1);
}

function wizardBack() {
  if (state.wizardStep > 0) goToStep(state.wizardStep - 1);
}

function bindWizard() {
  document.querySelectorAll('[data-go-step]').forEach((button) => {
    button.addEventListener('click', () => {
      goToStep(Number(button.dataset.goStep));
    });
  });

  els.btnNext?.addEventListener('click', wizardNext);
  els.btnBack?.addEventListener('click', wizardBack);
  els.btnDetailsContinue?.addEventListener('click', wizardNext);
}

/* ------------------------------ hero showcase ----------------------------- */

const HERO_STEP_LABELS = [
  'Step 1/6 · Details',
  'Step 2/6 · Summary',
  'Step 3/6 · Experience',
  'Step 4/6 · Education',
  'Step 5/6 · Skills',
  'Step 6/6 · Download PDF'
];

/** Decorative landing-hero state (3D card, typewriter, step sync). */
const hero = {
  card: null,
  stack: null,
  sheen: null,
  backing1: null,
  backing2: null,
  stepLabel: null,
  stepPills: [],
  typedOutput: null,
  caret: null,
  subcopy: null,
  offerStrip: null,
  crackerLayer: null,
  startBtn: null,
  reducedMotion: false,
  pointerActive: false,
  mouseHovering: false,
  angle: 13,
  currentRx: 0,
  currentRy: 0,
  currentRz: 0,
  targetRx: 0,
  targetRy: 0,
  targetRz: 0,
  currentParX: 0,
  currentParY: 0,
  targetParX: 0,
  targetParY: 0
};

/** Wires the landing hero without touching wizard, draft or payment state. */
function initHeroShowcase() {
  hero.card = document.getElementById('cv-3d-card');
  hero.stack = document.getElementById('cv-3d-stack') || document.querySelector('.cv-3d-stack');
  hero.sheen = document.getElementById('cv-3d-sheen');
  hero.backing1 = document.querySelector('.cv-3d-backing-1');
  hero.backing2 = document.querySelector('.cv-3d-backing-2');
  hero.stepLabel = document.getElementById('wizard-step-preview-label');
  hero.stepPills = [...document.querySelectorAll('.step-pill')];
  hero.typedOutput = document.getElementById('hero-typed-output');
  hero.caret = document.getElementById('hero-typing-caret');
  hero.subcopy = document.getElementById('hero-subcopy');
  hero.offerStrip = document.getElementById('hero-offer-strip');
  hero.crackerLayer = document.getElementById('cracker-burst-layer');
  hero.startBtn = document.getElementById('hero-start-btn');

  if (!hero.card && !hero.stepPills.length && !hero.typedOutput) return;

  hero.reducedMotion = Boolean(
    window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  setHeroRestingTargets();
  renderHeroCardTransform(0);
  if ((hero.stack || hero.card) && !hero.reducedMotion) {
    bindHeroCardPointer();
    startHeroCardLoop();
  }

  bindHeroStepPills();
  bindHeroStartButton();
  syncHeroStepUI(state.wizardStep || 0);
  startHeroTypewriter();
}

/** Keeps the hero step pill + label in sync with the active wizard screen. */
function syncHeroStepUI(step) {
  const index = Math.max(0, Math.min(HERO_STEP_LABELS.length - 1, Number(step) || 0));
  if (hero.stepLabel) hero.stepLabel.textContent = HERO_STEP_LABELS[index];

  hero.stepPills.forEach((pill) => {
    const active = (Number(pill.dataset.step) || 0) === index;
    pill.classList.toggle('is-active', active);
    pill.setAttribute('aria-pressed', String(active));
  });
}

function bindHeroStepPills() {
  hero.stepPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      const step = Number(pill.dataset.step) || 0;

      if (pill.dataset.heroAction === 'preview' || step >= 5) {
        syncHeroStepUI(5);
        handlePreview();
        return;
      }

      syncHeroStepUI(step);
      goToStep(step, { focus: true, scroll: true });
    });
  });
}

function bindHeroStartButton() {
  hero.startBtn?.addEventListener('click', () => {
    goToStep(0, { focus: false, scroll: false });
    document.getElementById('wizard')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      document.getElementById('fullName')?.focus({ preventScroll: true });
    }, 420);
  });
}

function setHeroRestingTargets() {
  const angle = hero.angle;
  hero.targetRx = Number((angle * 0.55).toFixed(2));
  hero.targetRy = Number((-angle * 0.85).toFixed(2));
  hero.targetRz = -1.4;
  hero.targetParX = 0;
  hero.targetParY = 0;
  hero.currentRx = hero.targetRx;
  hero.currentRy = hero.targetRy;
  hero.currentRz = hero.targetRz;
  hero.currentParX = 0;
  hero.currentParY = 0;
}

function renderHeroCardTransform(floatOffsetY = 0) {
  if (!hero.card) return;
  const rx = hero.currentRx.toFixed(2);
  const ry = hero.currentRy.toFixed(2);
  const rz = hero.currentRz.toFixed(2);
  const fy = Number(floatOffsetY).toFixed(2);

  hero.card.style.transform = `translate3d(0, ${fy}px, 0) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg)`;

  if (hero.backing1) {
    const b1x = (5 + hero.currentParX * 4).toFixed(2);
    const b1y = (6 + hero.currentParY * 4 + floatOffsetY * 0.65).toFixed(2);
    hero.backing1.style.transform = `translate3d(${b1x}px, ${b1y}px, -14px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${(
      hero.currentRz + 2.1
    ).toFixed(2)}deg)`;
  }
  if (hero.backing2) {
    const b2x = (10 + hero.currentParX * 7).toFixed(2);
    const b2y = (12 + hero.currentParY * 7 + floatOffsetY * 0.35).toFixed(2);
    hero.backing2.style.transform = `translate3d(${b2x}px, ${b2y}px, -28px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${(
      hero.currentRz + 3.9
    ).toFixed(2)}deg)`;
  }
}

function startHeroCardLoop() {
  const tick = (now) => {
    // Gentle follow while hovering; snappier while actively pressed/dragged.
    const ease = hero.pointerActive ? 0.22 : hero.mouseHovering ? 0.14 : 0.085;

    hero.currentRx += (hero.targetRx - hero.currentRx) * ease;
    hero.currentRy += (hero.targetRy - hero.currentRy) * ease;
    hero.currentRz += (hero.targetRz - hero.currentRz) * ease;
    hero.currentParX += (hero.targetParX - hero.currentParX) * ease;
    hero.currentParY += (hero.targetParY - hero.currentParY) * ease;

    const interacting = hero.pointerActive || hero.mouseHovering;
    const floatY = interacting || hero.reducedMotion ? 0 : Math.sin(now * 0.0016) * 4.5;
    renderHeroCardTransform(floatY);
    window.requestAnimationFrame(tick);
  };
  window.requestAnimationFrame(tick);
}

function updateHeroTiltFromPoint(clientX, clientY) {
  const anchor = hero.stack || hero.card;
  if (!anchor) return;
  const rect = anchor.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const clampedX = Math.max(rect.left, Math.min(rect.right, clientX));
  const clampedY = Math.max(rect.top, Math.min(rect.bottom, clientY));
  const normX = ((clampedX - rect.left) / rect.width) * 2 - 1;
  const normY = ((clampedY - rect.top) / rect.height) * 2 - 1;

  hero.targetRy = Number((normX * hero.angle).toFixed(2));
  hero.targetRx = Number((-normY * hero.angle * 0.75).toFixed(2));
  hero.targetRz = Number((normX * -1.4).toFixed(2));
  hero.targetParX = -normX;
  hero.targetParY = -normY;

  if (hero.sheen) {
    hero.sheen.style.setProperty('--glare-x', `${Math.round(((clampedX - rect.left) / rect.width) * 100)}%`);
    hero.sheen.style.setProperty('--glare-y', `${Math.round(((clampedY - rect.top) / rect.height) * 100)}%`);
    hero.sheen.style.opacity = '0.95';
  }
}

function resetHeroCardPose() {
  const angle = hero.angle;
  hero.targetRx = Number((angle * 0.55).toFixed(2));
  hero.targetRy = Number((-angle * 0.85).toFixed(2));
  hero.targetRz = -1.4;
  hero.targetParX = 0;
  hero.targetParY = 0;

  if (hero.sheen) {
    hero.sheen.style.setProperty('--glare-x', '50%');
    hero.sheen.style.setProperty('--glare-y', '20%');
    hero.sheen.style.opacity = '0.72';
  }
}

/** True while a client point is still inside the stationary 3D stack. */
function isInsideHeroStack(clientX, clientY) {
  const anchor = hero.stack || hero.card;
  if (!anchor) return false;
  const rect = anchor.getBoundingClientRect();
  return clientX >= rect.left && clientX <= rect.right && clientY >= rect.top && clientY <= rect.bottom;
}

function bindHeroCardPointer() {
  // Listen on the stationary wrapper, not the rotating card. The card's 3D
  // projection shifts under the cursor every frame; the wrapper does not, so
  // pointer hit-testing stays stable (no pointerleave flicker / stutter).
  const surface = hero.stack || hero.card;
  if (!surface) return;

  surface.addEventListener('pointerenter', (event) => {
    if (event.pointerType === 'touch') return;
    hero.mouseHovering = true;
    updateHeroTiltFromPoint(event.clientX, event.clientY);
  });

  surface.addEventListener('pointerdown', (event) => {
    hero.pointerActive = true;
    // Keep native vertical scrolling on touch: only capture mouse/pen pointers.
    if (event.pointerType !== 'touch' && surface.setPointerCapture) {
      try {
        surface.setPointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
    }
    updateHeroTiltFromPoint(event.clientX, event.clientY);
  });

  surface.addEventListener('pointermove', (event) => {
    // Mouse/pen hover follows the cursor; touch only tilts while pressed.
    if (event.pointerType === 'touch' && !hero.pointerActive) return;
    if (event.pointerType !== 'touch') hero.mouseHovering = true;
    updateHeroTiltFromPoint(event.clientX, event.clientY);
  });

  const end = (event) => {
    // Only captured (mouse/pen) pointers need releasing; touch uses native scroll.
    if (
      event &&
      event.pointerType !== 'touch' &&
      hero.pointerActive &&
      surface.releasePointerCapture &&
      event.pointerId !== undefined
    ) {
      try {
        surface.releasePointerCapture(event.pointerId);
      } catch {
        /* ignore */
      }
    }
    hero.pointerActive = false;

    // Mouse/pen released inside the stack keeps following the cursor; a touch
    // release (or a release outside the stack) eases back to the resting pose.
    if (event && event.pointerType !== 'touch' && isInsideHeroStack(event.clientX, event.clientY)) {
      hero.mouseHovering = true;
    } else {
      hero.mouseHovering = false;
      resetHeroCardPose();
    }
  };

  surface.addEventListener('pointerup', end);
  surface.addEventListener('pointercancel', end);

  surface.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'touch') return;
    hero.mouseHovering = false;
    if (!hero.pointerActive) resetHeroCardPose();
  });
}

function revealHeroSupportingCopy(withCracker) {
  if (withCracker) fireHeroCrackerBurst();
  hero.subcopy?.classList.add('is-revealed');
  hero.offerStrip?.classList.add('is-revealed');
  hero.caret?.classList.add('is-settled');
}

function fireHeroCrackerBurst() {
  if (!hero.crackerLayer) return;
  hero.crackerLayer.textContent = '';

  const colors = ['#4f46e5', '#f43f5e', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6'];
  const origins = [
    { x: 18, y: 42 },
    { x: 50, y: 32 },
    { x: 82, y: 44 }
  ];

  origins.forEach((origin, oIdx) => {
    for (let i = 0; i < 14; i += 1) {
      const spark = document.createElement('span');
      spark.className = 'cracker-spark';

      const angle = (Math.PI * 2 * i) / 14 + oIdx * 0.45;
      const dist = 36 + Math.floor(Math.random() * 54);
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist - 14);
      const isRibbon = i % 3 === 0;

      spark.style.setProperty('--sx', `${origin.x}%`);
      spark.style.setProperty('--sy', `${origin.y}%`);
      spark.style.setProperty('--tx', `${tx}px`);
      spark.style.setProperty('--ty', `${ty}px`);
      spark.style.setProperty('--rot', `${140 + i * 38}deg`);
      spark.style.setProperty('--sc', colors[(i + oIdx * 2) % colors.length]);
      spark.style.setProperty('--sw', isRibbon ? '10px' : '6px');
      spark.style.setProperty('--sh', isRibbon ? '4px' : '6px');
      spark.style.setProperty('--sr', isRibbon ? '2px' : '9999px');
      spark.style.setProperty('--sd', `${2200 + (i % 5) * 240}ms`);
      spark.style.setProperty('--sdelay', `${oIdx * 220 + (i % 4) * 55}ms`);

      hero.crackerLayer.appendChild(spark);
    }
  });
}

function startHeroTypewriter() {
  if (!hero.typedOutput) return;

  if (hero.reducedMotion) {
    revealHeroSupportingCopy(false);
    return;
  }

  const segments = [
    { text: 'A CV you’ll be ', className: '' },
    { text: 'proud to send', className: 'hero-accent-phrase' },
    { text: ' — crafted in ', className: '' },
    { text: '6 guided steps', className: 'hero-underline' },
    { text: '.', className: '' }
  ];

  hero.typedOutput.textContent = '';
  const spanNodes = segments.map((seg) => {
    const span = document.createElement('span');
    if (seg.className) span.className = seg.className;
    hero.typedOutput.appendChild(span);
    return span;
  });

  let segIndex = 0;
  let charIndex = 0;
  let currentWordEl = null;
  let revealedMidway = false;

  const typeNextChar = () => {
    if (segIndex >= segments.length) {
      revealHeroSupportingCopy(!revealedMidway);
      return;
    }

    const currentSeg = segments[segIndex];
    const ch = currentSeg.text.charAt(charIndex);
    charIndex += 1;

    if (ch === ' ') {
      currentWordEl = null;
      spanNodes[segIndex].appendChild(document.createTextNode(' '));
    } else {
      if (!currentWordEl) {
        currentWordEl = document.createElement('span');
        currentWordEl.className = 'hero-typed-word';
        spanNodes[segIndex].appendChild(currentWordEl);
      }
      const charEl = document.createElement('span');
      charEl.className = 'hero-typed-char';
      charEl.textContent = ch;
      currentWordEl.appendChild(charEl);
    }

    if (!revealedMidway && segIndex >= 2 && charIndex >= 3) {
      revealedMidway = true;
      fireHeroCrackerBurst();
      hero.subcopy?.classList.add('is-revealed');
      hero.offerStrip?.classList.add('is-revealed');
    }

    let delay = 36 + Math.floor(Math.random() * 18);
    if (ch === '—') delay = 230;
    else if (ch === ' ') delay = 26;

    if (charIndex >= currentSeg.text.length) {
      segIndex += 1;
      charIndex = 0;
      currentWordEl = null;
    }

    window.setTimeout(typeNextChar, delay);
  };

  window.setTimeout(typeNextChar, 180);
}

/** Opens any parent <details>, makes sure the field's screen is visible, then focuses it. */
function revealControl(control) {
  if (!control) return;

  const step = stepOfElement(control);
  if (step !== state.wizardStep) goToStep(step, { focus: false, scroll: false });

  const details = control.closest('details');
  if (details) details.open = true;

  control.scrollIntoView({ behavior: 'smooth', block: 'center' });
  window.setTimeout(() => control.focus({ preventScroll: true }), 260);
}

/** Moves to the screen that owns a validation error and focuses its field. */
function focusError(error) {
  if (!error) return;

  const step = stepForError(error);
  if (step !== state.wizardStep) goToStep(step, { focus: false, scroll: false });

  const card = error.card;
  if (card?.matches('details')) card.open = true;

  let target = card
    ? card.querySelector('input:not([disabled]), textarea:not([disabled]), select:not([disabled])')
    : error.control;

  if (target && !target.matches('input, textarea, select, button, a[href], [tabindex]')) {
    target = target.querySelector('button, input, textarea, select');
  }

  if (target) revealControl(target);
}

/** Maps a validation error to the wizard screen that owns it. */
function stepForError(error) {
  if (!error) return 0;
  if (error.card) return stepOfElement(error.card);

  const path = String(error.path || '');
  if (path.startsWith('personal.') || path.startsWith('photo')) return 0;
  if (path === 'summary') return 1;
  if (path.startsWith('experience.') || path.startsWith('projects.')) return 2;
  if (path.startsWith('education')) return 3;
  if (
    path.startsWith('skills') ||
    path.startsWith('languages') ||
    path.startsWith('declaration.') ||
    path.startsWith('certifications')
  ) {
    return 4;
  }
  return state.wizardStep || 0;
}

/* ------------------------------ form feedback ----------------------------- */

function hideFormAlert() {
  if (!els.formAlert) return;
  els.formAlert.hidden = true;
  els.formAlert.innerHTML = '';
}

/** Compact “what needs fixing” list shown above the screens after Preview. */
function showFormAlert(errors) {
  if (!els.formAlert || !errors.length) return;

  els.formAlert.innerHTML = '';
  const title = document.createElement('p');
  title.className = 'form-alert__title';
  title.textContent = `${errors.length} ${errors.length === 1 ? 'thing needs' : 'things need'} your attention`;
  els.formAlert.appendChild(title);

  errors.slice(0, 4).forEach((error) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'form-alert__item';
    button.textContent = error.message;
    button.addEventListener('click', () => focusError(error));
    els.formAlert.appendChild(button);
  });

  if (errors.length > 4) {
    const more = document.createElement('p');
    more.className = 'form-alert__more';
    more.textContent = `+${errors.length - 4} more — fix these first.`;
    els.formAlert.appendChild(more);
  }

  els.formAlert.hidden = false;
}

function updateSummaryCount() {
  if (!els.summaryCount || !els.summary) return;
  els.summaryCount.textContent = `${els.summary.value.length} / 700`;
}

/** Live one-line address preview inside the “More details” sub-panel. */
function updateAddressPreview() {
  if (!els.addressPreview) return;
  const address = state.cvData.personal?.address || {};
  const parts = ADDRESS_PARTS.map(([key]) => clean(address[key])).filter(Boolean);
  els.addressPreview.textContent = parts.join(', ');
  els.addressPreview.hidden = !parts.length;
}

/**
 * Gives every inline error slot an id and points its field at it, so screen
 * readers announce both the message and the existing helper text.
 */
function setupErrorDescriptions() {
  if (!els.form) return;

  els.form.querySelectorAll('[data-error-for]').forEach((slot) => {
    if (!slot.id) slot.id = `err-${slot.dataset.errorFor.replace(/[^a-z0-9]+/gi, '-')}`;
  });

  els.form.querySelectorAll('[data-field]').forEach((control) => {
    const path = control.dataset.field;
    if (!path) return;
    const slot = els.form.querySelector(`[data-error-for="${path}"]`);
    if (!slot) return;
    const ids = new Set((control.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    ids.add(slot.id);
    control.setAttribute('aria-describedby', [...ids].join(' '));
  });

  // The two chip pickers use their own inputs (no data-field), so link them here.
  [
    ['language-input', 'languages'],
    ['skill-input', 'skills']
  ].forEach(([id, path]) => {
    const control = document.getElementById(id);
    const slot = els.form.querySelector(`[data-error-for="${path}"]`);
    if (!control || !slot) return;
    const ids = new Set((control.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean));
    ids.add(slot.id);
    control.setAttribute('aria-describedby', [...ids].join(' '));
  });
}

/* --------------------------- progress & completion ------------------------ */

function isEducationComplete(item) {
  if (!item || item.removed || !isEducationTouched(item)) return false;
  if (!clean(item.institution) || !YEAR_RE.test(clean(item.year))) return false;

  const score = clean(item.score).replace(/%$/, '');
  if (!score) return true;

  const numeric = Number(score);
  if (!Number.isFinite(numeric)) return false;
  return item.scoreMode === 'cgpa' ? numeric >= 0 && numeric <= 10 : numeric >= 0 && numeric <= 100;
}

/** One entry per wizard screen: is it complete, and is it optional? */
function computeStepStates() {
  const personal = state.cvData.personal || {};
  const phoneDigits = String(personal.phone || '').replace(/\D/g, '');
  const detailsDone =
    clean(personal.fullName).length >= 2 &&
    phoneDigits.length >= 10 &&
    phoneDigits.length <= 15 &&
    EMAIL_RE.test(clean(personal.email));

  const summaryDone = clean(state.cvData.summary).length >= 40;

  const experience = state.cvData.experience || {};
  const roleDone = (experience.items || []).some(
    (item) =>
      clean(item.title) && clean(item.company) && clean(item.start) && (item.current || clean(item.end))
  );

  const educationDone = (state.cvData.education || []).some(isEducationComplete);

  const declaration = state.cvData.declaration || {};
  const skillsDone =
    (state.cvData.skills || []).length >= 3 &&
    (state.cvData.languages || []).length >= 1 &&
    (!declaration.enabled || clean(declaration.text).length >= 20);

  return [
    { complete: detailsDone },
    { complete: summaryDone },
    { complete: Boolean(experience.isFresher) || roleDone, optional: Boolean(experience.isFresher) },
    { complete: educationDone },
    { complete: skillsDone }
  ];
}

/** Repaints the progress bar, the desktop rail and every step-status dot. */
function refreshWizardStatus() {
  const states = computeStepStates();
  const done = states.filter((item) => item.complete).length;

  document.querySelectorAll('[data-step-state]').forEach((node) => {
    const stepState = states[Number(node.dataset.stepState)];
    node.textContent = stepState?.optional ? 'Optional' : stepState?.complete ? '✓' : '';
    node.classList.toggle('is-complete', Boolean(stepState?.complete));
  });

  document.querySelectorAll('[data-go-step]').forEach((button) => {
    const stepState = states[Number(button.dataset.goStep)];
    button.classList.toggle('is-complete', Boolean(stepState?.complete));
  });

  if (els.wizardProgress) {
    els.wizardProgress.style.width = `${(done / states.length) * 100}%`;
  }
  if (els.wizardProgressbar) {
    els.wizardProgressbar.setAttribute('aria-valuenow', String(done));
    els.wizardProgressbar.setAttribute('aria-valuemax', String(states.length));
    els.wizardProgressbar.setAttribute('aria-valuetext', `${done} of ${states.length} sections complete`);
  }
  if (els.wizardStepLabel) {
    els.wizardStepLabel.title = `${done} of ${states.length} sections complete`;
  }

  return { states, done };
}

/** True once the user has typed anything worth resuming. */
function hasAnyProgress() {
  const data = state.cvData;
  const personal = data.personal || {};
  const address = personal.address || {};
  return Boolean(
    clean(personal.fullName) ||
      clean(personal.phone) ||
      clean(personal.email) ||
      clean(personal.fatherName) ||
      clean(personal.dob) ||
      clean(personal.linkedin) ||
      clean(personal.portfolio) ||
      personal.photo ||
      Object.values(address).some((value) => clean(value)) ||
      clean(data.summary) ||
      (data.skills || []).length ||
      (data.languages || []).length ||
      (data.experience?.items || []).some((item) => clean(item.title) || clean(item.company)) ||
      (data.education || []).some((item) => !item.removed) ||
      (data.projects || []).some((item) => clean(item.title))
  );
}

/** Resume at the first unfinished screen; brand-new drafts start at Details. */
function resumeStep() {
  if (!hasAnyProgress()) return 0;
  const states = computeStepStates();
  const next = states.findIndex((item) => !item.complete);
  return next === -1 ? states.length - 1 : next;
}

/* --------------------------------- persona -------------------------------- */

function refreshPersona() {
  const isFresher = Boolean(state.cvData.experience?.isFresher);
  if (els.fresherToggle) els.fresherToggle.checked = isFresher;

  document.querySelectorAll('[data-persona-mode]').forEach((button) => {
    const active = (button.dataset.personaMode === 'fresher') === isFresher;
    button.classList.toggle('is-selected', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

function setPersona(isFresher) {
  const next = Boolean(isFresher);
  if (els.fresherToggle) els.fresherToggle.checked = next;
  toggleFresher(next);
  refreshPersona();
}

function bindPersona() {
  document.querySelectorAll('[data-persona-mode]').forEach((button) => {
    button.addEventListener('click', () => setPersona(button.dataset.personaMode === 'fresher'));
  });
}



/* -------------------------------- form state ------------------------------ */

function bindFormEvents() {
  els.form.addEventListener('input', onFormInput);
  els.form.addEventListener('change', onFormInput);
}

function onFormInput(event) {
  const control = event.target;
  if (!control?.dataset) return;

  hideFormAlert();

  const eduCard = control.closest('[data-education]');
  if (eduCard) {
    updateEducationCard(eduCard, control);
    markSaved();
    return;
  }

  const card = control.closest('[data-repeat]');
  if (card) {
    updateRepeaterItem(card, control);
    markSaved();
    return;
  }

  const path = control.dataset.field;
  if (!path) return;

  if (control.id === 'summary') updateSummaryCount();
  if (path.startsWith('personal.address.')) updateAddressPreview();

  if (path === 'experience.isFresher') {
    toggleFresher(control.checked);
    refreshPersona();
    return;
  }
  if (path === 'declaration.enabled') {
    updateDeclarationVisibility();
  }

  setPath(state.cvData, path, readControl(control));
  clearFieldError(path, control);
  markSaved();
}

function toggleFresher(isFresher) {
  const fresher = Boolean(isFresher);
  state.cvData.experience.isFresher = fresher;
  els.experienceBlock.hidden = fresher;
  els.projectsBlock.hidden = !fresher;
  els.experienceBlock.querySelectorAll('input, textarea').forEach((control) => {
    control.disabled = fresher;
  });
  markSaved();
}

function updateDeclarationVisibility() {
  const enabled = els.declarationEnabled.checked;
  state.cvData.declaration.enabled = enabled;
  els.declarationField.hidden = !enabled;
  els.declarationText.disabled = !enabled;
}

function hydrateForm(data) {
  els.form.querySelectorAll('[data-field]').forEach((control) => {
    if (control.closest('[data-repeat], [data-education]')) return;
    const path = control.dataset.field;
    if (path === 'experience.isFresher') return;

    const value = getPath(data, path);
    if (control.type === 'checkbox') control.checked = Boolean(value);
    else if (LIST_FIELDS.has(path)) control.value = Array.isArray(value) ? value.join(', ') : '';
    else control.value = value ?? '';
    control.disabled = false;
    control.classList.remove('is-invalid');
  });

  const isFresher = Boolean(data.experience?.isFresher);
  els.fresherToggle.checked = isFresher;
  els.fresherToggle.disabled = false;
  els.experienceBlock.hidden = isFresher;
  els.projectsBlock.hidden = !isFresher;
  els.experienceBlock.querySelectorAll('input, textarea').forEach((control) => {
    control.disabled = isFresher;
  });

  updateDeclarationVisibility();
  updatePhotoUI();
  renderRepeater('experience');
  renderRepeater('projects');
  renderEducation();
  renderSkillPicker();
  renderLanguagePicker();
  refreshPersona();
  updateSummaryCount();
  updateAddressPreview();
}

function markSaved() {
  if (state.locked) return;
  state.cvData.meta.updatedAt = new Date().toISOString();
  hideFormAlert();
  if (els.autosave) els.autosave.textContent = 'Saving…';
  refreshWizardStatus();

  window.clearTimeout(saveTimer);
  saveTimer = window.setTimeout(() => {
    const ok = store.saveDraft(state.cvData);
    if (els.autosave) els.autosave.textContent = ok ? 'Saved ✓' : 'Draft too large';
  }, 500);
}

/** Immediate write for template changes, which must not wait on the debounce. */
function persistDraftNow() {
  if (state.locked) return false;
  state.cvData.meta.updatedAt = new Date().toISOString();
  const ok = store.saveDraft(state.cvData);
  if (els.autosave) els.autosave.textContent = ok ? 'Saved ✓' : 'Draft too large';
  return ok;
}

function flushDraftOnUnload() {
  const flush = () => {
    if (!state.locked) store.saveDraft(state.cvData);
  };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flush();
  });
}

/* ---------------------------------- photo --------------------------------- */

let cropper = null;
let photoBackup = '';
let photoEditing = false;
const photoSheetQuery = window.matchMedia('(max-width: 599px)');

function syncPhotoSheetLock() {
  const open = Boolean(els.photoEditor && !els.photoEditor.hidden);
  const sheet = open && photoSheetQuery.matches;
  document.body.classList.toggle('sheet-open', sheet);

  if (els.photoEditor) {
    els.photoEditor.setAttribute('role', sheet ? 'dialog' : 'region');
    els.photoEditor.setAttribute('aria-modal', sheet ? 'true' : 'false');
  }
}

function setPhotoSheet(open) {
  if (!els.photoEditor) return;
  els.photoEditor.hidden = !open;
  if (els.photoBackdrop) els.photoBackdrop.hidden = !open;
  syncPhotoSheetLock();

  if (open) {
    window.setTimeout(() => {
      els.btnPhotoApply?.focus({ preventScroll: true });
      if (!photoSheetQuery.matches) {
        els.photoEditor.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 120);
  } else if (els.btnPhotoUpload) {
    els.btnPhotoUpload.focus({ preventScroll: true });
  }
}

function cancelPhotoEdit() {
  if (photoEditing) {
    state.cvData.personal.photo = photoBackup;
    photoEditing = false;
    photoBackup = '';
    updatePhotoUI();
    markSaved();
  }
  if (cropper) cropper.close();
  setPhotoSheet(false);
}

function bindPhoto() {
  cropper = createCropper({
    canvas: els.cropperCanvas,
    zoomInput: els.cropperZoom,
    resetButton: els.cropperReset,
    errorEl: els.cropperError,
    onCommit: (dataUrl) => {
      if (!dataUrl) return;
      state.cvData.personal.photo = dataUrl;
      updatePhotoUI();
      markSaved();
    }
  });

  els.btnPhotoUpload?.addEventListener('click', () => els.photoInput.click());
  els.photoBackdrop?.addEventListener('click', cancelPhotoEdit);
  photoSheetQuery.addEventListener?.('change', syncPhotoSheetLock);

  els.photoInput.addEventListener('change', async () => {
    const file = els.photoInput.files?.[0];
    els.photoInput.value = '';
    if (!file) return;

    if (!/^image\//i.test(file.type)) {
      toast('Please choose an image file (JPG, PNG or WebP).', 'error');
      return;
    }

    const previous = state.cvData.personal.photo || '';

    try {
      await cropper.open(file);
      if (!photoEditing) photoBackup = previous;
      photoEditing = true;
      setPhotoSheet(true);
    } catch (error) {
      toast(error.message || 'That photo could not be read.', 'error');
    }
  });

  els.btnPhotoApply.addEventListener('click', () => {
    if (!cropper.isOpen()) return;
    photoEditing = false;
    photoBackup = '';
    cropper.commit();
    setPhotoSheet(false);
    toast('Photo added.', 'success');
  });

  els.btnPhotoRemove.addEventListener('click', () => {
    photoEditing = false;
    photoBackup = '';
    state.cvData.personal.photo = '';
    cropper.close();
    setPhotoSheet(false);
    updatePhotoUI();
    markSaved();
  });

  els.btnPhotoCancel?.addEventListener('click', cancelPhotoEdit);

  document.addEventListener('keydown', (event) => {
    if (!els.photoEditor || els.photoEditor.hidden) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      cancelPhotoEdit();
      return;
    }

    if (event.key !== 'Tab') return;
    if (!photoSheetQuery.matches) return;
    const focusables = [
      ...els.photoEditor.querySelectorAll('button:not([disabled]), input:not([disabled])')
    ].filter((element) => element.offsetParent !== null);
    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
}

function updatePhotoUI() {
  const photo = state.cvData.personal.photo || '';
  if (photo) els.photoPreview.src = photo;
  else els.photoPreview.removeAttribute('src');
  els.photoPreview.hidden = !photo;
  els.photoPlaceholder.hidden = Boolean(photo);
  els.btnPhotoRemove.hidden = !photo;
}

function bindSummarySamples() {
  document.querySelectorAll('[data-summary-sample]').forEach((button) => {
    button.addEventListener('click', () => {
      const sample = SUMMARY_SAMPLES[button.dataset.summarySample];
      if (!sample) return;
      els.summary.value = sample;
      state.cvData.summary = sample;
      els.summary.classList.remove('is-invalid');
      updateSummaryCount();
      const error = els.form.querySelector('[data-error-for="summary"]');
      if (error) error.textContent = '';
      markSaved();
      toast('Sample inserted — edit it to match your facts.', 'info');
    });
  });
}

/* ---------------------------------- skills -------------------------------- */

function bindSkillPicker() {
  els.skillPresets.addEventListener('click', (event) => {
    const button = event.target.closest('[data-skill-preset]');
    if (button) toggleSkill(button.dataset.skillPreset);
  });

  els.skillSelected.addEventListener('click', (event) => {
    const button = event.target.closest('[data-skill-remove]');
    if (button) removeSkill(button.dataset.skillRemove);
  });

  els.btnAddSkill.addEventListener('click', () => addSkillFromInput());

  els.skillInput.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ',') return;
    event.preventDefault();
    addSkillFromInput();
  });

  els.skillInput.addEventListener('input', () => {
    if (els.skillInput.value.includes(',')) addSkillFromInput(true);
  });
}

function renderSkillPicker() {
  const selected = state.cvData.skills || [];
  const limit = CONFIG.limits.skills;

  els.skillPresets.innerHTML = '';
  SKILL_PRESETS.forEach((skill) => {
    const isSelected = selected.some((item) => item.toLowerCase() === skill.toLowerCase());
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip chip--toggle';
    button.dataset.skillPreset = skill;
    button.classList.toggle('is-selected', isSelected);
    button.setAttribute('aria-pressed', String(isSelected));
    button.disabled = !isSelected && selected.length >= limit;
    button.textContent = skill;
    els.skillPresets.appendChild(button);
  });

  els.skillSelected.innerHTML = '';
  selected.forEach((skill) => {
    const tag = document.createElement('span');
    tag.className = 'tag';
    tag.setAttribute('role', 'listitem');

    const label = document.createElement('span');
    label.className = 'tag__text';
    label.textContent = skill;

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'tag__remove';
    remove.dataset.skillRemove = skill;
    remove.setAttribute('aria-label', `Remove ${skill}`);
    remove.textContent = '×';

    tag.append(label, remove);
    els.skillSelected.appendChild(tag);
  });

  if (els.skillCount) els.skillCount.textContent = `${selected.length}/${limit}`;
}

function toggleSkill(skill) {
  const exists = state.cvData.skills.some((item) => item.toLowerCase() === skill.toLowerCase());
  if (exists) removeSkill(skill);
  else addSkill(skill);

  // The picker re-renders after each change; keep keyboard focus on the same chip.
  const chip = [...els.skillPresets.querySelectorAll('.chip')].find(
    (element) => element.dataset.skillPreset === skill
  );
  chip?.focus({ preventScroll: true });
}

function addSkillFromInput(keepFocus = false) {
  const parts = els.skillInput.value
    .split(',')
    .map((part) => clean(part))
    .filter(Boolean);

  parts.forEach((part) => addSkill(part, { silent: true }));
  els.skillInput.value = '';
  if (keepFocus || parts.length) els.skillInput.focus({ preventScroll: true });
}

function addSkill(skill, { silent = false } = {}) {
  const text = clean(skill).slice(0, 40);
  if (!text) return;

  const selected = state.cvData.skills;
  if (selected.length >= CONFIG.limits.skills) {
    if (!silent) toast(`Maximum ${CONFIG.limits.skills} skills keeps your CV on one page.`, 'info');
    return;
  }
  if (selected.some((item) => item.toLowerCase() === text.toLowerCase())) {
    if (!silent) toast(`“${text}” is already added.`, 'info');
    return;
  }

  selected.push(text);
  renderSkillPicker();
  clearFieldError('skills', els.skillInput);
  markSaved();
}

function removeSkill(skill) {
  const index = state.cvData.skills.findIndex((item) => item.toLowerCase() === skill.toLowerCase());
  if (index === -1) return;
  state.cvData.skills.splice(index, 1);
  renderSkillPicker();
  markSaved();
}

/* -------------------------------- languages ------------------------------- */

let languageMatches = [];
let languageActive = -1;

function bindLanguagePicker() {
  els.languageInput.addEventListener('input', () => {
    languageMatches = languageSuggestions(els.languageInput.value);
    languageActive = languageMatches.length ? 0 : -1;
    renderLanguageOptions();
  });

  els.languageInput.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      if (!languageMatches.length) return;
      event.preventDefault();
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      languageActive = (languageActive + delta + languageMatches.length) % languageMatches.length;
      renderLanguageOptions();
      return;
    }

    if (event.key === 'Enter') {
      const typed = clean(els.languageInput.value);
      const choice =
        languageMatches[languageActive] || matchLanguage(typed) || (typed.length >= 2 ? typed : '');
      if (!choice) return;
      event.preventDefault();
      addLanguage(choice);
      return;
    }

    if (event.key === 'Escape') closeLanguageList();
  });

  els.languageInput.addEventListener('blur', () => {
    window.setTimeout(closeLanguageList, 120);
  });

  // Keep focus on the input so the blur handler cannot close the list first.
  els.languageList.addEventListener('mousedown', (event) => event.preventDefault());

  els.languageList.addEventListener('click', (event) => {
    const option = event.target.closest('[data-language]');
    if (option) addLanguage(option.dataset.language);
  });

  els.languageSelected.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-lang-remove]');
    if (remove) removeLanguage(Number(remove.dataset.langRemove));
  });

  els.languageSelected.addEventListener('change', (event) => {
    const select = event.target.closest('[data-lang-level]');
    if (!select) return;
    const entry = state.cvData.languages[Number(select.dataset.langLevel)];
    if (!entry) return;
    entry.level = select.value;
    markSaved();
  });
}

/** Languages of India that start with what the user has typed so far. */
function languageSuggestions(query) {
  const text = clean(query).toLowerCase();
  if (!text) return [];
  return LANGUAGE_NAMES.filter((name) => name.toLowerCase().startsWith(text)).slice(0, 8);
}

function matchLanguage(value) {
  const text = clean(value).toLowerCase();
  if (!text) return '';
  return (
    LANGUAGE_NAMES.find((name) => name.toLowerCase() === text) ||
    LANGUAGE_NAMES.find((name) => name.toLowerCase().startsWith(text)) ||
    ''
  );
}

function renderLanguageOptions() {
  const list = els.languageList;
  list.innerHTML = '';

  if (!languageMatches.length) {
    closeLanguageList();
    return;
  }

  languageMatches.forEach((name, index) => {
    const option = document.createElement('li');
    option.className = 'combo__option';
    option.id = `language-option-${index}`;
    option.dataset.language = name;
    option.setAttribute('role', 'option');
    option.setAttribute('aria-selected', String(index === languageActive));
    option.classList.toggle('is-active', index === languageActive);
    option.textContent = name;
    list.appendChild(option);
  });

  list.hidden = false;
  els.languageInput.setAttribute('aria-expanded', 'true');
  els.languageInput.setAttribute(
    'aria-activedescendant',
    `language-option-${Math.max(0, languageActive)}`
  );
  positionLanguageList();
}

/** Flips the list above the input when the sticky footer leaves no room below. */
function positionLanguageList() {
  if (!els.languageList || els.languageList.hidden) return;

  const inputRect = els.languageInput.getBoundingClientRect();
  const footer = document.querySelector('.wizard__foot');
  const limit = footer ? footer.getBoundingClientRect().top : window.innerHeight;
  const needed = Math.min(232, els.languageList.scrollHeight) + 12;
  els.languageList.classList.toggle('combo__list--up', limit - inputRect.bottom < needed);
}

function closeLanguageList() {
  if (!els.languageList) return;
  els.languageList.hidden = true;
  els.languageList.innerHTML = '';
  els.languageInput.setAttribute('aria-expanded', 'false');
  els.languageInput.removeAttribute('aria-activedescendant');
  languageMatches = [];
  languageActive = -1;
}

/** Re-draws the picked languages, each with its proficiency select. */
function renderLanguagePicker() {
  const selected = Array.isArray(state.cvData.languages) ? state.cvData.languages : [];
  els.languageSelected.innerHTML = '';

  selected.forEach((entry, index) => {
    const tag = document.createElement('span');
    tag.className = 'tag tag--lang';
    tag.setAttribute('role', 'listitem');

    const label = document.createElement('span');
    label.className = 'tag__text';
    label.textContent = entry.name;

    const select = document.createElement('select');
    select.className = 'tag__select';
    select.dataset.langLevel = String(index);
    select.setAttribute('aria-label', `Proficiency in ${entry.name}`);

    const blank = document.createElement('option');
    blank.value = '';
    blank.textContent = 'Level';
    select.appendChild(blank);
    LANGUAGE_LEVELS.forEach((level) => {
      const option = document.createElement('option');
      option.value = level;
      option.textContent = level;
      select.appendChild(option);
    });
    select.value = entry.level || '';

    const remove = document.createElement('button');
    remove.type = 'button';
    remove.className = 'tag__remove';
    remove.dataset.langRemove = String(index);
    remove.setAttribute('aria-label', `Remove ${entry.name}`);
    remove.textContent = '×';

    tag.append(label, select, remove);
    els.languageSelected.appendChild(tag);
  });
}

function addLanguage(name) {
  const text = clean(name);
  if (!text) return;

  const selected = state.cvData.languages;
  if (selected.length >= CONFIG.limits.languages) {
    toast(`Maximum ${CONFIG.limits.languages} languages keeps your CV tidy.`, 'info');
    closeLanguageList();
    return;
  }
  if (selected.some((entry) => entry.name.toLowerCase() === text.toLowerCase())) {
    toast(`“${text}” is already added.`, 'info');
    els.languageInput.value = '';
    closeLanguageList();
    return;
  }

  selected.push({ name: text, level: '' });
  els.languageInput.value = '';
  closeLanguageList();
  renderLanguagePicker();
  clearFieldError('languages', els.languageInput);
  markSaved();
}

function removeLanguage(index) {
  if (!Number.isInteger(index) || index < 0) return;
  state.cvData.languages.splice(index, 1);
  renderLanguagePicker();
  markSaved();
}

/* -------------------------------- education ------------------------------- */

function renderEducation() {
  if (!els.eduList) return;
  els.eduList.innerHTML = '';
  state.cvData.education.forEach((item, index) => {
    if (item.removed) return;
    els.eduList.appendChild(buildEducationCard(item, index));
  });
  renderEducationAddOptions();
}

/**
 * Chips for every level that is not on the CV yet — all of them on a fresh CV.
 * A level's answers are kept while it is hidden, so removing then re-adding a
 * qualification brings it back exactly as it was.
 */
function renderEducationAddOptions() {
  if (!els.eduAdd) return;

  const blocks = state.cvData.education || [];
  const available = blocks.filter((item) => item.removed);
  const hasCards = blocks.some((item) => !item.removed);
  els.eduAdd.innerHTML = '';

  available.forEach((item) => {
    const level = educationLevel(item.level);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'chip';
    button.dataset.eduAdd = level.key;
    button.textContent = `+ ${level.label}`;
    button.setAttribute('aria-label', `Add ${level.label} to your CV`);
    els.eduAdd.appendChild(button);
  });

  if (els.eduAddLabel) {
    els.eduAddLabel.textContent = hasCards ? 'Add back a qualification' : 'Add a qualification';
  }
  if (els.eduAddWrap) els.eduAddWrap.hidden = !available.length;
}

function bindEducation() {
  if (!els.eduList) return;

  // The remove button sits inside <summary>, so the toggle must be cancelled.
  els.eduList.addEventListener('click', (event) => {
    const button = event.target.closest('[data-remove-education]');
    if (!button) return;
    event.preventDefault();
    const card = button.closest('[data-education]');
    if (card) removeEducationLevel(card.dataset.level);
  });

  if (els.eduAdd) {
    els.eduAdd.addEventListener('click', (event) => {
      const button = event.target.closest('[data-edu-add]');
      if (button) addEducationLevel(button.dataset.eduAdd);
    });
  }
}

function addEducationLevel(levelKey) {
  const index = state.cvData.education.findIndex((item) => item.level === levelKey);
  if (index === -1) return;

  state.cvData.education[index].removed = false;
  renderEducation();
  clearFieldError('education', els.eduAdd);
  markSaved();

  const card = els.eduList.querySelector(`[data-education][data-index="${index}"]`);
  if (card) {
    card.open = true;
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.querySelector('[data-field="institution"]')?.focus({ preventScroll: true });
  }
}

function removeEducationLevel(levelKey) {
  const item = state.cvData.education.find((block) => block.level === levelKey);
  if (!item) return;

  item.removed = true;
  renderEducation();
  markSaved();
  toast(`${educationLevel(levelKey).label} removed from your CV.`, 'info');
}

function buildEducationCard(item, index) {
  const level = educationLevel(item.level);
  const template = document.getElementById('tpl-education-item');
  const fragment = template.content.cloneNode(true);
  const card = fragment.querySelector('[data-education]');

  card.dataset.index = String(index);
  card.dataset.level = level.key;

  const title = card.querySelector('[data-edu-title]');
  if (title) title.textContent = level.label;

  const institutionLabel = card.querySelector('[data-edu-label="institution"]');
  if (institutionLabel) institutionLabel.textContent = level.institutionLabel;

  const courseLabel = card.querySelector('[data-edu-label="course"]');
  if (courseLabel) courseLabel.textContent = level.courseLabel;

  const institutionInput = card.querySelector('[data-field="institution"]');
  if (institutionInput) institutionInput.placeholder = level.institutionPlaceholder;

  const courseInput = card.querySelector('[data-field="course"]');
  const datalist = card.querySelector('[data-edu-options]');
  if (courseInput) courseInput.placeholder = level.coursePlaceholder;
  if (courseInput && datalist) {
    const listId = `edu-options-${level.key}`;
    datalist.id = listId;
    level.courseOptions.forEach((option) => {
      const node = document.createElement('option');
      node.value = option;
      datalist.appendChild(node);
    });
    courseInput.setAttribute('list', listId);
  }

  card.querySelectorAll('[data-field]').forEach((control) => {
    const field = control.dataset.field;
    if (field === 'scoreMode') control.value = item.scoreMode === 'cgpa' ? 'cgpa' : 'percent';
    else control.value = item[field] ?? '';
  });

  const scoreInput = card.querySelector('[data-field="score"]');
  if (scoreInput) scoreInput.placeholder = item.scoreMode === 'cgpa' ? '8.1' : '78';

  card.open = isEducationTouched(item);
  updateEducationStatus(card, item);
  return card;
}

function updateEducationCard(card, control) {
  const index = Number(card.dataset.index);
  const item = state.cvData.education[index];
  const field = control.dataset.field;
  if (!item || !field) return;

  item[field] = control.value;

  if (field === 'scoreMode') {
    const scoreInput = card.querySelector('[data-field="score"]');
    if (scoreInput) scoreInput.placeholder = item.scoreMode === 'cgpa' ? '8.1' : '78';
  }

  updateEducationStatus(card, item);
  card.classList.remove('is-invalid');
  const slot = card.querySelector('.rep-card__error');
  if (slot) slot.textContent = '';
}

/** Tag line under each education level, e.g. "B.Com • 2024 • 78%". */
function updateEducationStatus(card, item) {
  const status = card.querySelector('[data-edu-status]');
  if (!status) return;

  const bits = [];
  const course = clean(item.course);
  if (course) bits.push(course);
  if (clean(item.year)) bits.push(clean(item.year));
  if (clean(item.score)) {
    bits.push(item.scoreMode === 'cgpa' ? `${clean(item.score)} CGPA` : `${clean(item.score)}%`);
  }

  const touched = isEducationTouched(item);
  status.textContent = touched ? bits.join(' • ') || 'Added' : 'Not added';
  status.title = status.textContent;
  status.classList.toggle('is-filled', touched);
  card.classList.toggle('is-filled', touched);
}

/* -------------------------------- repeaters ------------------------------- */

function bindRepeaters() {
  els.btnAddExperience.addEventListener('click', () => addItem('experience'));
  els.btnAddProject.addEventListener('click', () => addItem('projects'));

  els.form.addEventListener('click', (event) => {
    const remove = event.target.closest('[data-remove]');
    if (!remove) return;
    event.preventDefault();
    const card = remove.closest('[data-repeat]');
    removeItem(remove.dataset.remove, Number(card?.dataset.index));
  });
}

/** One-line summary shown in a collapsed experience / project card. */
function updateRepCardSummary(card, item) {
  const tagline = card.querySelector('[data-rep-tagline]');
  if (!tagline || !item) return;

  const dates = [clean(item.start), item.current ? 'Present' : clean(item.end)].filter(Boolean).join(' – ');
  const parts =
    card.dataset.repeat === 'experience'
      ? [clean(item.title), clean(item.company), dates]
      : [clean(item.title), clean(item.year)];

  tagline.textContent = parts.filter(Boolean).join(' · ');
  tagline.title = tagline.textContent;
}

function buildCard(kind, item, index) {
  const config = REPEATER_CONFIG[kind];
  const template = document.getElementById(config.templateId);
  const fragment = template.content.cloneNode(true);
  const card = fragment.querySelector('[data-repeat]');
  card.dataset.index = String(index);

  const label = card.querySelector('.rep-card__label');
  if (label) label.textContent = `${config.label} ${index + 1}`;

  card.querySelectorAll('[data-field]').forEach((control) => {
    const field = control.dataset.field;
    const value = item[field];
    if (control.type === 'checkbox') control.checked = Boolean(value);
    else if (field === 'bullets') control.value = Array.isArray(value) ? value.join('\n') : String(value || '');
    else control.value = value ?? '';
    if (field === 'end' && item.current) control.disabled = true;
  });

  // Responsibilities are optional and collapsed, but stay open once written.
  const more = card.querySelector('[data-rep-more]');
  if (more) more.open = Array.isArray(item.bullets) && item.bullets.length > 0;

  // Open until every required field is filled, then collapse to the summary.
  const complete =
    card.dataset.repeat === 'experience'
      ? Boolean(
          clean(item.title) &&
            clean(item.company) &&
            clean(item.start) &&
            (item.current || clean(item.end))
        )
      : Boolean(clean(item.title));
  card.open = !complete;
  updateRepCardSummary(card, item);

  return card;
}

function renderRepeater(kind) {
  const config = REPEATER_CONFIG[kind];
  const listEl = els[config.listKey];
  if (!listEl) return;

  const items = config.items();
  listEl.innerHTML = '';
  items.forEach((item, index) => listEl.appendChild(buildCard(kind, item, index)));

  const addButton = els[config.addKey];
  if (addButton) addButton.disabled = items.length >= config.limit;

  const hint = els[config.limitKey];
  if (hint) hint.hidden = items.length < config.limit;
}

function addItem(kind) {
  const config = REPEATER_CONFIG[kind];
  const items = config.items();

  if (items.length >= config.limit) {
    toast(`Maximum ${config.limit} ${config.label.toLowerCase()} entries keeps your CV on one page.`, 'info');
    return;
  }

  items.push(config.create());
  renderRepeater(kind);
  markSaved();

  const listEl = els[config.listKey];
  const lastCard = listEl.lastElementChild;
  lastCard?.querySelector('input, textarea')?.focus();
  lastCard?.scrollIntoView({ behavior: 'smooth', block: 'center' });
}

function removeItem(kind, index) {
  if (!Number.isInteger(index)) return;
  const config = REPEATER_CONFIG[kind];
  const items = config.items();
  if (index < 0 || index >= items.length) return;

  items.splice(index, 1);
  renderRepeater(kind);
  markSaved();
}

function updateRepeaterItem(card, control) {
  const kind = card.dataset.repeat;
  const config = REPEATER_CONFIG[kind];
  if (!config) return;

  const index = Number(card.dataset.index);
  const item = config.items()[index];
  if (!item) return;

  const field = control.dataset.field;
  if (!field) return;

  card.classList.remove('is-invalid');
  const errorSlot = card.querySelector('.rep-card__error');
  if (errorSlot) errorSlot.textContent = '';

  if (field === 'bullets') {
    item.bullets = String(control.value || '')
      .split('\n')
      .map((line) => clean(line))
      .filter(Boolean)
      .slice(0, CONFIG.limits.bullets)
      .map((line) => line.slice(0, CONFIG.limits.bulletChars));
    updateRepCardSummary(card, item);
    return;
  }

  if (control.type === 'checkbox') {
    item[field] = control.checked;
    if (field === 'current') {
      const endControl = card.querySelector('[data-field="end"]');
      if (endControl) {
        endControl.disabled = control.checked;
        if (control.checked) {
          endControl.value = '';
          item.end = '';
        }
      }
    }
    updateRepCardSummary(card, item);
    return;
  }

  item[field] = control.value;
  updateRepCardSummary(card, item);
}

/* ------------------------------- validation ------------------------------- */

/** Normalised, render-ready copy of the draft. */
function buildSubmission() {
  const source = JSON.parse(JSON.stringify(state.cvData));
  const personal = source.personal || {};
  const isFresher = Boolean(source.experience?.isFresher);

  const experienceItems = (source.experience?.items || [])
    .filter((item) => hasContent(item, ['title', 'company', 'start', 'end']) || (item.bullets || []).length)
    .slice(0, CONFIG.limits.experience)
    .map((item) => ({
      id: item.id,
      title: clean(item.title),
      company: clean(item.company),
      start: clean(item.start),
      end: clean(item.end),
      current: Boolean(item.current),
      bullets: cleanList(item.bullets).slice(0, CONFIG.limits.bullets)
    }));

  const projects = (source.projects || [])
    .filter((item) => clean(item.title) !== '')
    .slice(0, CONFIG.limits.projects)
    .map((item) => ({
      id: item.id,
      title: clean(item.title),
      year: clean(item.year),
      bullets: cleanList(item.bullets).slice(0, CONFIG.limits.bullets)
    }));

  const education = (source.education || [])
    .filter((item) => !item.removed && isEducationTouched(item))
    .map((item) => {
      const level = educationLevel(item.level);
      const course = clean(item.course);
      return {
        id: item.id,
        degree: clean(item.degree) || (course ? `${level.label} (${course})` : level.label),
        institution: clean(item.institution),
        year: clean(item.year),
        score: clean(item.score) && !item.scoreMode ? clean(item.score) : formatEducationScore(item)
      };
    });

  const languages = (source.languages || [])
    .map((entry) => ({ name: clean(entry?.name), level: clean(entry?.level) }))
    .filter(
      (entry, index, list) =>
        entry.name &&
        list.findIndex((other) => other.name.toLowerCase() === entry.name.toLowerCase()) === index
    )
    .slice(0, CONFIG.limits.languages);

  const address = ADDRESS_PARTS.reduce((acc, [key]) => {
    acc[key] = clean(personal.address?.[key]);
    return acc;
  }, {});

  return {
    schemaVersion: 2,
    templateId: state.templateId,
    paletteId: resolvePaletteId(source.paletteId, state.templateId),
    personal: {
      fullName: clean(personal.fullName),
      // Optional on every template; printed as the CV headline when filled.
      targetRole: clean(personal.targetRole),
      phone: clean(personal.phone),
      email: clean(personal.email),
      fatherName: clean(personal.fatherName),
      dob: clean(personal.dob),
      address,
      linkedin: clean(personal.linkedin),
      portfolio: clean(personal.portfolio),
      photo: personal.photo || ''
    },
    summary: clean(source.summary),
    experience: { isFresher, items: isFresher ? [] : experienceItems },
    projects: isFresher ? projects : [],
    education,
    skills: cleanList(source.skills).slice(0, CONFIG.limits.skills),
    languages,
    certifications: cleanList(source.certifications).slice(0, 4),
    declaration: {
      enabled: Boolean(source.declaration?.enabled),
      text: clean(source.declaration?.text)
    },
    meta: { ...(source.meta || {}), updatedAt: new Date().toISOString() }
  };
}

/** "78" + percent → "78%", "8.1" + cgpa → "8.1 CGPA". */
function formatEducationScore(item) {
  const value = clean(item.score).replace(/%$/, '');
  if (!value) return '';
  return item.scoreMode === 'cgpa' ? `${value} CGPA` : `${value}%`;
}

function clearErrors() {
  els.form.querySelectorAll('.field__error, .rep-card__error').forEach((slot) => {
    slot.textContent = '';
  });
  els.form.querySelectorAll('.is-invalid').forEach((element) => {
    element.classList.remove('is-invalid');
  });
  els.form.querySelectorAll('[aria-invalid="true"]').forEach((element) => {
    element.removeAttribute('aria-invalid');
  });
}

function controlFor(path) {
  return els.form.querySelector(`[data-field="${path}"]`);
}

function failField(errors, path, message, control) {
  errors.push({ path, message, control: control || controlFor(path) });
}

/** Removes the inline error for one field (used by the chip pickers). */
function clearFieldError(path, control) {
  const slot = els.form.querySelector(`[data-error-for="${path}"]`);
  if (slot) slot.textContent = '';
  const target = control || controlFor(path);
  if (target) {
    target.classList.remove('is-invalid');
    target.removeAttribute('aria-invalid');
  }
}

/** DOB must be a real date, in the past, and not absurdly old. */
function isValidDob(value) {
  const text = clean(value);
  if (!YEAR_RE.test(text.slice(0, 4))) return false;
  const date = new Date(`${text}T00:00:00`);
  if (Number.isNaN(date.getTime())) return false;
  const today = new Date();
  return date.getTime() <= today.getTime() && date.getFullYear() >= 1940;
}

/**
 * Validates the draft and paints inline errors.
 * @param {{ reveal?: boolean, scope?: number|null }} [options]
 *   scope = only paint errors that belong to that wizard screen
 *   reveal = false leaves navigation to the caller
 * @returns {{ valid: boolean, errors: Array, data: object }}
 */
function validate({ reveal = true, scope = null } = {}) {
  clearErrors();
  const data = buildSubmission();
  const errors = [];

  /* personal */
  if (data.personal.fullName.length < 2) failField(errors, 'personal.fullName', 'Enter your full name.');
  const phoneDigits = data.personal.phone.replace(/\D/g, '');
  if (phoneDigits.length < 10 || phoneDigits.length > 15) {
    failField(errors, 'personal.phone', 'Enter a valid mobile number (10–15 digits).');
  }
  if (!EMAIL_RE.test(data.personal.email)) failField(errors, 'personal.email', 'Enter a valid email address.');
  if (data.personal.fatherName && data.personal.fatherName.length < 3) {
    failField(errors, 'personal.fatherName', "Enter your father's full name, or leave it blank.");
  }
  if (data.personal.dob && !isValidDob(data.personal.dob)) {
    failField(errors, 'personal.dob', 'Enter a valid date of birth in the past.');
  }
  if (data.personal.address.pin && !PIN_RE.test(data.personal.address.pin)) {
    failField(errors, 'personal.address.pin', 'PIN code must be exactly 6 digits.');
  }
  if (data.personal.linkedin && /\s/.test(data.personal.linkedin)) {
    failField(errors, 'personal.linkedin', 'Links cannot contain spaces.');
  }
  if (data.personal.portfolio && /\s/.test(data.personal.portfolio)) {
    failField(errors, 'personal.portfolio', 'Links cannot contain spaces.');
  }

  /* summary */
  if (data.summary.length < 40) {
    failField(errors, 'summary', 'Write at least 2 lines (40+ characters) about your profile.');
  } else if (data.summary.length > 700) {
    failField(errors, 'summary', 'Keep the summary under 700 characters.');
  }

  /* experience */
  if (!data.experience.isFresher) {
    let cards = [...els.experienceList.children];
    if (!cards.length) {
      addItem('experience');
      cards = [...els.experienceList.children];
    }

    let filledCards = 0;
    cards.forEach((card) => {
      const item = state.cvData.experience.items[Number(card.dataset.index)] || {};
      const filled = hasContent(item, ['title', 'company', 'start', 'end']) || (item.bullets || []).length;
      if (!filled) return;

      filledCards += 1;
      const missing = [];
      if (!clean(item.title)) missing.push('job title');
      if (!clean(item.company)) missing.push('company');
      if (!clean(item.start)) missing.push('start date');
      if (!clean(item.end) && !item.current) missing.push('end date');
      if (missing.length) errors.push({ message: `Add ${missing.join(', ')} for this role.`, card });
    });

    if (!filledCards) {
      errors.push({
        message: 'Add one work experience, or choose “Student / Fresher” on this step.',
        card: cards[0] || null
      });
    }
  }

  /* academic projects (fresher mode only) */
  if (data.experience.isFresher) {
    [...els.projectsList.children].forEach((card) => {
      const item = state.cvData.projects[Number(card.dataset.index)] || {};
      if (!hasContent(item, ['title', 'year'])) return;
      if (!clean(item.title)) errors.push({ message: 'Add a project title.', card });
    });
  }

  /* education — every level can be removed, only the kept + touched ones count */
  let validEducation = 0;
  state.cvData.education.forEach((item, index) => {
    if (item.removed || !isEducationTouched(item)) return;

    const card = els.eduList.querySelector(`[data-education][data-index="${index}"]`);
    const level = educationLevel(item.level);
    const missing = [];

    if (!clean(item.institution)) missing.push(level.institutionLabel.toLowerCase());
    if (!clean(item.year)) {
      missing.push('passing year');
    } else if (
      !YEAR_RE.test(clean(item.year)) ||
      Number(clean(item.year)) > new Date().getFullYear() + 1
    ) {
      missing.push('a valid 4-digit passing year');
    }

    const score = clean(item.score).replace(/%$/, '');
    if (score) {
      const numeric = Number(score);
      const isCgpa = item.scoreMode === 'cgpa';
      const outOfRange = isCgpa ? numeric < 0 || numeric > 10 : numeric < 0 || numeric > 100;
      if (!Number.isFinite(numeric) || outOfRange) {
        missing.push(isCgpa ? 'a CGPA between 0 and 10' : 'a percentage between 0 and 100');
      }
    }

    if (missing.length) errors.push({ message: `Add ${missing.join(', ')}.`, card });
    else validEducation += 1;
  });

  if (!validEducation && !errors.some((error) => error.card?.matches('[data-education]'))) {
    const firstCard = els.eduList.querySelector('[data-education]');
    if (firstCard) {
      errors.push({
        message:
          'Add at least one complete qualification (10th/SSC, 12th/Intermediate, Graduation, Post-Graduation or Computer Certification).',
        card: firstCard
      });
    } else {
      // Nothing added yet — point the user at the “Add a qualification” chips.
      failField(
        errors,
        'education',
        'Add at least one qualification — tap a level under “Add a qualification”.',
        els.eduAdd
      );
    }
  }

  /* skills & languages & declaration */
  if (data.skills.length < 3) {
    failField(
      errors,
      'skills',
      'Add at least 3 skills — tap the ready-made chips or type your own.',
      els.skillInput
    );
  }
  if (data.languages.length < 1) {
    failField(errors, 'languages', 'Add at least one language.', els.languageInput);
  }
  if (data.declaration.enabled && data.declaration.text.length < 20) {
    failField(errors, 'declaration.text', 'Add a declaration of at least 20 characters, or switch it off.');
  }

  if (!errors.length) return { valid: true, errors, data };

  const painted = scope == null ? errors : errors.filter((error) => stepForError(error) === scope);

  painted.forEach((error) => {
    if (error.card) {
      error.card.classList.add('is-invalid');
      if (error.card.matches('details')) error.card.open = true;
      const slot = error.card.querySelector('.rep-card__error');
      if (slot) slot.textContent = error.message;
      const field = error.card.querySelector('input, textarea, select');
      if (field) field.setAttribute('aria-invalid', 'true');
      return;
    }
    if (error.control) {
      error.control.classList.add('is-invalid');
      error.control.setAttribute('aria-invalid', 'true');
      const slot = els.form.querySelector(`[data-error-for="${error.path}"]`);
      if (slot) slot.textContent = error.message;
    }
  });

  const first = painted[0] || errors[0];
  const target = first
    ? first.card
      ? first.card.querySelector('input, textarea, select')
      : first.control
    : null;
  if (reveal && target) revealControl(target);

  return { valid: false, errors, data };
}

/* --------------------------------- preview -------------------------------- */

async function handlePreview() {
  if (state.locked) return;

  const result = validate();
  if (!result.valid) {
    showFormAlert(result.errors);
    toast(
      `Please fix ${result.errors.length} highlighted ${result.errors.length === 1 ? 'field' : 'fields'}.`,
      'error'
    );
    return;
  }

  hideFormAlert();

  // Smart default: auto-select only while the user has not chosen a layout.
  if (!userPickedTemplate) {
    const recommended = recommendTemplate(state.cvData);
    if (recommended !== state.templateId) {
      selectTemplate(recommended, { silent: true, picked: false });
      persistDraftNow();
    }
  }
  refreshTemplateSwitcher();

  const template = getTemplate(state.templateId);
  const submission = buildSubmission();

  els.previewTplName.textContent = template.name;
  els.btnPay.textContent = ctaLabel(template);
  updateOfferUI(template);
  els.btnPay.disabled = true;
  els.previewWarning.hidden = true;
  els.previewWarning.textContent = '';
  els.previewStage.innerHTML =
    '<div class="preview__loading"><span class="preview__spinner" aria-hidden="true"></span><span>Rendering your preview…</span></div>';
  state.preview = null;
  state.previewBusy = false;
  state.previewRequest += 1;
  const request = state.previewRequest;
  setPreviewBusy(false);
  setPaletteUI();
  openModal('preview');

  try {
    const html = renderTemplate(template.id, submission);
    const preview = await renderPreview({
      html,
      host: els.renderHost,
      badgeText: template.name,
      watermark: !isFreeTemplate(template)
    });
    if (request !== state.previewRequest) return;

    state.preview = { ...preview, templateId: template.id, submission };
    presentPreviewCanvas(preview.canvas, template);
    setPreviewBusy(false);
    updatePreviewWarning(preview);
  } catch (error) {
    if (request !== state.previewRequest) return;
    console.warn('[preview]', error);
    state.preview = null;
    setPreviewBusy(false);
    els.previewStage.innerHTML = `<div class="preview__error">
      <p>${escapeHtml(error.message || 'The preview could not be generated.')}</p>
      <button class="btn btn--sm btn--ghost" type="button" data-retry-preview>Try again</button>
    </div>`;
    els.previewStage.querySelector('[data-retry-preview]')?.addEventListener('click', handlePreview);
  }
}

/**
 * Applies a user's manual layout choice while the preview is open. The tab,
 * draft, offer line and Pay CTA update immediately; the watermarked raster is
 * rebuilt from the same submitted CV data as the palette picker.
 */
async function selectPreviewTemplate(templateId) {
  if (!state.preview || state.previewBusy || state.paying) return;

  const nextTemplate = getTemplate(templateId);
  if (nextTemplate.id === state.preview.templateId && nextTemplate.id === state.templateId) {
    refreshTemplateSwitcher();
    return;
  }

  const previousTemplateId = state.templateId;
  const previousPicked = userPickedTemplate;
  const request = ++state.previewRequest;

  // Make the choice visible and durable before the heavier raster work starts.
  selectTemplate(nextTemplate.id, { silent: true, picked: true });
  persistDraftNow();
  setPreviewBusy(true, 'Switching layout…');

  try {
    const submission = buildSubmission();
    const html = renderTemplate(nextTemplate.id, submission);
    const preview = await renderPreview({
      html,
      host: els.renderHost,
      badgeText: nextTemplate.name,
      watermark: !isFreeTemplate(nextTemplate)
    });
    if (request !== state.previewRequest) return;

    state.preview = { ...preview, templateId: nextTemplate.id, submission };
    presentPreviewCanvas(preview.canvas, nextTemplate);
    updatePreviewWarning(preview);

    if (els.previewLayoutStatus) {
      els.previewLayoutStatus.textContent = isFreeTemplate(nextTemplate)
        ? `Layout changed to ${nextTemplate.name}, free download.`
        : `Layout changed to ${nextTemplate.name}, ${priceLabel(nextTemplate.price)} launch offer.`;
    }
  } catch (error) {
    if (request !== state.previewRequest) return;
    console.warn('[preview template]', error);
    selectTemplate(previousTemplateId, { silent: true, picked: previousPicked });
    persistDraftNow();
    toast('Could not switch that layout. Your previous preview is still here.', 'error', 6000);
  } finally {
    if (request === state.previewRequest) setPreviewBusy(false);
  }
}

function clearPreview() {
  state.preview = null;
  state.previewRequest += 1;
  state.previewBusy = false;
  setPreviewBusy(false);
  if (!els.previewStage) return;
  els.previewStage.innerHTML = '';
  els.previewWarning.hidden = true;
  els.previewWarning.textContent = '';
  els.btnPay.disabled = true;
}

/**
 * Puts a watermarked canvas into the preview stage without clearing its scroll
 * position. Used by the first render and every colour re-render.
 */
function presentPreviewCanvas(canvas, template) {
  const palette = getPalette(resolvePaletteId(state.cvData.paletteId, template.id)) || PALETTES[0];
  const { scrollTop, scrollLeft } = els.previewStage;

  // html2canvas leaves an inline width/height (794×1123px). Strip it so the
  // stylesheet can scale the sheet inside the preview box.
  canvas.removeAttribute('style');
  canvas.className = 'preview__canvas';
  canvas.setAttribute('role', 'img');
  const prefix = isFreeTemplate(template) ? 'Preview' : 'Watermarked preview';
  canvas.setAttribute('aria-label', `${prefix} of your ${template.name} CV in ${palette.name}`);

  els.previewStage.innerHTML = '';
  els.previewStage.appendChild(canvas);
  els.previewStage.scrollTop = scrollTop;
  els.previewStage.scrollLeft = scrollLeft;
}

function updatePreviewWarning(preview) {
  if (!els.previewWarning) return;
  if (preview.fits) {
    els.previewWarning.hidden = true;
    els.previewWarning.textContent = '';
    return;
  }
  els.previewWarning.hidden = false;
  els.previewWarning.textContent = `Your CV is about ${Math.round(
    preview.overflowPx
  )}px longer than one A4 page. Shorten a bullet or remove an entry for a perfectly clean one-page PDF.`;
}

/* --------------------------------- palettes ------------------------------- */

function renderPalettePicker() {
  if (!els.paletteGrid) return;
  els.paletteGrid.innerHTML = PALETTES.map(
    (palette) => `
      <button class="palette-card cv-palette--${palette.id}" type="button" role="radio" aria-checked="false" data-palette-id="${palette.id}" tabindex="-1" title="${escapeHtml(palette.name)} — ${escapeHtml(palette.hint)}" aria-label="${escapeHtml(palette.name)} — ${escapeHtml(palette.hint)}">
        <span class="palette-card__preview" aria-hidden="true">
          <span class="palette-card__head"></span>
          <span class="palette-card__bar"></span>
          <span class="palette-card__line palette-card__line--1"></span>
          <span class="palette-card__line palette-card__line--2"></span>
          <span class="palette-card__line palette-card__line--3"></span>
          <span class="palette-card__chip"></span>
        </span>
        <span class="palette-card__name">${escapeHtml(palette.shortName || palette.name)}</span>
        <span class="palette-card__hint">${escapeHtml(palette.hint)}</span>
        <span class="palette-card__check" aria-hidden="true">✓</span>
      </button>`
  ).join('');
}

function setPaletteUI() {
  const activeId = resolvePaletteId(state.cvData.paletteId, state.templateId);

  if (els.paletteGrid) {
    els.paletteGrid.querySelectorAll('[data-palette-id]').forEach((card) => {
      const selected = card.dataset.paletteId === activeId;
      card.classList.toggle('is-selected', selected);
      card.setAttribute('aria-checked', String(selected));
      card.tabIndex = selected ? 0 : -1;
      card.disabled = state.previewBusy;
    });
  }

  if (els.btnPaletteDefault) {
    els.btnPaletteDefault.disabled = state.previewBusy || !state.cvData.paletteId;
  }
}

function bindPalettePicker() {
  if (!els.paletteGrid) return;

  els.paletteGrid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-palette-id]');
    if (card) selectPalette(card.dataset.paletteId);
  });
  els.paletteGrid.addEventListener('keydown', handlePaletteGridKeys);
  els.btnPaletteDefault?.addEventListener('click', () => {
    if (!state.previewBusy) selectPalette('');
  });
}

function handlePaletteGridKeys(event) {
  const keys = ['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp', 'Home', 'End'];
  if (!keys.includes(event.key) || !els.paletteGrid) return;

  const cards = [...els.paletteGrid.querySelectorAll('[data-palette-id]')];
  const index = cards.indexOf(document.activeElement);
  if (index === -1) return;

  event.preventDefault();
  let next = index;
  if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % cards.length;
  if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
    next = (index - 1 + cards.length) % cards.length;
  }
  if (event.key === 'Home') next = 0;
  if (event.key === 'End') next = cards.length - 1;
  cards.forEach((card, cardIndex) => {
    card.tabIndex = cardIndex === next ? 0 : -1;
  });
  cards[next]?.focus();
}

function setPreviewBusy(isBusy, message = 'Applying colour…') {
  state.previewBusy = isBusy;

  if (els.previewBusy) {
    els.previewBusy.hidden = !isBusy;
    const text = els.previewBusy.querySelector('[data-busy-text]');
    if (text) text.textContent = message;
  }
  if (els.previewBody) els.previewBody.setAttribute('aria-busy', String(isBusy));
  if (els.btnPay) els.btnPay.disabled = isBusy || state.paying || !state.preview;

  if (els.previewLayouts) {
    els.previewLayouts.querySelectorAll('[data-template-id]').forEach((tab) => {
      tab.disabled = isBusy || state.paying;
    });
  }
  if (els.paletteGrid) {
    els.paletteGrid.querySelectorAll('[data-palette-id]').forEach((card) => {
      card.disabled = isBusy;
    });
  }
  if (els.btnPaletteDefault) {
    els.btnPaletteDefault.disabled = isBusy || !state.cvData.paletteId;
  }
}

/**
 * Applies a palette to the open preview. The existing canvas stays visible
 * under a small busy overlay while the watermarked raster is rebuilt.
 */
async function selectPalette(paletteId) {
  if (!state.preview || state.previewBusy || state.paying) return;

  const previousRaw = state.cvData.paletteId;
  const previousResolved = resolvePaletteId(previousRaw, state.templateId);
  const nextResolved = resolvePaletteId(paletteId, state.templateId);
  const palette = getPalette(nextResolved) || PALETTES[0];

  state.cvData.paletteId = paletteId;
  setPaletteUI();

  // Choosing the template's existing colour only changes the stored preference.
  if (nextResolved === previousResolved) {
    markSaved();
    return;
  }

  const request = ++state.previewRequest;
  setPreviewBusy(true, 'Applying colour…');

  try {
    const submission = buildSubmission();
    const template = getTemplate(state.preview.templateId || state.templateId);
    const html = renderTemplate(template.id, submission);
    const preview = await renderPreview({
      html,
      host: els.renderHost,
      badgeText: template.name,
      watermark: !isFreeTemplate(template)
    });
    if (request !== state.previewRequest) return;

    state.preview = { ...preview, templateId: template.id, submission };
    presentPreviewCanvas(preview.canvas, template);
    updatePreviewWarning(preview);
    markSaved();

    if (els.paletteStatus) {
      els.paletteStatus.textContent = `Colour changed to ${palette.name}.`;
    }
  } catch (error) {
    if (request !== state.previewRequest) return;
    console.warn('[preview palette]', error);
    state.cvData.paletteId = previousRaw;
    setPaletteUI();
    toast('Could not apply that colour. Your previous preview is still here.', 'error', 6000);
  } finally {
    if (request === state.previewRequest) setPreviewBusy(false);
  }
}

/* ---------------------------------- modals -------------------------------- */

function openModal(name) {
  const modal = document.getElementById(`${name}-modal`);
  if (!modal) return;
  lastFocused = document.activeElement;
  modal.hidden = false;
  document.body.classList.add('modal-open');
  const target = modal.querySelector('input:not([disabled]), button:not([disabled])');
  window.setTimeout(() => target?.focus({ preventScroll: true }), 40);
}

function closeModal(name) {
  const modal = document.getElementById(`${name}-modal`);
  if (!modal) return;
  modal.hidden = true;
  if (!document.querySelector('.modal:not([hidden])')) {
    document.body.classList.remove('modal-open');
  }
  if (name === 'preview') clearPreview();
  if (lastFocused && typeof lastFocused.focus === 'function') {
    lastFocused.focus({ preventScroll: true });
  }
  lastFocused = null;
}

function bindModals() {
  document.addEventListener('click', (event) => {
    const closer = event.target.closest('[data-close-modal]');
    if (closer) closeModal(closer.dataset.closeModal);
  });
  document.addEventListener('keydown', handleModalKeys);
}

function handleModalKeys(event) {
  if (event.key === 'Escape') {
    const openModals = [...document.querySelectorAll('.modal:not([hidden])')];
    const top = openModals[openModals.length - 1];
    // The cropper owns its own Escape handling so it can resolve its promise.
    if (!top || top.id === 'cropper-modal') return;
    event.preventDefault();
    closeModal(top.id.replace('-modal', ''));
    return;
  }

  if (event.key !== 'Tab') return;
  const top = [...document.querySelectorAll('.modal:not([hidden])')].pop();
  if (!top) return;

  const focusables = [
    ...top.querySelectorAll(
      'button:not([disabled]), input:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'
    )
  ].filter((element) => element.offsetParent !== null && element.tabIndex >= 0);
  if (!focusables.length) return;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (event.shiftKey && document.activeElement === first) {
    event.preventDefault();
    last.focus();
  } else if (!event.shiftKey && document.activeElement === last) {
    event.preventDefault();
    first.focus();
  }
}

/* ---------------------------------- toasts -------------------------------- */

function toast(message, variant = 'info', duration = 3600) {
  if (!els.toasts) return;
  if (els.toasts.lastElementChild?.textContent === message) return;

  const node = document.createElement('div');
  node.className = `toast toast--${variant}`;
  node.textContent = message;
  els.toasts.appendChild(node);
  requestAnimationFrame(() => node.classList.add('is-visible'));
  window.setTimeout(() => {
    node.classList.remove('is-visible');
    window.setTimeout(() => node.remove(), 260);
  }, duration);
}

/* --------------------------------- payments ------------------------------- */

function makeDemoIds(date = new Date()) {
  const stamp = `${date.getFullYear()}${String(date.getMonth() + 1).padStart(2, '0')}${String(
    date.getDate()
  ).padStart(2, '0')}`;
  const block = () =>
    Math.random()
      .toString(36)
      .slice(2, 7)
      .toUpperCase()
      .padEnd(5, '0');
  return { stamp, block };
}

/**
 * Payment entry point.
 *
 * `CONFIG.demoMode` (derived in js/config.js) resolves a simulated payment so the
 * journey works before keys are added. With live mode on, Razorpay Checkout runs
 * against a server-created order, and nothing unlocks until the Supabase Edge
 * Function verifies the signature.
 *
 * @param {object} cvData normalized submission
 * @param {string} templateId
 * @returns {Promise<{ ok: boolean, provider: string, paymentId: string, referenceId: string, amount: number }>}
 */
async function initiatePayment(cvData, templateId) {
  const template = getTemplate(templateId);

  if (CONFIG.demoMode) {
    await wait(1200);
    const now = new Date();
    const { stamp, block } = makeDemoIds(now);
    return {
      ok: true,
      provider: 'demo',
      paymentId: `DEMO-${stamp}-${block()}`,
      referenceId: `CVS-${stamp}-${block()}`,
      amount: template.price,
      currency: CONFIG.currency,
      paidAt: now.toISOString()
    };
  }

  return razorpayCheckout(cvData, template);
}

async function razorpayCheckout(cvData, template) {
  if (!isRazorpayConfigured()) {
    throw new Error('Live payments need a Razorpay key and Supabase project in js/config.js.');
  }

  const order = await callEdgeFunction(CONFIG.razorpay.createOrderFn, {
    template_id: template.id,
    amount: template.price * 100,
    currency: CONFIG.currency,
    customer: {
      name: cvData.personal.fullName,
      email: cvData.personal.email,
      phone: cvData.personal.phone
    }
  });
  if (!order?.id) throw new Error('The payment order could not be created.');

  await loadScript(CONFIG.cdn.razorpay);
  if (typeof window.Razorpay !== 'function') throw new Error('Razorpay Checkout could not load.');

  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay({
      key: CONFIG.razorpay.keyId,
      order_id: order.id,
      amount: order.amount || template.price * 100,
      currency: order.currency || CONFIG.currency,
      name: CONFIG.appName,
      description: `${template.name} CV`,
      prefill: {
        name: cvData.personal.fullName,
        email: cvData.personal.email,
        contact: String(cvData.personal.phone || '').replace(/\D/g, '')
      },
      notes: { template_id: template.id },
      theme: { color: '#1d4ed8' },
      handler: async (response) => {
        try {
          const verified = await callEdgeFunction(CONFIG.razorpay.verifyFn, {
            razorpay_order_id: response.razorpay_order_id,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_signature: response.razorpay_signature,
            template_id: template.id
          });
          if (!verified?.verified) {
            throw new Error('Payment could not be verified. Contact support with your payment ID.');
          }
          resolve({
            ok: true,
            provider: 'razorpay',
            paymentId: response.razorpay_payment_id,
            referenceId: verified.reference_id || response.razorpay_order_id,
            // The server confirms the captured amount in paise; fall back to the
            // launch price only if the function omitted it.
            amount: Number(verified?.amount) > 0 ? Number(verified.amount) / 100 : template.price,
            currency: CONFIG.currency,
            paidAt: new Date().toISOString()
          });
        } catch (error) {
          // The payment may already have been captured — include the id so the
          // user can quote it to support if verification needs a retry.
          const detail = error?.message || 'Payment could not be verified.';
          reject(new Error(`${detail} Payment ID: ${response.razorpay_payment_id}`));
        }
      },
      modal: {
        ondismiss: () => reject(new Error('Payment was cancelled. Your draft is still saved.'))
      }
    });

    checkout.on('payment.failed', (response) => {
      reject(new Error(response?.error?.description || 'The payment failed. Please try again.'));
    });

    checkout.open();
  });
}

async function callEdgeFunction(name, body) {
  const base = CONFIG.supabase.url.replace(/\/+$/, '');
  const headers = supabaseHeaders({ 'Content-Type': 'application/json' });

  const response = await fetch(`${base}/functions/v1/${name}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });

  // Surface the function's own error message (e.g. "Amount does not match this
  // layout.") instead of a generic status code.
  if (!response.ok) {
    let message = `Payment service error (${response.status}).`;
    try {
      const payload = await response.json();
      if (typeof payload?.error === 'string' && payload.error) message = payload.error;
    } catch {
      /* non-JSON error body — keep the generic message */
    }
    throw new Error(message);
  }

  return response.json();
}

function setPaying(isPaying, busyLabel = '') {
  state.paying = isPaying;
  const template = getTemplate(state.preview?.templateId || state.templateId);
  els.btnPay.disabled = isPaying || state.previewBusy || !state.preview;
  els.btnPay.classList.toggle('btn--busy', isPaying);
  els.btnPay.textContent = isPaying
    ? busyLabel || 'Preparing your PDF…'
    : ctaLabel(template);

  if (els.previewLayouts) {
    els.previewLayouts.querySelectorAll('[data-template-id]').forEach((tab) => {
      tab.disabled = isPaying || state.previewBusy;
    });
  }
}

/**
 * Delivers a free layout with no payment gateway involved.
 *
 * The clean PDF downloads immediately and the draft stays in the builder, so
 * the user can tweak their details and download again at no cost. Free CVs are
 * not stored as paid records and need no reference or checkout step.
 */
async function handleFreeDownload(submission, template) {
  setPaying(true, 'Preparing your free PDF…');

  const record = {
    payment_id: `FREE-${Date.now().toString(36).toUpperCase()}`,
    reference_id: '',
    template_id: template.id,
    amount: 0,
    provider: 'free',
    mobile: submission.personal?.phone || '',
    cv_data: { ...submission, templateId: template.id },
    is_paid: false,
    created_at: new Date().toISOString()
  };

  try {
    await downloadPdf(record);
    closeModal('preview');
    markSaved();
    toast('Free CV downloaded. Edit your details and download again anytime.', 'success', 7000);
  } catch (error) {
    console.warn('[free download]', error);
    toast(error.message || 'Your free PDF could not be generated. Please try again.', 'error', 7000);
  } finally {
    setPaying(false);
  }
}

async function handlePay() {
  if (state.paying || !state.preview?.submission) return;

  const submission = state.preview.submission;
  const template = getTemplate(state.preview.templateId || state.templateId);

  // Free layouts skip payment completely — download immediately.
  if (isFreeTemplate(template)) {
    await handleFreeDownload(submission, template);
    return;
  }

  setPaying(true, 'Processing payment…');

  try {
    const payment = await initiatePayment(submission, template.id);
    if (!payment?.ok) throw new Error('Payment could not be completed.');

    const paidData = {
      ...submission,
      templateId: template.id,
      meta: { ...(submission.meta || {}), is_paid: true, is_locked: true, payment }
    };

    const record = await store.saveCVRecord({
      payment_id: payment.paymentId,
      reference_id: payment.referenceId,
      download_token: store.makeToken(),
      template_id: template.id,
      amount: payment.amount,
      provider: payment.provider,
      mobile: submission.personal.phone,
      cv_data: paidData
    });

    closeModal('preview');
    store.clearDraft();
    await enterLockedMode(record, { autoDownload: true });
    toast(`Payment successful. Reference ${record.reference_id}.`, 'success', 7000);
  } catch (error) {
    console.warn('[payment]', error);
    toast(error.message || 'Payment could not be completed. Please try again.', 'error', 7000);
  } finally {
    setPaying(false);
  }
}

/* ------------------------------- locked mode ------------------------------ */

async function enterLockedMode(record, { autoDownload = false } = {}) {
  state.locked = record;
  state.cvData = mergeWithDefaults(record.cv_data);
  state.templateId = record.template_id;

  document.body.classList.add('is-locked');
  els.lockedPanel.hidden = false;
  renderLockedPanel(record);

  // Belt and braces: the whole builder is hidden by CSS, but disable it too.
  els.form.querySelectorAll('input, textarea, button, select').forEach((control) => {
    control.disabled = true;
  });

  window.scrollTo({ top: 0, behavior: 'smooth' });

  if (autoDownload) {
    try {
      await downloadPdf(record);
    } catch (error) {
      toast(error.message || 'The PDF could not be generated. Try “Download PDF again”.', 'error', 7000);
    }
    return;
  }

  // Keep a paid copy mounted so Ctrl+P also prints a clean A4 page.
  try {
    const html = renderTemplate(record.template_id, record.cv_data);
    await mountPrintNode(html, els.pdfHost);
  } catch (error) {
    console.warn('[locked] could not mount the print copy', error);
  }
}

function renderLockedPanel(record) {
  const personal = record.cv_data?.personal || {};
  const template = getTemplate(record.template_id);
  const palette =
    getPalette(resolvePaletteId(record.cv_data?.paletteId, record.template_id)) || PALETTES[0];
  const paidAt = new Date(record.created_at || Date.now()).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  });

  els.lockedSummary.textContent = `${personal.fullName || 'Your CV'} • ${template.name} • ${priceLabel(
    record.amount
  )} paid`;

  const rows = [
    ['Reference ID', record.reference_id || '—'],
    ['Payment ID', record.payment_id],
    ['Template', `${template.name} (${priceLabel(record.amount)})`],
    ['Paid on', paidAt],
    ['Name', personal.fullName || '—'],
    ['Mobile', personal.phone || '—'],
    ['Target role', personal.targetRole || '—'],
    ['Colour', palette.name],
    ['Status', 'Paid • Locked']
  ];

  els.lockedMeta.innerHTML = rows
    .map(([label, value]) => `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`)
    .join('');
}

/* -------------------------------- PDF export ------------------------------ */

function fileNameFor(personal = {}) {
  const slug = (value) => String(value || '').replace(/[^a-z0-9]+/gi, '');
  const capitalise = (value) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : value);
  const parts = String(personal.fullName || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  const first = capitalise(slug(parts[0] || '')) || 'My';
  const last = capitalise(slug(parts.slice(1).join(' ')));

  return last ? `${first}_${last}_CV.pdf` : `${first}_CV.pdf`;
}

function saveBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = 'noopener';
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Renders the paid CV and downloads it as a single-page A4 PDF.
 *
 * The sheet is rasterised with html2canvas (the same path the preview uses) and
 * placed at the page origin with jsPDF. html2pdf is deliberately not used: it
 * clones the sheet into its own centred overlay container, which shifts the
 * capture and leaves the CV in the top-left corner of the page.
 */
async function downloadPdf(record) {
  if (!record) return null;

  const template = getTemplate(record.template_id);
  const filename = fileNameFor(record.cv_data?.personal || {});

  toast('Preparing your PDF…', 'info', 2600);
  await loadScript(CONFIG.cdn.jsPdf);
  const JsPDF = window.jspdf?.jsPDF;
  if (typeof JsPDF !== 'function') {
    throw new Error('The PDF engine could not load. Check your connection and try again.');
  }

  const html = renderTemplate(template.id, record.cv_data);
  clearHost(els.pdfHost);
  const { page, fit } = await mountPrintNode(html, els.pdfHost);

  // Pin the sheet to the exact A4-ratio raster we want on the PDF page. The
  // 0.6mm safety margin keeps the rounded pixel height just under 297mm.
  const pageWidthPx = page.offsetWidth || 794;
  const pageHeightPx = Math.round(pageWidthPx * (CONFIG.pdf.exportHeightMm / CONFIG.pdf.a4.widthMm));
  page.style.height = `${CONFIG.pdf.exportHeightMm}mm`;
  page.style.overflow = 'hidden';

  const html2canvas = await loadHtml2Canvas();
  let canvas = null;
  try {
    canvas = await html2canvas(page, {
      scale: CONFIG.pdf.scale,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      windowWidth: pageWidthPx,
      windowHeight: Math.max(page.scrollHeight, pageHeightPx),
      width: pageWidthPx,
      height: pageHeightPx,
      // The sheet lives in an off-screen fixed host; pin the capture origin so
      // the page scroll can never shift or crop it.
      scrollX: 0,
      scrollY: 0
    });
  } finally {
    // Restore the sheet height so the mounted copy prints as a full A4 page.
    page.style.height = '';
    page.style.overflow = '';
  }

  if (!canvas) throw new Error('The PDF could not be generated. Please try again.');

  const pdf = new JsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait', compress: true });
  const imageWidthMm = CONFIG.pdf.a4.widthMm;
  const imageHeightMm = Math.min(
    CONFIG.pdf.a4.heightMm,
    (canvas.height / canvas.width) * imageWidthMm
  );
  const imageData = canvas.toDataURL('image/jpeg', CONFIG.pdf.jpegQuality);
  pdf.addImage(imageData, 'JPEG', 0, 0, imageWidthMm, imageHeightMm);

  const blob = pdf.output('blob');
  if (!(blob instanceof Blob)) throw new Error('The PDF could not be generated. Please try again.');

  saveBlob(blob, filename);
  state.pdf = { blob, name: filename, paymentId: record.payment_id };

  // Optional Supabase Storage mirror — paid records only, never blocks the download.
  if (!isFreeRecord(record)) store.uploadPdfBlob(record, blob).catch(() => {});

  if (!fit.fits) {
    toast('Your content was trimmed to one A4 page. Shorten a bullet for a cleaner fit.', 'info', 6500);
  }

  return state.pdf;
}

/* ----------------------------- share & actions ---------------------------- */

async function shareOnWhatsApp() {
  const record = state.locked;
  if (!record) return;

  try {
    let pdf = state.pdf && state.pdf.paymentId === record.payment_id ? state.pdf : null;
    if (!pdf) pdf = await downloadPdf(record);
    if (!pdf?.blob) throw new Error('No PDF is available to share.');

    const file = new File([pdf.blob], pdf.name, { type: 'application/pdf' });
    const text = `My CV${record.reference_id ? ` (ref ${record.reference_id})` : ''}`;

    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: pdf.name, text });
      toast('Shared successfully.', 'success');
      return;
    }

    // Desktop fallback: WhatsApp Web cannot receive files from a link, so the PDF
    // is downloaded first and the chat is opened for manual attachment.
    window.open(
      `https://wa.me/?text=${encodeURIComponent(`${text}. The PDF was downloaded — attach it here.`)}`,
      '_blank',
      'noopener'
    );
    toast('PDF downloaded — attach it in the WhatsApp chat.', 'info', 6000);
  } catch (error) {
    if (error?.name === 'AbortError') return;
    toast(error.message || 'Could not share the PDF.', 'error');
  }
}

async function copyReference() {
  const reference = state.locked?.reference_id || state.locked?.payment_id || '';
  if (!reference) return;

  try {
    await navigator.clipboard.writeText(reference);
    toast('Reference ID copied.', 'success');
  } catch {
    toast(`Reference ID: ${reference}`, 'info', 7000);
  }
}

/** Opens the styled “start over” confirmation. */
function openResetConfirm() {
  // Programmatic activation (and some browsers) leave focus on <body>;
  // point it at the opener first so closing the dialog returns it there.
  if (document.activeElement === document.body) {
    const opener = document.body.classList.contains('is-locked') ? els.btnNewCv : els.btnReset;
    opener?.focus({ preventScroll: true });
  }
  openModal('reset');
  window.setTimeout(() => els.btnResetCancel?.focus({ preventScroll: true }), 60);
}

function resetDraft() {
  // Cancel any debounced draft write so the old data cannot reappear.
  window.clearTimeout(saveTimer);
  saveTimer = null;

  state.locked = null;
  state.pdf = null;
  state.preview = null;
  userPickedTemplate = false;

  document.querySelectorAll('.modal:not([hidden])').forEach((modal) => {
    closeModal(modal.id.replace('-modal', ''));
  });

  document.body.classList.remove('is-locked');
  els.lockedPanel.hidden = true;
  clearHost(els.pdfHost);
  clearHost(els.renderHost);

  els.form.querySelectorAll('input, textarea, select, button').forEach((control) => {
    control.disabled = false;
  });

  if (cropper) cropper.close();
  photoEditing = false;
  photoBackup = '';
  if (els.photoEditor) els.photoEditor.hidden = true;
  if (els.photoBackdrop) els.photoBackdrop.hidden = true;
  document.body.classList.remove('sheet-open');

  // Drop a ?token= from the address bar so reloading cannot re-open the paid CV.
  try {
    const url = new URL(window.location.href);
    if (url.searchParams.has('token')) {
      url.searchParams.delete('token');
      window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
    }
  } catch {
    /* Older browsers or file:// — nothing to clean up. */
  }
  state.recoveryToken = '';

  state.cvData = createEmptyData();
  state.cvData.experience.items.push(newExperience());
  store.clearDraft();

  hydrateForm(state.cvData);
  selectTemplate(CONFIG.defaultTemplateId, { silent: true, picked: false });
  clearErrors();
  hideFormAlert();
  els.autosave.textContent = '';
  goToStep(0, { scroll: false });
  window.scrollTo({ top: 0, behavior: 'smooth' });
  toast('Draft cleared. Start fresh whenever you are ready.', 'info');
}

/* --------------------------------- recovery ------------------------------- */

function openRecovery() {
  state.recoveryToken = ''; // a manual lookup must never reuse an old ?token=
  els.recoveryError.textContent = '';
  els.recoveryPayment.value = '';
  els.recoveryMobile.value = '';
  els.recoveryHint.textContent = store.isRemoteEnabled()
    ? 'Tip: opening the link from your payment message unlocks the CV automatically.'
    : 'Demo mode keeps paid CVs on this device only. Opening the link from your payment message still unlocks it automatically.';

  openModal('recovery');
  window.setTimeout(() => els.recoveryPayment.focus({ preventScroll: true }), 80);
}

async function runRecoveryLookup() {
  const token = state.recoveryToken;
  const paymentId = els.recoveryPayment.value.trim();
  const mobile = els.recoveryMobile.value.trim();

  if (!token && (!paymentId || !mobile)) {
    els.recoveryError.textContent = 'Enter both the Payment ID and the mobile number used at checkout.';
    return;
  }

  els.recoveryError.textContent = '';
  els.btnRecoverySearch.disabled = true;
  els.btnRecoverySearch.classList.add('btn--busy');

  try {
    const record = token
      ? await store.fetchCVByToken(token)
      : await store.fetchLockedCV({ paymentId, mobile });

    if (!record) {
      els.recoveryError.textContent = token
        ? 'That unlock link is not valid here. Enter your Payment ID and mobile number instead.'
        : 'No paid CV found for those details on this device.';
      if (token) {
        state.recoveryToken = '';
        els.recoveryHint.textContent = 'Enter the Payment ID and mobile used at checkout.';
      }
      return;
    }

    closeModal('recovery');
    state.recoveryToken = '';
    els.btnRecoverySearch.disabled = false;
    els.btnRecoverySearch.classList.remove('btn--busy');
    await enterLockedMode(record, { autoDownload: false });
    toast('Paid CV restored — download it again below.', 'success');
  } catch (error) {
    els.recoveryError.textContent = error.message || 'Lookup failed. Please try again.';
  } finally {
    els.btnRecoverySearch.disabled = false;
    els.btnRecoverySearch.classList.remove('btn--busy');
  }
}

function handleRecoveryToken() {
  let token = '';
  try {
    token = new URLSearchParams(window.location.search).get('token') || '';
  } catch {
    token = '';
  }
  if (!token) return;

  state.recoveryToken = token;
  openModal('recovery');
  els.recoveryHint.textContent = 'Unlocking your paid CV from this link…';
  runRecoveryLookup();
}

/* ---------------------------------- wiring -------------------------------- */

function bindActions() {
  els.btnPreview.addEventListener('click', handlePreview);
  els.btnPay.addEventListener('click', handlePay);
  els.btnRecover.addEventListener('click', openRecovery);
  els.btnRecoverySearch.addEventListener('click', runRecoveryLookup);
  els.btnReset?.addEventListener('click', openResetConfirm);
  els.btnResetConfirm?.addEventListener('click', () => {
    closeModal('reset');
    resetDraft();
  });

  [els.recoveryPayment, els.recoveryMobile].forEach((input) => {
    input.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        runRecoveryLookup();
      }
    });
  });

  els.btnDownloadAgain.addEventListener('click', () => {
    if (!state.locked) return;
    downloadPdf(state.locked).catch((error) => {
      toast(error.message || 'PDF export failed. Please try again.', 'error', 7000);
    });
  });

  els.btnShareWhatsapp.addEventListener('click', shareOnWhatsApp);
  els.btnCopyRef.addEventListener('click', copyReference);
  els.btnNewCv.addEventListener('click', openResetConfirm);
}

/* ----------------------------------- boot --------------------------------- */

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}