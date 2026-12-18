const { CATEGORIES_COLLECTION } = require('../src/lib/categories');

const STARTER_CATEGORIES = [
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

async function upsertStarterCategories(db) {
  const categories = db.collection(CATEGORIES_COLLECTION);
  let inserted = 0;
  let updated = 0;

  for (const category of STARTER_CATEGORIES) {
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

  return { inserted, updated };
}

module.exports = {
  STARTER_CATEGORIES,
  upsertStarterCategories,
};
