const express = require('express');
const { getDb } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../lib/errors');
const { buildBookingFilter, listBookings } = require('../lib/bookings');

const router = express.Router();

router.get(
  '/bookings',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const filter = buildBookingFilter(req.query, { managerId: req.user.id });
    filter.flagged = { $ne: true };
    const result = await listBookings(db, filter, req.query);
    res.status(200).json(result);
  }),
);

module.exports = router;
