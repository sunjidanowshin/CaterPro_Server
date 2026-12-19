const express = require('express');
const { getDb } = require('../db');
const { verifyToken } = require('../middleware/auth');
const { asyncHandler } = require('../lib/errors');
const {
  NOTIFICATIONS_COLLECTION,
  toNotification,
} = require('../lib/notifications');

const router = express.Router();

router.get(
  '/',
  verifyToken,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const collection = db.collection(NOTIFICATIONS_COLLECTION);
    const userId = String(req.user.id);
    const [docs, unreadCount] = await Promise.all([
      collection
        .find({ userId })
        .sort({ createdAt: -1, _id: -1 })
        .limit(20)
        .toArray(),
      collection.countDocuments({ userId, read: { $ne: true } }),
    ]);
    const notifications = docs.map(toNotification);

    res.status(200).json({
      items: notifications,
      notifications,
      unreadCount,
    });
  }),
);

router.patch(
  '/read-all',
  verifyToken,
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const now = new Date();
    const result = await db
      .collection(NOTIFICATIONS_COLLECTION)
      .updateMany(
        { userId: String(req.user.id), read: { $ne: true } },
        { $set: { read: true, readAt: now, updatedAt: now } },
      );

    res.status(200).json({
      message: 'Notifications marked as read',
      updated: result.modifiedCount,
      modifiedCount: result.modifiedCount,
      unreadCount: 0,
    });
  }),
);

module.exports = router;
