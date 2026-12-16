import express from 'express';
import Garment from '../models/Garment.js';
import Invoice from '../models/Invoice.js';
import Customer from '../models/Customer.js';
import LedgerEntry from '../models/LedgerEntry.js';
import ShopSettings from '../models/ShopSettings.js';
import StockMovement from '../models/StockMovement.js';
import { requireAuth } from '../middleware/auth.js';
import { calculateInvoiceTotals } from '../utils/billingCalc.js';
import { generateSequentialNumber } from '../utils/numberGen.js';

const router = express.Router();

// List invoices with search & date filter
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { search, status, paymentMode, startDate, endDate, limit = 100 } = req.query;
    const filter = {};
    if (status && status !== 'All') filter.status = status;
    if (paymentMode && paymentMode !== 'All') filter.paymentMode = paymentMode;

    if (startDate || endDate) {
      filter.createdAt = {};
      if (startDate) filter.createdAt.$gte = new Date(startDate);
      if (endDate) {
        const end = new Date(endDate);
        end.setHours(23, 59, 59, 999);
        filter.createdAt.$lte = end;
      }
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { invoiceNumber: regex },
        { customerName: regex },
        { customerPhone: regex },
      ];
    }

    const invoices = await Invoice.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Number(limit) || 100))
      .lean();

    res.json(invoices);
  } catch (err) {
    next(err);
  }
});

// Get single invoice
router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const invoice = await Invoice.findById(req.params.id).lean();
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    res.json(invoice);
  } catch (err) {
    next(err);
  }
});

// Create invoice with atomic per-item stock deduction, Udhaar tracking & rollback on failure
router.post('/', requireAuth, async (req, res, next) => {
  const deductedItems = [];
  try {
    const {
      items,
      customerName = 'Walk-in Customer',
      customerPhone = '',
      customerGstin = '',
      billDiscountPercent = 0,
      billDiscountAmount = 0,
      paymentMode = 'Cash',
      paymentSplit = { cash: 0, upi: 0, card: 0 },
      amountPaid,
      gstMode,
      notes = '',
    } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: 'Invoice must contain at least one garment item' });
    }

    const cleanPhone = String(customerPhone || '').trim();
    const settings = (await ShopSettings.findOne().lean()) || {
      invoicePrefix: 'VH',
      gstMode: 'inclusive',
    };
    const resolvedGstMode = gstMode || settings.gstMode || 'inclusive';

    // Validate & atomically deduct stock for each line item
    const enrichedItems = [];
    for (const line of items) {
      const qty = Number(line.qty);
      if (!line.garmentId || !Number.isFinite(qty) || qty <= 0) {
        throw Object.assign(new Error('Invalid item or quantity in cart'), { statusCode: 400 });
      }

      const updatedGarment = await Garment.findOneAndUpdate(
        { _id: line.garmentId, isActive: true, stockQty: { $gte: qty } },
        { $inc: { stockQty: -qty } },
        { new: true }
      );

      if (!updatedGarment) {
        const existing = await Garment.findById(line.garmentId).lean();
        const itemLabel = existing ? `${existing.name} (${existing.size})` : line.garmentId;
        const avail = existing ? existing.stockQty : 0;
        throw Object.assign(
          new Error(`Insufficient stock for ${itemLabel}. Available: ${avail}, requested: ${qty}`),
          { statusCode: 400 }
        );
      }

      deductedItems.push({ garment: updatedGarment, qty });

      enrichedItems.push({
        garmentId: updatedGarment._id,
        name: updatedGarment.name,
        sku: updatedGarment.sku,
        size: updatedGarment.size,
        color: updatedGarment.color,
        hsnCode: updatedGarment.hsnCode,
        qty,
        mrp: updatedGarment.mrp,
        unitPrice:
          line.unitPrice != null && Number(line.unitPrice) >= 0
            ? Number(line.unitPrice)
            : updatedGarment.sellingPrice,
        discountPercent: Number(line.discountPercent || 0),
        discountAmount: Number(line.discountAmount || 0),
        gstRate: updatedGarment.gstRate,
      });
    }

    const totals = calculateInvoiceTotals({
      items: enrichedItems,
      billDiscountPercent,
      billDiscountAmount,
      gstMode: resolvedGstMode,
    });

    const defaultPaid = paymentMode === 'Credit' ? 0 : totals.grandTotal;
    const resolvedAmountPaid =
      amountPaid != null && amountPaid !== '' && Number(amountPaid) >= 0
        ? Number(amountPaid)
        : defaultPaid;

    const appliedPaid = Math.min(totals.grandTotal, resolvedAmountPaid);
    const dueAmount = Math.max(0, totals.grandTotal - appliedPaid);
    const changeReturned = Math.max(0, resolvedAmountPaid - totals.grandTotal);

    if (dueAmount > 0 && !cleanPhone) {
      throw Object.assign(
        new Error('Customer phone number is required for Credit / Udhaar or partial payment bills.'),
        { statusCode: 400 }
      );
    }

    // Upsert customer record if phone is provided
    let customerDoc = null;
    if (cleanPhone) {
      customerDoc = await Customer.findOneAndUpdate(
        { phone: cleanPhone },
        {
          $set: {
            name: customerName.trim() || 'Customer',
            gstin: customerGstin.trim().toUpperCase(),
          },
          $inc: {
            totalOrders: 1,
            totalSpent: totals.grandTotal,
            creditBalance: dueAmount,
          },
        },
        { upsert: true, new: true }
      );
    }

    const invoiceNumber = await generateSequentialNumber(
      Invoice,
      'invoiceNumber',
      settings.invoicePrefix || 'VH'
    );

    const invoice = await Invoice.create({
      invoiceNumber,
      customer: customerDoc ? customerDoc._id : null,
      customerName: customerName.trim() || 'Walk-in Customer',
      customerPhone: cleanPhone,
      customerGstin: customerGstin.trim().toUpperCase(),
      gstMode: resolvedGstMode,
      ...totals,
      paymentMode,
      paymentSplit,
      amountPaid: resolvedAmountPaid,
      dueAmount,
      changeReturned,
      notes,
      billedBy: req.user._id,
      billedByName: req.user.name,
    });

    if (customerDoc) {
      await LedgerEntry.create({
        voucherNumber: invoiceNumber,
        voucherDate: invoice.createdAt,
        partyType: 'Customer',
        partyId: customerDoc._id,
        partyName: customerDoc.name,
        partyPhone: customerDoc.phone,
        voucherType: 'SALE',
        debit: totals.grandTotal,
        credit: appliedPaid,
        balanceAfter: customerDoc.creditBalance,
        paymentMode,
        referenceNo: invoiceNumber,
        notes: dueAmount > 0 ? `Udhaar ₹${dueAmount} on bill` : 'Paid at billing counter',
        createdBy: req.user._id,
        createdByName: req.user.name,
      });
    }

    // Record stock movement ledger entries
    await StockMovement.insertMany(
      deductedItems.map(({ garment, qty }) => ({
        garment: garment._id,
        sku: garment.sku,
        garmentName: `${garment.name} (${garment.size}/${garment.color})`,
        type: 'SALE',
        qtyChange: -qty,
        previousQty: garment.stockQty + qty,
        newQty: garment.stockQty,
        referenceType: 'Invoice',
        referenceId: invoice.invoiceNumber,
        reason: `Sold on ${invoice.invoiceNumber}`,
        performedBy: req.user._id,
      }))
    );

    res.status(201).json(invoice);
  } catch (err) {
    // Roll back any already-deducted stock if a later item or save failed
    for (const { garment, qty } of deductedItems) {
      await Garment.findByIdAndUpdate(garment._id, { $inc: { stockQty: qty } }).catch(() => {});
    }
    if (err.statusCode) {
      return res.status(err.statusCode).json({ message: err.message });
    }
    next(err);
  }
});

