import dotenv from 'dotenv';
dotenv.config();

import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Garment from '../models/Garment.js';
import Supplier from '../models/Supplier.js';
import Customer from '../models/Customer.js';
import Invoice from '../models/Invoice.js';
import Purchase from '../models/Purchase.js';
import StockMovement from '../models/StockMovement.js';
import ShopSettings from '../models/ShopSettings.js';
import { ensureDefaultData } from './seedHelper.js';

async function runSeed() {
  try {
    await connectDB();
    await Promise.all([
      User.deleteMany({}),
      Garment.deleteMany({}),
      Supplier.deleteMany({}),
      Customer.deleteMany({}),
      Invoice.deleteMany({}),
      Purchase.deleteMany({}),
      StockMovement.deleteMany({}),
      ShopSettings.deleteMany({}),
    ]);

    await ensureDefaultData({ forceDemoSeed: true });
    console.log('Database seeded successfully with Garments Shop demo data!');
  } catch (err) {
    console.error('Seed error:', err);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
}

runSeed();
