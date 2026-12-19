const { getDb } = require('../db');

const NOTIFICATIONS_COLLECTION = 'notifications';

function toNotification(doc) {
  if (!doc) {
    return null;
  }

  const { _id, ...rest } = doc;

  return {
    ...rest,
    id: _id != null ? String(_id) : rest.id ?? null,
    userId: rest.userId != null ? String(rest.userId) : null,
    bookingId: rest.bookingId != null ? String(rest.bookingId) : null,
    read: rest.read === true,
  };
}

async function createNotification({
  userId,
  type,
  title,
  message,
  bookingId = null,
  transactionId = null,
  metadata = null,
}) {
  const db = await getDb();
  const now = new Date();
  const doc = {
    userId: String(userId),
    type,
    title,
    message,
    bookingId: bookingId ?? null,
    transactionId: transactionId ?? null,
    metadata: metadata ?? null,
    read: false,
    createdAt: now,
    updatedAt: now,
  };
  const result = await db.collection(NOTIFICATIONS_COLLECTION).insertOne(doc);

  return toNotification({ ...doc, _id: result.insertedId });
}

async function notifySafely(payload) {
  try {
    return await createNotification(payload);
  } catch (error) {
    console.warn('Notification not created:', error.message);
    return null;
  }
}

module.exports = {
  NOTIFICATIONS_COLLECTION,
  toNotification,
  createNotification,
  notifySafely,
};
