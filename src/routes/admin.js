const express = require('express');
const { getDb } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../lib/errors');
const {
  requireObjectBody,
  requiredEnum,
  requiredBoolean,
  requiredEmail,
  parseObjectId,
  parsePagination,
  escapeRegex,
} = require('../lib/validation');
const {
  USERS_COLLECTION,
  getUserById,
  getUserByEmail,
  toAdminUser,
} = require('../lib/users');
const {
  CATEGORIES_COLLECTION,
  validateCategoryInput,
  findCategoryByName,
  toCategory,
} = require('../lib/categories');
const {
  PACKAGES_COLLECTION,
  validatePackageInput,
  toPackage,
  addPackageReviewStats,
  resolveCategoryName,
  listPackages,
} = require('../lib/packages');
const {
  BOOKINGS_COLLECTION,
  buildBookingFilter,
  listBookings,
  toBooking,
} = require('../lib/bookings');
const {
  REPORTS_COLLECTION,
  REPORT_STATUSES,
  validateReportUpdate,
  toReport,
} = require('../lib/reports');
const {
  PARTNER_REQUESTS_COLLECTION,
  PARTNER_REQUEST_STATUSES,
  toPartnerRequest,
} = require('../lib/partnerRequests');
const { MESSAGES_COLLECTION, toMessage } = require('../lib/messages');
const {
  TRANSACTIONS_COLLECTION,
  parseTransactionStatusFilter,
  toTransaction,
  getStripe,
  getPaymentIntentId,
  toStripeHttpError,
  listTransactions,
} = require('../lib/payments');

const router = express.Router();

const USER_ROLES = ['admin', 'manager', 'customer'];

function normalizeRole(user) {
  return typeof user?.role === 'string' ? user.role.trim().toLowerCase() : '';
}

router.use(verifyToken, requireRole('admin'));

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });
    const filter = {};

    if (req.query.search !== undefined && String(req.query.search).trim() !== '') {
      const search = String(req.query.search).trim();

      if (search.length > 120) {
        throw new HttpError(400, 'search must be at most 120 characters');
      }

      const regex = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: regex }, { email: regex }];
    }

    if (req.query.role !== undefined && req.query.role !== '') {
      const role = requiredEnum(
        String(req.query.role).toLowerCase(),
        'role',
        USER_ROLES,
      );
      filter.role = { $regex: `^${role}$`, $options: 'i' };
    }

    const db = await getDb();
    const collection = db.collection(USERS_COLLECTION);
    const [total, docs] = await Promise.all([
      collection.countDocuments(filter),
      collection
        .find(filter)
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    res.status(200).json({
      items: docs.map(toAdminUser),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  }),
);

router.patch(
  '/users/:id/role',
  asyncHandler(async (req, res) => {
    const body = requireObjectBody(req.body);
    const role = requiredEnum(body.role, 'role', USER_ROLES);
    parseObjectId(req.params.id, 'id');
    const target = await getUserById(req.params.id);

    if (!target) {
      throw new HttpError(404, 'User not found');
    }

    const targetId = String(target._id ?? target.id);

    if (targetId === String(req.user.id) && role !== 'admin') {
      throw new HttpError(400, 'You cannot change your own admin role');
    }

    const db = await getDb();
    const targetFilter = target._id != null ? { _id: target._id } : { id: target.id };
    await db.collection(USERS_COLLECTION).updateOne(targetFilter, {
      $set: { role, updatedAt: new Date() },
    });

    const updated = await getUserById(targetId);
    res.status(200).json({ user: toAdminUser(updated) });
  }),
);

router.patch(
  '/users/:id/active',
  asyncHandler(async (req, res) => {
    const body = requireObjectBody(req.body);
    const active = requiredBoolean(body.active, 'active');
    parseObjectId(req.params.id, 'id');
    const target = await getUserById(req.params.id);

    if (!target) {
      throw new HttpError(404, 'User not found');
    }

    const targetId = String(target._id ?? target.id);

    if (targetId === String(req.user.id) && !active) {
      throw new HttpError(400, 'You cannot deactivate your own account');
    }

    const db = await getDb();
    const targetFilter = target._id != null ? { _id: target._id } : { id: target.id };
    await db.collection(USERS_COLLECTION).updateOne(targetFilter, {
      $set: { active, banned: !active, updatedAt: new Date() },
    });

    const updated = await getUserById(targetId);
    res.status(200).json({ user: toAdminUser(updated) });
  }),
);

router.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const data = validateCategoryInput(req.body);
    const db = await getDb();
    const existing = await findCategoryByName(db, data.name);

    if (existing) {
      throw new HttpError(409, 'Category already exists');
    }

    const now = new Date();
    const doc = { ...data, createdAt: now, updatedAt: now };
    const result = await db.collection(CATEGORIES_COLLECTION).insertOne(doc);

    res.status(201).json({
      category: toCategory({ ...doc, _id: result.insertedId }),
    });
  }),
);

