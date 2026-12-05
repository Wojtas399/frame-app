#!/usr/bin/env node
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ZONE = 'Europe/Warsaw';
const wallClock = (date) =>
  Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', { timeZone: ZONE, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
      .formatToParts(date)
      .map((p) => [p.type, Number(p.value)]),
  );
const now = wallClock(new Date());
const day = (n) => new Date(Date.UTC(now.year, now.month - 1, now.day + n)).toISOString().slice(0, 10);

function zonedInstant(n, hhmm) {
  const guess = new Date(`${day(n)}T${hhmm}:00Z`);
  const w = wallClock(guess);
  return new Date(2 * guess - Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute)).toISOString();
}
const timed = (title, n, from, to, toDay = n, color) => ({ title, start: zonedInstant(n, from), end: zonedInstant(toDay, to), allDay: false, color });
const allDay = (title, n, days = 1, color) => ({ title, start: day(n), end: day(n + days), allDay: true, color });
const FAMILY = '#33b679';
const HOLIDAYS = '#8e24aa';
const hour = (h) => `${String(h).padStart(2, '0')}:00`;

const feeds = {
  'private.json': {
    events: [
      timed('<b>x</b> & dinner', 0, '19:00', '21:00'),
      timed('Gym', 0, '07:30', '08:15', 0, FAMILY),
      allDay("Mum's birthday", 1, 1, FAMILY),
      allDay('Ski trip', 2, 3, HOLIDAYS),
      timed('Night train', 3, '23:00', '01:30', 4),
      {
        ...timed('Dentist', 6, '10:00', '10:45'),
        location: 'ul. Floriańska 12, Kraków',
        description: `Bring the <b>X-ray</b> results.<br>Parking at the back gate.<ul><li>ID card</li><li>Insurance card</li></ul><img src=x onerror="window.__pwned = 1"><script>window.__pwned = 1</script>${'<p>More notes.</p>'.repeat(30)}`,
      },
      timed('Haircut', -5, '17:00', '17:45'),
      allDay('Book fair', -1, 3),
    ],
  },
  'business.json': {
    events: [
      timed('Standup', 0, '09:00', '09:15'),
      timed('Design review with the platform team', 0, '11:00', '12:00'),
      timed('Standup', 1, '09:00', '09:15'),
      allDay('Conference', 1, 2),
      ...Array.from({ length: 18 }, (_, i) => timed(`Interview ${i + 1}`, 4, hour(6 + i), hour(7 + i))),
      timed('Quarterly planning', 6, '13:00', '15:00'),
      allDay('Offsite', -12, 2),
      { ...timed('Budget review', 0, '14:00', '15:30'), location: 'Room 4.12' },
      timed('Vendor call', 0, '14:30', '15:00'),
    ],
  },
  'malformed.json': { events: [{ title: 5, start: 'soon' }] },
  'bad-color.json': { events: [{ ...allDay('Painted', 0), color: 'red;background:url(x)' }] },
};

// Intervals.icu API lists for the training page, served by `cdp.mjs fulfil` in place of the user's account.
// Dates are Intervals.icu local wall-clock strings. Event ids are numbers, activity ids strings.
const local = (n, hhmm = '00:00') => `${day(n)}T${hhmm}:00`;
let nextEvent = 100;
const event = (category, n, type, name, fields = {}) => ({ id: nextEvent++, category, type, name, start_date_local: local(n), ...fields });
const workout = (n, type, name, minutes, load, fields = {}) => event('WORKOUT', n, type, name, { moving_time: minutes * 60, icu_training_load: load, ...fields });
const activity = (id, n, hhmm, type, name, minutes, km, load, fields = {}) => ({
  id,
  start_date_local: local(n, hhmm),
  type,
  name,
  moving_time: minutes * 60,
  distance: km * 1000,
  icu_training_load: load,
  ...fields,
});

