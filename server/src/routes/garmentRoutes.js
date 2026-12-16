import express from 'express';
import Garment, { GARMENT_CATEGORIES } from '../models/Garment.js';
import StockMovement from '../models/StockMovement.js';
import { requireAuth } from '../middleware/auth.js';

const router = express.Router();

function buildSku(name, size, color) {
  const clean = (val, len) =>
    String(val || 'X')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, len) || 'X';
  const rand = Math.floor(100 + Math.random() * 900);
  return `${clean(name, 4)}-${clean(size, 3)}-${clean(color, 3)}-${rand}`;
}

// List garments with filtering (search, category, size, stock status)
router.get('/', requireAuth, async (req, res, next) => {
  try {
    const { search, category, size, stockStatus, includeInactive } = req.query;
    const filter = {};
    if (includeInactive !== 'true') {
      filter.isActive = true;
    }
    if (category && category !== 'All') {
      filter.category = category;
    }
    if (size && size !== 'All') {
      filter.size = size;
    }
    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { name: regex },
        { brand: regex },
        { sku: regex },
        { color: regex },
        { subCategory: regex },
      ];
    }

    let items = await Garment.find(filter)
      .populate('supplier', 'name phone')
      .sort({ createdAt: -1 })
      .lean();

    if (stockStatus === 'low') {
      items = items.filter((g) => g.stockQty > 0 && g.stockQty <= g.lowStockThreshold);
    } else if (stockStatus === 'out') {
      items = items.filter((g) => g.stockQty === 0);
    } else if (stockStatus === 'in') {
      items = items.filter((g) => g.stockQty > 0);
    }

    res.json({ items, categories: GARMENT_CATEGORIES });
  } catch (err) {
    next(err);
  }
});

// Lookup single garment by exact SKU / barcode for fast POS scanning
router.get('/sku/:sku', requireAuth, async (req, res, next) => {
  try {
    const sku = req.params.sku.trim().toUpperCase();
    const garment = await Garment.findOne({ sku, isActive: true }).lean();
    if (!garment) {
      return res.status(404).json({ message: `No active garment found for SKU ${sku}` });
    }
    res.json(garment);
  } catch (err) {
    next(err);
  }
});

// Stock movement ledger
router.get('/movements', requireAuth, async (req, res, next) => {
  try {
    const { garmentId, limit = 100 } = req.query;
    const filter = garmentId ? { garment: garmentId } : {};
    const movements = await StockMovement.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(500, Number(limit) || 100))
      .populate('performedBy', 'name')
      .lean();
    res.json(movements);
  } catch (err) {
    next(err);
  }
});

// Create a garment (or bulk-create multiple sizes in one shot if sizes array is passed)
router.post('/', requireAuth, async (req, res, next) => {
  try {
    const {
      name,
      brand = '',
      category,
      subCategory = 'General',
      size,
      sizes,
      color,
      sku,
      hsnCode = '6205',
      gstRate = 5,
      purchasePrice,
      mrp,
      sellingPrice,
      stockQty = 0,
      lowStockThreshold = 5,
      supplier = null,
    } = req.body;

    if (!name || !category || !color || purchasePrice == null || mrp == null || sellingPrice == null) {
      return res.status(400).json({ message: 'Missing required garment fields' });
    }

    const sizeList = Array.isArray(sizes) && sizes.length > 0 ? sizes : [size];
    if (!sizeList[0]) {
      return res.status(400).json({ message: 'At least one size is required' });
    }

    const created = [];
    for (const sz of sizeList) {
      const resolvedSku =
        sizeList.length === 1 && sku ? sku.trim().toUpperCase() : buildSku(name, sz, color);

      const garment = await Garment.create({
        name: name.trim(),
        brand: brand.trim(),
        category,
        subCategory: subCategory.trim() || 'General',
        size: String(sz).trim(),
        color: color.trim(),
        sku: resolvedSku,
        hsnCode,
        gstRate: Number(gstRate),
        purchasePrice: Number(purchasePrice),
        mrp: Number(mrp),
        sellingPrice: Number(sellingPrice),
        stockQty: Number(stockQty || 0),
        lowStockThreshold: Number(lowStockThreshold ?? 5),
        supplier: supplier || null,
      });

      if (garment.stockQty > 0) {
        await StockMovement.create({
          garment: garment._id,
          sku: garment.sku,
          garmentName: `${garment.name} (${garment.size}/${garment.color})`,
          type: 'OPENING',
          qtyChange: garment.stockQty,
          previousQty: 0,
          newQty: garment.stockQty,
          referenceType: 'Manual',
          reason: 'Opening stock',
          performedBy: req.user._id,
        });
      }
      created.push(garment);
    }

    res.status(201).json(created.length === 1 ? created[0] : { items: created });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'SKU already exists. Please use a unique SKU.' });
    }
    next(err);
  }
});

// Update garment details (non-stock fields or direct metadata)
router.put('/:id', requireAuth, async (req, res, next) => {
  try {
    const allowedFields = [
      'name',
      'brand',
      'category',
      'subCategory',
      'size',
      'color',
      'sku',
      'hsnCode',
      'gstRate',
      'purchasePrice',
      'mrp',
      'sellingPrice',
      'lowStockThreshold',
      'supplier',
      'isActive',
    ];
    const updates = {};
    for (const key of allowedFields) {
      if (req.body[key] !== undefined) {
        updates[key] = req.body[key];
      }
    }
    if (updates.supplier === '') updates.supplier = null;

    const garment = await Garment.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!garment) {
      return res.status(404).json({ message: 'Garment not found' });
    }
    res.json(garment);
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'SKU already exists' });
    }
    next(err);
  }
});

// Adjust stock quantity with movement audit trail
router.post('/:id/adjust-stock', requireAuth, async (req, res, next) => {
  try {
    const { type, qty, reason = '' } = req.body;
    const numericQty = Number(qty);
    if (!Number.isFinite(numericQty) || numericQty <= 0) {
      return res.status(400).json({ message: 'Adjustment quantity must be greater than 0' });
    }
    if (!['ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'RETURN'].includes(type)) {
      return res.status(400).json({ message: 'Invalid stock adjustment type' });
    }

    const garment = await Garment.findById(req.params.id);
    if (!garment) {
      return res.status(404).json({ message: 'Garment not found' });
    }

    const delta = type === 'ADJUSTMENT_OUT' ? -numericQty : numericQty;
    const previousQty = garment.stockQty;
    const newQty = previousQty + delta;

    if (newQty < 0) {
      return res.status(400).json({
        message: `Insufficient stock. Available: ${previousQty}, requested deduction: ${numericQty}`,
      });
    }

    garment.stockQty = newQty;
    await garment.save();

    const movement = await StockMovement.create({
      garment: garment._id,
      sku: garment.sku,
      garmentName: `${garment.name} (${garment.size}/${garment.color})`,
      type,
      qtyChange: delta,
      previousQty,
      newQty,
      referenceType: 'Manual',
      reason: reason || (type === 'ADJUSTMENT_OUT' ? 'Damage / Stock out' : 'Manual restock'),
      performedBy: req.user._id,
    });

    res.json({ garment, movement });
  } catch (err) {
    next(err);
  }
});

// Soft-delete / archive garment
router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const garment = await Garment.findByIdAndUpdate(
      req.params.id,
      { isActive: false },
      { new: true }
    );
    if (!garment) {
      return res.status(404).json({ message: 'Garment not found' });
    }
    res.json({ message: 'Garment archived', id: garment._id });
  } catch (err) {
    next(err);
  }
});

export default router;
