// Creates the Master Admin login (or promotes a customer account). Run once:
//   ADMIN_LOGIN_EMAIL=you@example.com ADMIN_LOGIN_PASSWORD='a-strong-password' npm run create-admin
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../models/User.js';

const { ADMIN_LOGIN_EMAIL: email, ADMIN_LOGIN_PASSWORD: password } = process.env;

if (!email || !password || password.length < 8) {
  console.error('Set ADMIN_LOGIN_EMAIL and ADMIN_LOGIN_PASSWORD (at least 8 characters).');
  process.exit(1);
}

await connectDB();
const user = (await User.findOne({ email })) || new User({ name: 'Master Admin', email });
if (user.role === 'franchise_owner') {
  console.error('That email belongs to a franchise owner. Use a different one.');
  process.exitCode = 1;
} else {
  user.role = 'admin';
  user.isActive = true;
  user.passwordHash = password;
  user.passwordChangedAt = new Date();
  await user.save();
  console.log(`Admin account ready: ${email}`);
}
await mongoose.disconnect();
