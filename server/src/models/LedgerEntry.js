import mongoose from 'mongoose';

const ledgerEntrySchema = new mongoose.Schema(
  {
    voucherNumber: { type: String, required: true, trim: true },
    voucherDate: { type: Date, default: Date.now },
    partyType: { type: String, enum: ['Customer', 'Supplier'], required: true },
    partyId: { type: mongoose.Schema.Types.ObjectId, required: true, refPath: 'partyType' },
    partyName: { type: String, required: true, trim: true },
    partyPhone: { type: String, default: '', trim: true },
    voucherType: {
      type: String,
      enum: ['SALE', 'RECEIPT', 'PURCHASE', 'PAYMENT', 'SALES_RETURN'],
      required: true,
    },
    debit: { type: Number, default: 0, min: 0 },
    credit: { type: Number, default: 0, min: 0 },
    balanceAfter: { type: Number, required: true },
    paymentMode: {
      type: String,
      enum: ['Cash', 'UPI', 'Card', 'Credit', 'Bank', 'N/A'],
      default: 'Cash',
    },
    referenceNo: { type: String, default: '', trim: true },
    notes: { type: String, default: '', trim: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    createdByName: { type: String, default: 'Staff' },
  },
  { timestamps: true }
);

ledgerEntrySchema.index({ partyType: 1, partyId: 1, voucherDate: -1 });
ledgerEntrySchema.index({ voucherDate: -1 });

export default mongoose.model('LedgerEntry', ledgerEntrySchema);
