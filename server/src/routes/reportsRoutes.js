import express from 'express';
import Invoice from '../models/Invoice.js';
import Purchase from '../models/Purchase.js';
import LedgerEntry from '../models/LedgerEntry.js';
import Garment from '../models/Garment.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

// Day Book (Roznamcha) — combines all daily Sales, Purchases, Customer Receipts & Supplier Payments
router.get('/daybook', requireAuth, async (req, res, next) => {
  try {
    const dateStr = req.query.date || new Date().toISOString().slice(0, 10);
    const typeFilter = req.query.type || 'All';

    const start = new Date(dateStr);
    start.setHours(0, 0, 0, 0);
    const end = new Date(dateStr);
    end.setHours(23, 59, 59, 999);

    const [invoices, purchases, vouchers] = await Promise.all([
      Invoice.find({ createdAt: { $gte: start, $lte: end } }).lean(),
      Purchase.find({ createdAt: { $gte: start, $lte: end } }).lean(),
      LedgerEntry.find({
        voucherType: { $in: ['RECEIPT', 'PAYMENT'] },
        voucherDate: { $gte: start, $lte: end },
      }).lean(),
    ]);

    const entries = [];
    let cashIn = 0;
    let digitalIn = 0;
    let cashOut = 0;
    let totalSales = 0;
    let totalCreditGiven = 0;

    for (const inv of invoices) {
      if (inv.status === 'PAID') {
        totalSales += inv.grandTotal;
        const collected = Math.min(inv.grandTotal, inv.amountPaid ?? inv.grandTotal);
        totalCreditGiven += inv.dueAmount || 0;
        if (inv.paymentMode === 'Cash') cashIn += collected;
        else if (['UPI', 'Card'].includes(inv.paymentMode)) digitalIn += collected;
      }
      entries.push({
        id: inv._id,
        time: inv.createdAt,
        voucherNo: inv.invoiceNumber,
        type: inv.status === 'PAID' ? 'SALE' : inv.status,
        particulars: `${inv.customerName}${inv.customerPhone ? ` (${inv.customerPhone})` : ''}`,
        mode: inv.paymentMode,
        inflow: inv.status === 'PAID' ? Math.min(inv.grandTotal, inv.amountPaid ?? inv.grandTotal) : 0,
        outflow: 0,
        billAmount: inv.grandTotal,
        dueAmount: inv.dueAmount || 0,
        notes: `${inv.items.length} item(s)`,
      });
    }

    for (const po of purchases) {
      const paid = po.paidAmount ?? (po.paymentStatus === 'PENDING' ? 0 : po.totalAmount);
      cashOut += paid;
      entries.push({
        id: po._id,
        time: po.createdAt,
        voucherNo: po.purchaseNumber,
        type: 'PURCHASE',
        particulars: po.supplierName,
        mode: po.paymentStatus === 'PENDING' ? 'Credit' : 'Cash/Bank',
        inflow: 0,
        outflow: paid,
        billAmount: po.totalAmount,
        dueAmount: po.dueAmount || 0,
        notes: po.supplierInvoiceNo ? `Bill #${po.supplierInvoiceNo}` : `${po.items.length} SKU(s)`,
      });
    }

    for (const v of vouchers) {
      if (v.voucherType === 'RECEIPT') {
        if (v.paymentMode === 'Cash') cashIn += v.credit;
        else digitalIn += v.credit;
        entries.push({
          id: v._id,
          time: v.voucherDate,
          voucherNo: v.voucherNumber,
          type: 'RECEIPT',
          particulars: `${v.partyName} (Udhaar Collection)`,
          mode: v.paymentMode,
          inflow: v.credit,
          outflow: 0,
          billAmount: v.credit,
          dueAmount: 0,
          notes: v.notes,
        });
      } else if (v.voucherType === 'PAYMENT') {
        cashOut += v.debit;
        entries.push({
          id: v._id,
          time: v.voucherDate,
          voucherNo: v.voucherNumber,
          type: 'PAYMENT',
          particulars: `${v.partyName} (Supplier Payment)`,
          mode: v.paymentMode,
          inflow: 0,
          outflow: v.debit,
          billAmount: v.debit,
          dueAmount: 0,
          notes: v.notes,
        });
      }
    }

    entries.sort((a, b) => new Date(b.time) - new Date(a.time));

    const filtered =
      typeFilter === 'All' ? entries : entries.filter((e) => e.type === typeFilter);

    res.json({
      date: dateStr,
      summary: {
        totalSales: Math.round(totalSales),
        cashIn: Math.round(cashIn),
        digitalIn: Math.round(digitalIn),
        cashOut: Math.round(cashOut),
        totalCreditGiven: Math.round(totalCreditGiven),
        netCashRegister: Math.round(cashIn - cashOut),
        voucherCount: entries.length,
      },
      entries: filtered,
    });
  } catch (err) {
    next(err);
  }
});

