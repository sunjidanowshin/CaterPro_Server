const { ObjectId } = require('mongodb');
const { HttpError } = require('./errors');

function isPlainObject(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    !(value instanceof Date) &&
    !(value instanceof ObjectId)
  );
}

function requireObjectBody(body) {
  if (!isPlainObject(body)) {
    throw new HttpError(400, 'Request body must be a JSON object');
  }

  return body;
}

function requiredString(value, field, { min = 1, max = 500 } = {}) {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} is required`);
  }

  const text = value.trim();

  if (text.length < min) {
    throw new HttpError(
      400,
      min === 1 ? `${field} is required` : `${field} must be at least ${min} characters`,
    );
  }

  if (text.length > max) {
    throw new HttpError(400, `${field} must be at most ${max} characters`);
  }

  return text;
}

function optionalString(value, field, { max = 500 } = {}) {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} must be a string`);
  }

  const text = value.trim();

  if (text.length > max) {
    throw new HttpError(400, `${field} must be at most ${max} characters`);
  }

  return text;
}

function requiredNumber(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new HttpError(400, `${field} must be a number`);
  }

  if (value < min) {
    throw new HttpError(400, `${field} must be at least ${min}`);
  }

  if (value > max) {
    throw new HttpError(400, `${field} must be at most ${max}`);
  }

  return value;
}

function requiredInteger(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER } = {}) {
  const number = requiredNumber(value, field, { min, max });

  if (!Number.isInteger(number)) {
    throw new HttpError(400, `${field} must be an integer`);
  }

  return number;
}

function requiredBoolean(value, field) {
  if (typeof value !== 'boolean') {
    throw new HttpError(400, `${field} must be a boolean`);
  }

  return value;
}

function optionalBoolean(value, field) {
  if (value === undefined) {
    return undefined;
  }

  return requiredBoolean(value, field);
}

function requiredEnum(value, field, allowed) {
  if (typeof value !== 'string' || !allowed.includes(value)) {
    throw new HttpError(400, `${field} must be one of: ${allowed.join(', ')}`);
  }

  return value;
}

function requiredUrl(value, field) {
  const text = requiredString(value, field, { max: 2048 });
  let url;

  try {
    url = new URL(text);
  } catch {
    throw new HttpError(400, `${field} must be a valid URL`);
  }

  if (url.protocol !== 'http:' && url.protocol !== 'https:') {
    throw new HttpError(400, `${field} must use http or https`);
  }

  return text;
}

function nullableUrl(value, field) {
  if (value === null || value === '') {
    return null;
  }

  return requiredUrl(value, field);
}

function requiredPhone(value, field = 'phone') {
  if (typeof value !== 'string') {
    throw new HttpError(400, `${field} is required`);
  }

  const text = value.trim();

  if (!/^\+?[0-9()\-\s]{6,25}$/.test(text)) {
    throw new HttpError(400, `${field} must be a valid phone number`);
  }

  return text;
}

function nullablePhone(value, field = 'phone') {
  if (value === null || value === '') {
    return null;
  }

  return requiredPhone(value, field);
}

function requiredEmail(value, field = 'email') {
  const text = requiredString(value, field, { max: 254 });

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
    throw new HttpError(400, `${field} must be a valid email address`);
  }

  return text;
}

function parseObjectId(value, field = 'id') {
  if (typeof value !== 'string' || !/^[a-f\d]{24}$/i.test(value)) {
    throw new HttpError(400, `${field} must be a valid id`);
  }

  return new ObjectId(value);
}

function parseDate(value, field = 'date') {
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw new HttpError(400, `${field} must be a valid date`);
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `${field} must be a valid date`);
  }

  return date;
}

function parseFutureDate(value, field = 'eventDate') {
  const date = parseDate(value, field);

  if (date.getTime() <= Date.now()) {
    throw new HttpError(400, `${field} must be in the future`);
  }

  return date;
}

function parsePositiveInteger(value, field, fallback) {
  if (value === undefined || value === '') {
    return fallback;
  }

  const number = Number(value);

  if (!Number.isInteger(number) || number < 1) {
    throw new HttpError(400, `${field} must be a positive integer`);
  }

  return number;
}

function parsePagination(query, { defaultLimit = 9, maxLimit = 100 } = {}) {
  const page = parsePositiveInteger(query.page, 'page', 1);
  const limit = parsePositiveInteger(query.limit, 'limit', defaultLimit);

  if (limit > maxLimit) {
    throw new HttpError(400, `limit must be at most ${maxLimit}`);
  }

  return { page, limit };
}

function parseQueryNumber(value, field) {
  if (value === undefined || value === '') {
    return undefined;
  }

  const number = Number(value);

  if (!Number.isFinite(number) || number < 0) {
    throw new HttpError(400, `${field} must be a non-negative number`);
  }

  return number;
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

module.exports = {
  isPlainObject,
  requireObjectBody,
  requiredString,
  optionalString,
  requiredNumber,
  requiredInteger,
  requiredBoolean,
  optionalBoolean,
  requiredEnum,
  requiredUrl,
  nullableUrl,
  requiredPhone,
  nullablePhone,
  requiredEmail,
  parseObjectId,
  parseDate,
  parseFutureDate,
  parsePagination,
  parseQueryNumber,
  escapeRegex,
};
