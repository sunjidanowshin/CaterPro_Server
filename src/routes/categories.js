const express = require('express');
const { getDb } = require('../db');
const { asyncHandler } = require('../lib/errors');
const { CATEGORIES_COLLECTION, toCategory } = require('../lib/categories');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const categories = await db
      .collection(CATEGORIES_COLLECTION)
      .find({})
      .sort({ name: 1 })
      .toArray();

    res.status(200).json({ categories: categories.map(toCategory) });
  }),
);

module.exports = router;
