const { MongoClient } = require('mongodb');

// Reuse the connection across requests and warm serverless invocations.
const cache =
  globalThis.__mongoDbCache ||
  (globalThis.__mongoDbCache = {
    client: null,
    db: null,
    connecting: null,
  });

function getDatabaseName(uri) {
  const connectionString = typeof uri === 'string' ? uri.trim() : '';
  const schemeMatch = /^mongodb(?:\+srv)?:\/\//i.exec(connectionString);

  if (!schemeMatch) {
    throw new Error('MONGODB_URI must start with mongodb:// or mongodb+srv://');
  }

  const withoutQuery = connectionString.split('?')[0];
  const authorityAndPath = withoutQuery.slice(schemeMatch[0].length);
  const pathIndex = authorityAndPath.indexOf('/');
  const rawDatabaseName =
    pathIndex === -1 ? '' : authorityAndPath.slice(pathIndex + 1);

  if (!rawDatabaseName) {
    throw new Error('MONGODB_URI must include a database name in its path');
  }

  let databaseName;

  try {
    databaseName = decodeURIComponent(rawDatabaseName);
  } catch {
    throw new Error('MONGODB_URI contains an invalid database name');
  }

  if (!databaseName) {
    throw new Error('MONGODB_URI must include a database name in its path');
  }

  return databaseName;
}

async function connectDb() {
  if (cache.db) {
    return cache.db;
  }

  if (!cache.connecting) {
    const uri = (process.env.MONGODB_URI || '').trim();

    if (!uri) {
      throw new Error('MONGODB_URI is not defined');
    }

    const databaseName = getDatabaseName(uri);
    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
    });

    cache.connecting = client
      .connect()
      .then((connectedClient) => {
        cache.client = connectedClient;
        cache.db = connectedClient.db(databaseName);
        return cache.db;
      })
      .catch((error) => {
        cache.client = null;
        cache.db = null;
        cache.connecting = null;
        throw error;
      });
  }

  return cache.connecting;
}

async function getDb() {
  return connectDb();
}

async function pingDb() {
  const db = await connectDb();
  await db.command({ ping: 1 });
}

async function closeDb() {
  const client = cache.client;

  cache.client = null;
  cache.db = null;
  cache.connecting = null;

  if (client) {
    await client.close();
  }
}

module.exports = {
  getDatabaseName,
  connectDb,
  getDb,
  pingDb,
  closeDb,
};
