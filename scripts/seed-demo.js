require('dotenv').config({ quiet: true });

const { getDb, closeDb } = require('../src/db');
const { getUserByEmail } = require('../src/lib/users');
const { PACKAGES_COLLECTION } = require('../src/lib/packages');
const { REVIEWS_COLLECTION } = require('../src/lib/reviews');
const { ensureIndexes } = require('../src/lib/indexes');
const { upsertStarterCategories } = require('./seed-categories');

const WEDDING_IMAGE =
  'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=1200&q=80';
const CORPORATE_IMAGE =
  'https://images.unsplash.com/photo-1511578314322-379afb476865?auto=format&fit=crop&w=1200&q=80';
const BIRTHDAY_IMAGE =
  'https://images.unsplash.com/photo-1530103862676-de8c9debad1d?auto=format&fit=crop&w=1200&q=80';
const OUTDOOR_IMAGE =
  'https://images.unsplash.com/photo-1478145046317-39f10e56b5e9?auto=format&fit=crop&w=1200&q=80';
const FAMILY_IMAGE =
  'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=1200&q=80';

function item(name, description, foodCategory) {
  return { name, description, foodCategory, image: null };
}

const DEMO_PACKAGES = [
  {
    name: 'Royal Wedding Feast',
    description:
      'A grand wedding catering package with aromatic kacchi biryani, grilled starters, traditional sweets, and refreshing borhani for large celebrations.',
    category: 'Wedding Catering',
    image: WEDDING_IMAGE,
    pricePerPerson: 1250,
    minGuests: 60,
    featured: true,
    additionalInfo:
      'Includes uniformed serving staff, buffet setup, and complimentary bride and groom table service.',
    menuItems: [
      item('Chicken Biryani', 'Fragrant basmati rice layered with spiced chicken.', 'Main Course'),
      item('Beef Kacchi', 'Slow-cooked mutton-style beef kacchi with tender meat.', 'Main Course'),
      item('Murgh Malai Tikka', 'Creamy chargrilled chicken tikka skewers.', 'Appetizer'),
      item('Cucumber Raita', 'Chilled yogurt with cucumber and fresh herbs.', 'Side Dish'),
      item('Tandoori Naan', 'Soft clay-oven flatbread brushed with butter.', 'Bread'),
      item('Garden Salad', 'Crisp greens with tomato, cucumber, and lemon dressing.', 'Salad'),
      item('Zarda Pulao', 'Sweet saffron rice with raisins and nuts.', 'Dessert'),
      item('Borhani', 'Traditional spiced yogurt drink served chilled.', 'Beverage'),
    ],
  },
  {
    name: 'Elegant Nikah Catering',
    description:
      'A refined wedding menu featuring morog polao, slow-cooked beef bhuna, kebab platters, and creamy firni for intimate wedding ceremonies.',
    category: 'Wedding Catering',
    image: WEDDING_IMAGE,
    pricePerPerson: 850,
    minGuests: 40,
    featured: false,
    additionalInfo: 'Customizable for nikah ceremonies with separate serving arrangements on request.',
    menuItems: [
      item('Morog Polao', 'Aromatic chicken pulao cooked with whole spices and ghee.', 'Main Course'),
      item('Beef Bhuna', 'Rich, slow-cooked beef curry with roasted spices.', 'Main Course'),
      item('Shami Kebab', 'Pan-seared lentil and beef patties with mint chutney.', 'Appetizer'),
      item('Plain Rice', 'Steamed fragrant basmati rice.', 'Side Dish'),
      item('Garden Salad', 'Fresh seasonal vegetables with a light dressing.', 'Salad'),
      item('Firni', 'Creamy ground-rice pudding topped with pistachios.', 'Dessert'),
      item('Lemonade', 'Freshly squeezed lemonade with mint.', 'Beverage'),
    ],
  },
  {
    name: 'Grand Reception Buffet',
    description:
      'A lavish reception buffet with lamb roast, chicken curry, live kebab stations, assorted breads, and decadent mango mousse.',
    category: 'Wedding Catering',
    image: WEDDING_IMAGE,
    pricePerPerson: 1600,
    minGuests: 80,
    featured: true,
    additionalInfo: 'Includes two live cooking stations, elegant chafing dishes, and dessert display.',
    menuItems: [
      item('Lamb Roast', 'Herb-marinated roast lamb carved to order.', 'Main Course'),
      item('Chicken Curry', 'Tender chicken in a fragrant onion-tomato gravy.', 'Main Course'),
      item('Vegetable Pakora', 'Crispy mixed vegetable fritters with tamarind sauce.', 'Appetizer'),
      item('Pulao Rice', 'Fragrant rice with caramelized onions and whole spices.', 'Side Dish'),
      item('Tandoori Naan', 'Assorted freshly baked naan breads.', 'Bread'),
      item('Mint Chutney', 'Cool mint and coriander chutney.', 'Side Dish'),
      item('Mango Mousse', 'Airy mango mousse served in individual cups.', 'Dessert'),
      item('Masala Cha', 'Spiced milk tea brewed with cardamom and ginger.', 'Beverage'),
    ],
  },
  {
    name: 'Executive Business Lunch',
    description:
      'A productive corporate lunch with grilled chicken, garlic rice, market vegetables, and a light dessert, delivered on time for meetings.',
    category: 'Corporate Catering',
    image: CORPORATE_IMAGE,
    pricePerPerson: 650,
    minGuests: 20,
    featured: true,
    additionalInfo: 'Individually boxed portions available for boardrooms and training sessions.',
    menuItems: [
      item('Grilled Chicken', 'Herb-seasoned chicken breast with lemon butter.', 'Main Course'),
      item('Garlic Rice', 'Steamed rice tossed with roasted garlic and herbs.', 'Side Dish'),
      item('Mixed Vegetables', 'Seasonal vegetables sautéed in olive oil.', 'Side Dish'),
      item('Dinner Roll', 'Soft baked dinner roll with butter.', 'Bread'),
      item('Fresh Fruit Cup', 'Assorted seasonal fruits in a light syrup.', 'Dessert'),
      item('Iced Tea', 'Chilled black tea with lemon and mint.', 'Beverage'),
    ],
  },
  {
    name: 'Conference Catering Package',
    description:
      'All-day conference catering with sandwich platters, wraps, fried rice, soup, salad, and freshly brewed coffee for meetings and seminars.',
    category: 'Corporate Catering',
    image: CORPORATE_IMAGE,
    pricePerPerson: 480,
    minGuests: 30,
    featured: false,
    additionalInfo: 'Morning and afternoon tea service available as an optional add-on.',
    menuItems: [
      item('Chicken Sandwich', 'Roasted chicken and lettuce on soft sandwich bread.', 'Appetizer'),
      item('Vegetable Wrap', 'Crisp vegetables and hummus in a flour tortilla.', 'Appetizer'),
      item('Chicken Fried Rice', 'Wok-tossed rice with chicken and spring onions.', 'Main Course'),
      item('Egg Drop Soup', 'Light chicken broth with silky egg ribbons.', 'Side Dish'),
      item('Garden Salad', 'Mixed greens with cherry tomatoes and cucumber.', 'Salad'),
      item('Chocolate Brownie', 'Fudgy chocolate brownie square.', 'Dessert'),
      item('Brewed Coffee', 'Freshly brewed hot coffee with milk and sugar.', 'Beverage'),
    ],
  },
  {
    name: 'Annual Corporate Gala',
    description:
      'A premium corporate gala dinner with herb-crusted fish, roast beef, stuffed mushrooms, classic sides, and a chocolate cake finale.',
    category: 'Corporate Catering',
    image: CORPORATE_IMAGE,
    pricePerPerson: 1750,
    minGuests: 100,
    featured: true,
    additionalInfo: 'Formal plated dinner service with dedicated event captain and dietary accommodations.',
    menuItems: [
      item('Herb Crusted Fish', 'Pan-seared fish fillet with herb crust and lemon cream.', 'Main Course'),
      item('Roast Beef', 'Tender roast beef with rich pepper jus.', 'Main Course'),
      item('Stuffed Mushroom', 'Baked mushrooms with cheese and herb stuffing.', 'Appetizer'),
      item('Rosemary Potato', 'Roasted baby potatoes with rosemary and sea salt.', 'Side Dish'),
      item('Caesar Salad', 'Romaine lettuce, parmesan, and garlic croutons.', 'Salad'),
      item('Assorted Breads', 'Selection of artisan rolls and butter.', 'Bread'),
      item('Chocolate Cake', 'Layered dark chocolate cake with ganache.', 'Dessert'),
      item('Sparkling Lemonade', 'Fizzy lemonade with fresh citrus slices.', 'Beverage'),
    ],
  },
  {
    name: 'Birthday Bash Deluxe',
    description:
      'A crowd-pleasing birthday spread with sliders, nuggets, creamy pasta, cheesy fries, and a celebration cake for guests of all ages.',
    category: 'Birthday Catering',
    image: BIRTHDAY_IMAGE,
    pricePerPerson: 550,
    minGuests: 25,
    featured: true,
    additionalInfo: 'Includes themed cake display table and colorful party tableware.',
    menuItems: [
      item('Chicken Nuggets', 'Golden crispy chicken nuggets with dipping sauce.', 'Appetizer'),
      item('Mini Sliders', 'Juicy beef sliders in soft mini buns.', 'Appetizer'),
      item('Spaghetti Bolognese', 'Pasta tossed in a rich beef tomato sauce.', 'Main Course'),
      item('Cheesy Fries', 'Crispy fries topped with melted cheese.', 'Side Dish'),
      item('Coleslaw', 'Creamy shredded cabbage and carrot salad.', 'Salad'),
      item('Birthday Cake', 'Vanilla celebration cake with buttercream frosting.', 'Dessert'),
      item('Fruit Punch', 'Chilled tropical fruit punch.', 'Beverage'),
    ],
  },
  {
    name: 'Kids Party Catering',
    description:
      'A fun and fuss-free kids party menu with chicken strips, mini pizzas, butter corn, cupcakes, and chocolate milkshakes.',
    category: 'Birthday Catering',
    image: BIRTHDAY_IMAGE,
    pricePerPerson: 380,
    minGuests: 20,
    featured: false,
    additionalInfo: 'Nut-free preparation available on request for children with allergies.',
    menuItems: [
      item('Crispy Chicken Strips', 'Tender chicken strips in a crunchy coating.', 'Appetizer'),
      item('Mini Pizza', 'Personal cheese and tomato pizzas.', 'Main Course'),
      item('Butter Corn', 'Sweet corn kernels tossed in butter.', 'Side Dish'),
      item('Fairy Bread', 'Soft bread topped with butter and colorful sprinkles.', 'Bread'),
      item('Cupcake', 'Mini vanilla cupcakes with swirl frosting.', 'Dessert'),
      item('Chocolate Milkshake', 'Creamy cold chocolate milkshake.', 'Beverage'),
    ],
  },
  {
    name: 'Picnic Basket Catering',
    description:
      'A fresh outdoor picnic menu with chicken cutlets, club sandwiches, potato salad, seasonal fruit, and limeade packed for easy serving.',
    category: 'Outdoor Catering',
    image: OUTDOOR_IMAGE,
    pricePerPerson: 420,
    minGuests: 20,
    featured: false,
    additionalInfo: 'Delivered in compostable picnic boxes with serving napkins and cutlery.',
    menuItems: [
      item('Chicken Cutlet', 'Crisp breaded chicken cutlet with tomato chutney.', 'Appetizer'),
      item('Club Sandwich', 'Triple-decker sandwich with chicken, egg, and lettuce.', 'Main Course'),
      item('Potato Salad', 'Creamy potato salad with herbs and spring onion.', 'Side Dish'),
      item('Seasonal Fruit', 'Fresh sliced fruit platter.', 'Salad'),
      item('Muffin', 'Soft chocolate chip muffin.', 'Dessert'),
      item('Fresh Limeade', 'Chilled limeade with a hint of mint.', 'Beverage'),
    ],
  },
  {
    name: 'Garden Party Outdoor Grill',
    description:
      'A lively outdoor grill package with chicken skewers, seekh kebab, grilled fish, herb rice, pita, and Greek salad prepared on site.',
    category: 'Outdoor Catering',
    image: OUTDOOR_IMAGE,
    pricePerPerson: 980,
    minGuests: 50,
    featured: true,
    additionalInfo: 'Includes live charcoal grill station and shaded serving counter setup.',
    menuItems: [
      item('Grilled Chicken Skewers', 'Charred chicken skewers with smoky spice rub.', 'Appetizer'),
      item('Beef Seekh Kebab', 'Minced beef kebabs grilled on skewers.', 'Main Course'),
      item('Grilled Fish', 'Whole fish fillets grilled with lemon and herbs.', 'Main Course'),
      item('Herb Rice', 'Fluffy rice with parsley and roasted garlic.', 'Side Dish'),
      item('Pita Bread', 'Warm pita bread with garlic sauce.', 'Bread'),
      item('Greek Salad', 'Feta, olives, cucumber, and tomato salad.', 'Salad'),
      item('Grilled Pineapple', 'Caramelized pineapple slices with mint.', 'Dessert'),
      item('Mint Lemonade', 'Fresh lemonade blended with mint leaves.', 'Beverage'),
    ],
  },
  {
    name: 'Family Reunion Feast',
    description:
      'A hearty family reunion menu with chicken roast, beef curry, polao, aloo bhaji, and traditional sweets for shared celebration.',
    category: 'Family Gathering Catering',
    image: FAMILY_IMAGE,
    pricePerPerson: 720,
    minGuests: 35,
    featured: false,
    additionalInfo: 'Large family-style serving trays with optional waiter service.',
    menuItems: [
      item('Chicken Roast', 'Slow-roasted chicken with aromatic spice marinade.', 'Main Course'),
      item('Beef Curry', 'Tender beef in a home-style onion gravy.', 'Main Course'),
      item('Aloo Bhaji', 'Spiced potato stir-fry with green chilies.', 'Side Dish'),
      item('Polao Rice', 'Fragrant sweet-and-savory pulao rice.', 'Side Dish'),
      item('Mixed Pickle', 'Tangy assorted pickle condiment.', 'Side Dish'),
      item('Rosogolla', 'Soft milk dumplings in light sugar syrup.', 'Dessert'),
      item('Sweet Lassi', 'Chilled sweet yogurt drink.', 'Beverage'),
    ],
  },
  {
    name: 'Homestyle Anniversary Dinner',
    description:
      'A warm anniversary dinner with fish fry, chicken kosha, basmati rice, dal tadka, and creamy payesh for a memorable family evening.',
    category: 'Family Gathering Catering',
    image: FAMILY_IMAGE,
    pricePerPerson: 520,
    minGuests: 20,
    featured: false,
    additionalInfo: 'Comforting homestyle preparation with mild spice levels on request.',
    menuItems: [
      item('Fish Fry', 'Crisp marinated fish fillets with lemon wedges.', 'Appetizer'),
      item('Chicken Kosha', 'Slow-cooked chicken in a thick caramelized gravy.', 'Main Course'),
      item('Basmati Rice', 'Steamed long-grain basmati rice.', 'Side Dish'),
      item('Dal Tadka', 'Yellow lentils tempered with cumin and garlic.', 'Side Dish'),
      item('Payesh', 'Traditional rice pudding with raisins and nuts.', 'Dessert'),
      item('Masala Lemonade', 'Spiced lemonade with roasted cumin.', 'Beverage'),
    ],
  },
];

