import mongoose from 'mongoose';

const shopSettingsSchema = new mongoose.Schema(
  {
    shopName: { type: String, default: 'VastraHub Garments & Fashion' },
    tagline: { type: String, default: 'Quality Apparel for Every Occasion' },
    address: { type: String, default: '42, MG Road, Textile Market, Surat, Gujarat - 395002' },
    phone: { type: String, default: '+91 98765 43210' },
    email: { type: String, default: 'billing@vastrahub.in' },
    gstin: { type: String, default: '24AABCV1234F1Z5' },
    invoicePrefix: { type: String, default: 'VH' },
    gstMode: { type: String, enum: ['inclusive', 'exclusive'], default: 'inclusive' },
    terms: {
      type: String,
      default: '1. Exchange within 7 days with original tag & bill.\n2. No cash refund on discounted items.\n3. Subject to local jurisdiction.',
    },
  },
  { timestamps: true }
);

export default mongoose.model('ShopSettings', shopSettingsSchema);
