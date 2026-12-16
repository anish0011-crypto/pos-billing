import mongoose from 'mongoose';

export const GARMENT_CATEGORIES = [
  'Men',
  'Women',
  'Kids',
  'Ethnic',
  'Winterwear',
  'Accessories',
];

const garmentSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    brand: { type: String, trim: true, default: '' },
    category: { type: String, enum: GARMENT_CATEGORIES, required: true },
    subCategory: { type: String, trim: true, default: 'General' },
    size: { type: String, required: true, trim: true },
    color: { type: String, required: true, trim: true },
    sku: { type: String, required: true, unique: true, uppercase: true, trim: true },
    hsnCode: { type: String, trim: true, default: '6205' },
    gstRate: { type: Number, default: 5, min: 0, max: 28 },
    purchasePrice: { type: Number, required: true, min: 0 },
    mrp: { type: Number, required: true, min: 0 },
    sellingPrice: { type: Number, required: true, min: 0 },
    stockQty: { type: Number, required: true, min: 0, default: 0 },
    lowStockThreshold: { type: Number, default: 5, min: 0 },
    supplier: { type: mongoose.Schema.Types.ObjectId, ref: 'Supplier', default: null },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

garmentSchema.index({ name: 'text', brand: 'text', sku: 'text', color: 'text', subCategory: 'text' });

export default mongoose.model('Garment', garmentSchema);