router.put(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const data = validateCategoryInput(req.body);
    const db = await getDb();
    const collection = db.collection(CATEGORIES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Category not found');
    }

    const duplicate = await findCategoryByName(db, data.name, id);

    if (duplicate) {
      throw new HttpError(409, 'Category already exists');
    }

    await collection.updateOne(
      { _id: id },
      { $set: { ...data, updatedAt: new Date() } },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ category: toCategory(updated) });
  }),
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(CATEGORIES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Category not found');
    }

    const packageCount = await db.collection(PACKAGES_COLLECTION).countDocuments({
      category: { $regex: `^${escapeRegex(existing.name)}$`, $options: 'i' },
    });

    if (packageCount > 0) {
      throw new HttpError(
        409,
        `Category is used by ${packageCount} package(s) and cannot be deleted`,
      );
    }

    await collection.deleteOne({ _id: id });
    res.status(200).json({ message: 'Category deleted' });
  }),
);

router.get(
  '/packages',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const result = await listPackages(db, req.query, {
      publicOnly: false,
      defaultLimit: 20,
    });
    res.status(200).json(result);
  }),
);

router.patch(
  '/packages/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const data = validatePackageInput(req.body, {
      partial: true,
      allowFeatured: true,
    });

    if (Object.keys(data).length === 0) {
      throw new HttpError(400, 'At least one package field is required');
    }

    const db = await getDb();
    const collection = db.collection(PACKAGES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Package not found');
    }

    if (data.category !== undefined) {
      data.category = await resolveCategoryName(db, data.category);
    }

    await collection.updateOne(
      { _id: id },
      { $set: { ...data, updatedAt: new Date() } },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ package: toPackage(updated) });
  }),
);

router.delete(
  '/packages/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(PACKAGES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Package not found');
    }

    const bookingCount = await db
      .collection(BOOKINGS_COLLECTION)
      .countDocuments({ packageId: id });

    if (bookingCount > 0) {
      await collection.updateOne(
        { _id: id },
        { $set: { status: 'hidden', updatedAt: new Date() } },
      );
      const updated = await collection.findOne({ _id: id });

      return res.status(200).json({
        message: 'Package has bookings, so it was hidden instead of deleted',
        hidden: true,
        package: toPackage(updated),
      });
    }

    await collection.deleteOne({ _id: id });
    return res.status(200).json({ message: 'Package deleted', hidden: false });
  }),
);

router.get(
  '/bookings',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const filter = buildBookingFilter(req.query);
    const result = await listBookings(db, filter, req.query);
    res.status(200).json(result);
  }),
);

router.patch(
  '/bookings/:id/flag',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const body = requireObjectBody(req.body);
    const flagged = requiredBoolean(body.flagged, 'flagged');
    const db = await getDb();
    const collection = db.collection(BOOKINGS_COLLECTION);
    const booking = await collection.findOne({ _id: id });

    if (!booking) {
      throw new HttpError(404, 'Booking not found');
    }

    const now = new Date();
    await collection.updateOne(
      { _id: id },
      {
        $set: {
          flagged,
          flaggedAt: flagged ? now : null,
          flaggedBy: flagged ? String(req.user.id) : null,
          updatedAt: now,
        },
      },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ booking: toBooking(updated) });
  }),
);

