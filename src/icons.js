// Inline SVG icons; Android 6's emoji font is too old to rely on.
const sun = '<circle cx="32" cy="32" r="11" fill="var(--sun)"/><g stroke="var(--sun)" stroke-width="4" stroke-linecap="round"><path d="M32 6v7M32 51v7M6 32h7M51 32h7M13.6 13.6l5 5M45.4 45.4l5 5M13.6 50.4l5-5M45.4 18.6l5-5"/></g>';
const moon = '<path d="M40 10a22 22 0 1 0 14 34A18 18 0 0 1 40 10z" fill="var(--moon)"/>';
const cloudPath = '<path d="M20 50h26a11 11 0 0 0 1-22 15 15 0 0 0-29 3 9.5 9.5 0 0 0 2 19z" fill="var(--cloud)"/>';
const smallSun = '<g transform="translate(-8 -10) scale(.75)">' + sun + '</g>';
const smallMoon = '<g transform="translate(-6 -8) scale(.7)">' + moon + '</g>';
const drops = '<g stroke="var(--rain)" stroke-width="4" stroke-linecap="round"><path d="M24 54l-3 7M34 54l-3 7M44 54l-3 7"/></g>';
const flakes = '<g fill="var(--snow)"><circle cx="22" cy="58" r="3"/><circle cx="33" cy="60" r="3"/><circle cx="44" cy="58" r="3"/></g>';
const bolt = '<path d="M34 46l-8 12h7l-4 10 11-14h-7l4-8z" fill="var(--sun)"/>';
const fogLines = '<g stroke="var(--cloud)" stroke-width="4" stroke-linecap="round"><path d="M12 24h40M8 34h48M12 44h40M18 54h28"/></g>';

const ICONS = {
  clear: (day) => (day ? sun : moon),
  partly: (day) => (day ? smallSun : smallMoon) + cloudPath,
  cloud: () => cloudPath,
  fog: () => fogLines,
  rain: () => cloudPath + drops,
  sleet: () => cloudPath + drops.replace('M44 54l-3 7', '') + '<circle cx="44" cy="58" r="3" fill="var(--snow)"/>',
  snow: () => cloudPath + flakes,
  storm: () => cloudPath + bolt,
};

export function icon(name, isDay = true) {
  const body = (ICONS[name] ?? ICONS.cloud)(isDay);
  return `<svg class="icon" viewBox="0 0 64 68" aria-hidden="true">${body}</svg>`;
}

// Line icons for the training page, drawn in the current text colour.
const LINES = {
  ride: '<circle cx="5.5" cy="16.5" r="3.5"/><circle cx="18.5" cy="16.5" r="3.5"/><path d="M5.5 16.5L9 9.5l2.5 7h-6M9 9.5h7l-4.5 7M16 9.5l2.5 7M16 9.5V6.5h2.5M7.5 9.5h3"/>',
  run: '<circle cx="15" cy="4" r="2" fill="currentColor" stroke="none"/><path d="M13.5 7.5l-2 5.5 3 3-1.5 5M11.5 13l-3 3H5M13.5 7.5L9.5 9 8 12M13.5 7.5l3 3.5h3"/>',
  swim: '<circle cx="17" cy="6.5" r="2" fill="currentColor" stroke="none"/><path d="M3 12.5l5-3.5 4 3 3.5-2.5M2 18c1.7-1.6 3.3-1.6 5 0s3.3 1.6 5 0 3.3-1.6 5 0 3.3 1.6 5 0"/>',
  weights: '<path d="M2.5 12h19M5.5 8.5v7M8.5 6.5v11M15.5 6.5v11M18.5 8.5v7"/>',
  walk: '<circle cx="12.5" cy="4" r="2" fill="currentColor" stroke="none"/><path d="M12 7.5l-1 6-2.5 7.5M11 13.5l3 3 1.5 4.5M12 8l-3 3.5M12 8l3 3M17.5 10.5l1.5 10.5"/>',
  other: '<path d="M2 12h4.5L9 6l4 12 2.5-6H22"/>',
  note: '<path d="M6 3.5h8.5L19 8v12.5H6zM14.5 3.5V8H19M9 12.5h7M9 16h5"/>',
  race: '<path d="M5 21.5V3.5M5 4h12.5L15 8l2.5 4H5"/>',
  done: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
};

export function lineIcon(name) {
  return `<svg class="line-icon ${name}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${LINES[name]}</svg>`;
}
