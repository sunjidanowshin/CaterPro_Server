const express = require('express');
const { getDb } = require('../db');
const { verifyToken, requireRole } = require('../middleware/auth');
const { HttpError, asyncHandler } = require('../lib/errors');
const {
  requireObjectBody,
  requiredEnum,
  requiredBoolean,
  parseObjectId,
  parsePagination,
  escapeRegex,
} = require('../lib/validation');
const {
  USERS_COLLECTION,
  getUserById,
  toAdminUser,
} = require('../lib/users');
const {
  CATEGORIES_COLLECTION,
  validateCategoryInput,
  findCategoryByName,
  toCategory,
} = require('../lib/categories');
const {
  PACKAGES_COLLECTION,
  validatePackageInput,
  toPackage,
  resolveCategoryName,
  listPackages,
} = require('../lib/packages');
const { BOOKINGS_COLLECTION, buildBookingFilter, listBookings } = require('../lib/bookings');

const router = express.Router();

const USER_ROLES = ['admin', 'manager', 'customer'];

router.use(verifyToken, requireRole('admin'));

router.get(
  '/users',
  asyncHandler(async (req, res) => {
    const { page, limit } = parsePagination(req.query, {
      defaultLimit: 20,
      maxLimit: 100,
    });
    const filter = {};

    if (req.query.search !== undefined && String(req.query.search).trim() !== '') {
      const search = String(req.query.search).trim();

      if (search.length > 120) {
        throw new HttpError(400, 'search must be at most 120 characters');
      }

      const regex = { $regex: escapeRegex(search), $options: 'i' };
      filter.$or = [{ name: regex }, { email: regex }];
    }

    if (req.query.role !== undefined && req.query.role !== '') {
      const role = requiredEnum(
        String(req.query.role).toLowerCase(),
        'role',
        USER_ROLES,
      );
      filter.role = { $regex: `^${role}$`, $options: 'i' };
    }

    const db = await getDb();
    const collection = db.collection(USERS_COLLECTION);
    const [total, docs] = await Promise.all([
      collection.countDocuments(filter),
      collection
        .find(filter)
        .sort({ name: 1, _id: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .toArray(),
    ]);

    res.status(200).json({
      items: docs.map(toAdminUser),
      total,
      page,
      pages: Math.ceil(total / limit),
    });
  }),
);

router.patch(
  '/users/:id/role',
  asyncHandler(async (req, res) => {
    const body = requireObjectBody(req.body);
    const role = requiredEnum(body.role, 'role', USER_ROLES);
    const target = await getUserById(req.params.id);

    if (!target) {
      throw new HttpError(404, 'User not found');
    }

    const targetId = String(target._id ?? target.id);

    if (targetId === String(req.user.id) && role !== 'admin') {
      throw new HttpError(400, 'You cannot change your own admin role');
    }

    const db = await getDb();
    const targetFilter = target._id != null ? { _id: target._id } : { id: target.id };
    await db.collection(USERS_COLLECTION).updateOne(targetFilter, {
      $set: { role, updatedAt: new Date() },
    });

    const updated = await getUserById(targetId);
    res.status(200).json({ user: toAdminUser(updated) });
  }),
);

router.patch(
  '/users/:id/active',
  asyncHandler(async (req, res) => {
    const body = requireObjectBody(req.body);
    const active = requiredBoolean(body.active, 'active');
    const target = await getUserById(req.params.id);

    if (!target) {
      throw new HttpError(404, 'User not found');
    }

    const targetId = String(target._id ?? target.id);

    if (targetId === String(req.user.id) && !active) {
      throw new HttpError(400, 'You cannot deactivate your own account');
    }

    const db = await getDb();
    const targetFilter = target._id != null ? { _id: target._id } : { id: target.id };
    await db.collection(USERS_COLLECTION).updateOne(targetFilter, {
      $set: { active, banned: !active, updatedAt: new Date() },
    });

    const updated = await getUserById(targetId);
    res.status(200).json({ user: toAdminUser(updated) });
  }),
);

router.post(
  '/categories',
  asyncHandler(async (req, res) => {
    const data = validateCategoryInput(req.body);
    const db = await getDb();
    const existing = await findCategoryByName(db, data.name);

    if (existing) {
      throw new HttpError(409, 'Category already exists');
    }

    const now = new Date();
    const doc = { ...data, createdAt: now, updatedAt: now };
    const result = await db.collection(CATEGORIES_COLLECTION).insertOne(doc);

    res.status(201).json({
      category: toCategory({ ...doc, _id: result.insertedId }),
    });
  }),
);

router.put(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const data = validateCategoryInput(req.body);
    const db = await getDb();
    const collection = db.collection(CATEGORIES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Category not found');
    }

    const duplicate = await findCategoryByName(db, data.name, id);

    if (duplicate) {
      throw new HttpError(409, 'Category already exists');
    }

    await collection.updateOne(
      { _id: id },
      { $set: { ...data, updatedAt: new Date() } },
    );

    const updated = await collection.findOne({ _id: id });
    res.status(200).json({ category: toCategory(updated) });
  }),
);

router.delete(
  '/categories/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(CATEGORIES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Category not found');
    }

    const packageCount = await db.collection(PACKAGES_COLLECTION).countDocuments({
      category: { $regex: `^${escapeRegex(existing.name)}$`, $options: 'i' },
    });

    if (packageCount > 0) {
      throw new HttpError(
        409,
        `Category is used by ${packageCount} package(s) and cannot be deleted`,
      );
    }

    await collection.deleteOne({ _id: id });
    res.status(200).json({ message: 'Category deleted' });
  }),
);

router.get(
  '/packages',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const result = await listPackages(db, req.query, {
      publicOnly: false,
      defaultLimit: 20,
    });
    res.status(200).json(result);
  }),
);

router.patch(
  '/packages/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const data = validatePackageInput(req.body, {
      partial: true,
      allowFeatured: true,
    });

    if (Object.keys(data).length === 0) {
      throw new HttpError(400, 'At least one package field is required');
    }

    const db = await getDb();
    const collection = db.collection(PACKAGES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Package not found');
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
  '/packages/:id',
  asyncHandler(async (req, res) => {
    const id = parseObjectId(req.params.id, 'id');
    const db = await getDb();
    const collection = db.collection(PACKAGES_COLLECTION);
    const existing = await collection.findOne({ _id: id });

    if (!existing) {
      throw new HttpError(404, 'Package not found');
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

router.get(
  '/bookings',
  asyncHandler(async (req, res) => {
    const db = await getDb();
    const filter = buildBookingFilter(req.query);
    const result = await listBookings(db, filter, req.query);
    res.status(200).json(result);
  }),
);

module.exports = router;
