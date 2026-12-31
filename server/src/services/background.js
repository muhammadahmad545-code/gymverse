/**
 * Work that goes on after the visitor has their answer, such as sending a newsletter.
 * Vercel stops a server as soon as it has answered, unless it is told what it still has to wait for.
 */
const env = require('../config/env');

/** Tests wait for the work, so they can check its result. */
function inBackground(work, problem) {
  if (env.isTest) return work;
  const safe = work.catch((e) => console.error(`${problem}:`, e.message));
  if (env.onVercel) require('@vercel/functions').waitUntil(safe);
  return undefined;
}

module.exports = { inBackground };
