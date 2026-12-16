require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');

const email = process.argv[2];

async function makeAdmin() {
  if (!email) {
    throw new Error('Usage: npm run make-admin -- <registered-email>');
  }
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI must be set');
  }

  await mongoose.connect(process.env.MONGO_URI);
  const user = await User.findOne({ email: email.trim() });
  if (!user) {
    throw new Error(`No registered user found for ${email}`);
  }

  user.role = 'admin';
  await user.save();
  console.log(`${user.email} is now an admin.`);
}

makeAdmin()
  .catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  });
