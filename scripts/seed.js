require('dotenv').config({ quiet: true });

const { getDb, closeDb } = require('../src/db');
const { ensureIndexes } = require('../src/lib/indexes');
const {
  STARTER_CATEGORIES,
  upsertStarterCategories,
} = require('./seed-categories');

async function seed() {
  const db = await getDb();
  const { inserted, updated } = await upsertStarterCategories(db);
  await ensureIndexes(db);

  console.log(
    `Seed complete: ${inserted} categories inserted, ${updated} updated, ${STARTER_CATEGORIES.length} total.`,
  );
}

seed()
  .catch((error) => {
    console.error('Seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await closeDb();
    } catch (error) {
      console.error('Failed to close database connection:', error.message);
    }
  });
