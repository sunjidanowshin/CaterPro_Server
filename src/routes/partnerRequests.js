const express = require('express');
const { getDb } = require('../db');
const { verifyToken } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../lib/errors');
const {
  PARTNER_REQUESTS_COLLECTION,
  validatePartnerRequestInput,
  toPartnerRequest,
} = require('../lib/partnerRequests');

const router = express.Router();

router.post(
  '/',
  verifyToken,
  asyncHandler(async (req, res) => {
    const data = validatePartnerRequestInput(req.body);
    const db = await getDb();
    const collection = db.collection(PARTNER_REQUESTS_COLLECTION);
    const userId = String(req.user.id);
    const openRequest = await collection.findOne({ userId, status: 'open' });

    if (openRequest) {
      throw new HttpError(409, 'You already have an open partner request');
    }

    const now = new Date();
    const doc = {
      userId,
      userName: req.user.name ?? '',
      userEmail: req.user.email ?? '',
      businessName: data.businessName,
      phone: data.phone,
      address: data.address,
      message: data.message,
      status: 'open',
      createdAt: now,
      updatedAt: now,
    };

    try {
      const result = await collection.insertOne(doc);
      const partnerRequest = toPartnerRequest({ ...doc, _id: result.insertedId });
      res.status(201).json({ partnerRequest, request: partnerRequest });
    } catch (error) {
      if (error && error.code === 11000) {
        throw new HttpError(409, 'You already have an open partner request');
      }

      throw error;
    }
  }),
);

module.exports = router;