// GST & Profit Summary Report (GSTR-1 Ready + Item Margin)
router.get('/gst', requireAuth, async (req, res, next) => {
  try {
    const now = new Date();
    const defaultStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString().slice(0, 10);
    const defaultEnd = now.toISOString().slice(0, 10);

    const startDate = req.query.startDate || defaultStart;
    const endDate = req.query.endDate || defaultEnd;

    const start = new Date(startDate);
    start.setHours(0, 0, 0, 0);
    const end = new Date(endDate);
    end.setHours(23, 59, 59, 999);

    const [invoices, garments] = await Promise.all([
      Invoice.find({ status: 'PAID', createdAt: { $gte: start, $lte: end } }).lean(),
      Garment.find().lean(),
    ]);

    const costMap = new Map(garments.map((g) => [String(g._id), g.purchasePrice]));

    let totalBills = 0;
    let totalTaxable = 0;
    let totalCgst = 0;
    let totalSgst = 0;
    let totalGrand = 0;
    let totalCost = 0;

    const slabMap = new Map();
    const hsnMap = new Map();
    const itemProfitMap = new Map();

    for (const inv of invoices) {
      totalBills += 1;
      totalTaxable += inv.taxableTotal;
      totalCgst += inv.cgstTotal;
      totalSgst += inv.sgstTotal;
      totalGrand += inv.grandTotal;

      for (const line of inv.items) {
        const rateKey = `${line.gstRate}%`;
        if (!slabMap.has(rateKey)) {
          slabMap.set(rateKey, {
            gstRate: line.gstRate,
            taxableAmount: 0,
            cgstAmount: 0,
            sgstAmount: 0,
            totalAmount: 0,
          });
        }
        const slab = slabMap.get(rateKey);
        slab.taxableAmount += line.taxableAmount;
        slab.cgstAmount += line.cgstAmount;
        slab.sgstAmount += line.sgstAmount;
        slab.totalAmount += line.lineTotal;

        const hsnKey = `${line.hsnCode || '6205'}-${line.gstRate}`;
        if (!hsnMap.has(hsnKey)) {
          hsnMap.set(hsnKey, {
            hsnCode: line.hsnCode || '6205',
            gstRate: line.gstRate,
            qty: 0,
            taxableAmount: 0,
            cgstAmount: 0,
            sgstAmount: 0,
            totalAmount: 0,
          });
        }
        const hsn = hsnMap.get(hsnKey);
        hsn.qty += line.qty;
        hsn.taxableAmount += line.taxableAmount;
        hsn.cgstAmount += line.cgstAmount;
        hsn.sgstAmount += line.sgstAmount;
        hsn.totalAmount += line.lineTotal;

        const unitCost = costMap.get(String(line.garmentId)) ?? 0;
        const lineCost = unitCost * line.qty;
        totalCost += lineCost;

        const skuKey = line.sku;
        if (!itemProfitMap.has(skuKey)) {
          itemProfitMap.set(skuKey, {
            sku: line.sku,
            name: line.name,
            size: line.size,
            color: line.color,
            qtySold: 0,
            revenue: 0,
            cost: 0,
            profit: 0,
          });
        }
        const ip = itemProfitMap.get(skuKey);
        ip.qtySold += line.qty;
        ip.revenue += line.lineTotal;
        ip.cost += lineCost;
        ip.profit += line.lineTotal - lineCost;
      }
    }

    const roundFields = (obj) => ({
      ...obj,
      taxableAmount: Math.round(obj.taxableAmount * 100) / 100,
      cgstAmount: Math.round(obj.cgstAmount * 100) / 100,
      sgstAmount: Math.round(obj.sgstAmount * 100) / 100,
      totalAmount: Math.round(obj.totalAmount * 100) / 100,
    });

    res.json({
      range: { startDate, endDate },
      totals: {
        totalBills,
        totalTaxable: Math.round(totalTaxable * 100) / 100,
        totalCgst: Math.round(totalCgst * 100) / 100,
        totalSgst: Math.round(totalSgst * 100) / 100,
        totalGst: Math.round((totalCgst + totalSgst) * 100) / 100,
        totalGrand: Math.round(totalGrand),
        totalCost: Math.round(totalCost),
        estimatedGrossProfit: Math.round(totalGrand - totalCost),
      },
      slabBreakdown: Array.from(slabMap.values())
        .map(roundFields)
        .sort((a, b) => a.gstRate - b.gstRate),
      hsnSummary: Array.from(hsnMap.values())
        .map(roundFields)
        .sort((a, b) => b.totalAmount - a.totalAmount),
      topSellingItems: Array.from(itemProfitMap.values())
        .map((x) => ({
          ...x,
          revenue: Math.round(x.revenue),
          cost: Math.round(x.cost),
          profit: Math.round(x.profit),
        }))
        .sort((a, b) => b.revenue - a.revenue),
    });
  } catch (err) {
    next(err);
  }
});

export default router;