router.get(
  '/reports',
  asyncHandler(async (req, res) => {
    const filter = {};

    if (req.query.status !== undefined && req.query.status !== '') {
      filter.status = requiredEnum(req.query.status, 'status', REPORT_STATUSES);
    }

    const { page, limit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });
    const db = await getDb();
    const collection = db.collection(REPORTS_COLLECTION);
    const [total, docs] = await Promise.all([
      collection.countDocuments(filter),
      collection
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    res.status(200).json({
      items: docs.map(toReport),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  }),
);

router.patch(
  '/reports/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const { status, adminNote } = validateReportUpdate(req.body);
    const db = await getDb();
    const collection = db.collection(REPORTS_COLLECTION);
    const report = await collection.findOne({ _id: id });

    if (!report) {
      throw new HttpError(404, 'Report not found');
    }

    const now = new Date();
    const updates = {
      status,
      reviewedBy: String(req.user.id),
      reviewedAt: now,
      resolvedAt: status === 'resolved' ? now : null,
      resolvedBy: status === 'resolved' ? String(req.user.id) : null,
      updatedAt: now,
    };

    if (adminNote !== undefined) {
      updates.adminNote = adminNote;
    }

    await collection.updateOne({ _id: id }, { $set: updates });
    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ report: toReport(updated) });
  }),
);

router.get(
  '/managers',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const managers = await db
      .collection(USERS_COLLECTION)
      .aggregate([
        { $match: { role: { $regex: /^manager$/i } } },
        {
          $addFields: {
            userIdStr: { $toString: { $ifNull: ['$_id', '$id'] } },
            effectiveActive: {
              $and: [
                { $ne: ['$active', false] },
                { $ne: ['$banned', true] },
              ],
            },
          },
        },
        {
          $lookup: {
            from: PACKAGES_COLLECTION,
            localField: 'userIdStr',
            foreignField: 'managerId',
            as: 'managerPackages',
          },
        },
        {
          $lookup: {
            from: BOOKINGS_COLLECTION,
            localField: 'userIdStr',
            foreignField: 'managerId',
            as: 'managerBookings',
          },
        },
        {
          $project: {
            _id: 0,
            id: '$userIdStr',
            name: { $ifNull: ['$name', ''] },
            email: { $ifNull: ['$email', ''] },
            image: '$image',
            phone: '$phone',
            businessName: { $ifNull: ['$businessName', ''] },
            businessDescription: '$businessDescription',
            address: '$address',
            businessImage: '$businessImage',
            active: '$effectiveActive',
            banned: { $eq: ['$banned', true] },
            packagesCount: { $size: '$managerPackages' },
            bookingsCount: { $size: '$managerBookings' },
            createdAt: '$createdAt',
            updatedAt: '$updatedAt',
          },
        },
        { $sort: { name: 1, id: 1 } },
      ])
      .toArray();

    res.status(200).json({
      items: managers,
      managers,
      total: managers.length,
    });
  }),
);

router.get(
  '/managers/:id',
  asyncHandler(async (req, res) => {
    parseObjectId(req.params.id, 'id');
    const user = await getUserById(req.params.id);

    if (!user || normalizeRole(user) !== 'manager') {
      throw new HttpError(404, 'Manager not found');
    }

    const managerId = String(user._id ?? user.id);
    const db = await getDb();
    const [packageDocs, bookingDocs] = await Promise.all([
      db
        .collection(PACKAGES_COLLECTION)
        .find({ managerId })
        .sort({ createdAt: -1, _id: -1 })
        .toArray(),
      db
        .collection(BOOKINGS_COLLECTION)
        .find({ managerId })
        .sort({ createdAt: -1, _id: -1 })
        .toArray(),
    ]);

    const packages = await addPackageReviewStats(db, packageDocs);
    const bookings = bookingDocs.map(toBooking);

    res.status(200).json({
      manager: {
        ...toAdminUser(user),
        packagesCount: packages.length,
        bookingsCount: bookings.length,
      },
      packages,
      bookings,
      packagesCount: packages.length,
      bookingsCount: bookings.length,
    });
  }),
);

