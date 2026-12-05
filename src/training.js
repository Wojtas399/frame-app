import { addDays, daysAhead, isFeed, mondayOf } from './calendar.js';

// `intervals` is `<athlete id>:<API key>` from intervals.icu Settings > Developer Settings, e.g. `i123456:abc…`.
async function request(intervals, path, { from, days }) {
  const [athlete, key] = intervals.split(':');
  const url = new URL(`https://intervals.icu/api/v1/athlete/${encodeURIComponent(athlete)}/${path}`);
  url.searchParams.set('oldest', from);
  url.searchParams.set('newest', addDays(from, days - 1));
  const res = await fetch(url, { headers: { Authorization: `Basic ${btoa(`API_KEY:${key}`)}` }, signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`Intervals.icu request failed: ${res.status}`);
  return res.json();
}

// Returns the planned workouts and notes from `from` for `days` days as calendar feed events, one all-day event each.
export async function fetchTraining(intervals, win) {
  const events = (await request(intervals, 'events', win)).map(feedEvent);
  if (!isFeed(events)) throw new Error('Intervals.icu events are malformed');
  return events;
}

// Notes (rest days, nutrition, messages from a coach) are dimmer than workouts.
const NOTE_COLOR = '#2e6544';

// Intervals.icu dates are local wall-clock strings like "2026-11-28T00:00:00", and end_date_local is the next day.
function feedEvent({ category, name, start_date_local, end_date_local, moving_time, icu_training_load, description }) {
  const start = start_date_local.slice(0, 10);
  const end = end_date_local?.slice(0, 10);
  const facts = [moving_time && duration(moving_time), icu_training_load && `Load ${icu_training_load}`].filter(Boolean).join(' · ');
  return {
    // The duration leads, so a chip cut short still shows it.
    title: moving_time ? `${duration(moving_time)} · ${name ?? ''}` : (name ?? ''),
    start,
    end: end > start ? end : addDays(start, 1),
    allDay: true,
    ...(category === 'NOTE' && { color: NOTE_COLOR }),
    // Feed descriptions are HTML, and these are plain text.
    description: escapeHtml([facts, description].filter(Boolean).join('\n\n')),
  };
}

const escapeHtml = (s) => s.replace(/[&<>]/g, (c) => `&#${c.charCodeAt(0)};`);

export function duration(seconds) {
  const minutes = Math.round(seconds / 60);
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? `${h}h${m ? ` ${m}min` : ''}` : `${m}min`;
}

// The 4 weeks the page shows, Monday first: the week before the one `offset` weeks from today's, that one, and 2 more.
export function trainingWeeks(today, offset) {
  const first = addDays(mondayOf(today), 7 * (offset - 1));
  return Array.from({ length: 4 }, (_, w) => daysAhead(addDays(first, 7 * w), 7));
}

const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isStr = (v) => typeof v === 'string';
const maybe = (test) => (v) => v == null || test(v);
const isLocal = (v) => isStr(v) && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(v);
const isDay = (v) => isStr(v) && /^\d{4}-\d{2}-\d{2}$/.test(v);

// The fields the training page reads from each API list, and the check each must pass. Activities synced from Strava
// come back as stubs with only an id, a start and `source: "STRAVA"`, so everything but the id and start is optional.
const SHAPES = {
  events: {
    id: isNum,
    category: isStr,
    start_date_local: isLocal,
    type: maybe(isStr),
    name: maybe(isStr),
    moving_time: maybe(isNum),
    distance: maybe(isNum),
    icu_training_load: maybe(isNum),
    description: maybe(isStr),
    paired_activity_id: maybe((v) => isStr(v) || isNum(v)),
  },
  activities: {
    id: (v) => isStr(v) || isNum(v),
    start_date_local: isLocal,
    type: maybe(isStr),
    name: maybe(isStr),
    moving_time: maybe(isNum),
    distance: maybe(isNum),
    icu_training_load: maybe(isNum),
    average_heartrate: maybe(isNum),
    icu_intensity: maybe(isNum),
    description: maybe(isStr),
    paired_event_id: maybe(isNum),
    source: maybe(isStr),
  },
  wellness: { id: isDay, ctl: maybe(isNum), atl: maybe(isNum) },
};

// The events, activities and wellness of a window, each record cut down to the fields in SHAPES. Small enough to cache.
export async function fetchTrainingData(intervals, win) {
  const lists = await Promise.all(
    Object.entries(SHAPES).map(async ([path, shape]) => {
      const list = await request(intervals, path, win);
      if (!Array.isArray(list)) throw new Error(`Intervals.icu ${path} are malformed`);
      return [path, list.map((r) => Object.fromEntries(Object.keys(shape).map((k) => [k, r?.[k]])))];
    }),
  );
  return Object.fromEntries(lists);
}

// Event categories the page shows. Others, such as sick days or fitness targets, are left out.
const EVENT_KINDS = {
  WORKOUT: { kind: 'workout' },
  NOTE: { kind: 'note' },
  RACE_A: { kind: 'race', priority: 'A' },
  RACE_B: { kind: 'race', priority: 'B' },
  RACE_C: { kind: 'race', priority: 'C' },
};

const item = (r) => ({
  id: r.id,
  day: r.start_date_local.slice(0, 10),
  time: r.start_date_local.slice(11, 16),
  sport: r.type ?? null,
  name: r.name ?? null,
  seconds: r.moving_time ?? null,
  meters: r.distance ?? null,
  load: r.icu_training_load ?? null,
  hr: r.average_heartrate ?? null,
  intensity: r.icu_intensity ?? null,
  description: r.description ?? '',
  source: r.source ?? null,
});

const byStart = (a, b) => (a.start_date_local < b.start_date_local ? -1 : a.start_date_local > b.start_date_local ? 1 : 0);

// Training: { days: Map<'YYYY-MM-DD', { activities: Item[], planned: Item[] }>, fitness: Map<'YYYY-MM-DD', { ctl, atl }> }
// Item: { kind: 'activity'|'workout'|'note'|'race', id, day, time ('HH:MM'), sport, name, seconds, meters, load, hr, intensity,
//   description (plain text), source ('STRAVA' for a Strava stub), priority: 'A'|'B'|'C' for a race,
//   plan: the paired workout or race Item for an activity, or null }
// A workout or race that an activity completed shows only as that activity's plan. Throws when `data` is malformed.
export function parseTraining(data) {
  for (const [list, shape] of Object.entries(SHAPES)) {
    const ok = Array.isArray(data?.[list]) && data[list].every((r) => Object.entries(shape).every(([k, test]) => test(r?.[k])));
    if (!ok) throw new Error(`Intervals.icu ${list} are malformed`);
  }
  const eventItem = (e) => ({ ...item(e), ...EVENT_KINDS[e.category], plan: null });
  const plans = data.events.filter((e) => ['workout', 'race'].includes(EVENT_KINDS[e.category]?.kind));
  const planOf = (a) => plans.find((e) => e.id === a.paired_event_id || (e.paired_activity_id != null && String(e.paired_activity_id) === String(a.id)));
  const done = new Set();
  const days = new Map();
  const dayOf = (key) => days.get(key) ?? days.set(key, { activities: [], planned: [] }).get(key);
  for (const a of [...data.activities].sort(byStart)) {
    const plan = planOf(a);
    if (plan) done.add(plan);
    dayOf(a.start_date_local.slice(0, 10)).activities.push({ ...item(a), kind: 'activity', plan: plan ? eventItem(plan) : null });
  }
  for (const e of [...data.events].sort(byStart)) {
    if (EVENT_KINDS[e.category] && !done.has(e)) dayOf(e.start_date_local.slice(0, 10)).planned.push(eventItem(e));
  }
  const fitness = new Map(data.wellness.filter((w) => isNum(w.ctl) && isNum(w.atl)).map((w) => [w.id, { ctl: w.ctl, atl: w.atl }]));
  return { days, fitness };
}

// Sports by Intervals.icu activity type. A type not listed is `other`.
const SPORT_OF = {
  Ride: 'ride',
  VirtualRide: 'ride',
  GravelRide: 'ride',
  MountainBikeRide: 'ride',
  EBikeRide: 'ride',
  Run: 'run',
  VirtualRun: 'run',
  TrailRun: 'run',
  Swim: 'swim',
  OpenWaterSwim: 'swim',
  WeightTraining: 'weights',
  Walk: 'walk',
  Hike: 'walk',
};
export const SPORT_COLORS = {
  ride: '#3fa9f5',
  run: '#f5913f',
  swim: '#2ccfc4',
  weights: '#b38cf5',
  walk: '#9ccc65',
  other: '#9aa3b2',
};
export const sportOf = (type) => SPORT_OF[type] ?? 'other';

// Intervals.icu's form zones, freshest first. A rounded form at or above `min` is in the zone.
const FORM_ZONES = [
  { id: 'transition', min: 21, color: '#e8b04a' },
  { id: 'fresh', min: 5, color: '#5ab0f0' },
  { id: 'grey', min: -10, color: '#9aa3b2' },
  { id: 'optimal', min: -30, color: '#5ec47a' },
  { id: 'highRisk', min: -Infinity, color: '#f0625a' },
];
export const formZone = (form) => FORM_ZONES.find((z) => form >= z.min);

// Fitness (CTL), fatigue (ATL) and form (CTL − ATL) on `day`, from the latest wellness record on or before it.
export function fitnessOn(fitness, day) {
  const key = [...fitness.keys()].filter((k) => k <= day).sort().at(-1);
  if (!key) return null;
  const ctl = Math.round(fitness.get(key).ctl);
  const atl = Math.round(fitness.get(key).atl);
  return { ctl, atl, form: ctl - atl, zone: formZone(ctl - atl) };
}

const total = (items) =>
  items.reduce((t, i) => ({ seconds: t.seconds + (i.seconds ?? 0), meters: t.meters + (i.meters ?? 0), load: t.load + (i.load ?? 0) }), {
    seconds: 0,
    meters: 0,
    load: 0,
  });

export const NO_ITEMS = { activities: [], planned: [] };
export const NO_TRAINING = { days: new Map(), fitness: new Map() };

// One week's row end: what was done once it has started, what was planned while it isn't over and has a plan, and
// fitness at its end, or today while it runs. `week` is its 7 days, Monday first.
export function weekSummary({ days, fitness }, week, today) {
  const lists = week.map((d) => days.get(d) ?? NO_ITEMS);
  const activities = lists.flatMap((l) => l.activities);
  const planned = [...activities.flatMap((a) => a.plan ?? []), ...lists.flatMap((l) => l.planned.filter((p) => p.kind !== 'note'))];
  const started = week[0] <= today;
  return {
    done: started ? total(activities) : null,
    planned: week[6] >= today && planned.length ? total(planned) : null,
    fitness: started ? fitnessOn(fitness, week[6] < today ? week[6] : today) : null,
  };
}
