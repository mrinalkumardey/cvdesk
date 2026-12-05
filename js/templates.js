/**
 * CVDesk — template registry and pure renderers.
 *
 * Every renderer receives the same normalized `cvData` object and returns a
 * complete `<article class="cv-page">` HTML string. No DOM access happens here:
 * the string is mounted off-screen by preview-guard.js for rasterising, or by
 * app.js for the paid PDF export.
 */
import { CONFIG } from './config.js';
import { paletteClass } from './palettes.js';

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Escapes every piece of user text before it reaches innerHTML. */
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

/** Array-of-strings helper that drops empty entries. */
export function toArray(value) {
  return Array.isArray(value) ? value.filter((entry) => String(entry ?? '').trim() !== '') : [];
}

/** Only well-formed image data URLs may reach the <img> tag. */
function safePhoto(src) {
  return typeof src === 'string' && /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=\s]+$/.test(src)
    ? src
    : '';
}

/** "A • B • C" style lists without pseudo-elements (html2canvas safe). */
function joinInline(values, separator = '•') {
  return toArray(values)
    .map((value) => `<span>${escapeHtml(value)}</span>`)
    .join(`<span class="cv-sep" aria-hidden="true">${separator}</span>`);
}

function bullets(items) {
  const list = toArray(items);
  if (!list.length) return '';
  return `<ul class="cv-bullets">${list.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`;
}

function dateRange(job = {}) {
  const start = String(job.start || '').trim();
  const end = job.current ? 'Present' : String(job.end || '').trim();
  const parts = [start, end].filter(Boolean);
  return parts.length ? escapeHtml(parts.join(' – ')) : '';
}

function contactBits(personal = {}) {
  return [personal.phone, personal.email, personal.linkedin, personal.portfolio]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);
}

/** Joins the Indian address parts into one clean line. */
export function fullAddress(personal = {}) {
  const address = personal.address && typeof personal.address === 'object' ? personal.address : {};
  const parts = [
    address.village,
    address.landmark,
    address.postOffice,
    address.town,
    address.district,
    address.state,
    address.pin
  ]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);

  // Drafts saved before the address fields existed only had a single city.
  if (!parts.length && personal.city) parts.push(String(personal.city).trim());
  return parts.join(', ');
}

/** yyyy-mm-dd → "12 Mar 2002". */
export function formatDob(value) {
  const text = String(value ?? '').trim();
  const match = text.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return text;
  const [, year, month, day] = match;
  const label = MONTHS[Number(month) - 1];
  return label ? `${Number(day)} ${label} ${year}` : text;
}

/** Father's name / date of birth shown under the contact line. */
function detailBits(personal = {}) {
  return [
    ['Father’s Name', String(personal.fatherName ?? '').trim()],
    ['Date of Birth', formatDob(personal.dob)]
  ].filter(([, value]) => value !== '');
}

/** Accepts `[{ name, level }]` and legacy plain strings. */
export function languageLabels(value) {
  const list = Array.isArray(value) ? value : [];
  return list
    .map((entry) => {
      if (entry && typeof entry === 'object') {
        const name = String(entry.name ?? '').trim();
        const level = String(entry.level ?? '').trim();
        if (!name) return '';
        return level ? `${name} — ${level}` : name;
      }
      return String(entry ?? '').trim();
    })
    .filter(Boolean);
}

function section(title, body) {
  if (!body) return '';
  return `<section class="cv-sec"><h2 class="cv-h2">${escapeHtml(title)}</h2>${body}</section>`;
}

/** Optional “job you are applying for” headline; blank input prints nothing. */
function roleLine(targetRole, className) {
  const role = String(targetRole ?? '').trim();
  return role ? `<p class="${className}">${escapeHtml(role)}</p>` : '';
}

function photoBox(src, className) {
  const photo = safePhoto(src);
  return photo ? `<div class="${className}"><img src="${photo}" alt=""></div>` : '';
}