// Cancel or mark invoice returned and restore stock to inventory
router.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const { status = 'CANCELLED', reason = 'Invoice cancelled' } = req.body;
    if (!['CANCELLED', 'RETURNED'].includes(status)) {
      return res.status(400).json({ message: 'Status must be CANCELLED or RETURNED' });
    }

    const invoice = await Invoice.findById(req.params.id);
    if (!invoice) {
      return res.status(404).json({ message: 'Invoice not found' });
    }
    if (invoice.status !== 'PAID') {
      return res.status(400).json({ message: `Invoice is already ${invoice.status}` });
    }

    for (const item of invoice.items) {
      const updatedGarment = await Garment.findByIdAndUpdate(
        item.garmentId,
        { $inc: { stockQty: item.qty } },
        { new: true }
      );
      if (updatedGarment) {
        await StockMovement.create({
          garment: updatedGarment._id,
          sku: updatedGarment.sku,
          garmentName: `${updatedGarment.name} (${updatedGarment.size}/${updatedGarment.color})`,
          type: status === 'RETURNED' ? 'RETURN' : 'CANCEL_SALE',
          qtyChange: item.qty,
          previousQty: updatedGarment.stockQty - item.qty,
          newQty: updatedGarment.stockQty,
          referenceType: 'Invoice',
          referenceId: invoice.invoiceNumber,
          reason,
          performedBy: req.user._id,
        });
      }
    }

    if (invoice.customer) {
      const dueReversal = invoice.dueAmount || 0;
      const updatedCust = await Customer.findByIdAndUpdate(
        invoice.customer,
        {
          $inc: {
            totalOrders: -1,
            totalSpent: -invoice.grandTotal,
            creditBalance: -dueReversal,
          },
        },
        { new: true }
      );
      if (updatedCust) {
        await LedgerEntry.create({
          voucherNumber: `RET-${invoice.invoiceNumber}`,
          voucherDate: new Date(),
          partyType: 'Customer',
          partyId: updatedCust._id,
          partyName: updatedCust.name,
          partyPhone: updatedCust.phone,
          voucherType: 'SALES_RETURN',
          debit: 0,
          credit: dueReversal,
          balanceAfter: updatedCust.creditBalance,
          paymentMode: invoice.paymentMode,
          referenceNo: invoice.invoiceNumber,
          notes: reason,
          createdBy: req.user._id,
          createdByName: req.user.name,
        });
      }
    }

    invoice.status = status;
    invoice.notes = [invoice.notes, reason].filter(Boolean).join(' | ');
    await invoice.save();

    res.json(invoice);
  } catch (err) {
    next(err);
  }
});

export default router;
