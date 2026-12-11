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

/** Monogram shown when the user has not added a profile photo. */
export function initialsFor(fullName) {
  const words = String(fullName ?? '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'CV';
  const first = words[0].charAt(0);
  const last = words.length > 1 ? words[words.length - 1].charAt(0) : '';
  return `${first}${last}`.toUpperCase();
}

/**
 * Photo-or-initials badge used by the four premium layouts. Both branches keep
 * the same outer class, so switching between photo and monogram never shifts the
 * surrounding geometry.
 */
function avatarBadge(personal = {}, className) {
  const photo = safePhoto(personal.photo);
  if (photo) return `<div class="${className}"><img src="${photo}" alt=""></div>`;
  return `<div class="${className} ${className}--initials"><span aria-hidden="true">${escapeHtml(
    initialsFor(personal.fullName)
  )}</span></div>`;
}

/**
 * Compact one-line contact strip ("phone • email • town") for tight headers.
 * Items are joined with a non-breaking space before each bullet so a wrapped
 * line can never start with an orphaned separator.
 */
function contactStrip(values, className) {
  const list = toArray(values);
  if (!list.length) return '';
  return `<p class="${className}">${list
    .map((value) => escapeHtml(value))
    .join('<span class="cv-sep">&nbsp;• </span>')}</p>`;
}

/** "Label: value" line, used for father's name / DOB / address. */
function detailLine(entries, className) {
  const rows = entries.filter(([, value]) => String(value ?? '').trim() !== '');
  if (!rows.length) return '';
  return `<p class="${className}">${rows
    .map(
      ([label, value]) =>
        `<span><strong>${escapeHtml(label)}:</strong> ${escapeHtml(value)}</span>`
    )
    .join('<span class="cv-sep">&nbsp;• </span>')}</p>`;
}

/** Father's name + DOB (+ address when the user filled it in). */
function metaLine(personal = {}, className) {
  const address = fullAddress(personal);
  const entries = detailBits(personal);
  if (address) entries.push(['Address', address]);
  return detailLine(entries, className);
}

/**
 * Timeline rows with an explicit node span instead of a ::before pseudo-element
 * (html2canvas renders pseudo-elements inconsistently). `variant` is 'job' or
 * 'project'.
 */
function nodeEntries(items, prefix, variant = 'job') {
  return toArray(items)
    .map((entry) => {
      const isProject = variant === 'project';
      const trailing = isProject ? String(entry.year ?? '').trim() : dateRange(entry);
      const org = isProject ? '' : String(entry.company ?? '').trim();
      return `<div class="${prefix}-entry">
        <span class="${prefix}-entry__node" aria-hidden="true"></span>
        <div class="${prefix}-entry__top"><span class="${prefix}-entry__title">${escapeHtml(
          entry.title
        )}</span>${
          trailing ? `<span class="${prefix}-entry__dates">${escapeHtml(trailing)}</span>` : ''
        }</div>
        ${org ? `<div class="${prefix}-entry__org">${escapeHtml(org)}</div>` : ''}
        ${bullets(entry.bullets)}
      </div>`;
    })
    .join('');
}

/** Top three achievement bullets, topped up with certifications then skills. */
function keyAchievements(cvData = {}, max = 3) {
  const isFresher = Boolean(cvData.experience?.isFresher);
  const jobs = isFresher ? [] : toArray(cvData.experience?.items);
  const projects = isFresher ? toArray(cvData.projects) : [];
  const sources = [
    ...jobs.reduce((all, job) => all.concat(toArray(job.bullets)), []),
    ...projects.reduce((all, project) => all.concat(toArray(project.bullets)), []),
    ...toArray(cvData.certifications),
    ...toArray(cvData.skills)
  ];
  const picked = [];
  sources.forEach((item) => {
    if (picked.length < max && !picked.includes(item)) picked.push(item);
  });
  return picked;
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

function declarationBlock(cvData, modifier = '') {
  const declaration = cvData.declaration || {};
  const text = String(declaration.text || '').trim();
  if (!declaration.enabled || !text) return '';
  const name = escapeHtml(cvData.personal?.fullName || '');
  const place = placeLabel(cvData.personal);
  const placeHtml = place ? `Place: ${escapeHtml(place)}` : '';
  const extraClass = modifier ? ` ${modifier}` : '';
  return `<div class="cv-decl${extraClass}">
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
/* 4. Tech Split — ₹25 (rounded dark rail + compact contact strip)            */
/* -------------------------------------------------------------------------- */

function renderTechSplit(cvData) {
  const personal = cvData.personal || {};
  const isFresher = Boolean(cvData.experience?.isFresher);
  const jobs = isFresher ? [] : toArray(cvData.experience?.items);
  const projects = isFresher ? toArray(cvData.projects) : [];
  const skills = toArray(cvData.skills);
  const languages = languageLabels(cvData.languages);
  const certifications = toArray(cvData.certifications);

  // Compact contact strip: phone, email, location and links in one wrapped line.
  const strip = contactStrip(
    [personal.phone, personal.email, fullAddress(personal), personal.linkedin, personal.portfolio],
    'ts-contact'
  );
  const railMeta = detailLine(detailBits(personal), 'ts-rail-meta');

  const rail = `<aside class="ts-rail">
    ${avatarBadge(personal, 'ts-badge')}
    <h1 class="ts-name">${escapeHtml(personal.fullName)}</h1>
    ${roleLine(personal.targetRole, 'ts-role')}
    ${strip}
    ${
      skills.length
        ? `<h2 class="ts-rail-h2">Skills</h2><ul class="ts-chips">${skills
            .map((skill) => `<li>${escapeHtml(skill)}</li>`)
            .join('')}</ul>`
        : ''
    }
    ${
      certifications.length
        ? `<h2 class="ts-rail-h2">Certifications</h2><ul class="ts-rail-list">${certifications
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join('')}</ul>`
        : ''
    }
    ${
      languages.length
        ? `<h2 class="ts-rail-h2">Languages</h2><ul class="ts-rail-list">${languages
            .map((language) => `<li>${escapeHtml(language)}</li>`)
            .join('')}</ul>`
        : ''
    }
    ${railMeta}
  </aside>`;

  const main = `<div class="ts-main">
    ${section('Profile', `<p class="cv-text">${escapeHtml(cvData.summary)}</p>`)}
    ${jobs.length ? section('Work Experience', nodeEntries(jobs, 'ts')) : ''}
    ${section('Education', educationTable(cvData.education))}
    ${projects.length ? section('Academic Projects', nodeEntries(projects, 'ts', 'project')) : ''}
    ${declarationBlock(cvData)}
  </div>`;

  return `<article class="cv-page cv-tech ${paletteClass(
    cvData.paletteId,
    'tech_split'
  )}">${rail}${main}</article>`;
}