function educationTable(items) {
  const rows = toArray(items);
  if (!rows.length) return '';
  const body = rows
    .map(
      (entry) => `<tr>
        <td>${escapeHtml(entry.degree || 'Qualification')}</td>
        <td>${escapeHtml(entry.institution)}</td>
        <td>${escapeHtml(entry.year)}</td>
        <td>${escapeHtml(entry.score || '—')}</td>
      </tr>`
    )
    .join('');
  return `<table class="cv-table"><thead><tr><th>Qualification</th><th>Institution</th><th>Year</th><th>Score</th></tr></thead><tbody>${body}</tbody></table>`;
}

/** District + state used in the declaration signature line. */
function placeLabel(personal = {}) {
  const address = personal.address || {};
  const place = [address.district, address.state]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean)
    .join(', ');
  // Drafts saved before the address split only had a single city.
  return place || String(personal.city ?? '').trim();
}

function workEntries(items, variant = 'default') {
  return toArray(items)
    .map((job) => {
      if (variant === 'exec') {
        return `<div class="ex-job">
          <div class="ex-job__top"><span class="ex-job__title">${escapeHtml(job.title)}</span><span class="ex-job__dates">${dateRange(job)}</span></div>
          <div class="ex-job__org">${escapeHtml(job.company)}</div>
          ${bullets(job.bullets)}
        </div>`;
      }
      return `<div class="cv-entry">
        <div class="cv-entry__top"><span class="cv-entry__title">${escapeHtml(job.title)}</span><span class="cv-entry__dates">${dateRange(job)}</span></div>
        <div class="cv-entry__org">${escapeHtml(job.company)}</div>
        ${bullets(job.bullets)}
      </div>`;
    })
    .join('');
}

function projectEntries(items) {
  return toArray(items)
    .map(
      (project) => `<div class="cv-entry">
        <div class="cv-entry__top"><span class="cv-entry__title">${escapeHtml(project.title)}</span>${
          project.year ? `<span class="cv-entry__dates">${escapeHtml(project.year)}</span>` : ''
        }</div>
        ${bullets(project.bullets)}
      </div>`
    )
    .join('');
}

function declarationBlock(cvData) {
  const declaration = cvData.declaration || {};
  const text = String(declaration.text || '').trim();
  if (!declaration.enabled || !text) return '';
  const name = escapeHtml(cvData.personal?.fullName || '');
  const place = placeLabel(cvData.personal);
  const placeHtml = place ? `Place: ${escapeHtml(place)}` : '';
  return `<div class="cv-decl">
    <p>${escapeHtml(text)}</p>
    <div class="cv-decl__sign"><span>${placeHtml}</span><span>Signature: <strong>${name}</strong></span></div>
  </div>`;
}

/* -------------------------------------------------------------------------- */
/* 1. Fresher Clean — Free                                                    */
/* -------------------------------------------------------------------------- */

