const express = require('express');
const { getDb } = require('../db');
const { verifyToken } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../lib/errors');
const {
  requireObjectBody,
  requiredString,
  optionalString,
  nullableUrl,
  nullablePhone,
} = require('../lib/validation');
const {
  USERS_COLLECTION,
  buildUserFilter,
  getUserById,
  toPublicUser,
} = require('../lib/users');

const router = express.Router();

const MANAGER_PROFILE_FIELDS = [
  'businessName',
  'businessDescription',
  'address',
  'businessImage',
];

router.get('/', verifyToken, (req, res) => {
  res.status(200).json({ user: req.user });
});

router.patch(
  '/',
  verifyToken,
  asyncHandler(async (req, res) => {
    const body = requireObjectBody(req.body);
    const updates = {};

    if (body.name !== undefined) {
      updates.name = requiredString(body.name, 'name', { max: 100 });
    }

    if (body.image !== undefined) {
      updates.image = nullableUrl(body.image, 'image');
    }

    if (body.phone !== undefined) {
      updates.phone = nullablePhone(body.phone, 'phone');
    }

    for (const field of MANAGER_PROFILE_FIELDS) {
      if (body[field] !== undefined && req.user.role !== 'manager') {
        throw new HttpError(403, `${field} can only be updated by managers`);
      }
    }

    if (req.user.role === 'manager') {
      if (body.businessName !== undefined) {
        updates.businessName = optionalString(body.businessName, 'businessName', {
          max: 120,
        });
      }

      if (body.businessDescription !== undefined) {
        updates.businessDescription = optionalString(
          body.businessDescription,
          'businessDescription',
          { max: 1000 },
        );
      }

      if (body.address !== undefined) {
        updates.address = optionalString(body.address, 'address', { max: 300 });
      }

      if (body.businessImage !== undefined) {
        updates.businessImage = nullableUrl(body.businessImage, 'businessImage');
      }
    }

    if (Object.keys(updates).length === 0) {
      throw new HttpError(400, 'At least one profile field is required');
    }

    updates.updatedAt = new Date();

    const db = await getDb();
    await db
      .collection(USERS_COLLECTION)
      .updateOne(buildUserFilter(req.user.id), { $set: updates });

    const user = await getUserById(req.user.id);
    res.status(200).json({ user: toPublicUser(user) });
  }),
);

module.exports = router;
