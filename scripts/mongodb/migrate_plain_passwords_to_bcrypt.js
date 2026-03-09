/**
 * One-off migration script:
 * Convert plain-text passwords ("Password123!") in `users` collection
 * to bcrypt hashes, so the auth route (which uses bcrypt.compare) works.
 *
 * Usage (from project root):
 *   1) Ensure you have a valid `.env` with MONGODB_URI set.
 *   2) Run:
 *        node ./scripts/mongodb/migrate_plain_passwords_to_bcrypt.js
 */

/* eslint-disable no-console */

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const path = require('path');
const dotenv = require('dotenv');

// Load environment variables from .env in project root
dotenv.config({ path: path.resolve(__dirname, '..', '..', '.env') });

const MONGODB_URI =
  process.env.MONGODB_URI || 'mongodb://localhost:27017/opsdash';

// Minimal User model definition for this script
const userSchema = new mongoose.Schema(
  {
    name: String,
    email: {
      type: String,
      required: true,
      unique: true,
    },
    password: {
      type: String,
      required: true,
    },
    role: String,
    isActive: Boolean,
    lastLogin: Date,
    refreshToken: String,
    updatedBy: mongoose.Schema.Types.ObjectId,
  },
  { timestamps: true, collection: 'users' }
);

const User = mongoose.model('User', userSchema);

async function run() {
  try {
    console.log('Connecting to MongoDB:', MONGODB_URI);
    await mongoose.connect(MONGODB_URI);
    console.log('Connected.');

    const PLAIN_PASSWORD = 'Password123!';

    // Only target users whose password is exactly the known plain-text value.
    const users = await User.find({ password: PLAIN_PASSWORD }).exec();
    console.log(`Found ${users.length} users with plain-text password.`);

    if (!users.length) {
      console.log('Nothing to migrate. Exiting.');
      return;
    }

    const saltRounds = 10;

    for (const user of users) {
      const hashed = await bcrypt.hash(PLAIN_PASSWORD, saltRounds);
      user.password = hashed;
      await user.save();
      console.log(`Migrated user ${user.email}`);
    }

    console.log('Done. All matching users now have bcrypt-hashed passwords.');
  } catch (err) {
    console.error('Migration failed:', err);
  } finally {
    await mongoose.disconnect();
    console.log('Disconnected from MongoDB.');
  }
}

run();

