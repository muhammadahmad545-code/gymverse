/**
 * Dates as the gym's own calendar has them. Servers usually run on UTC, so a day or a month there
 * starts at a different moment than it does at the gym.
 */

/** How far ahead of UTC a time zone's clock is at a given moment, in milliseconds. */
function zoneOffset(at, timeZone) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }).formatToParts(new Date(at));
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return Date.UTC(get('year'), get('month') - 1, get('day'), get('hour'), get('minute'), get('second')) - Math.floor(at / 1000) * 1000;
}

/** The moment a clock in `timeZone` shows `wall`, which is written as if it were UTC. Works across clock changes. */
function atClock(wall, timeZone) {
  return new Date(wall - zoneOffset(wall - zoneOffset(wall, timeZone), timeZone));
}

/** The last moment of a calendar day ("2026-03-31") in a time zone. */
const endOfDay = (day, timeZone) => atClock(Date.parse(`${day}T23:59:59.999Z`), timeZone);

/** The first moment of this month in a time zone, or of the month `back` months ago. */
function startOfMonth(timeZone, back = 0, now = Date.now()) {
  const local = new Date(now + zoneOffset(now, timeZone));
  return atClock(Date.UTC(local.getUTCFullYear(), local.getUTCMonth() - back, 1), timeZone);
}

module.exports = { endOfDay, startOfMonth };