/* -------------------------------------------------------------------------- */
/* 5. Vanguard Crest — ₹25 (shield crest + single-column timeline)            */
/* -------------------------------------------------------------------------- */

function renderVanguardCrest(cvData) {
  const personal = cvData.personal || {};
  const isFresher = Boolean(cvData.experience?.isFresher);
  const jobs = isFresher ? [] : toArray(cvData.experience?.items);
  const projects = isFresher ? toArray(cvData.projects) : [];
  const skills = toArray(cvData.skills);
  const languages = languageLabels(cvData.languages);
  const certifications = toArray(cvData.certifications);

  const contacts = contactStrip(
    [personal.phone, personal.email, fullAddress(personal)],
    'vc-contact'
  );
  const links = contactStrip(
    [personal.linkedin, personal.portfolio],
    'vc-contact vc-contact--links'
  );
  const meta = detailLine(detailBits(personal), 'vc-meta');

  const header = `<header class="vc-head">
    <div class="vc-crest">
      <div class="vc-crest__plate">${avatarBadge(personal, 'vc-avatar')}</div>
      <span class="vc-crest__point" aria-hidden="true"></span>
    </div>
    <div class="vc-id">
      <h1 class="vc-name">${escapeHtml(personal.fullName)}</h1>
      ${roleLine(personal.targetRole, 'vc-role')}
      ${cvData.summary ? `<p class="vc-profile">${escapeHtml(cvData.summary)}</p>` : ''}
      <div class="vc-contact-block">${contacts}${links}${meta}</div>
    </div>
  </header>`;

  const timeline = `<div class="vc-timeline">
    ${jobs.length ? section('Work Experience', nodeEntries(jobs, 'vc')) : ''}
    ${section('Education', educationTable(cvData.education))}
    ${projects.length ? section('Academic Projects', nodeEntries(projects, 'vc', 'project')) : ''}
    ${
      skills.length
        ? section('Core Skills', `<div class="cv-inline">${joinInline(skills)}</div>`)
        : ''
    }
    ${
      certifications.length
        ? section('Certifications', `<div class="cv-inline">${joinInline(certifications)}</div>`)
        : ''
    }
    ${
      languages.length
        ? section('Languages', `<div class="cv-inline">${joinInline(languages)}</div>`)
        : ''
    }
    ${declarationBlock(cvData)}
  </div>`;

  return `<article class="cv-page cv-vanguard ${paletteClass(
    cvData.paletteId,
    'vanguard_crest'
  )}">${header}${timeline}</article>`;
}