router.post(
  '/managers',
  asyncHandler(async (req, res) => {
    const body = requireObjectBody(req.body);
    const email = requiredEmail(body.email, 'email');
    const existing = await getUserByEmail(email);

    if (!existing) {
      throw new HttpError(404, 'User not found');
    }

    const currentRole = normalizeRole(existing);

    if (currentRole === 'manager') {
      throw new HttpError(409, 'User is already a manager');
    }

    if (currentRole === 'admin') {
      throw new HttpError(409, 'User is already an admin');
    }

    const db = await getDb();
    const filter =
      existing._id != null ? { _id: existing._id } : { id: existing.id };
    await db.collection(USERS_COLLECTION).updateOne(filter, {
      $set: { role: 'manager', updatedAt: new Date() },
    });

    const updated = await getUserById(String(existing._id ?? existing.id));
    res.status(200).json({
      message: 'User authorized as manager',
      user: toAdminUser(updated),
    });
  }),
);

router.get(
  '/partner-requests',
  asyncHandler(async (req, res) => {
    const filter = {};

    if (
      req.query.status !== undefined &&
      req.query.status !== ''
    ) {
      filter.status = requiredEnum(
        req.query.status,
        'status',
        PARTNER_REQUEST_STATUSES,
      );
    }

    const { page, limit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });
    const db = await getDb();
    const collection = db.collection(PARTNER_REQUESTS_COLLECTION);
    const [total, docs] = await Promise.all([
      collection.countDocuments(filter),
      collection
        .find(filter)
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    res.status(200).json({
      items: docs.map(toPartnerRequest),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  }),
);

router.patch(
  '/partner-requests/:id/approve',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(PARTNER_REQUESTS_COLLECTION);
    const partnerRequest = await collection.findOne({ _id: id });

    if (!partnerRequest) {
      throw new HttpError(404, 'Partner request not found');
    }

    if (partnerRequest.status !== 'open') {
      throw new HttpError(409, 'Only open partner requests can be approved');
    }

    const user = await getUserById(partnerRequest.userId);

    if (!user) {
      throw new HttpError(404, 'Requesting user not found');
    }

    if (normalizeRole(user) === 'admin') {
      throw new HttpError(409, 'Admin accounts cannot be approved as managers');
    }

    const now = new Date();
    const userFilter = user._id != null ? { _id: user._id } : { id: user.id };
    await db.collection(USERS_COLLECTION).updateOne(userFilter, {
      $set: { role: 'manager', updatedAt: now },
    });
    await collection.updateOne(
      { _id: id },
      {
        $set: {
          status: 'approved',
          reviewedBy: String(req.user.id),
          reviewedAt: now,
          updatedAt: now,
        },
      },
    );

    const [updatedRequest, updatedUser] = await Promise.all([
      collection.findOne({ _id: id }),
      getUserById(String(user._id ?? user.id)),
    ]);

    res.status(200).json({
      partnerRequest: toPartnerRequest(updatedRequest),
      user: toAdminUser(updatedUser),
    });
  }),
);

router.patch(
  '/partner-requests/:id/reject',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(PARTNER_REQUESTS_COLLECTION);
    const partnerRequest = await collection.findOne({ _id: id });

    if (!partnerRequest) {
      throw new HttpError(404, 'Partner request not found');
    }

    if (partnerRequest.status !== 'open') {
      throw new HttpError(409, 'Only open partner requests can be rejected');
    }

    const now = new Date();
    await collection.updateOne(
      { _id: id },
      {
        $set: {
          status: 'rejected',
          reviewedBy: String(req.user.id),
          reviewedAt: now,
          updatedAt: now,
        },
      },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ partnerRequest: toPartnerRequest(updated) });
  }),
);

