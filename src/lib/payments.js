const crypto = require('crypto');
const { ObjectId } = require('mongodb');
const Stripe = require('stripe');
const { HttpError } = require('./errors');
const { BOOKINGS_COLLECTION } = require('./bookings');
const { PACKAGES_COLLECTION } = require('./packages');
const { USERS_COLLECTION } = require('./users');
const {
  requireObjectBody,
  requiredString,
  requiredEnum,
  parseObjectId,
  parsePagination,
} = require('./validation');

const TRANSACTIONS_COLLECTION = 'transactions';
const TRANSACTION_STATUSES = ['pending', 'paid', 'failed', 'refunded'];

let stripeClient = null;
let stripeClientKey = null;

function validateCheckoutInput(body) {
  const data = requireObjectBody(body);

  return {
    bookingId: parseObjectId(data.bookingId, 'bookingId'),
  };
}

function validateVerifyInput(body) {
  const data = requireObjectBody(body);

  return {
    sessionId: requiredString(data.sessionId, 'sessionId', { max: 255 }),
  };
}

function parseTransactionStatusFilter(value) {
  if (value === undefined || value === '') {
    return undefined;
  }

  return requiredEnum(value, 'status', TRANSACTION_STATUSES);
}

function generateTransactionId() {
  return `TXN-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
}

function toTransaction(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
    transactionId: rest.transactionId ?? null,
    bookingId: rest.bookingId != null ? String(rest.bookingId) : null,
    customerId: rest.customerId != null ? String(rest.customerId) : null,
    managerId: rest.managerId != null ? String(rest.managerId) : null,
    amount: Number(rest.amount ?? 0),
    method: rest.method ?? 'card',
    status: rest.status ?? 'pending',
    sessionId: rest.sessionId ?? null,
    createdAt: rest.createdAt ?? null,
    updatedAt: rest.updatedAt ?? rest.createdAt ?? null,
  };
}

function collectIdQueryValues(values) {
  const result = [];
  const seen = new Set();

  for (const value of values) {
    if (value === undefined || value === null || value === '') {
      continue;
    }

    const text = String(value);
    const add = (candidate) => {
      const key = `${typeof candidate}:${String(candidate)}`;

      if (!seen.has(key)) {
        seen.add(key);
        result.push(candidate);
      }
    };

    add(value);
    add(text);

    if (/^[a-f\d]{24}$/i.test(text)) {
      add(new ObjectId(text));
    }
  }

  return result;
}

async function enrichTransactions(db, docs) {
  const list = Array.isArray(docs) ? docs.filter(Boolean) : [];

  if (list.length === 0) {
    return [];
  }

  const bookingQueryValues = collectIdQueryValues(
    list.map((doc) => doc.bookingId),
  );
  const bookingDocs =
    bookingQueryValues.length > 0
      ? await db
          .collection(BOOKINGS_COLLECTION)
          .find({ _id: { $in: bookingQueryValues } })
          .toArray()
      : [];
  const bookingById = new Map(
    bookingDocs.map((booking) => [String(booking._id), booking]),
  );

  const packageQueryValues = collectIdQueryValues(
    bookingDocs.map((booking) => booking.packageId),
  );
  const packageDocs =
    packageQueryValues.length > 0
      ? await db
          .collection(PACKAGES_COLLECTION)
          .find({ _id: { $in: packageQueryValues } })
          .toArray()
      : [];
  const packageById = new Map(
    packageDocs.map((pkg) => [String(pkg._id), pkg]),
  );

  const customerIds = [
    ...new Set(
      list
        .map((doc) => (doc.customerId != null ? String(doc.customerId) : ''))
        .filter(Boolean),
    ),
  ];
  const userQuery = [];
  const userQuerySeen = new Set();
  const addUserQuery = (clause) => {
    const key = JSON.stringify(clause);

    if (!userQuerySeen.has(key)) {
      userQuerySeen.add(key);
      userQuery.push(clause);
    }
  };

  for (const customerId of customerIds) {
    if (/^[a-f\d]{24}$/i.test(customerId)) {
      addUserQuery({ _id: new ObjectId(customerId) });
    }
    addUserQuery({ _id: customerId });
    addUserQuery({ id: customerId });
  }

  const userDocs =
    userQuery.length > 0
      ? await db
          .collection(USERS_COLLECTION)
          .find({ $or: userQuery })
          .toArray()
      : [];
  const userById = new Map();

  for (const user of userDocs) {
    for (const key of [user._id, user.id]) {
      if (key !== undefined && key !== null) {
        const text = String(key);
        if (!userById.has(text)) {
          userById.set(text, user);
        }
      }
    }
  }

  return list.map((doc) => {
    const base = toTransaction(doc);
    const booking = bookingById.get(String(doc.bookingId ?? '')) ?? null;
    const packageDoc = booking
      ? packageById.get(String(booking.packageId ?? '')) ?? null
      : null;
    const customer = userById.get(String(doc.customerId ?? '')) ?? null;
    const packageName =
      base.packageName || booking?.packageName || packageDoc?.name || null;
    const customerName =
      base.customerName || customer?.name || booking?.customerName || null;

    return {
      ...base,
      packageName,
      customerName,
    };
  });
}

function getClientUrl() {
  const clientUrl = (process.env.CLIENT_URL || '')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');

  if (!clientUrl) {
    throw new HttpError(500, 'CLIENT_URL is not configured');
  }

  return clientUrl;
}

function getUsdRate() {
  const rate = Number(process.env.USD_RATE);

  if (!Number.isFinite(rate) || rate <= 0) {
    throw new HttpError(500, 'USD_RATE is not configured correctly');
  }

  return rate;
}

function convertBdtToUsdCents(amountBdt) {
  const amount = Number(amountBdt);

  if (!Number.isFinite(amount) || amount <= 0) {
    throw new HttpError(400, 'Booking total amount is invalid');
  }

  const cents = Math.round((amount / getUsdRate()) * 100);

  if (!Number.isFinite(cents) || cents < 1) {
    throw new HttpError(400, 'Payment amount is too small');
  }

  return cents;
}

function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;

  if (typeof key !== 'string' || key.trim() === '') {
    throw new HttpError(500, 'Stripe is not configured');
  }

  const trimmedKey = key.trim();

  if (!stripeClient || stripeClientKey !== trimmedKey) {
    stripeClient = new Stripe(trimmedKey);
    stripeClientKey = trimmedKey;
  }

  return stripeClient;
}

function getPaymentIntentId(session) {
  if (!session || !session.payment_intent) {
    return null;
  }

  if (typeof session.payment_intent === 'string') {
    return session.payment_intent;
  }

  return session.payment_intent.id ?? null;
}

function toStripeHttpError(error) {
  const type = error && error.type;

  if (type === 'StripeInvalidRequestError') {
    return new HttpError(400, 'Payment provider rejected the request');
  }

  if (type === 'StripeAuthenticationError') {
    return new HttpError(500, 'Payment provider is not configured correctly');
  }

  if (
    type === 'StripeRateLimitError' ||
    type === 'StripeAPIError' ||
    type === 'StripeConnectionError'
  ) {
    return new HttpError(502, 'Payment provider is temporarily unavailable');
  }

  return new HttpError(502, 'Payment provider request failed');
}

function buildCheckoutSessionParams({ booking, amountUsdCents, clientUrl }) {
  const packageName = booking.packageName || 'Catering booking';
  const eventType = booking.eventType || 'Catering event';
  const params = {
    mode: 'payment',
    allowed_payment_method_types: ['card'],
    line_items: [
      {
        price_data: {
          currency: 'usd',
          product_data: {
            name: `CaterPro - ${packageName}`.slice(0, 250),
            description: `Booking payment for ${eventType}`.slice(0, 500),
          },
          unit_amount: amountUsdCents,
        },
        quantity: 1,
      },
    ],
    success_url: `${clientUrl}/payment/success?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${clientUrl}/payment/cancel`,
    client_reference_id: String(booking._id),
    metadata: {
      bookingId: String(booking._id),
      customerId: String(booking.customerId ?? ''),
      managerId: String(booking.managerId ?? ''),
    },
  };

  if (typeof booking.customerEmail === 'string' && booking.customerEmail.trim()) {
    params.customer_email = booking.customerEmail.trim();
  }

  return params;
}

async function listTransactions(db, filter, query, { defaultLimit = 20 } = {}) {
  const { page, limit } = parsePagination(query, {
    defaultLimit,
    maxLimit: 100,
  });
  const collection = db.collection(TRANSACTIONS_COLLECTION);
  const [total, docs] = await Promise.all([
    collection.countDocuments(filter),
    collection
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
  ]);
  const items = await enrichTransactions(db, docs);

  return {
    items,
    transactions: items,
    total,
    page,
    pages: Math.ceil(total / limit),
  };
}

module.exports = {
  TRANSACTIONS_COLLECTION,
  TRANSACTION_STATUSES,
  validateCheckoutInput,
  validateVerifyInput,
  parseTransactionStatusFilter,
  generateTransactionId,
  toTransaction,
  enrichTransactions,
  getClientUrl,
  getUsdRate,
  convertBdtToUsdCents,
  getStripe,
  getPaymentIntentId,
  toStripeHttpError,
  buildCheckoutSessionParams,
  listTransactions,
};
