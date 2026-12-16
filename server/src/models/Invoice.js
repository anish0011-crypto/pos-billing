import mongoose from 'mongoose';

const invoiceItemSchema = new mongoose.Schema(
  {
    garmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Garment', required: true },
    name: { type: String, required: true },
    sku: { type: String, required: true },
    size: { type: String, required: true },
    color: { type: String, required: true },
    hsnCode: { type: String, default: '6205' },
    qty: { type: Number, required: true, min: 1 },
    mrp: { type: Number, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    discountPercent: { type: Number, default: 0, min: 0, max: 100 },
    discountAmount: { type: Number, default: 0, min: 0 },
    gstRate: { type: Number, default: 5, min: 0 },
    taxableAmount: { type: Number, required: true },
    cgstAmount: { type: Number, required: true },
    sgstAmount: { type: Number, required: true },
    lineTotal: { type: Number, required: true },
  },
  { _id: false }
);

const invoiceSchema = new mongoose.Schema(
  {
    invoiceNumber: { type: String, required: true, unique: true, trim: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'Customer', default: null },
    customerName: { type: String, default: 'Walk-in Customer', trim: true },
    customerPhone: { type: String, default: '', trim: true },
    customerGstin: { type: String, default: '', trim: true, uppercase: true },
    gstMode: { type: String, enum: ['inclusive', 'exclusive'], default: 'inclusive' },
    items: { type: [invoiceItemSchema], required: true, validate: (v) => v.length > 0 },
    subtotal: { type: Number, required: true },
    itemDiscountTotal: { type: Number, default: 0 },
    billDiscountPercent: { type: Number, default: 0, min: 0, max: 100 },
    billDiscountAmount: { type: Number, default: 0, min: 0 },
    taxableTotal: { type: Number, required: true },
    cgstTotal: { type: Number, required: true },
    sgstTotal: { type: Number, required: true },
    roundOff: { type: Number, default: 0 },
    grandTotal: { type: Number, required: true },
    paymentMode: { type: String, enum: ['Cash', 'UPI', 'Card', 'Credit', 'Split'], default: 'Cash' },
    paymentSplit: {
      cash: { type: Number, default: 0 },
      upi: { type: Number, default: 0 },
      card: { type: Number, default: 0 },
    },
    amountPaid: { type: Number, default: 0 },
    dueAmount: { type: Number, default: 0 },
    changeReturned: { type: Number, default: 0 },
    status: { type: String, enum: ['PAID', 'CANCELLED', 'RETURNED'], default: 'PAID' },
    notes: { type: String, default: '' },
    billedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    billedByName: { type: String, default: 'Staff' },
  },
  { timestamps: true }
);

invoiceSchema.index({ createdAt: -1 });

export default mongoose.model('Invoice', invoiceSchema);