router.get(
  '/messages',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });
    const db = await getDb();
    const collection = db.collection(MESSAGES_COLLECTION);
    const [total, docs] = await Promise.all([
      collection.countDocuments({}),
      collection
        .find({})
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    const items = docs.map(toMessage);
    res.status(200).json({
      items,
      messages: items,
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  }),
);

router.get(
  '/transactions',
  asyncHandler(async (req, res) => {
    const status = parseTransactionStatusFilter(req.query.status);
    const filter = {};

    if (status) {
      filter.status = status;
    }

    const db = await getDb();
    const result = await listTransactions(db, filter, req.query);
    res.status(200).json(result);
  }),
);

router.patch(
  '/transactions/:id/refund',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const transactions = db.collection(TRANSACTIONS_COLLECTION);
    const bookings = db.collection(BOOKINGS_COLLECTION);
    const transaction = await transactions.findOne({ _id: id });

    if (!transaction) {
      throw new HttpError(404, 'Transaction not found');
    }

    if (transaction.status === 'refunded') {
      const now = new Date();
      await bookings.updateOne(
        { _id: transaction.bookingId, paymentStatus: { $ne: 'refunded' } },
        { $set: { paymentStatus: 'refunded', refundedAt: now, updatedAt: now } },
      );
      const [currentTransaction, currentBooking] = await Promise.all([
        transactions.findOne({ _id: transaction._id }),
        bookings.findOne({ _id: transaction.bookingId }),
      ]);

      return res.status(200).json({
        message: 'Transaction already refunded',
        alreadyRefunded: true,
        transaction: toTransaction(currentTransaction),
        booking: currentBooking ? toBooking(currentBooking) : null,
      });
    }

    if (transaction.status !== 'paid') {
      throw new HttpError(409, 'Only paid transactions can be refunded');
    }

    if (!transaction.paymentIntentId && !transaction.sessionId) {
      throw new HttpError(409, 'Transaction has no refundable payment');
    }

    const stripe = getStripe();
    let paymentIntentId = transaction.paymentIntentId || null;
    let refund;

    try {
      if (!paymentIntentId && transaction.sessionId) {
        const session = await stripe.checkout.sessions.retrieve(
          transaction.sessionId,
        );
        paymentIntentId = getPaymentIntentId(session);
      }

      if (!paymentIntentId) {
        throw new HttpError(409, 'Transaction has no refundable payment');
      }

      refund = await stripe.refunds.create({
        payment_intent: paymentIntentId,
        reason: 'requested_by_customer',
        metadata: {
          transactionId: String(transaction.transactionId ?? ''),
          bookingId: String(transaction.bookingId ?? ''),
        },
      });
    } catch (error) {
      if (error instanceof HttpError) {
        throw error;
      }

      throw toStripeHttpError(error);
    }

    const now = new Date();
    const transactionResult = await transactions.updateOne(
      { _id: transaction._id, status: 'paid' },
      {
        $set: {
          status: 'refunded',
          refundId: refund && refund.id ? refund.id : null,
          refundStatus: refund && refund.status ? refund.status : null,
          refundedAt: now,
          updatedAt: now,
        },
      },
    );

    if (transactionResult.modifiedCount === 0) {
      const currentTransaction = await transactions.findOne({
        _id: transaction._id,
      });
      const currentBooking = await bookings.findOne({
        _id: transaction.bookingId,
      });

      if (currentTransaction && currentTransaction.status === 'refunded') {
        return res.status(200).json({
          message: 'Transaction already refunded',
          alreadyRefunded: true,
          transaction: toTransaction(currentTransaction),
          booking: currentBooking ? toBooking(currentBooking) : null,
        });
      }

      throw new HttpError(
        409,
        'Transaction status changed before refund could be recorded',
      );
    }

    await bookings.updateOne(
      { _id: transaction.bookingId },
      { $set: { paymentStatus: 'refunded', refundedAt: now, updatedAt: now } },
    );

    const [updatedTransaction, updatedBooking] = await Promise.all([
      transactions.findOne({ _id: transaction._id }),
      bookings.findOne({ _id: transaction.bookingId }),
    ]);

    res.status(200).json({
      message: 'Transaction refunded',
      transaction: toTransaction(updatedTransaction),
      booking: updatedBooking ? toBooking(updatedBooking) : null,
      refund: refund
        ? {
            id: refund.id ?? null,
            status: refund.status ?? null,
            amount: refund.amount ?? null,
          }
        : null,
    });
  }),
);

module.exports = router;
