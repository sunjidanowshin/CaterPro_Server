const express = require('express');
const { getDb } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../lib/errors');
const { parseObjectId } = require('../lib/validation');
const { BOOKINGS_COLLECTION, toBooking } = require('../lib/bookings');
const { notifySafely } = require('../lib/notifications');
const {
  TRANSACTIONS_COLLECTION,
  validateCheckoutInput,
  validateVerifyInput,
  parseTransactionStatusFilter,
  generateTransactionId,
  toTransaction,
  enrichTransactions,
  getClientUrl,
  convertBdtToUsdCents,
  getStripe,
  getPaymentIntentId,
  toStripeHttpError,
  buildCheckoutSessionParams,
  listTransactions,
} = require('../lib/payments');

const router = express.Router();

router.post(
  '/checkout',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const { bookingId } = validateCheckoutInput(req.body);
    const db = await getDb();
    const bookings = db.collection(BOOKINGS_COLLECTION);
    const transactions = db.collection(TRANSACTIONS_COLLECTION);
    const booking = await bookings.findOne({ _id: bookingId });

    if (!booking || booking.flagged === true) {
      throw new HttpError(404, 'Booking not found');
    }

    if (String(booking.customerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only pay for your own bookings');
    }

    if (booking.status !== 'completed') {
      throw new HttpError(
        409,
        'Payment is only available for completed bookings',
      );
    }

    if (booking.paymentStatus === 'paid') {
      throw new HttpError(409, 'Booking is already paid');
    }

    const existing = await transactions.findOne({ bookingId: booking._id });

    if (existing) {
      throw new HttpError(409, 'A payment already exists for this booking');
    }

    const amount = Number(booking.totalAmount);

    if (!Number.isFinite(amount) || amount <= 0) {
      throw new HttpError(409, 'Booking total amount is invalid');
    }

    const clientUrl = getClientUrl();
    const amountUsdCents = convertBdtToUsdCents(amount);
    const stripe = getStripe();
    let session;

    try {
      session = await stripe.checkout.sessions.create(
        buildCheckoutSessionParams({ booking, amountUsdCents, clientUrl }),
      );
    } catch (error) {
      throw toStripeHttpError(error);
    }

    if (
      !session ||
      typeof session.id !== 'string' ||
      !session.id ||
      typeof session.url !== 'string' ||
      !session.url
    ) {
      throw new HttpError(502, 'Payment provider returned an invalid session');
    }

    const now = new Date();
    const doc = {
      transactionId: generateTransactionId(),
      bookingId: booking._id,
      customerId: String(booking.customerId),
      managerId: String(booking.managerId ?? ''),
      amount,
      currency: 'BDT',
      amountUsdCents,
      amountUsd: Math.round(amountUsdCents) / 100,
      method: 'card',
      status: 'pending',
      sessionId: session.id,
      createdAt: now,
      updatedAt: now,
    };
    let result;

    try {
      result = await transactions.insertOne(doc);
    } catch (error) {
      if (error && error.code === 11000) {
        try {
          await stripe.checkout.sessions.expire(session.id);
        } catch {
          // Ignore cleanup failures; the duplicate transaction is already blocked.
        }

        throw new HttpError(409, 'A payment already exists for this booking');
      }

      throw error;
    }

    res.status(201).json({
      url: session.url,
      sessionUrl: session.url,
      sessionId: session.id,
      transaction: toTransaction({ ...doc, _id: result.insertedId }),
    });
  }),
);

