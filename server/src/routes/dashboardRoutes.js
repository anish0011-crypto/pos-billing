import express from 'express';
import Garment from '../models/Garment.js';
import Invoice from '../models/Invoice.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

router.get('/summary', requireAuth, async (_req, res, next) => {
  try {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const sevenDaysAgo = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 6);

    const [allGarments, paidInvoicesMonth, recentInvoices] = await Promise.all([
      Garment.find({ isActive: true }).lean(),
      Invoice.find({ status: 'PAID', createdAt: { $gte: startOfMonth } }).lean(),
      Invoice.find().sort({ createdAt: -1 }).limit(8).lean(),
    ]);

    let totalStockUnits = 0;
    let totalStockCostValue = 0;
    let totalStockRetailValue = 0;
    const lowStockItems = [];
    const categoryStatsMap = {};

    const costMap = new Map();
    for (const g of allGarments) {
      costMap.set(g._id.toString(), g.purchasePrice);
      totalStockUnits += g.stockQty;
      totalStockCostValue += g.stockQty * g.purchasePrice;
      totalStockRetailValue += g.stockQty * g.sellingPrice;

      if (g.stockQty <= g.lowStockThreshold) {
        lowStockItems.push(g);
      }

      if (!categoryStatsMap[g.category]) {
        categoryStatsMap[g.category] = { category: g.category, units: 0, stockValue: 0, itemsCount: 0 };
      }
      categoryStatsMap[g.category].units += g.stockQty;
      categoryStatsMap[g.category].stockValue += g.stockQty * g.sellingPrice;
      categoryStatsMap[g.category].itemsCount += 1;
    }

    let todaySales = 0;
    let todayInvoicesCount = 0;
    let monthSales = 0;
    let monthEstimatedProfit = 0;

    // Initialize 7-day trend buckets
    const dailyMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dailyMap.set(key, {
        date: key,
        label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric' }),
        sales: 0,
        bills: 0,
      });
    }

    for (const inv of paidInvoicesMonth) {
      const invDate = new Date(inv.createdAt);
      monthSales += inv.grandTotal;

      // Estimate gross profit: grandTotal - sum(purchasePrice * qty)
      let invCost = 0;
      for (const line of inv.items) {
        const unitCost = costMap.get(String(line.garmentId)) ?? 0;
        invCost += unitCost * line.qty;
      }
      monthEstimatedProfit += inv.grandTotal - invCost;

      if (invDate >= startOfToday) {
        todaySales += inv.grandTotal;
        todayInvoicesCount += 1;
      }

      if (invDate >= sevenDaysAgo) {
        const key = invDate.toISOString().slice(0, 10);
        if (dailyMap.has(key)) {
          const entry = dailyMap.get(key);
          entry.sales += inv.grandTotal;
          entry.bills += 1;
        }
      }
    }

    lowStockItems.sort((a, b) => a.stockQty - b.stockQty);

    res.json({
      kpis: {
        todaySales: Math.round(todaySales),
        todayInvoicesCount,
        monthSales: Math.round(monthSales),
        monthEstimatedProfit: Math.round(monthEstimatedProfit),
        totalSkus: allGarments.length,
        totalStockUnits,
        totalStockCostValue: Math.round(totalStockCostValue),
        totalStockRetailValue: Math.round(totalStockRetailValue),
        lowStockCount: lowStockItems.length,
      },
      salesTrend: Array.from(dailyMap.values()),
      categoryBreakdown: Object.values(categoryStatsMap),
      lowStockItems: lowStockItems.slice(0, 12),
      recentInvoices,
    });
  } catch (err) {
    next(err);
  }
});

export default router;
