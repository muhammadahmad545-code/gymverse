/**
 * Request validation with express-validator. Each route lists its rules and ends with `validate`,
 * which answers 400 with every problem found, field by field. Rules several routes need live here too.
 */
const { body, validationResult, matchedData } = require('express-validator');
const { Image } = require('../models/misc');
const { badRequest, isId } = require('../utils/http');

const GENERIC = '\u0000generic';

function validate(req, res, next) {
  const result = validationResult(req);
  if (!result.isEmpty()) {
    // A field can fail several checks; show the route's friendly message rather than the library's
    // "Invalid value" (which comes from checks such as isString that have no message of their own).
    const errors = {};
    for (const e of result.array()) {
      const generic = e.msg === 'Invalid value';
      if (!errors[e.path] || (errors[e.path] === GENERIC && !generic)) errors[e.path] = generic ? GENERIC : e.msg;
    }
    for (const [field, msg] of Object.entries(errors)) {
      if (msg === GENERIC) errors[field] = req.body?.[field] === undefined && !field.includes('[') ? 'This field is required.' : 'This value is not valid.';
    }
    return next(badRequest('Please check the highlighted fields.', errors));
  }
  // Only the fields a route declared reach the handler: no surprise properties such as `role`.
  req.valid = matchedData(req, { locations: ['body'], includeOptionals: false });
  next();
}

/** An email address, tidied the same way everywhere so one person never ends up with two accounts. */
const emailField = () =>
  body('email')
    .isString()
    .withMessage('Enter a valid email address.')
    .isEmail()
    .withMessage('Enter a valid email address.')
    .isLength({ max: 120 })
    .withMessage('Use an email address under 120 characters.')
    .normalizeEmail({ gmail_remove_dots: false });

/**
 * Checks an uploaded image id: it must exist and belong to the person saving it (admins may use any
 * image). Stops broken pictures and borrowing someone else's photo.
 * Null means the picture was removed. Use it after a plain `.optional()`: with `values: 'null'` the null
 * never reaches the route, and the old picture stays.
 */
async function ownImage(value, { req }) {
  if (value === null) return true;
  if (!isId(value)) throw new Error('That image does not exist.');
  const image = await Image.findById(value).select('owner').lean();
  if (!image) throw new Error('That image does not exist. Please upload it again.');
  if (req.user?.role !== 'admin' && String(image.owner) !== String(req.user?._id)) throw new Error('Please upload your own image.');
  return true;
}

module.exports = { validate, emailField, ownImage };
