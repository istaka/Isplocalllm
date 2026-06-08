import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import { config } from '../config';
import { User } from '../models';

async function seed(): Promise<void> {
  await mongoose.connect(config.mongodbUri);

  const adminExists = await User.findOne({ email: 'admin@swashlc.com' });
  if (!adminExists) {
    const passwordHash = await bcrypt.hash('Admin@123', 12);
    await User.create({
      email: 'admin@swashlc.com',
      passwordHash,
      name: 'System Admin',
      role: 'admin',
    });
    console.log('Admin user created: admin@swashlc.com / Admin@123');
  } else {
    console.log('Admin user already exists');
  }

  await mongoose.disconnect();
}

seed().catch(console.error);
