const { ObjectId } = require('mongodb');
const { getDb } = require('../db');
const { escapeRegex } = require('./validation');

const USERS_COLLECTION = 'user';

function buildUserFilter(userId) {
  const filters = [{ _id: userId }, { id: userId }];

  if (typeof userId === 'string' && /^[a-f\d]{24}$/i.test(userId)) {
    filters.unshift({ _id: new ObjectId(userId) });
  }

  return { $or: filters };
}

function isUserActive(user) {
  return user.active !== false && user.banned !== true;
}

function toPublicUser(user) {
  const rawId = user._id ?? user.id;
  const role = typeof user.role === 'string' ? user.role.trim().toLowerCase() : '';

  return {
    id: rawId != null ? String(rawId) : null,
    name: user.name ?? null,
    email: user.email ?? null,
    image: user.image ?? null,
    phone: user.phone ?? null,
    role: role || null,
    businessName: user.businessName ?? null,
    businessDescription: user.businessDescription ?? null,
    address: user.address ?? null,
    businessImage: user.businessImage ?? null,
    active: isUserActive(user),
  };
}

function toAdminUser(user) {
  return {
    ...toPublicUser(user),
    banned: user.banned === true,
    createdAt: user.createdAt ?? null,
    updatedAt: user.updatedAt ?? null,
  };
}

async function getUserById(userId) {
  const db = await getDb();
  return db.collection(USERS_COLLECTION).findOne(buildUserFilter(userId));
}

async function getUserByEmail(email) {
  const db = await getDb();
  return db.collection(USERS_COLLECTION).findOne({
    email: { $regex: `^${escapeRegex(email)}$`, $options: 'i' },
  });
}

module.exports = {
  USERS_COLLECTION,
  buildUserFilter,
  isUserActive,
  toPublicUser,
  toAdminUser,
  getUserById,
  getUserByEmail,
};
