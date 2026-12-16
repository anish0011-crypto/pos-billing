import express from 'express';
import Garment from '../models/Garment.js';
import Supplier from '../models/Supplier.js';
import Purchase from '../models/Purchase.js';
import LedgerEntry from '../models/LedgerEntry.js';
import StockMovement from '../models/StockMovement.js';
import { requireAuth } from '../middleware/auth.js';
import { generateSequentialNumber } from '../utils/numberGen.js';

const router = express.Router();

router.get('/', requireAuth, async (_req, res, next) => {
  try {
    const purchases = await Purchase.find().sort({ createdAt: -1 }).limit(100).lean();
    res.json(purchases);
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const {
      supplierId,
      supplierInvoiceNo = '',
      purchaseDate,
      items,
      paymentStatus = 'PAID',
      paidAmount,
      notes = '',
    } = req.body;

    if (!supplierId || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Supplier and at least one item are required' });
    }

    const supplier = await Supplier.findById(supplierId);
    if (!supplier) {
      return res.status(404).json({ message: 'Supplier not found' });
    }

    const purchaseItems = [];
    let totalAmount = 0;

    for (const line of items) {
      const qty = Number(line.qty);
      const purchasePrice = Number(line.purchasePrice);
      if (!line.garmentId || !Number.isFinite(qty) || qty <= 0 || purchasePrice < 0) {
        return res.status(400).json({ message: 'Invalid garment item, quantity, or price' });
      }

      const garment = await Garment.findByIdAndUpdate(
        line.garmentId,
        { $inc: { stockQty: qty }, $set: { purchasePrice } },
        { new: true }
      );
      if (!garment) {
        return res.status(404).json({ message: `Garment not found: ${line.garmentId}` });
      }

      const lineTotal = Math.round((qty * purchasePrice + Number.EPSILON) * 100) / 100;
      totalAmount += lineTotal;

      purchaseItems.push({
        garmentId: garment._id,
        name: garment.name,
        sku: garment.sku,
        size: garment.size,
        color: garment.color,
        qty,
        purchasePrice,
        lineTotal,
      });

      await StockMovement.create({
        garment: garment._id,
        sku: garment.sku,
        garmentName: `${garment.name} (${garment.size}/${garment.color})`,
        type: 'PURCHASE',
        qtyChange: qty,
        previousQty: garment.stockQty - qty,
        newQty: garment.stockQty,
        referenceType: 'Purchase',
        referenceId: supplierInvoiceNo || supplier.name,
        reason: `Stock inward from ${supplier.name}`,
        performedBy: req.user._id,
      });
    }

    const roundedTotal = Math.round((totalAmount + Number.EPSILON) * 100) / 100;
    let resolvedPaid = roundedTotal;
    if (paymentStatus === 'PENDING') {
      resolvedPaid = 0;
    } else if (paymentStatus === 'PARTIAL' && paidAmount != null) {
      resolvedPaid = Math.min(roundedTotal, Math.max(0, Number(paidAmount)));
    }
    const dueAmount = Math.max(0, roundedTotal - resolvedPaid);

    const purchaseNumber = await generateSequentialNumber(Purchase, 'purchaseNumber', 'PO');
    const purchase = await Purchase.create({
      purchaseNumber,
      supplier: supplier._id,
      supplierName: supplier.name,
      supplierInvoiceNo,
      purchaseDate: purchaseDate ? new Date(purchaseDate) : new Date(),
      items: purchaseItems,
      totalAmount: roundedTotal,
      paidAmount: resolvedPaid,
      dueAmount,
      paymentStatus,
      notes,
      createdBy: req.user._id,
    });

    supplier.payableBalance = (supplier.payableBalance || 0) + dueAmount;
    await supplier.save();

    await LedgerEntry.create({
      voucherNumber: purchaseNumber,
      voucherDate: purchase.purchaseDate,
      partyType: 'Supplier',
      partyId: supplier._id,
      partyName: supplier.name,
      partyPhone: supplier.phone,
      voucherType: 'PURCHASE',
      debit: resolvedPaid,
      credit: roundedTotal,
      balanceAfter: supplier.payableBalance,
      paymentMode: paymentStatus === 'PENDING' ? 'Credit' : 'Cash',
      referenceNo: supplierInvoiceNo || purchaseNumber,
      notes: dueAmount > 0 ? `Pending payable ₹${dueAmount}` : 'Paid in full',
      createdBy: req.user._id,
      createdByName: req.user.name,
    });

    res.status(201).json(purchase);
  } catch (err) {
    next(err);
  }
});

export default router;
