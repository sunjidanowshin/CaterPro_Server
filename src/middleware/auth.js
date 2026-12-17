const { ObjectId } = require('mongodb');
const { getDb } = require('../db');

const USERS_COLLECTION = 'user';

let josePromise;
let jwks;
let jwksClientUrl;

function getClientUrl() {
  const clientUrl = (process.env.CLIENT_URL || '')
    .split(',')[0]
    .trim()
    .replace(/\/+$/, '');

  if (!clientUrl) {
    throw new Error('CLIENT_URL is not defined');
  }

  return clientUrl;
}

async function loadJose() {
  if (!josePromise) {
    josePromise = import('jose');
  }

  return josePromise;
}

async function getJwks(clientUrl) {
  if (!jwks || jwksClientUrl !== clientUrl) {
    const { createRemoteJWKSet } = await loadJose();
    jwks = createRemoteJWKSet(new URL(`${clientUrl}/api/auth/jwks`));
    jwksClientUrl = clientUrl;
  }

  return jwks;
}

function getBearerToken(req) {
  const header = req.headers.authorization;

  if (typeof header !== 'string') {
    return null;
  }

  const match = header.match(/^Bearer\s+(.+)$/i);
  return match ? match[1].trim() || null : null;
}

function buildUserFilter(userId) {
  const filters = [{ _id: userId }, { id: userId }];

  if (/^[a-f\d]{24}$/i.test(userId)) {
    filters.unshift({ _id: new ObjectId(userId) });
  }

  return { $or: filters };
}

function toPublicUser(user) {
  const rawId = user._id ?? user.id;
  const role = typeof user.role === 'string' ? user.role.trim().toLowerCase() : '';

  return {
    id: rawId != null ? String(rawId) : null,
    name: user.name ?? null,
    email: user.email ?? null,
    image: user.image ?? null,
    role: role || null,
  };
}

async function verifyToken(req, res, next) {
  const token = getBearerToken(req);

  if (!token) {
    return res.status(401).json({ error: 'Authentication required' });
  }

  let payload;

  try {
    const clientUrl = getClientUrl();
    const keySet = await getJwks(clientUrl);
    const { jwtVerify } = await loadJose();
    const result = await jwtVerify(token, keySet, {
      issuer: clientUrl,
      audience: clientUrl,
    });
    payload = result.payload;
  } catch (error) {
    console.warn('JWT verification failed:', error.message);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  const subject = payload.sub ?? payload.id;

  if (typeof subject !== 'string' || !subject) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  try {
    const db = await getDb();
    const user = await db
      .collection(USERS_COLLECTION)
      .findOne(buildUserFilter(subject));

    if (!user) {
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    req.user = toPublicUser(user);
    req.auth = payload;

    return next();
  } catch (error) {
    return next(error);
  }
}

function requireRole(...roles) {
  const allowedRoles = roles
    .flat()
    .map((role) => String(role).trim().toLowerCase());

  if (allowedRoles.length === 0) {
    throw new Error('requireRole requires at least one role');
  }

  return function authorizeRole(req, res, next) {
    if (!req.user) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const role =
      typeof req.user.role === 'string' ? req.user.role.trim().toLowerCase() : '';

    if (!allowedRoles.includes(role)) {
      return res.status(403).json({ error: 'Forbidden' });
    }

    return next();
  };
}

module.exports = {
  verifyToken,
  requireRole,
};
