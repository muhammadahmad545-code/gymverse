/**
 * The API on Vercel. Vercel calls this for every address that starts with /api and serves the
 * website's files itself (see vercel.json). On your own computer, server/src/server.js is used instead.
 */
const app = require('../server/src/app');
const { connect } = require('../server/src/services/database');

module.exports = async (req, res) => {
  try {
    await connect();
  } catch (err) {
    console.error('The database did not answer:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ success: false, message: 'The website cannot reach its database right now. Please try again in a minute.' }));
    return;
  }
  app(req, res);
};