const SAMPLE_REVIEWS = [
  {
    customerName: 'Nusrat Jahan',
    rating: 5,
    comment:
      'The wedding feast was outstanding. The kacchi and borhani were the highlight of our reception.',
  },
  {
    customerName: 'Tanvir Ahmed',
    rating: 4,
    comment:
      'Our corporate lunch arrived exactly on time and every box was fresh, warm, and well presented.',
  },
  {
    customerName: 'Sadia Rahman',
    rating: 5,
    comment:
      'The birthday spread looked amazing and the cake table was a huge hit with our guests.',
  },
  {
    customerName: 'Rakib Hasan',
    rating: 5,
    comment:
      'The outdoor grill setup was professional and the grilled fish and kebabs were delicious.',
  },
  {
    customerName: 'Farhana Islam',
    rating: 4,
    comment:
      'Comforting homestyle food with generous portions. Our whole family enjoyed the reunion dinner.',
  },
  {
    customerName: 'Mehedi Karim',
    rating: 5,
    comment:
      'Beautiful presentation, friendly staff, and authentic flavours. We will definitely book again.',
  },
];

async function seedDemo() {
  const email = (process.argv[2] || '').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npm run seed-demo -- <manager-email>');
    process.exitCode = 1;
    return;
  }

  const user = await getUserByEmail(email);

  if (!user) {
    console.error(
      `No user found with email "${email}". Register the manager account first, then run the command again.`,
    );
    process.exitCode = 1;
    return;
  }

  const role =
    typeof user.role === 'string' ? user.role.trim().toLowerCase() : '';

  if (role !== 'manager') {
    console.error(
      `User "${user.email ?? email}" must have role "manager" to receive demo data (found "${role || 'none'}").`,
    );
    process.exitCode = 1;
    return;
  }

  const db = await getDb();
  const managerId = String(user._id ?? user.id);
  const collection = db.collection(PACKAGES_COLLECTION);
  const existingPackages = await collection.countDocuments({ managerId });

  if (existingPackages > 0) {
    console.log(
      `Demo seed skipped: manager ${user.email ?? email} already has ${existingPackages} package(s).`,
    );
    return;
  }

  await upsertStarterCategories(db);
  await ensureIndexes(db);

  const now = new Date();
  const managerName = user.name ?? '';
  const businessName = user.businessName || user.name || 'CaterPro Demo Catering';
  const docs = DEMO_PACKAGES.map((pkg, index) => {
    const timestamp = new Date(now.getTime() - index * 60 * 60 * 1000);

    return {
      ...pkg,
      status: 'available',
      managerId,
      managerName,
      businessName,
      createdAt: timestamp,
      updatedAt: timestamp,
    };
  });

  const result = await collection.insertMany(docs);
  const insertedIds = Object.values(result.insertedIds);
  const insertedPackages = insertedIds.map((id, index) => ({
    ...docs[index],
    _id: id,
  }));
  const featuredCount = docs.filter((pkg) => pkg.featured === true).length;

  const reviewCollection = db.collection(REVIEWS_COLLECTION);
  const existingReviews = await reviewCollection.countDocuments({});
  let reviewsInserted = 0;

  if (existingReviews === 0) {
    const reviewDocs = SAMPLE_REVIEWS.map((review, index) => {
      const demoPackage = insertedPackages[index % insertedPackages.length];
      const timestamp = new Date(now.getTime() - index * 2 * 60 * 60 * 1000);

      return {
        packageId: demoPackage._id,
        packageName: demoPackage.name,
        packageImage: demoPackage.image,
        customerName: review.customerName,
        customerImage: null,
        rating: review.rating,
        comment: review.comment,
        createdAt: timestamp,
        updatedAt: timestamp,
      };
    });

    const reviewResult = await reviewCollection.insertMany(reviewDocs);
    reviewsInserted = Object.keys(reviewResult.insertedIds).length;
  }

  console.log(
    `Demo seed complete for ${user.email ?? email}: ${insertedPackages.length} packages inserted (${featuredCount} featured), ${reviewsInserted} sample reviews inserted${
      existingReviews > 0 ? ' (reviews already exist, skipped)' : ''
    }.`,
  );
}

seedDemo()
  .catch((error) => {
    console.error('Demo seed failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await closeDb();
    } catch (error) {
      console.error('Failed to close database connection:', error.message);
    }
  });
