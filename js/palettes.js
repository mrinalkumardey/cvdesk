/**
 * CVDesk — curated CV colour palettes.
 *
 * Every palette is print-first: a very light panel tint, dark readable text and
 * a small number of saturated accents used only for rules, chips and headings.
 * The ids map to the `.cv-palette--*` classes in css/palettes.css, which are
 * applied to the A4 `.cv-page` and to the preview grid cards.
 *
 * There is no colour picker in the UI: every layout always renders in its own
 * signature palette (`DEFAULT_PALETTE_BY_TEMPLATE` below), which keeps the seven
 * side-by-side previews visually distinct and matched to their layout.
 */

export const PALETTES = Object.freeze([
  Object.freeze({ id: 'violet', name: 'Violet Sunrise', shortName: 'Violet', hint: 'Indigo & coral' }),
  Object.freeze({ id: 'emerald', name: 'Emerald Oasis', shortName: 'Emerald', hint: 'Teal & amber' }),
  Object.freeze({ id: 'midnight', name: 'Midnight Gold', shortName: 'Midnight', hint: 'Navy & gold' }),
  Object.freeze({ id: 'rose', name: 'Rose Quartz', shortName: 'Rose', hint: 'Rose & copper' }),
  Object.freeze({ id: 'sandstone', name: 'Sandstone', shortName: 'Sandstone', hint: 'Terracotta & olive' }),
  Object.freeze({ id: 'graphite', name: 'Graphite Teal', shortName: 'Graphite', hint: 'Slate, teal & cyan' }),
  Object.freeze({ id: 'crest', name: 'Heritage Navy', shortName: 'Heritage', hint: 'Navy, gold & ivory' }),
  Object.freeze({ id: 'navy', name: 'Deep Navy Slate', shortName: 'Deep Navy', hint: 'Navy, slate & steel' }),
  Object.freeze({ id: 'centric', name: 'Platinum Cobalt', shortName: 'Platinum', hint: 'Cobalt, amber & platinum' })
]);

export const FALLBACK_PALETTE_ID = 'violet';

/** Signature palette for each of the seven layouts. */
export const DEFAULT_PALETTE_BY_TEMPLATE = Object.freeze({
  fresher_clean: 'violet',
  modern_grid: 'emerald',
  executive_corp: 'midnight',
  tech_split: 'graphite',
  vanguard_crest: 'crest',
  executive_navy: 'navy',
  centered_exec: 'centric'
});

export function getPalette(paletteId) {
  return PALETTES.find((palette) => palette.id === paletteId) || null;
}

export function defaultPaletteFor(templateId) {
  return DEFAULT_PALETTE_BY_TEMPLATE[templateId] || FALLBACK_PALETTE_ID;
}

/** Invalid/empty ids fall back to the template's signature palette. */
export function resolvePaletteId(paletteId, templateId) {
  return getPalette(paletteId)?.id || defaultPaletteFor(templateId);
}

/** Class string for a `.cv-page` or a palette-card preview. */
export function paletteClass(paletteId, templateId) {
  return `cv-palette--${resolvePaletteId(paletteId, templateId)}`;
}
