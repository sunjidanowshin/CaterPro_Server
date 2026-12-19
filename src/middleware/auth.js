const {
  getUserById,
  getUserByEmail,
  isUserActive,
  toPublicUser,
} = require('../lib/users');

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

function normalizeClaim(value) {
  return typeof value === 'string' ? value.trim() : '';
}

async function findUserFromPayload(payload) {
  const ids = [normalizeClaim(payload.sub), normalizeClaim(payload.id)].filter(
    Boolean,
  );
  const seen = new Set();

  for (const id of ids) {
    if (seen.has(id)) {
      continue;
    }

    seen.add(id);
    const user = await getUserById(id);

    if (user) {
      return user;
    }
  }

  const email = normalizeClaim(payload.email);

  if (email) {
    return getUserByEmail(email);
  }

  return null;
}

function logJwtError(error) {
  const code =
    (error && (error.code || error.name)) || 'UNKNOWN_JWT_ERROR';
  const message =
    (error && error.message) || String(error) || 'Unknown JWT verification error';
  console.error(`JWT verification failed [${code}]: ${message}`);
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
    // BetterAuth derives issuer/audience from its own base URL, which may not
    // match CLIENT_URL exactly. Verify the signature and time claims without
    // enforcing a strict issuer or audience.
    const result = await jwtVerify(token, keySet);
    payload = result.payload;
  } catch (error) {
    logJwtError(error);
    return res.status(401).json({ error: 'Invalid or expired token' });
  }

  try {
    const user = await findUserFromPayload(payload);

    if (!user) {
      console.error(
        'JWT verification failed: no user matched the token sub, id, or email claim',
      );
      return res.status(401).json({ error: 'Invalid or expired token' });
    }

    if (!isUserActive(user)) {
      return res.status(403).json({ error: 'Account is inactive' });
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
