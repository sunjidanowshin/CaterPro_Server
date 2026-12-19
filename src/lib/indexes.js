const { CATEGORIES_COLLECTION } = require('./categories');
const { PACKAGES_COLLECTION } = require('./packages');
const { BOOKINGS_COLLECTION } = require('./bookings');
const { USERS_COLLECTION } = require('./users');
const { REVIEWS_COLLECTION } = require('./reviews');
const { REPORTS_COLLECTION } = require('./reports');
const { PARTNER_REQUESTS_COLLECTION } = require('./partnerRequests');
const { MESSAGES_COLLECTION, NEWSLETTER_COLLECTION } = require('./messages');
const { TRANSACTIONS_COLLECTION } = require('./payments');
const { NOTIFICATIONS_COLLECTION } = require('./notifications');

async function ensureIndexes(db) {
  const categories = db.collection(CATEGORIES_COLLECTION);
  const packages = db.collection(PACKAGES_COLLECTION);
  const bookings = db.collection(BOOKINGS_COLLECTION);
  const transactions = db.collection(TRANSACTIONS_COLLECTION);
  const reviews = db.collection(REVIEWS_COLLECTION);
  const reports = db.collection(REPORTS_COLLECTION);
  const partnerRequests = db.collection(PARTNER_REQUESTS_COLLECTION);
  const messages = db.collection(MESSAGES_COLLECTION);
  const newsletter = db.collection(NEWSLETTER_COLLECTION);
  const users = db.collection(USERS_COLLECTION);
  const notifications = db.collection(NOTIFICATIONS_COLLECTION);

  await Promise.all([
    categories.createIndex({ name: 1 }),

    packages.createIndex({ status: 1, category: 1, pricePerPerson: 1 }),
    packages.createIndex({ category: 1, pricePerPerson: 1 }),
    packages.createIndex({ name: 'text' }),
    packages.createIndex({ featured: 1, status: 1, createdAt: -1 }),
    packages.createIndex({ managerId: 1, createdAt: -1 }),

    bookings.createIndex({ customerId: 1, createdAt: -1 }),
    bookings.createIndex({ managerId: 1, createdAt: -1 }),
    bookings.createIndex({ customerId: 1, managerId: 1, status: 1 }),
    bookings.createIndex({ status: 1, createdAt: -1 }),
    bookings.createIndex({ packageId: 1 }),
    bookings.createIndex({ createdAt: -1 }),

    transactions.createIndex(
      { bookingId: 1 },
      { unique: true, sparse: true },
    ),
    transactions.createIndex({ transactionId: 1 }, { unique: true }),
    transactions.createIndex(
      { sessionId: 1 },
      { unique: true, sparse: true },
    ),
    transactions.createIndex({ customerId: 1, createdAt: -1 }),
    transactions.createIndex({ managerId: 1, createdAt: -1 }),
    transactions.createIndex({ status: 1, createdAt: -1 }),

    reviews.createIndex(
      { bookingId: 1 },
      {
        unique: true,
        partialFilterExpression: { bookingId: { $type: 'objectId' } },
      },
    ),
    reviews.createIndex({ packageId: 1, createdAt: -1 }),

    reports.createIndex({ status: 1, createdAt: -1 }),
    reports.createIndex({ bookingId: 1 }),

    partnerRequests.createIndex({ userId: 1, createdAt: -1 }),
    partnerRequests.createIndex(
      { userId: 1 },
      {
        unique: true,
        partialFilterExpression: { status: 'open' },
      },
    ),

    messages.createIndex({ createdAt: -1 }),

    newsletter.createIndex({ email: 1 }, { unique: true }),

    notifications.createIndex({ userId: 1, createdAt: -1 }),
    notifications.createIndex({ userId: 1, read: 1 }),

    users.createIndex({ role: 1 }),
  ]);
}

module.exports = {
  TRANSACTIONS_COLLECTION,
  ensureIndexes,
};
