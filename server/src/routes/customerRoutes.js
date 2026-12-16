import express from 'express';
import Customer from '../models/Customer.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { search } = req.query;
    const filter = {};
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ name: regex }, { phone: regex }];
    }
    const customers = await Customer.find(filter).sort({ totalSpent: -1 }).limit(100).lean();
    res.json(customers);
  } catch (err) {
    next(err);
  }
});

export default router;