function renderFresherClean(cvData) {
  const personal = cvData.personal || {};
  const isFresher = Boolean(cvData.experience?.isFresher);
  const jobs = isFresher ? [] : toArray(cvData.experience?.items);
  const projects = isFresher ? toArray(cvData.projects) : [];
  const skills = toArray(cvData.skills);
  const languages = languageLabels(cvData.languages);
  const certifications = toArray(cvData.certifications);
  // Fresher Clean deliberately drops LinkedIn / portfolio links.
  const contacts = [personal.phone, personal.email]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);
  const details = detailBits(personal);
  const address = fullAddress(personal);

  const detailsHtml = details.length
    ? `<p class="fr-details">${details
        .map(
          ([label, value]) =>
            `<span><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</span>`
        )
        .join('<span class="cv-sep" aria-hidden="true">•</span>')}</p>`
    : '';
  const addressHtml = address
    ? `<p class="fr-address"><strong>Address:</strong> ${escapeHtml(address)}</p>`
    : '';

  const header = `<header class="fr-head">
    <div class="fr-head__main">
      <h1 class="fr-name">${escapeHtml(personal.fullName)}</h1>
      ${roleLine(personal.targetRole, 'fr-role')}
      ${contacts.length ? `<p class="fr-contact">${joinInline(contacts)}</p>` : ''}
      ${detailsHtml}
      ${addressHtml}
    </div>
    ${photoBox(personal.photo, 'fr-photo')}
  </header>`;

  return `<article class="cv-page cv-fresher ${paletteClass(cvData.paletteId, 'fresher_clean')}">
    ${header}
    ${section('Career Objective', `<p class="cv-text">${escapeHtml(cvData.summary)}</p>`)}
    ${jobs.length ? section('Work Experience', workEntries(jobs)) : ''}
    ${projects.length ? section('Academic Projects', projectEntries(projects)) : ''}
    ${section('Education', educationTable(cvData.education))}
    ${skills.length ? section('Key Skills', `<div class="fr-skills cv-inline">${joinInline(skills)}</div>`) : ''}
    ${
      certifications.length
        ? section('Certifications', `<div class="cv-inline">${joinInline(certifications)}</div>`)
        : ''
    }
    ${languages.length ? section('Languages', `<div class="cv-inline">${joinInline(languages)}</div>`) : ''}
    ${declarationBlock(cvData)}
  </article>`;
}

/* -------------------------------------------------------------------------- */
/* 2. Structured Pro — Free (32% tinted sidebar / 68% main column)            */
/* -------------------------------------------------------------------------- */

function renderModernGrid(cvData) {
  const personal = cvData.personal || {};
  const isFresher = Boolean(cvData.experience?.isFresher);
  const jobs = isFresher ? [] : toArray(cvData.experience?.items);
  const projects = isFresher ? toArray(cvData.projects) : [];
  const skills = toArray(cvData.skills);
  const languages = languageLabels(cvData.languages);
  const certifications = toArray(cvData.certifications);

  const contactRows = [
    ['Phone', personal.phone],
    ['Email', personal.email],
    ['Father’s Name', personal.fatherName],
    ['Date of Birth', personal.dob ? formatDob(personal.dob) : ''],
    ['Address', fullAddress(personal)],
    ['LinkedIn', personal.linkedin],
    ['Portfolio', personal.portfolio]
  ].filter(([, value]) => String(value ?? '').trim() !== '');

  const contactHtml = contactRows.length
    ? `<h2 class="gd-side-h2">Contact</h2><div class="gd-contact">${contactRows
        .map(
          ([label, value]) =>
            `<div><span class="gd-contact__label">${label}</span><span class="gd-contact__value">${escapeHtml(value)}</span></div>`
        )
        .join('')}</div>`
    : '';

  const skillsHtml = skills.length
    ? `<h2 class="gd-side-h2">Skills</h2><ul class="gd-side-list">${skills
        .map((skill) => `<li>${escapeHtml(skill)}</li>`)
        .join('')}</ul>`
    : '';

  const languagesHtml = languages.length
    ? `<h2 class="gd-side-h2">Languages</h2><div class="gd-lang">${languages
        .map((language) => `<div class="gd-lang-row">${escapeHtml(language)}</div>`)
        .join('')}</div>`
    : '';

  const certsHtml = certifications.length
    ? `<h2 class="gd-side-h2">Certifications</h2><ul class="gd-side-list">${certifications
        .map((item) => `<li>${escapeHtml(item)}</li>`)
        .join('')}</ul>`
    : '';

  const sidebar = `<aside class="gd-side">${photoBox(personal.photo, 'gd-photo')}${contactHtml}${skillsHtml}${certsHtml}${languagesHtml}</aside>`;

  const main = `<div class="gd-main">
    <header class="gd-head">
      <h1 class="gd-name">${escapeHtml(personal.fullName)}</h1>
      ${roleLine(personal.targetRole, 'gd-role')}
    </header>
    ${section('Profile', `<p class="cv-text">${escapeHtml(cvData.summary)}</p>`)}
    ${jobs.length ? section('Experience & Internships', workEntries(jobs)) : ''}
    ${section('Education', educationTable(cvData.education))}
    ${projects.length ? section('Projects', projectEntries(projects)) : ''}
    ${declarationBlock(cvData)}
  </div>`;

  return `<article class="cv-page cv-grid ${paletteClass(cvData.paletteId, 'modern_grid')}">${sidebar}${main}</article>`;
}

