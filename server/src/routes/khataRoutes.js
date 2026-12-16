import express from 'express';
import Customer from '../models/Customer.js';
import Supplier from '../models/Supplier.js';
import LedgerEntry from '../models/LedgerEntry.js';
import { requireAuth } from '../middleware/auth.js';
import { generateSequentialNumber } from '../utils/numberGen.js';

const router = express.Router();

// Overview of all Customer Udhaar (Receivables) & Supplier Payables
router.get('/summary', requireAuth, async (req, res, next) => {
  try {
    const { search = '' } = req.query;
    const regex = search.trim() ? new RegExp(search.trim(), 'i') : null;

    const custFilter = regex ? { $or: [{ name: regex }, { phone: regex }] } : {};
    const supFilter = { isActive: true, ...(regex ? { $or: [{ name: regex }, { phone: regex }] } : {}) };

    const [customers, suppliers] = await Promise.all([
      Customer.find(custFilter).sort({ creditBalance: -1, totalSpent: -1 }).lean(),
      Supplier.find(supFilter).sort({ payableBalance: -1, name: 1 }).lean(),
    ]);

    const totalReceivable = customers.reduce((sum, c) => sum + (c.creditBalance || 0), 0);
    const totalPayable = suppliers.reduce((sum, s) => sum + (s.payableBalance || 0), 0);

    res.json({
      totalReceivable: Math.round(totalReceivable),
      totalPayable: Math.round(totalPayable),
      customers,
      suppliers,
    });
  } catch (err) {
    next(err);
  }
});

// Get full statement / passbook for a Customer or Supplier
router.get('/party/:type/:id', requireAuth, async (req, res, next) => {
  try {
    const partyType = req.params.type === 'Supplier' ? 'Supplier' : 'Customer';
    const Model = partyType === 'Supplier' ? Supplier : Customer;

    const party = await Model.findById(req.params.id).lean();
    if (!party) {
      return res.status(404).json({ message: `${partyType} not found` });
    }

    const entries = await LedgerEntry.find({ partyType, partyId: party._id })
      .sort({ voucherDate: -1, createdAt: -1 })
      .limit(200)
      .lean();

    res.json({ partyType, party, entries });
  } catch (err) {
    next(err);
  }
});

// Record Cash/UPI Receipt from a Customer (reduces Udhaar)
router.post('/receipt', requireAuth, async (req, res, next) => {
  try {
    const { customerId, amount, paymentMode = 'Cash', notes = '' } = req.body;
    const numericAmt = Number(amount);
    if (!customerId || !Number.isFinite(numericAmt) || numericAmt <= 0) {
      return res.status(400).json({ message: 'Valid customer and positive amount are required' });
    }

    const customer = await Customer.findById(customerId);
    if (!customer) {
      return res.status(404).json({ message: 'Customer not found' });
    }

    customer.creditBalance = Math.round(((customer.creditBalance || 0) - numericAmt) * 100) / 100;
    await customer.save();

    const voucherNumber = await generateSequentialNumber(LedgerEntry, 'voucherNumber', 'RCPT');
    const entry = await LedgerEntry.create({
      voucherNumber,
      voucherDate: new Date(),
      partyType: 'Customer',
      partyId: customer._id,
      partyName: customer.name,
      partyPhone: customer.phone,
      voucherType: 'RECEIPT',
      debit: 0,
      credit: numericAmt,
      balanceAfter: customer.creditBalance,
      paymentMode,
      referenceNo: voucherNumber,
      notes: notes || `Payment received from ${customer.name}`,
      createdBy: req.user._id,
      createdByName: req.user.name,
    });

    res.status(201).json({ customer, entry });
  } catch (err) {
    next(err);
  }
});

// Record Payment to a Supplier (reduces Payable)
router.post('/payment', requireAuth, async (req, res, next) => {
  try {
    const { supplierId, amount, paymentMode = 'Bank', notes = '' } = req.body;
    const numericAmt = Number(amount);
    if (!supplierId || !Number.isFinite(numericAmt) || numericAmt <= 0) {
      return res.status(400).json({ message: 'Valid supplier and positive amount are required' });
    }

    const supplier = await Supplier.findById(supplierId);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    supplier.payableBalance = Math.round(((supplier.payableBalance || 0) - numericAmt) * 100) / 100;
    await supplier.save();

    const voucherNumber = await generateSequentialNumber(LedgerEntry, 'voucherNumber', 'PAY');
    const entry = await LedgerEntry.create({
      voucherNumber,
      voucherDate: new Date(),
      partyType: 'Supplier',
      partyId: supplier._id,
      partyName: supplier.name,
      partyPhone: supplier.phone,
      voucherType: 'PAYMENT',
      debit: numericAmt,
      credit: 0,
      balanceAfter: supplier.payableBalance,
      paymentMode,
      referenceNo: voucherNumber,
      notes: notes || `Payment made to ${supplier.name}`,
      createdBy: req.user._id,
      createdByName: req.user.name,
    });

    res.status(201).json({ supplier, entry });
  } catch (err) {
    next(err);
  }
});

export default router;
