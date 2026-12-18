const { ObjectId } = require('mongodb');
const {
  requireObjectBody,
  parseObjectId,
  requiredInteger,
  requiredString,
} = require('./validation');

const REVIEWS_COLLECTION = 'reviews';

function validateReviewInput(body) {
  requireObjectBody(body);

  return {
    bookingId: parseObjectId(body.bookingId, 'bookingId'),
    rating: requiredInteger(body.rating, 'rating', { min: 1, max: 5 }),
    comment: requiredString(body.comment, 'comment', { min: 5, max: 300 }),
  };
}

function toReview(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
    bookingId: rest.bookingId != null ? String(rest.bookingId) : null,
    customerId: rest.customerId != null ? String(rest.customerId) : null,
    packageId: rest.packageId != null ? String(rest.packageId) : null,
  };
}

function toPublicReview(doc) {
  if (!doc) {
    return null;
  }

  const { bookingId, customerId, ...publicReview } = toReview(doc);
  return publicReview;
}

async function getReviewStatsByPackageIds(db, packageIds) {
  const result = new Map();
  const values = [];
  const seen = new Set();

  function addValue(value) {
    if (value === undefined || value === null || value === '') {
      return;
    }

    const key = `${value instanceof ObjectId ? 'o' : 's'}:${String(value)}`;

    if (!seen.has(key)) {
      seen.add(key);
      values.push(value);
    }
  }

  for (const rawId of packageIds || []) {
    if (rawId instanceof ObjectId) {
      addValue(rawId);
      addValue(String(rawId));
    } else {
      const text = String(rawId);
      addValue(text);

      if (/^[a-f\d]{24}$/i.test(text)) {
        addValue(new ObjectId(text));
      }
    }
  }

  if (values.length === 0) {
    return result;
  }

  const rows = await db
    .collection(REVIEWS_COLLECTION)
    .aggregate([
      { $match: { packageId: { $in: values } } },
      {
        $group: {
          _id: '$packageId',
          avgRating: { $avg: '$rating' },
          reviewCount: { $sum: 1 },
        },
      },
    ])
    .toArray();

  const totals = new Map();

  for (const row of rows) {
    const key = String(row._id);
    const current = totals.get(key) || { sum: 0, count: 0 };
    current.sum += Number(row.avgRating || 0) * Number(row.reviewCount || 0);
    current.count += Number(row.reviewCount || 0);
    totals.set(key, current);
  }

  for (const [key, current] of totals) {
    result.set(key, {
      avgRating:
        current.count > 0
          ? Math.round((current.sum / current.count) * 100) / 100
          : 0,
      reviewCount: current.count,
    });
  }

  return result;
}

module.exports = {
  REVIEWS_COLLECTION,
  validateReviewInput,
  toReview,
  toPublicReview,
  getReviewStatsByPackageIds,
};
