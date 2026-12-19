const express = require('express');
const { getDb } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { asyncHandler } = require('../lib/errors');
const {
  getCustomerStats,
  getManagerStats,
  getAdminStats,
} = require('../lib/stats');

const router = express.Router();

router.get(
  '/customer',
  verifyToken,
  requireRole('customer'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const stats = await getCustomerStats(db, req.user.id);
    res.status(200).json(stats);
  }),
);

router.get(
  '/manager',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const stats = await getManagerStats(db, req.user.id);
    res.status(200).json(stats);
  }),
);

router.get(
  '/admin',
  verifyToken,
  requireRole('admin'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const stats = await getAdminStats(db);
    res.status(200).json(stats);
  }),
);

module.exports = router;
