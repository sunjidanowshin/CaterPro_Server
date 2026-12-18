const { ObjectId } = require('mongodb');
const { HttpError } = require('./errors');
const { CATEGORIES_COLLECTION } = require('./categories');
const { getReviewStatsByPackageIds } = require('./reviews');
const {
  isPlainObject,
  requireObjectBody,
  requiredString,
  optionalString,
  requiredNumber,
  requiredInteger,
  requiredEnum,
  requiredUrl,
  requiredBoolean,
  parsePagination,
  parseQueryNumber,
  escapeRegex,
} = require('./validation');

const PACKAGES_COLLECTION = 'packages';
const PACKAGE_STATUSES = ['available', 'hidden'];
const PACKAGE_SORTS = ['price_asc', 'price_desc', 'newest'];

function validateMenuItems(value) {
  if (!Array.isArray(value)) {
    throw new HttpError(400, 'menuItems must be an array');
  }

  if (value.length > 100) {
    throw new HttpError(400, 'menuItems must contain at most 100 items');
  }

  return value.map((item, index) => {
    const field = `menuItems[${index}]`;

    if (!isPlainObject(item)) {
      throw new HttpError(400, `${field} must be an object`);
    }

    return {
      name: requiredString(item.name, `${field}.name`, { max: 120 }),
      description:
        optionalString(item.description, `${field}.description`, { max: 500 }) ?? '',
      foodCategory: requiredString(item.foodCategory, `${field}.foodCategory`, {
        max: 80,
      }),
      image:
        item.image === undefined || item.image === null || item.image === ''
          ? null
          : requiredUrl(item.image, `${field}.image`),
    };
  });
}

function validatePackageInput(body, { partial = false, allowFeatured = false } = {}) {
  requireObjectBody(body);
  const data = {};

  if (!partial || body.name !== undefined) {
    data.name = requiredString(body.name, 'name', { min: 2, max: 120 });
  }

  if (!partial || body.description !== undefined) {
    data.description = requiredString(body.description, 'description', {
      min: 2,
      max: 2000,
    });
  }

  if (!partial || body.category !== undefined) {
    data.category = requiredString(body.category, 'category', {
      min: 2,
      max: 80,
    });
  }

  if (!partial || body.image !== undefined) {
    data.image = requiredUrl(body.image, 'image');
  }

  if (!partial || body.pricePerPerson !== undefined) {
    data.pricePerPerson = requiredNumber(body.pricePerPerson, 'pricePerPerson', {
      min: 0.01,
      max: 10000000,
    });
  }

  if (!partial || body.minGuests !== undefined) {
    data.minGuests = requiredInteger(body.minGuests, 'minGuests', {
      min: 1,
      max: 100000,
    });
  }

  if (!partial || body.menuItems !== undefined) {
    data.menuItems = validateMenuItems(body.menuItems);
  }

  if (!partial || body.additionalInfo !== undefined) {
    data.additionalInfo =
      optionalString(body.additionalInfo, 'additionalInfo', { max: 2000 }) ?? '';
  }

  if (!partial || body.status !== undefined) {
    data.status =
      body.status === undefined
        ? 'available'
        : requiredEnum(body.status, 'status', PACKAGE_STATUSES);
  }

  if (allowFeatured && body.featured !== undefined) {
    data.featured = requiredBoolean(body.featured, 'featured');
  }

  return data;
}

function toPackage(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
    managerId:
      rest.managerId != null ? String(rest.managerId) : rest.managerId ?? null,
  };
}

async function addPackageReviewStats(db, docs) {
  if (!Array.isArray(docs) || docs.length === 0) {
    return [];
  }

  const stats = await getReviewStatsByPackageIds(
    db,
    docs.map((doc) => doc._id ?? doc.id),
  );

  return docs.map((doc) => {
    const key = String(doc._id ?? doc.id);
    const reviewStats = stats.get(key);

    return {
      ...toPackage(doc),
      avgRating: reviewStats ? reviewStats.avgRating : 0,
      reviewCount: reviewStats ? reviewStats.reviewCount : 0,
    };
  });
}

