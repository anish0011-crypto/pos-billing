import mongoose from 'mongoose';

const stockMovementSchema = new mongoose.Schema(
  {
    garment: { type: mongoose.Schema.Types.ObjectId, ref: 'Garment', required: true },
    sku: { type: String, required: true },
    garmentName: { type: String, required: true },
    type: {
      type: String,
      enum: ['SALE', 'PURCHASE', 'ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'RETURN', 'CANCEL_SALE', 'OPENING'],
      required: true,
    },
    qtyChange: { type: Number, required: true },
    previousQty: { type: Number, required: true },
    newQty: { type: Number, required: true },
    referenceType: { type: String, default: 'Manual' },
    referenceId: { type: String, default: '' },
    reason: { type: String, default: '' },
    performedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  },
  { timestamps: true }
);

stockMovementSchema.index({ garment: 1, createdAt: -1 });

export default mongoose.model('StockMovement', stockMovementSchema);
