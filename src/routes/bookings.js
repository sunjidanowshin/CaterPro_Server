const express = require('express');
const { getDb } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../lib/errors');
const { parseObjectId } = require('../lib/validation');
const { PACKAGES_COLLECTION } = require('../lib/packages');
const {
  BOOKINGS_COLLECTION,
  STATUS_TRANSITIONS,
  validateBookingInput,
  validateProgressInput,
  calculateTotalAmount,
  toBooking,
  buildBookingFilter,
  listBookings,
} = require('../lib/bookings');

const router = express.Router();

const PROGRESS_TIMESTAMP_FIELDS = {
  preparation: 'preparationAt',
  in_progress: 'inProgressAt',
  completed: 'completedAt',
};

router.post(
  '/',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const input = validateBookingInput(req.body);
    const db = await getDb();
    const packageDoc = await db
      .collection(PACKAGES_COLLECTION)
      .findOne({ _id: input.packageId, status: 'available' });

    if (!packageDoc) {
      throw new HttpError(404, 'Package not found or unavailable');
    }

    if (input.guests < packageDoc.minGuests) {
      throw new HttpError(
        400,
        `guests must be at least ${packageDoc.minGuests} for this package`,
      );
    }

    const now = new Date();
    const doc = {
      customerId: String(req.user.id),
      customerName: req.user.name ?? '',
      customerEmail: req.user.email ?? '',
      packageId: packageDoc._id,
      packageName: packageDoc.name,
      packageImage: packageDoc.image ?? null,
      packageCategory: packageDoc.category ?? null,
      packageDescription: packageDoc.description ?? '',
      packagePricePerPerson: packageDoc.pricePerPerson,
      packageMinGuests: packageDoc.minGuests ?? null,
      packageMenuItems: Array.isArray(packageDoc.menuItems)
        ? packageDoc.menuItems
        : [],
      managerId: String(packageDoc.managerId),
      managerName: packageDoc.managerName ?? '',
      businessName: packageDoc.businessName ?? '',
      eventType: input.eventType,
      eventDate: input.eventDate,
      location: input.location,
      guests: input.guests,
      instructions: input.instructions,
      totalAmount: calculateTotalAmount(packageDoc.pricePerPerson, input.guests),
      status: 'pending',
      paymentStatus: 'pending',
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection(BOOKINGS_COLLECTION).insertOne(doc);
    res.status(201).json({ booking: toBooking({ ...doc, _id: result.insertedId }) });
  }),
);

router.get(
  '/my',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const filter = buildBookingFilter({ ...req.query, managerId: undefined });
    filter.customerId = String(req.user.id);
    const result = await listBookings(db, filter, req.query);
    res.status(200).json(result);
  }),
);

router.get(
  '/:id',
  verifyToken,
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const booking = await db.collection(BOOKINGS_COLLECTION).findOne({ _id: id });

    if (!booking) {
      throw new HttpError(404, 'Booking not found');
    }

    const role = req.user.role;
    const userId = String(req.user.id);
    const isOwner =
      (role === 'customer' && String(booking.customerId) === userId) ||
      (role === 'manager' && String(booking.managerId) === userId);
    const canView = role === 'admin' || isOwner;

    if (!canView) {
      throw new HttpError(403, 'You do not have access to this booking');
    }

    res.status(200).json({ booking: toBooking(booking) });
  }),
);

router.patch(
  '/:id/cancel',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(BOOKINGS_COLLECTION);
    const booking = await collection.findOne({ _id: id });

    if (!booking) {
      throw new HttpError(404, 'Booking not found');
    }

    if (String(booking.customerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only cancel your own bookings');
    }

    if (booking.status !== 'pending') {
      throw new HttpError(409, 'Only pending bookings can be cancelled');
    }

    const now = new Date();
    await collection.updateOne(
      { _id: id },
      { $set: { status: 'cancelled', cancelledAt: now, updatedAt: now } },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ booking: toBooking(updated) });
  }),
);

router.patch(
  '/:id/accept',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(BOOKINGS_COLLECTION);
    const booking = await collection.findOne({ _id: id });

    if (!booking) {
      throw new HttpError(404, 'Booking not found');
    }

    if (String(booking.managerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only manage your own bookings');
    }

    if (booking.status !== 'pending') {
      throw new HttpError(409, 'Only pending bookings can be accepted');
    }

    const now = new Date();
    await collection.updateOne(
      { _id: id },
      { $set: { status: 'confirmed', acceptedAt: now, updatedAt: now } },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ booking: toBooking(updated) });
  }),
);

router.patch(
  '/:id/reject',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(BOOKINGS_COLLECTION);
    const booking = await collection.findOne({ _id: id });

    if (!booking) {
      throw new HttpError(404, 'Booking not found');
    }

    if (String(booking.managerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only manage your own bookings');
    }

    if (booking.status !== 'pending') {
      throw new HttpError(409, 'Only pending bookings can be rejected');
    }

    const now = new Date();
    await collection.updateOne(
      { _id: id },
      { $set: { status: 'rejected', rejectedAt: now, updatedAt: now } },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ booking: toBooking(updated) });
  }),
);

router.patch(
  '/:id/status',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const status = validateProgressInput(req.body);
    const db = await getDb();
    const collection = db.collection(BOOKINGS_COLLECTION);
    const booking = await collection.findOne({ _id: id });

    if (!booking) {
      throw new HttpError(404, 'Booking not found');
    }

    if (String(booking.managerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only update your own bookings');
    }

    const expectedNext = STATUS_TRANSITIONS[booking.status];

    if (expectedNext !== status) {
      if (booking.status === 'pending') {
        throw new HttpError(409, 'Accept the booking before updating its progress');
      }

      throw new HttpError(
        409,
        `Invalid status transition from ${booking.status} to ${status}`,
      );
    }

    const now = new Date();
    const timestampField = PROGRESS_TIMESTAMP_FIELDS[status];
    await collection.updateOne(
      { _id: id },
      { $set: { status, [timestampField]: now, updatedAt: now } },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ booking: toBooking(updated) });
  }),
);

module.exports = router;
