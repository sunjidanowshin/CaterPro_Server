require('dotenv').config({ quiet: true });

const { getDb, closeDb } = require('../src/db');
const {
  USERS_COLLECTION,
  getUserByEmail,
} = require('../src/lib/users');

async function makeAdmin() {
  const email = (process.argv[2] || '').trim();

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npm run make-admin -- <registered-email>');
    process.exitCode = 1;
    return;
  }

  const user = await getUserByEmail(email);

  if (!user) {
    console.error(
      `No user found with email "${email}". Register the account first, then run the command again.`,
    );
    process.exitCode = 1;
    return;
  }

  const db = await getDb();
  const filter = user._id != null ? { _id: user._id } : { id: user.id };
  await db.collection(USERS_COLLECTION).updateOne(filter, {
    $set: {
      role: 'admin',
      active: true,
      banned: false,
      updatedAt: new Date(),
    },
  });

  console.log(`Promoted ${user.email ?? email} to admin.`);
}

makeAdmin()
  .catch((error) => {
    console.error('Failed to promote user:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await closeDb();
    } catch (error) {
      console.error('Failed to close database connection:', error.message);
    }
  });
