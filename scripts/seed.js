require('dotenv').config({ quiet: true });

const { getDb, closeDb } = require('../src/db');
const { CATEGORIES_COLLECTION } = require('../src/lib/categories');
const { PACKAGES_COLLECTION } = require('../src/lib/packages');
const { BOOKINGS_COLLECTION } = require('../src/lib/bookings');
const { USERS_COLLECTION } = require('../src/lib/users');

const CATEGORIES = [
  {
    name: 'Wedding Catering',
    description:
      'Elegant multi-course catering for weddings, receptions, and engagement ceremonies.',
    image:
      'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Corporate Catering',
    description:
      'Professional catering for meetings, conferences, office parties, and corporate events.',
    image:
      'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Birthday Catering',
    description:
      'Festive menus, snacks, and desserts for birthday parties and milestone celebrations.',
    image:
      'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Outdoor Catering',
    description:
      'Fresh and convenient catering for picnics, outdoor gatherings, and open-air events.',
    image:
      'https://images.unsplash.com/photo-1478145046317-39f10e56b5e9?auto=format&fit=crop&w=1200&q=80',
  },
  {
    name: 'Family Gathering Catering',
    description:
      'Comforting homemade-style menus for family reunions, anniversaries, and get-togethers.',
    image:
      'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80',
  },
];

async function seed() {
  const db = await getDb();
  const categories = db.collection(CATEGORIES_COLLECTION);
  let inserted = 0;
  let updated = 0;

  for (const category of CATEGORIES) {
    const now = new Date();
    const result = await categories.updateOne(
      { name: category.name },
      {
        $set: {
          name: category.name,
          description: category.description,
          image: category.image,
          updatedAt: now,
        },
        $setOnInsert: { createdAt: now },
      },
      { upsert: true },
    );

    if (result.upsertedCount > 0) {
      inserted += 1;
    } else if (result.modifiedCount > 0) {
      updated += 1;
    }
  }

  await Promise.all([
    categories.createIndex({ name: 1 }),
    db.collection(PACKAGES_COLLECTION).createIndex({
      status: 1,
      category: 1,
      pricePerPerson: 1,
    }),
    db
      .collection(PACKAGES_COLLECTION)
      .createIndex({ featured: 1, status: 1, createdAt: -1 }),
    db
      .collection(PACKAGES_COLLECTION)
      .createIndex({ managerId: 1, createdAt: -1 }),
    db
      .collection(BOOKINGS_COLLECTION)
      .createIndex({ customerId: 1, createdAt: -1 }),
    db
      .collection(BOOKINGS_COLLECTION)
      .createIndex({ managerId: 1, createdAt: -1 }),
    db.collection(BOOKINGS_COLLECTION).createIndex({ packageId: 1 }),
    db.collection(BOOKINGS_COLLECTION).createIndex({ createdAt: -1 }),
    db.collection(USERS_COLLECTION).createIndex({ role: 1 }),
  ]);

  console.log(
    `Seed complete: ${inserted} categories inserted, ${updated} updated, ${CATEGORIES.length} total.`,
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
