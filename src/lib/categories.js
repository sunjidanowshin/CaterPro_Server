const {
  escapeRegex,
  requireObjectBody,
  requiredString,
  requiredUrl,
} = require('./validation');

const CATEGORIES_COLLECTION = 'categories';

function validateCategoryInput(body, { partial = false } = {}) {
  requireObjectBody(body);
  const data = {};

  if (!partial || body.name !== undefined) {
    data.name = requiredString(body.name, 'name', { min: 2, max: 80 });
  }

  if (!partial || body.description !== undefined) {
    data.description = requiredString(body.description, 'description', {
      min: 2,
      max: 500,
    });
  }

  if (!partial || body.image !== undefined) {
    data.image = requiredUrl(body.image, 'image');
  }

  return data;
}

async function findCategoryByName(db, name, excludeId) {
  const filter = {
    name: { $regex: `^${escapeRegex(name)}$`, $options: 'i' },
  };

  if (excludeId) {
    filter._id = { $ne: excludeId };
  }

  return db.collection(CATEGORIES_COLLECTION).findOne(filter);
}

function toCategory(doc) {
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
  CATEGORIES_COLLECTION,
  validateCategoryInput,
  findCategoryByName,
  toCategory,
};
