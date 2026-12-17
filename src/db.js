const { MongoClient } = require('mongodb');

const DB_NAME = 'caterpro';

// Reuse the connection across requests and warm serverless invocations.
const cache =
  globalThis.__caterproDb ||
  (globalThis.__caterproDb = {
    client: null,
    db: null,
    connecting: null,
  });

async function connectDb() {
  if (cache.db) {
    return cache.db;
  }

  if (!cache.connecting) {
    const uri = process.env.MONGODB_URI;

    if (!uri) {
      throw new Error('MONGODB_URI is not defined');
    }

    const client = new MongoClient(uri, {
      serverSelectionTimeoutMS: 5000,
    });

    cache.connecting = client
      .connect()
      .then((connectedClient) => {
        cache.client = connectedClient;
        cache.db = connectedClient.db(DB_NAME);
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
  DB_NAME,
  connectDb,
  getDb,
  pingDb,
  closeDb,
};
