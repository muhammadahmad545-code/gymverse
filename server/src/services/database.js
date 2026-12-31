/** Connects to MongoDB once, however many requests ask for it at the same time. */
const mongoose = require('mongoose');
const env = require('../config/env');

let connecting;

function connect() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  // Vercel may run several copies of the server, and a free database allows 500 connections in all.
  connecting ||= mongoose
    .connect(env.mongoUri, { serverSelectionTimeoutMS: 10000, ...(env.onVercel && { maxPoolSize: 5 }) })
    // A failed try must not be remembered, or the site would stay down until the next restart.
    .finally(() => {
      connecting = undefined;
    });
  return connecting;
}

module.exports = { connect };