router.post(
  '/verify',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const { sessionId } = validateVerifyInput(req.body);
    const db = await getDb();
    const transactions = db.collection(TRANSACTIONS_COLLECTION);
    const bookings = db.collection(BOOKINGS_COLLECTION);
    const transaction = await transactions.findOne({ sessionId });

    if (!transaction) {
      throw new HttpError(404, 'Transaction not found');
    }

    if (String(transaction.customerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only verify your own payments');
    }

    const stripe = getStripe();
    let session;

    try {
      session = await stripe.checkout.sessions.retrieve(sessionId);
    } catch (error) {
      throw toStripeHttpError(error);
    }

    const now = new Date();

    if (session && session.payment_status === 'paid') {
      const paymentIntentId = getPaymentIntentId(session);
      const transactionUpdates = {
        status: 'paid',
        paidAt: now,
        updatedAt: now,
      };

      if (paymentIntentId) {
        transactionUpdates.paymentIntentId = paymentIntentId;
      }

      const transactionResult = await transactions.updateOne(
        { _id: transaction._id, status: { $nin: ['paid', 'refunded'] } },
        { $set: transactionUpdates },
      );
      const transitioned = transactionResult.modifiedCount === 1;

      if (transitioned) {
        await bookings.updateOne(
          {
            _id: transaction.bookingId,
            paymentStatus: { $nin: ['paid', 'refunded'] },
          },
          { $set: { paymentStatus: 'paid', paidAt: now, updatedAt: now } },
        );
        const booking = await bookings.findOne(
          { _id: transaction.bookingId },
          { projection: { packageName: 1 } },
        );

        await notifySafely({
          userId: transaction.customerId,
          type: 'payment_success',
          title: 'Payment successful',
          message: `Your payment for ${
            (booking && booking.packageName) || 'your booking'
          } was successful.`,
          bookingId: transaction.bookingId,
          transactionId: transaction.transactionId,
          metadata: {
            amount: transaction.amount,
            sessionId: transaction.sessionId,
          },
        });
      } else {
        const current = await transactions.findOne({ _id: transaction._id });

        if (current && current.status === 'paid') {
          await bookings.updateOne(
            {
              _id: transaction.bookingId,
              paymentStatus: { $nin: ['paid', 'refunded'] },
            },
            {
              $set: {
                paymentStatus: 'paid',
                paidAt: current.paidAt ?? now,
                updatedAt: now,
              },
            },
          );
        }
      }
    } else {
      const failedResult = await transactions.updateOne(
        { _id: transaction._id, status: 'pending' },
        { $set: { status: 'failed', failedAt: now, updatedAt: now } },
      );

      if (failedResult.modifiedCount === 1) {
        await bookings.updateOne(
          {
            _id: transaction.bookingId,
            paymentStatus: { $nin: ['paid', 'refunded'] },
          },
          { $set: { paymentStatus: 'failed', updatedAt: now } },
        );
      }
    }

    const [updatedTransaction, updatedBooking] = await Promise.all([
      transactions.findOne({ _id: transaction._id }),
      bookings.findOne({ _id: transaction.bookingId }),
    ]);

    res.status(200).json({
      transaction: toTransaction(updatedTransaction),
      booking: toBooking(updatedBooking),
    });
  }),
);

router.get(
  '/my',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const status = parseTransactionStatusFilter(req.query.status);
    const filter = { customerId: String(req.user.id) };

    if (status) {
      filter.status = status;
    }

    const db = await getDb();
    const result = await listTransactions(db, filter, req.query);
    res.status(200).json(result);
  }),
);

router.get(
  '/manager',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const status = parseTransactionStatusFilter(req.query.status);
    const filter = { managerId: String(req.user.id) };

    if (status) {
      filter.status = status;
    }

    const db = await getDb();
    const result = await listTransactions(db, filter, req.query);
    res.status(200).json(result);
  }),
);

router.get(
  '/:id',
  verifyToken,
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const transaction = await db
      .collection(TRANSACTIONS_COLLECTION)
      .findOne({ _id: id });

    if (!transaction) {
      throw new HttpError(404, 'Transaction not found');
    }

    const role = req.user.role;
    const userId = String(req.user.id);
    const isOwner =
      (role === 'customer' && String(transaction.customerId) === userId) ||
      (role === 'manager' && String(transaction.managerId) === userId);

    if (role !== 'admin' && !isOwner) {
      throw new HttpError(
        403,
        'You do not have access to this transaction',
      );
    }

    const [enrichedTransaction] = await enrichTransactions(db, [transaction]);
    res.status(200).json({ transaction: enrichedTransaction });
  }),
);

module.exports = router;
