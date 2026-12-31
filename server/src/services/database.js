/** Connects to MongoDB once, however many requests ask for it at the same time. */
const mongoose = require('mongoose');
const env = require('../config/env');

let connecting;

function connect() {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  // Vercel may run several copies of the server, and a free database allows 500 connections in all.
  // It also starts them while a visitor waits, so there the indexes are looked after once a day instead.
  const forVercel = env.onVercel && { maxPoolSize: 5, autoIndex: false, autoCreate: false };
  connecting ||= mongoose
    .connect(env.mongoUri, { serverSelectionTimeoutMS: 10000, ...forVercel })
    // A failed try must not be remembered, or the site would stay down until the next restart.
    .finally(() => {
      connecting = undefined;
    });
  return connecting;
}

/** Adds the indexes that are missing, for example after a new version. */
const addIndexes = () => Promise.all(Object.values(mongoose.models).map((model) => model.createIndexes()));

module.exports = { connect, addIndexes };
