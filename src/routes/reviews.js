const express = require('express');
const { getDb } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../lib/errors');
const { parseObjectId } = require('../lib/validation');
const { PACKAGES_COLLECTION } = require('../lib/packages');
const { BOOKINGS_COLLECTION } = require('../lib/bookings');
const {
  REVIEWS_COLLECTION,
  validateReviewInput,
  toReview,
  toPublicReview,
} = require('../lib/reviews');

const router = express.Router();

router.post(
  '/',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const input = validateReviewInput(req.body);
    const db = await getDb();
    const booking = await db
      .collection(BOOKINGS_COLLECTION)
      .findOne({ _id: input.bookingId });

    if (!booking || booking.flagged === true) {
      throw new HttpError(404, 'Booking not found');
    }

    if (String(booking.customerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only review your own bookings');
    }

    if (booking.status !== 'completed') {
      throw new HttpError(409, 'Only completed bookings can be reviewed');
    }

    if (booking.paymentStatus !== 'paid') {
      throw new HttpError(409, 'Only paid bookings can be reviewed');
    }

    const collection = db.collection(REVIEWS_COLLECTION);
    const existing = await collection.findOne({ bookingId: booking._id });

    if (existing) {
      throw new HttpError(409, 'This booking has already been reviewed');
    }

    const now = new Date();
    const doc = {
      bookingId: booking._id,
      customerId: String(req.user.id),
      customerName: req.user.name ?? booking.customerName ?? '',
      customerImage: req.user.image ?? null,
      packageId: booking.packageId,
      packageName: booking.packageName ?? '',
      packageImage: booking.packageImage ?? null,
      rating: input.rating,
      comment: input.comment,
      createdAt: now,
      updatedAt: now,
    };

    try {
      const result = await collection.insertOne(doc);
      res.status(201).json({ review: toReview({ ...doc, _id: result.insertedId }) });
    } catch (error) {
      if (error && error.code === 11000) {
        throw new HttpError(409, 'This booking has already been reviewed');
      }

      throw error;
    }
  }),
);

router.get(
  '/featured',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const hiddenBookingIds = (
      await db
        .collection(BOOKINGS_COLLECTION)
        .find({ flagged: true }, { projection: { _id: 1 } })
        .toArray()
    ).map((booking) => booking._id);
    const filter = { rating: { $gte: 4 } };

    if (hiddenBookingIds.length > 0) {
      filter.bookingId = { $nin: hiddenBookingIds };
    }

    const docs = await db
      .collection(REVIEWS_COLLECTION)
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .limit(6)
      .toArray();

    const items = docs.map(toPublicReview);
    res.status(200).json({ items, reviews: items, total: items.length });
  }),
);

router.get(
  '/package/:packageId',
  asyncHandler(async (req, res) => {
    const packageId = parseObjectId(req.params.packageId, 'packageId');
    const db = await getDb();
    const packageDoc = await db
      .collection(PACKAGES_COLLECTION)
      .findOne({ _id: packageId, status: 'available' });

    if (!packageDoc) {
      throw new HttpError(404, 'Package not found');
    }

    const hiddenBookingIds = (
      await db
        .collection(BOOKINGS_COLLECTION)
        .find({ flagged: true }, { projection: { _id: 1 } })
        .toArray()
    ).map((booking) => booking._id);
    const filter = { packageId: { $in: [packageId, String(packageId)] } };

    if (hiddenBookingIds.length > 0) {
      filter.bookingId = { $nin: hiddenBookingIds };
    }

    const docs = await db
      .collection(REVIEWS_COLLECTION)
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .toArray();

    const items = docs.map(toPublicReview);
    const averageRating =
      docs.length > 0
        ? Math.round(
            (docs.reduce((sum, doc) => sum + Number(doc.rating || 0), 0) /
              docs.length) *
              100,
          ) / 100
        : 0;

    res.status(200).json({
      items,
      reviews: items,
      total: items.length,
      reviewCount: items.length,
      averageRating,
      avgRating: averageRating,
    });
  }),
);

router.get(
  '/booking/:bookingId',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const bookingId = parseObjectId(req.params.bookingId, 'bookingId');
    const db = await getDb();
    const booking = await db
      .collection(BOOKINGS_COLLECTION)
      .findOne({ _id: bookingId });

    if (!booking || booking.flagged === true) {
      throw new HttpError(404, 'Booking not found');
    }

    if (String(booking.customerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only view reviews for your own bookings');
    }

    if (booking.status !== 'completed') {
      throw new HttpError(409, 'Only completed bookings can be reviewed');
    }

    if (booking.paymentStatus !== 'paid') {
      throw new HttpError(409, 'Only paid bookings can be reviewed');
    }

    const review = await db
      .collection(REVIEWS_COLLECTION)
      .findOne({ bookingId: booking._id });

    res.status(200).json({ review: review ? toReview(review) : null });
  }),
);

module.exports = router;