/* -------------------------------------------------------------------------- */
/* 6. Executive Navy — ₹25 (light slate monogram rail + ruled navy sections)  */
/* -------------------------------------------------------------------------- */

/**
 * Contact glyphs for the tinted pill under the name. The paid PDF rasterises
 * this markup with html2canvas, so every icon is an inline SVG with explicit
 * pixel dimensions and a literal stroke colour — a serialised SVG cannot read
 * CSS custom properties. The hex mirrors `--cv-accent` (#1e3a8a) of the fixed
 * `navy` palette in css/palettes.css.
 */
const NAVY_CONTACT_ICONS = Object.freeze({
  phone:
    '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m2 7 10 6 10-6"/>',
  location:
    '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  linkedin:
    '<path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z"/><rect x="2" y="9" width="4" height="12"/><circle cx="4" cy="4" r="2"/>',
  portfolio:
    '<circle cx="12" cy="12" r="10"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>'
});

function navyContactIcon(name) {
  const paths = NAVY_CONTACT_ICONS[name];
  if (!paths) return '';
  return `<svg class="en-contact__icon" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="#1e3a8a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${paths}</svg>`;
}

/** Tinted contact pill: icon + value pairs joined by the shared bullet rule. */
function navyContactBar(personal = {}) {
  const entries = [
    ['phone', String(personal.phone ?? '').trim()],
    ['email', String(personal.email ?? '').trim()],
    ['location', fullAddress(personal)],
    ['linkedin', String(personal.linkedin ?? '').trim()],
    ['portfolio', String(personal.portfolio ?? '').trim()]
  ].filter(([, value]) => value !== '');

  if (!entries.length) return '';
  return `<p class="en-contact">${entries
    .map(
      ([icon, value]) =>
        `<span class="en-contact__item">${navyContactIcon(icon)}<span>${escapeHtml(
          value
        )}</span></span>`
    )
    .join('<span class="cv-sep" aria-hidden="true">•</span>')}</p>`;
}

/** Rail education: degree in bold over a compact "institution | year | score" line. */
function navyEducationList(items) {
  return toArray(items)
    .map((entry) => {
      const meta = [entry.institution, entry.year, entry.score]
        .map((value) => String(value ?? '').trim())
        .filter(Boolean)
        .join(' | ');
      return `<div class="en-edu">
        <span class="en-edu__degree">${escapeHtml(entry.degree || 'Qualification')}</span>
        ${meta ? `<span class="en-edu__meta">${escapeHtml(meta)}</span>` : ''}
      </div>`;
    })
    .join('');
}

/** Node timeline: role in bold, "Company (dates)" beneath, then the bullets. */
function navyTimeline(items) {
  return `<div class="en-timeline">${toArray(items)
    .map((job) => {
      const company = String(job.company ?? '').trim();
      const dates = dateRange(job);
      const meta = [
        company ? escapeHtml(company) : '',
        dates ? `<span class="en-entry__dates">(${dates})</span>` : ''
      ]
        .filter(Boolean)
        .join(' ');
      return `<div class="en-entry">
        <span class="en-entry__node" aria-hidden="true"></span>
        <div class="en-entry__title">${escapeHtml(job.title)}</div>
        ${meta ? `<div class="en-entry__meta">${meta}</div>` : ''}
        ${bullets(job.bullets)}
      </div>`;
    })
    .join('')}</div>`;
}

/** Projects as "**Title** — first bullet"; any further bullets sit beneath. */
function navyProjects(items) {
  return `<ul class="en-projects">${toArray(items)
    .map((project) => {
      const [lead, ...rest] = toArray(project.bullets);
      const year = String(project.year ?? '').trim();
      const title = `<strong class="en-projects__title">${escapeHtml(project.title)}</strong>${
        year ? ` <span class="en-projects__year">(${escapeHtml(year)})</span>` : ''
      }`;
      return `<li>${title}${lead ? ` — ${escapeHtml(lead)}` : ''}${
        rest.length ? bullets(rest) : ''
      }</li>`;
    })
    .join('')}</ul>`;
}

