const express = require('express');
const { getDb } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../lib/errors');
const { parseObjectId } = require('../lib/validation');
const {
  PACKAGES_COLLECTION,
  validatePackageInput,
  toPackage,
  addPackageReviewStats,
  resolveCategoryName,
  listPackages,
} = require('../lib/packages');
const { BOOKINGS_COLLECTION } = require('../lib/bookings');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const result = await listPackages(db, req.query, { publicOnly: true, defaultLimit: 9 });
    res.status(200).json(result);
  }),
);

router.get(
  '/featured',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const docs = await db
      .collection(PACKAGES_COLLECTION)
      .find({ status: 'available', featured: true })
      .sort({ createdAt: -1, _id: -1 })
      .limit(6)
      .toArray();

    res.status(200).json({
      items: await addPackageReviewStats(db, docs),
      total: docs.length,
    });
  }),
);

router.get(
  '/mine',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const result = await listPackages(
      db,
      { ...req.query, managerId: req.user.id },
      { publicOnly: false, defaultLimit: 20 },
    );
    res.status(200).json(result);
  }),
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const packageDoc = await db
      .collection(PACKAGES_COLLECTION)
      .findOne({ _id: id, status: 'available' });

    if (!packageDoc) {
      throw new HttpError(404, 'Package not found');
    }

    const [packageWithStats] = await addPackageReviewStats(db, [packageDoc]);
    res.status(200).json({ package: packageWithStats });
  }),
);

router.post(
  '/',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    if (req.body && req.body.featured !== undefined) {
      throw new HttpError(400, 'featured can only be changed by an admin');
    }

    const data = validatePackageInput(req.body);
    const db = await getDb();
    data.category = await resolveCategoryName(db, data.category);

    const now = new Date();
    const doc = {
      ...data,
      featured: false,
      managerId: String(req.user.id),
      managerName: req.user.name ?? '',
      businessName: req.user.businessName || req.user.name || '',
      createdAt: now,
      updatedAt: now,
    };

    const result = await db.collection(PACKAGES_COLLECTION).insertOne(doc);
    res.status(201).json({ package: toPackage({ ...doc, _id: result.insertedId }) });
  }),
);

router.put(
  '/:id',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');

    if (req.body && req.body.featured !== undefined) {
      throw new HttpError(400, 'featured can only be changed by an admin');
    }

    const data = validatePackageInput(req.body, { partial: true });

    if (Object.keys(data).length === 0) {
      throw new HttpError(400, 'At least one package field is required');
    }

    const db = await getDb();
    const collection = db.collection(PACKAGES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Package not found');
    }

    if (String(existing.managerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only update your own packages');
    }

    if (data.category !== undefined) {
      data.category = await resolveCategoryName(db, data.category);
    }

    await collection.updateOne(
      { _id: id },
      { $set: { ...data, updatedAt: new Date() } },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ package: toPackage(updated) });
  }),
);

router.delete(
  '/:id',
  verifyToken,
  requireRole('manager'),
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(PACKAGES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Package not found');
    }

    if (String(existing.managerId) !== String(req.user.id)) {
      throw new HttpError(403, 'You can only delete your own packages');
    }

    const bookingCount = await db
      .collection(BOOKINGS_COLLECTION)
      .countDocuments({ packageId: id });

    if (bookingCount > 0) {
      await collection.updateOne(
        { _id: id },
        { $set: { status: 'hidden', updatedAt: new Date() } },
      );
      const updated = await collection.findOne({ _id: id });

      return res.status(200).json({
        message: 'Package has bookings, so it was hidden instead of deleted',
        hidden: true,
        package: toPackage(updated),
      });
    }

    await collection.deleteOne({ _id: id });
    return res.status(200).json({ message: 'Package deleted', hidden: false });
  }),
);

module.exports = router;
