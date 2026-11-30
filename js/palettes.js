/**
 * CVDesk — curated CV colour palettes.
 *
 * Every palette is print-first: a very light panel tint, dark readable text and
 * a small number of saturated accents used only for rules, chips and headings.
 * The ids map to the `.cv-palette--*` classes in css/palettes.css, which can be
 * applied to the A4 `.cv-page` and to the palette cards in the preview picker.
 */

export const PALETTES = Object.freeze([
  Object.freeze({ id: 'violet', name: 'Violet Sunrise', shortName: 'Violet', hint: 'Indigo & coral' }),
  Object.freeze({ id: 'emerald', name: 'Emerald Oasis', shortName: 'Emerald', hint: 'Teal & amber' }),
  Object.freeze({ id: 'midnight', name: 'Midnight Gold', shortName: 'Midnight', hint: 'Navy & gold' }),
  Object.freeze({ id: 'rose', name: 'Rose Quartz', shortName: 'Rose', hint: 'Rose & copper' }),
  Object.freeze({ id: 'sandstone', name: 'Sandstone', shortName: 'Sandstone', hint: 'Terracotta & olive' })
]);

export const FALLBACK_PALETTE_ID = 'violet';

/** Each template opens with its existing signature palette. */
export const DEFAULT_PALETTE_BY_TEMPLATE = Object.freeze({
  fresher_clean: 'violet',
  modern_grid: 'emerald',
  executive_corp: 'midnight'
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