/** Declaration under a ruled heading with a signature line (no tinted card). */
function navyDeclaration(cvData) {
  const declaration = cvData.declaration || {};
  const text = String(declaration.text || '').trim();
  if (!declaration.enabled || !text) return '';
  const place = placeLabel(cvData.personal);
  const name = escapeHtml(cvData.personal?.fullName || '');
  return `<section class="cv-sec en-decl">
    <h2 class="cv-h2">Declaration</h2>
    <p class="cv-text">${escapeHtml(text)}</p>
    <div class="en-sign">
      <span>${place ? `Place: ${escapeHtml(place)}` : ''}</span>
      <span>Signature: <strong>${name}</strong></span>
    </div>
  </section>`;
}

function renderExecutiveNavy(cvData) {
  const personal = cvData.personal || {};
  const isFresher = Boolean(cvData.experience?.isFresher);
  const jobs = isFresher ? [] : toArray(cvData.experience?.items);
  const projects = isFresher ? toArray(cvData.projects) : [];
  const skills = toArray(cvData.skills);
  const languages = languageLabels(cvData.languages);
  const certifications = toArray(cvData.certifications);
  const education = toArray(cvData.education);
  const details = detailBits(personal);

  const header = `<header class="en-head">
    <h1 class="en-name">${escapeHtml(personal.fullName)}</h1>
    ${roleLine(personal.targetRole, 'en-role')}
    ${navyContactBar(personal)}
  </header>`;

  const rail = `<aside class="en-rail">
    ${avatarBadge(personal, 'en-avatar')}
    ${
      education.length
        ? `<h2 class="en-rail-h2">Education</h2><div class="en-edu-list">${navyEducationList(
            education
          )}</div>`
        : ''
    }
    ${
      skills.length
        ? `<h2 class="en-rail-h2">Skills &amp; Tools</h2><ul class="en-rail-list">${skills
            .map((skill) => `<li>${escapeHtml(skill)}</li>`)
            .join('')}</ul>`
        : ''
    }
    ${
      languages.length
        ? `<h2 class="en-rail-h2">Languages</h2><ul class="en-rail-list">${languages
            .map((language) => `<li>${escapeHtml(language)}</li>`)
            .join('')}</ul>`
        : ''
    }
    ${
      certifications.length
        ? `<h2 class="en-rail-h2">Certifications</h2><ul class="en-rail-list">${certifications
            .map((item) => `<li>${escapeHtml(item)}</li>`)
            .join('')}</ul>`
        : ''
    }
    ${
      details.length
        ? `<h2 class="en-rail-h2">Personal Details</h2><div class="en-rail-details">${details
            .map(
              ([label, value]) =>
                `<div class="en-rail-detail"><span class="en-rail-detail__label">${escapeHtml(
                  label
                )}</span><span class="en-rail-detail__value">${escapeHtml(value)}</span></div>`
            )
            .join('')}</div>`
        : ''
    }
  </aside>`;

  const main = `<div class="en-main">
    ${header}
    ${section('Professional Summary', `<p class="cv-text">${escapeHtml(cvData.summary)}</p>`)}
    ${jobs.length ? section('Work Experience', navyTimeline(jobs)) : ''}
    ${projects.length ? section('Key Projects', navyProjects(projects)) : ''}
    ${navyDeclaration(cvData)}
  </div>`;

  return `<article class="cv-page cv-navy ${paletteClass(
    cvData.paletteId,
    'executive_navy'
  )}"><div class="en-sheet">${rail}${main}</div></article>`;
}

/* -------------------------------------------------------------------------- */
/* 7. Centered Executive — ₹25 (centered header + achievements strip)         */
/* -------------------------------------------------------------------------- */