async function resolveCategoryName(db, value, field = 'category') {
  const text = requiredString(value, field, { min: 2, max: 80 });
  const collection = db.collection(CATEGORIES_COLLECTION);

  if (/^[a-f\d]{24}$/i.test(text)) {
    const category = await collection.findOne({ _id: new ObjectId(text) });

    if (!category) {
      throw new HttpError(400, `${field} does not exist`);
    }

    return category.name;
  }

  const category = await collection.findOne({
    name: { $regex: `^${escapeRegex(text)}$`, $options: 'i' },
  });

  if (!category) {
    throw new HttpError(400, `${field} does not exist`);
  }

  return category.name;
}

function parsePackageSort(value) {
  if (value === undefined || value === '') {
    return { createdAt: -1, _id: -1 };
  }

  const sort = requiredEnum(value, 'sort', PACKAGE_SORTS);

  if (sort === 'price_asc') {
    return { pricePerPerson: 1, _id: 1 };
  }

  if (sort === 'price_desc') {
    return { pricePerPerson: -1, _id: -1 };
  }

  return { createdAt: -1, _id: -1 };
}

async function buildPackageFilter(db, query, { publicOnly = false } = {}) {
  const filter = {};

  if (publicOnly) {
    filter.status = 'available';
  } else if (query.status !== undefined && query.status !== '') {
    filter.status = requiredEnum(query.status, 'status', PACKAGE_STATUSES);
  }

  if (query.search !== undefined && String(query.search).trim() !== '') {
    const search = requiredString(query.search, 'search', { max: 120 });
    filter.name = { $regex: escapeRegex(search), $options: 'i' };
  }

  if (query.category !== undefined && String(query.category).trim() !== '') {
    filter.category = await resolveCategoryName(db, query.category);
  }

  const minPrice = parseQueryNumber(query.minPrice, 'minPrice');
  const maxPrice = parseQueryNumber(query.maxPrice, 'maxPrice');

  if (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) {
    throw new HttpError(400, 'minPrice must be less than or equal to maxPrice');
  }

  if (minPrice !== undefined || maxPrice !== undefined) {
    filter.pricePerPerson = {};

    if (minPrice !== undefined) {
      filter.pricePerPerson.$gte = minPrice;
    }

    if (maxPrice !== undefined) {
      filter.pricePerPerson.$lte = maxPrice;
    }
  }

  if (!publicOnly && query.managerId !== undefined && query.managerId !== '') {
    filter.managerId = requiredString(query.managerId, 'managerId', { max: 100 });
  }

  if (!publicOnly && query.featured !== undefined && query.featured !== '') {
    if (query.featured === 'true' || query.featured === true) {
      filter.featured = true;
    } else if (query.featured === 'false' || query.featured === false) {
      filter.featured = false;
    } else {
      throw new HttpError(400, 'featured must be true or false');
    }
  }

  return filter;
}

async function listPackages(
  db,
  query,
  { publicOnly = false, defaultLimit = publicOnly ? 9 : 20 } = {},
) {
  const { page, limit } = parsePagination(query, { defaultLimit, maxLimit: 100 });
  const filter = await buildPackageFilter(db, query, { publicOnly });
  const sort = parsePackageSort(query.sort);
  const collection = db.collection(PACKAGES_COLLECTION);

  const [total, docs] = await Promise.all([
    collection.countDocuments(filter),
    collection
      .find(filter)
      .sort(sort)
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
  ]);

  return {
    items: await addPackageReviewStats(db, docs),
    total,
    page,
    pages: Math.ceil(total / limit),
  };
}

module.exports = {
  PACKAGES_COLLECTION,
  PACKAGE_STATUSES,
  PACKAGE_SORTS,
  validateMenuItems,
  validatePackageInput,
  toPackage,
  addPackageReviewStats,
  resolveCategoryName,
  parsePackageSort,
  buildPackageFilter,
  listPackages,
};
