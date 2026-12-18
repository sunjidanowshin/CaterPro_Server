const express = require('express');
const { getDb } = require('../db');
const { HttpError, asyncHandler } = require('../lib/errors');
const {
  MESSAGES_COLLECTION,
  NEWSLETTER_COLLECTION,
  validateContactInput,
  validateNewsletterInput,
  toMessage,
  toSubscriber,
} = require('../lib/messages');

const router = express.Router();

router.post(
  '/contact',
  asyncHandler(async (req, res) => {
    const data = validateContactInput(req.body);
    const db = await getDb();
    const now = new Date();
    const doc = {
      name: data.name,
      email: data.email.toLowerCase(),
      message: data.message,
      status: 'new',
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection(MESSAGES_COLLECTION).insertOne(doc);
    res.status(201).json({
      message: 'Contact message received',
      contactMessage: toMessage({ ...doc, _id: result.insertedId }),
    });
  }),
);

router.post(
  '/newsletter',
  asyncHandler(async (req, res) => {
    const data = validateNewsletterInput(req.body);
    const email = data.email.toLowerCase();
    const db = await getDb();
    const collection = db.collection(NEWSLETTER_COLLECTION);
    const existing = await collection.findOne({ email });

    if (existing) {
      throw new HttpError(409, 'Email is already subscribed');
    }

    const doc = { email, createdAt: new Date() };

    try {
      const result = await collection.insertOne(doc);
      res.status(201).json({
        message: 'Subscribed successfully',
        subscriber: toSubscriber({ ...doc, _id: result.insertedId }),
      });
    } catch (error) {
      if (error && error.code === 11000) {
        throw new HttpError(409, 'Email is already subscribed');
      }

      throw error;
    }
  }),
);

module.exports = router;
