const express = require('express');
const { getDb } = require('../db');
const { asyncHandler } = require('../lib/errors');
const { PACKAGES_COLLECTION } = require('../lib/packages');
const {
  validateChatInput,
  buildContents,
  formatPackageContext,
  buildSystemInstruction,
  generateWithFallback,
} = require('../lib/ai');

const router = express.Router();

async function loadPackageContext() {
  try {
    const db = await getDb();
    const packages = await db
      .collection(PACKAGES_COLLECTION)
      .find({ status: 'available' })
      .sort({ featured: -1, createdAt: -1, _id: -1 })
      .limit(30)
      .toArray();

    return formatPackageContext(packages);
  } catch (error) {
    console.warn('AI package context unavailable:', error.message);
    return formatPackageContext([]);
  }
}

router.post(
  '/chat',
  asyncHandler(async (req, res) => {
    const { message, history } = validateChatInput(req.body);
    const packageContext = await loadPackageContext();
    const result = await generateWithFallback({
      apiKey: process.env.GEMINI_API_KEY,
      contents: buildContents(history, message),
      systemPrompt: buildSystemInstruction(packageContext),
    });

    res.status(200).json(result);
  }),
);

module.exports = router;