function renderCenteredExecutive(cvData) {
  const personal = cvData.personal || {};
  const isFresher = Boolean(cvData.experience?.isFresher);
  const jobs = isFresher ? [] : toArray(cvData.experience?.items);
  const projects = isFresher ? toArray(cvData.projects) : [];
  const skills = toArray(cvData.skills);
  const languages = languageLabels(cvData.languages);
  const certifications = toArray(cvData.certifications);

  const contacts = contactStrip(
    [personal.phone, personal.email, fullAddress(personal), personal.linkedin, personal.portfolio],
    'ce-contact'
  );
  const meta = detailLine(detailBits(personal), 'ce-meta');

  const achievements = keyAchievements(cvData, 3);
  const strip = achievements.length
    ? `<table class="ce-strip"><tbody><tr>${achievements
        .map(
          (text, index) =>
            `<td><span class="ce-strip__index" aria-hidden="true">0${
              index + 1
            }</span><span class="ce-strip__text">${escapeHtml(text)}</span></td>`
        )
        .join('')}</tr></tbody></table>`
    : '';

  const header = `<header class="ce-head">
    ${avatarBadge(personal, 'ce-avatar')}
    <h1 class="ce-name">${escapeHtml(personal.fullName)}</h1>
    ${roleLine(personal.targetRole, 'ce-role')}
    ${contacts}
    ${meta}
    <span class="ce-rule" aria-hidden="true"></span>
  </header>`;

  return `<article class="cv-page cv-centered ${paletteClass(
    cvData.paletteId,
    'centered_exec'
  )}">
    ${header}
    ${strip}
    ${section('Profile', `<p class="cv-text">${escapeHtml(cvData.summary)}</p>`)}
    ${jobs.length ? section('Professional Experience', nodeEntries(jobs, 'ce')) : ''}
    ${section('Education', educationTable(cvData.education))}
    ${projects.length ? section('Academic Projects', nodeEntries(projects, 'ce', 'project')) : ''}
    ${
      skills.length
        ? section('Key Skills', `<div class="cv-inline">${joinInline(skills)}</div>`)
        : ''
    }
    ${
      certifications.length
        ? section('Certifications', `<div class="cv-inline">${joinInline(certifications)}</div>`)
        : ''
    }
    ${
      languages.length
        ? section('Languages', `<div class="cv-inline">${joinInline(languages)}</div>`)
        : ''
    }
    ${declarationBlock(cvData)}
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
     * Pricing tiers: Fresher Clean is free (`free: true`, `price: 0`),
     * Structured Pro is ₹15 and the five executive layouts are ₹25 each.
     * `price` is the amount actually charged; the server price map in
     * supabase/functions/_shared/payments.ts must match it.
     */
    free: true,
    price: 0,
    listPrice: 0,
    note: 'Simple | Best for Fresher',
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
    free: false,
    price: 15,
    listPrice: 0,
    note: 'Focused Skills | 2-3 Years Experience',
    blurb: 'Asymmetric two-column layout with a tinted sidebar for contact, skills and languages.',
    features: Object.freeze(['Skills at a glance', 'Two-column layout', 'One-page layout']),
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
    note: 'Bold Header | Competency Grid',
    badge: 'Premium',
    docTitle: 'Executive',
    render: renderExecutiveCorp
  }),
  Object.freeze({
    id: 'tech_split',
    name: 'Tech Split',
    tag: 'Tech & Product',
    bestFor: 'Tech, product & start-up roles',
    layout: 'rail',
    free: false,
    price: 25,
    listPrice: 0,
    note: 'Rounded Dark Rail | Contact Strip',
    blurb: 'Rounded graphite rail with a photo or initials badge and a compact contact strip.',
    features: Object.freeze(['Rounded dark rail', 'Photo or initials badge', 'Contact strip']),
    badge: 'Premium',
    docTitle: 'Tech',
    render: renderTechSplit
  }),
  Object.freeze({
    id: 'vanguard_crest',
    name: 'Vanguard Crest',
    tag: 'Leadership',
    bestFor: 'Managers & Senior Professionals',
    layout: 'crest',
    free: false,
    price: 25,
    listPrice: 0,
    note: 'Shield Crest | Single-column Timeline',
    blurb: 'Shield crest badge beside a profile block, over one continuous timeline column.',
    features: Object.freeze(['Shield crest badge', 'Profile block', 'Timeline column']),
    badge: 'Premium',
    docTitle: 'Vanguard',
    render: renderVanguardCrest
  }),
  Object.freeze({
    id: 'executive_navy',
    name: 'Executive Navy',
    tag: 'Corporate',
    bestFor: 'Corporate & Consulting roles',
    layout: 'rail',
    free: false,
    price: 25,
    listPrice: 0,
    note: 'Circle Monogram | Ruled Navy Sections',
    blurb: 'Light slate monogram rail beside ruled navy sections, a tinted contact pill and a node timeline.',
    features: Object.freeze(['Circle monogram rail', 'Tinted contact pill', 'Ruled navy sections']),
    badge: 'Premium',
    docTitle: 'Navy',
    render: renderExecutiveNavy
  }),
  Object.freeze({
    id: 'centered_exec',
    name: 'Centered Executive',
    tag: 'Balanced',
    bestFor: 'Senior Profiles with Strong Results',
    layout: 'centered',
    free: false,
    price: 25,
    listPrice: 0,
    note: 'Centered Header | Achievements Strip',
    blurb: 'Centered avatar and header with a three-column achievements strip and full-width dividers.',
    features: Object.freeze(['Centered header', 'Achievements strip', 'Full-width dividers']),
    badge: 'Premium',
    docTitle: 'Centered',
    render: renderCenteredExecutive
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
