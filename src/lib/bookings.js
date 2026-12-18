const { HttpError } = require('./errors');
const {
  requireObjectBody,
  requiredString,
  optionalString,
  requiredInteger,
  requiredEnum,
  parseObjectId,
  parseFutureDate,
  parsePagination,
  parseDate,
  escapeRegex,
} = require('./validation');

const BOOKINGS_COLLECTION = 'bookings';
const BOOKING_STATUSES = [
  'pending',
  'confirmed',
  'preparation',
  'in_progress',
  'completed',
  'rejected',
  'cancelled',
];
const PAYMENT_STATUSES = ['pending', 'paid', 'failed', 'refunded'];
const MANAGER_PROGRESS_STATUSES = ['preparation', 'in_progress', 'completed'];
const STATUS_TRANSITIONS = {
  confirmed: 'preparation',
  preparation: 'in_progress',
  in_progress: 'completed',
};

function validateBookingInput(body) {
  requireObjectBody(body);

  return {
    packageId: parseObjectId(body.packageId, 'packageId'),
    eventType: requiredString(body.eventType, 'eventType', { min: 2, max: 80 }),
    eventDate: parseFutureDate(body.eventDate, 'eventDate'),
    location: requiredString(body.location, 'location', { min: 2, max: 300 }),
    guests: requiredInteger(body.guests, 'guests', { min: 1, max: 100000 }),
    instructions:
      optionalString(body.instructions, 'instructions', { max: 2000 }) ?? '',
  };
}

function validateProgressInput(body) {
  requireObjectBody(body);

  return requiredEnum(body.status, 'status', MANAGER_PROGRESS_STATUSES);
}

function calculateTotalAmount(pricePerPerson, guests) {
  return Math.round(pricePerPerson * guests * 100) / 100;
}

function toBooking(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
    customerId: rest.customerId != null ? String(rest.customerId) : null,
    managerId: rest.managerId != null ? String(rest.managerId) : null,
    packageId: rest.packageId != null ? String(rest.packageId) : null,
  };
}

function buildBookingFilter(query, { managerId } = {}) {
  const filter = {};

  if (managerId) {
    filter.managerId = String(managerId);
  } else if (query.managerId !== undefined && query.managerId !== '') {
    filter.managerId = requiredString(query.managerId, 'managerId', { max: 100 });
  }

  if (query.status !== undefined && query.status !== '') {
    filter.status = requiredEnum(query.status, 'status', BOOKING_STATUSES);
  }

  if (query.paymentStatus !== undefined && query.paymentStatus !== '') {
    filter.paymentStatus = requiredEnum(
      query.paymentStatus,
      'paymentStatus',
      PAYMENT_STATUSES,
    );
  }

  if (query.eventDate !== undefined && query.eventDate !== '') {
    const date = parseDate(query.eventDate, 'eventDate');
    const start = new Date(
      Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()),
    );
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    filter.eventDate = { $gte: start, $lt: end };
  }

  if (query.flagged !== undefined && query.flagged !== '') {
    if (query.flagged === 'true' || query.flagged === true) {
      filter.flagged = true;
    } else if (query.flagged === 'false' || query.flagged === false) {
      filter.flagged = { $ne: true };
    } else {
      throw new HttpError(400, 'flagged must be true or false');
    }
  }

  if (query.search !== undefined && String(query.search).trim() !== '') {
    const search = requiredString(query.search, 'search', { max: 120 });
    const regex = { $regex: escapeRegex(search), $options: 'i' };
    filter.$or = [
      { customerName: regex },
      { customerEmail: regex },
      { packageName: regex },
    ];
  }

  return filter;
}

async function listBookings(db, filter, query, { defaultLimit = 20 } = {}) {
  const { page, limit } = parsePagination(query, {
    defaultLimit,
    maxLimit: 100,
  });
  const collection = db.collection(BOOKINGS_COLLECTION);

  const [total, docs] = await Promise.all([
    collection.countDocuments(filter),
    collection
      .find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .toArray(),
  ]);

  return {
    items: docs.map(toBooking),
    total,
    page,
    pages: Math.ceil(total / limit),
  };
}

module.exports = {
  BOOKINGS_COLLECTION,
  BOOKING_STATUSES,
  PAYMENT_STATUSES,
  MANAGER_PROGRESS_STATUSES,
  STATUS_TRANSITIONS,
  validateBookingInput,
  validateProgressInput,
  calculateTotalAmount,
  toBooking,
  buildBookingFilter,
  listBookings,
  HttpError,
};