/* -------------------------------------------------------------------------- */
/* 3. Executive Experience — ₹25                                              */
/* -------------------------------------------------------------------------- */

function renderExecutiveCorp(cvData) {
  const personal = cvData.personal || {};
  const isFresher = Boolean(cvData.experience?.isFresher);
  const jobs = isFresher ? [] : toArray(cvData.experience?.items);
  const projects = isFresher ? toArray(cvData.projects) : [];
  const skills = toArray(cvData.skills);
  const languages = languageLabels(cvData.languages);
  const certifications = toArray(cvData.certifications);
  const contacts = contactBits(personal);
  const details = detailBits(personal);
  const address = fullAddress(personal);

  // 3-column core-competency grid built with a table so html2canvas can render it.
  const cells = skills.slice(0, 15);
  while (cells.length && cells.length % 3 !== 0) cells.push('');
  let competencyRows = '';
  for (let index = 0; index < cells.length; index += 3) {
    competencyRows += `<tr>${cells
      .slice(index, index + 3)
      .map((cell) => `<td>${escapeHtml(cell)}</td>`)
      .join('')}</tr>`;
  }
  const competencies = competencyRows
    ? `<section class="cv-sec"><h2 class="cv-h2">Core Competencies</h2><table class="ex-comp"><tbody>${competencyRows}</tbody></table></section>`
    : '';

  // Certifications sit directly under the skills (core competency) block.
  const certificationsHtml = certifications.length
    ? section('Certifications', `<div class="cv-inline">${joinInline(certifications)}</div>`)
    : '';

  const detailsHtml = details.length
    ? `<p class="ex-details">${details
        .map(
          ([label, value]) =>
            `<span><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</span>`
        )
        .join('<span class="cv-sep" aria-hidden="true">•</span>')}</p>`
    : '';
  const addressHtml = address
    ? `<p class="ex-details ex-details--address"><strong>Address:</strong> ${escapeHtml(address)}</p>`
    : '';

  const header = `<header class="ex-head">
    ${photoBox(personal.photo, 'ex-photo')}
    <div class="ex-id">
      <h1 class="ex-name">${escapeHtml(personal.fullName)}</h1>
      ${roleLine(personal.targetRole, 'ex-role')}
      ${contacts.length ? `<p class="ex-contact">${joinInline(contacts)}</p>` : ''}
      ${detailsHtml}
      ${addressHtml}
    </div>
  </header>`;

  const declaration = cvData.declaration || {};
  const declarationText = String(declaration.text || '').trim();
  const place = placeLabel(personal);
  const declarationHtml =
    declaration.enabled && declarationText
      ? `<div class="cv-decl">
          <p>${escapeHtml(declarationText)}</p>
          <div class="ex-sig">
            <span>${place ? `Place: ${escapeHtml(place)}` : ''}</span>
            <span class="ex-sig__line">${escapeHtml(personal.fullName || '')}</span>
          </div>
        </div>`
      : '';

  return `<article class="cv-page cv-exec ${paletteClass(cvData.paletteId, 'executive_corp')}">
    ${header}
    <div class="ex-bar">Professional Profile</div>
    <section class="cv-sec"><p class="cv-text">${escapeHtml(cvData.summary)}</p></section>
    ${competencies}
    ${certificationsHtml}
    ${jobs.length ? `<section class="cv-sec"><h2 class="cv-h2">Professional Experience</h2>${workEntries(jobs, 'exec')}</section>` : ''}
    ${projects.length ? section('Academic Projects', projectEntries(projects)) : ''}
    ${section('Education', educationTable(cvData.education))}
    ${languages.length ? section('Languages Known', `<div class="cv-inline">${joinInline(languages)}</div>`) : ''}
    ${declarationHtml}
  </article>`;
}

