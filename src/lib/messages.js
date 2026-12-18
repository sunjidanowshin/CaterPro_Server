const {
  requireObjectBody,
  requiredString,
  requiredEmail,
} = require('./validation');

const MESSAGES_COLLECTION = 'messages';
const NEWSLETTER_COLLECTION = 'newsletter';

function validateContactInput(body) {
  requireObjectBody(body);

  return {
    name: requiredString(body.name, 'name', { min: 2, max: 120 }),
    email: requiredEmail(body.email, 'email'),
    message: requiredString(body.message, 'message', { max: 2000 }),
  };
}

function validateNewsletterInput(body) {
  requireObjectBody(body);

  return {
    email: requiredEmail(body.email, 'email'),
  };
}

function toMessage(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
  };
}

function toSubscriber(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
  };
}

module.exports = {
  MESSAGES_COLLECTION,
  NEWSLETTER_COLLECTION,
  validateContactInput,
  validateNewsletterInput,
  toMessage,
  toSubscriber,
};
