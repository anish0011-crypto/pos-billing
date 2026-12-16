import express from 'express';
import Supplier from '../models/Supplier.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const suppliers = await Supplier.find({ isActive: true }).sort({ name: 1 }).lean();
    res.json(suppliers);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { name, contactPerson, phone, email, gstin, address, notes } = req.body;
    if (!name || !phone) {
      return res.status(400).json({ message: 'Supplier name and phone are required' });
    }
    const supplier = await Supplier.create({
      name,
      contactPerson,
      phone,
      email,
      gstin,
      address,
      notes,
    });
    res.status(201).json(supplier);
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const supplier = await Supplier.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
    res.json(supplier);
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const supplier = await Supplier.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!supplier) return res.status(404).json({ message: 'Supplier not found' });
    res.json({ message: 'Supplier removed' });
  } catch (err) {
    next(err);
  }
});

export default router;