/* -------------------------------------------------------------------------- */
/* Registry                                                                   */
/* -------------------------------------------------------------------------- */

export const TEMPLATES = Object.freeze([
  Object.freeze({
    id: 'fresher_clean',
    name: 'Fresher Clean',
    tag: 'Students & Freshers',
    bestFor: 'Students & first jobs',
    layout: 'single',
    /**
     * Fresher Clean and Structured Pro are free: `free: true`, `price: 0`.
     * Only Executive Experience is a paid layout, where `price` is the
     * launch-offer amount charged and `listPrice` is display-only.
     */
    free: true,
    price: 0,
    listPrice: 0,
    blurb: 'Crisp single column with photo, objective, education table and academic projects.',
    features: Object.freeze(['Free to download', 'Project space', 'One-page layout']),
    badge: 'Most popular · Free',
    docTitle: 'Fresher',
    render: renderFresherClean
  }),
  Object.freeze({
    id: 'modern_grid',
    name: 'Structured Pro',
    tag: 'All-Rounder',
    bestFor: 'All-rounder profiles',
    layout: 'sidebar',
    free: true,
    price: 0,
    listPrice: 0,
    blurb: 'Asymmetric two-column layout with a tinted sidebar for contact, skills and languages.',
    features: Object.freeze(['Free to download', 'Skills at a glance', 'Two-column layout']),
    docTitle: 'Professional',
    render: renderModernGrid
  }),
  Object.freeze({
    id: 'executive_corp',
    name: 'Executive Experience',
    tag: 'Experienced',
    bestFor: 'Experienced professionals',
    layout: 'header',
    free: false,
    price: 25,
    listPrice: 99,
    blurb: 'Formal corporate look with a bold header bar, competency grid and chronological roles.',
    features: Object.freeze(['Bold header bar', 'Competency grid', 'Chronological roles']),
    badge: 'Premium',
    docTitle: 'Executive',
    render: renderExecutiveCorp
  })
]);

/** Fresh copies so callers can never mutate the registry. */
export function listTemplates() {
  return TEMPLATES.map((template) => ({ ...template }));
}

export function getTemplate(templateId) {
  return TEMPLATES.find((template) => template.id === templateId) || TEMPLATES[0];
}

/**
 * Renders a CV to an A4 HTML string.
 * @param {string} templateId
 * @param {object} cvData normalized data (see app.js buildSubmission)
 * @returns {string}
 */
export function renderTemplate(templateId, cvData) {
  const template = getTemplate(templateId);
  return template.render(cvData || {});
}

/** Formats a price with the configured currency symbol (₹15). */
export function priceLabel(amount) {
  return `${CONFIG.currencySymbol}${amount}`;
}

/** True when a layout is free (no payment, no watermark on download). */
export function isFreeTemplate(template) {
  return Boolean(template?.free) || Number(template?.price) <= 0;
}

/** “Free” for free layouts, otherwise the formatted launch-offer price. */
export function templatePriceLabel(template) {
  return isFreeTemplate(template) ? 'Free' : priceLabel(template.price);
}

/**
 * Rounded percentage saved by the launch offer, e.g. 30 → 15 = 50.
 * Returns 0 when a template has no valid compare-at price.
 */
export function discountPercent(template) {
  const price = Number(template?.price);
  const listPrice = Number(template?.listPrice);
  if (!Number.isFinite(price) || !Number.isFinite(listPrice) || listPrice <= price) return 0;
  return Math.round((1 - price / listPrice) * 100);
}