const tempoPlan = workout(-5, 'Run', 'Tempo 3x10', 60, 72, { distance: 12000, description: '15 min easy\n3x10 min at threshold, 3 min jog\n10 min easy' });
const gravelPlan = workout(-2, 'Ride', 'Long gravel Z2', 180, 150);
const morningPlan = workout(0, 'Ride', 'Endurance 90', 90, 60, { description: 'Steady Z2, cadence 85-95.' });
const events = [
  workout(-10, 'Run', 'Easy run', 45, 40),
  workout(-8, 'VirtualRide', 'Sweet spot 3x12', 75, 85),
  workout(-6, 'Run', 'Intervals 6x800', 55, 65, { description: '6x800 m at 5K pace, 400 m jog.' }),
  tempoPlan,
  gravelPlan,
  morningPlan,
  event('NOTE', 0, null, 'Carbs 8 g/kg today', { description: 'Big day tomorrow.' }),
  workout(1, 'Ride', 'Long ride Z2', 180, 150, { distance: 90000 }),
  event('NOTE', 2, null, 'Rest day', { description: 'Sleep 8 h or more.' }),
  workout(3, 'Run', 'Threshold 3x10', 60, 75, {
    description: '<b>Warm up</b> 15 min\n3x10 min at threshold\n<img src=x onerror="window.__pwned = 1">',
  }),
  workout(4, 'Swim', 'Technique 2k', 45, 35, { distance: 2000 }),
  workout(5, 'VirtualRide', 'VO2 5x4', 70, 90),
  workout(6, 'WeightTraining', 'Strength B', 45, 30),
  event('RACE_A', 8, 'Run', 'City 10K', { moving_time: 2700, distance: 10000, icu_training_load: 80, description: 'Start 10:00, bib pick-up the day before.' }),
  workout(9, 'Ride', 'Openers', 40, 30),
  workout(9, 'Run', 'Shakeout', 20, 12),
  workout(9, 'Swim', 'Easy swim', 30, 20),
  workout(9, 'WeightTraining', 'Mobility', 20, 5),
  event('NOTE', 9, null, 'Pack the bike'),
  workout(10, 'Ride', 'Recovery spin', 45, 25, { distance: 22000 }),
  event('RACE_C', 12, 'Ride', 'Club TT', { moving_time: 1500, icu_training_load: 40 }),
  workout(13, 'Run', 'Long run', 100, 95, { distance: 20000 }),
  event('SICK', -3, null, 'Cold'),
  event('RACE_B', -4, 'Run', 'Park run 5K', { moving_time: 1260, distance: 5000, icu_training_load: 35 }),
];
// Activities pair with their workout or race through paired_event_id, and the sweet spot ride through the event's
// paired_activity_id.
const sweetSpot = events[1];
const activities = [
  activity('i1001', -12, '07:30', 'Ride', 'Endurance ride', 120, 62.4, 95, { average_heartrate: 132, icu_intensity: 68 }),
  // A Strava activity as the API returns it: a stub with no type, name or numbers.
  { id: '1600000001', icu_athlete_id: 'i1', start_date_local: local(-11, '06:45'), source: 'STRAVA', _note: 'STRAVA activities are not available via the API' },
  activity('i1002', -10, '18:10', 'Run', 'Easy run', 46, 8.2, 41, { average_heartrate: 141, icu_intensity: 72, paired_event_id: events[0].id }),
  activity('i1003', -9, '19:00', 'WeightTraining', 'Strength A', 50, 0, 30),
  activity('i1004', -8, '06:30', 'VirtualRide', 'Zwift - Sweet spot 3x12', 76, 38.1, 88, { average_heartrate: 148, icu_intensity: 86 }),
  activity('i1005', -7, '12:00', 'Swim', 'Pool 2.5k', 55, 2.5, 40),
  activity('i1006', -5, '17:30', 'Run', 'Tempo run', 61, 12.4, 74, { average_heartrate: 158, icu_intensity: 91, paired_event_id: tempoPlan.id }),
  activity('i1007', -4, '08:00', 'Walk', 'Walk with the dog', 60, 5.1, 10),
  activity('i1008', -3, '09:00', 'Hike', 'Hike to the hut', 240, 14.2, 120, { average_heartrate: 118 }),
  activity('i1009', -2, '08:30', 'GravelRide', 'Gravel loop', 185, 86.7, 162, { average_heartrate: 135, icu_intensity: 74, paired_event_id: gravelPlan.id }),
  activity('i1010', -1, '10:00', 'NordicSki', 'Classic ski', 90, 18.3, 75, { average_heartrate: 145 }),
  activity('i1011', 0, '07:00', 'Ride', 'Morning ride', 92, 41.6, 63, {
    average_heartrate: 134,
    icu_intensity: 70,
    paired_event_id: morningPlan.id,
    description: 'Felt good. <script>window.__pwned = 1</script>',
  }),
  activity('i1012', 0, '18:00', 'WeightTraining', 'Core', 20, 0, 12),
  activity('i1013', -4, '09:00', 'Run', 'Parkrun', 21, 5.0, 38, { average_heartrate: 171, icu_intensity: 102, paired_event_id: events.at(-1).id }),
];
sweetSpot.paired_activity_id = 'i1004';
// Fitness climbs from 48 while fatigue swings, so the week ends land in different form zones.
const wellness = Array.from({ length: 15 }, (_, i) => {
  const n = i - 14;
  return { id: day(n), ctl: 48 + i * 0.5, atl: [52, 60, 66, 58, 47, 44, 50, 63, 72, 81, 70, 58, 62, 69, 66][i] };
});
Object.assign(feeds, {
  'intervals-events.json': events,
  'intervals-activities.json': activities,
  'intervals-wellness.json': wellness,
  'intervals-malformed.json': [{ id: 'x', start_date_local: 'soon' }],
});

for (const [file, feed] of Object.entries(feeds)) writeFileSync(join(HERE, file), JSON.stringify(feed, null, 2) + '\n');
console.log(`today in ${ZONE} is ${day(0)}; wrote ${Object.keys(feeds).join(', ')}`);
