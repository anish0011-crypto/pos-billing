import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import ShopSettings from '../models/ShopSettings.js';
import Supplier from '../models/Supplier.js';
import Garment from '../models/Garment.js';
import StockMovement from '../models/StockMovement.js';
import Invoice from '../models/Invoice.js';
import Customer from '../models/Customer.js';
import { calculateInvoiceTotals } from '../utils/billingCalc.js';

export async function ensureDefaultData({ forceDemoSeed = false } = {}) {
  const userCount = await User.countDocuments();
  let adminUser = await User.findOne({ email: 'admin@vastrahub.in' });

  if (userCount === 0 || !adminUser) {
    const adminHash = await bcrypt.hash('admin123', 10);
    const cashierHash = await bcrypt.hash('cashier123', 10);
    adminUser = await User.findOneAndUpdate(
      { email: 'admin@vastrahub.in' },
      {
        name: 'Rajesh Sharma (Owner)',
        email: 'admin@vastrahub.in',
        passwordHash: adminHash,
        role: 'admin',
        isActive: true,
      },
      { upsert: true, new: true }
    );
    await User.findOneAndUpdate(
      { email: 'cashier@vastrahub.in' },
      {
        name: 'Amit Patel (Cashier)',
        email: 'cashier@vastrahub.in',
        passwordHash: cashierHash,
        role: 'cashier',
        isActive: true,
      },
      { upsert: true, new: true }
    );
  }

  const settingsCount = await ShopSettings.countDocuments();
  if (settingsCount === 0) {
    await ShopSettings.create({});
  }

  const garmentCount = await Garment.countDocuments();
  if (garmentCount > 0 && !forceDemoSeed) {
    return;
  }

  // Seed suppliers
  const suppliers = await Supplier.insertMany([
    {
      name: 'Surat Textile & Apparel Mills',
      contactPerson: 'Mahesh Desai',
      phone: '9825011223',
      email: 'orders@surattextile.in',
      gstin: '24AABCS8821M1Z2',
      address: 'Ring Road, Textile Market, Surat',
    },
    {
      name: 'Mumbai Fashion Wholesale Hub',
      contactPerson: 'Karan Malhotra',
      phone: '9820044556',
      email: 'sales@mumbaifashion.in',
      gstin: '27AADCM4419K1Z8',
      address: 'Dadar West, Mumbai',
    },
  ]);

  const demoGarments = [
    {
      name: 'Raymond Slim Fit Cotton Shirt',
      brand: 'Raymond',
      category: 'Men',
      subCategory: 'Formal Shirt',
      size: 'M',
      color: 'Sky Blue',
      sku: 'RAY-SHRT-M-SKY',
      hsnCode: '6205',
      gstRate: 12,
      purchasePrice: 780,
      mrp: 1599,
      sellingPrice: 1399,
      stockQty: 24,
      lowStockThreshold: 6,
      supplier: suppliers[0]._id,
    },
    {
      name: 'Raymond Slim Fit Cotton Shirt',
      brand: 'Raymond',
      category: 'Men',
      subCategory: 'Formal Shirt',
      size: 'L',
      color: 'Sky Blue',
      sku: 'RAY-SHRT-L-SKY',
      hsnCode: '6205',
      gstRate: 12,
      purchasePrice: 780,
      mrp: 1599,
      sellingPrice: 1399,
      stockQty: 18,
      lowStockThreshold: 6,
      supplier: suppliers[0]._id,
    },
    {
      name: 'Raymond Slim Fit Cotton Shirt',
      brand: 'Raymond',
      category: 'Men',
      subCategory: 'Formal Shirt',
      size: 'XL',
      color: 'White',
      sku: 'RAY-SHRT-XL-WHT',
      hsnCode: '6205',
      gstRate: 12,
      purchasePrice: 780,
      mrp: 1599,
      sellingPrice: 1399,
      stockQty: 4,
      lowStockThreshold: 6,
      supplier: suppliers[0]._id,
    },
    {
      name: "Levi's 511 Stretch Denim Jeans",
      brand: "Levi's",
      category: 'Men',
      subCategory: 'Jeans',
      size: '32',
      color: 'Indigo Blue',
      sku: 'LEV-511-32-IND',
      hsnCode: '6203',
      gstRate: 12,
      purchasePrice: 1250,
      mrp: 2799,
      sellingPrice: 2299,
      stockQty: 15,
      lowStockThreshold: 5,
      supplier: suppliers[1]._id,
    },
    {
      name: "Levi's 511 Stretch Denim Jeans",
      brand: "Levi's",
      category: 'Men',
      subCategory: 'Jeans',
      size: '34',
      color: 'Charcoal Black',
      sku: 'LEV-511-34-BLK',
      hsnCode: '6203',
      gstRate: 12,
      purchasePrice: 1250,
      mrp: 2799,
      sellingPrice: 2299,
      stockQty: 3,
      lowStockThreshold: 5,
      supplier: suppliers[1]._id,
    },
    {
      name: 'US Polo Classic Polo T-Shirt',
      brand: 'U.S. Polo Assn.',
      category: 'Men',
      subCategory: 'T-Shirt',
      size: 'L',
      color: 'Navy',
      sku: 'USP-POLO-L-NVY',
      hsnCode: '6105',
      gstRate: 5,
      purchasePrice: 460,
      mrp: 1199,
      sellingPrice: 949,
      stockQty: 30,
      lowStockThreshold: 8,
      supplier: suppliers[1]._id,
    },
    {
      name: 'Biba Anarkali Printed Kurti',
      brand: 'Biba',
      category: 'Women',
      subCategory: 'Kurti',
      size: 'M',
      color: 'Maroon',
      sku: 'BIB-KURT-M-MRN',
      hsnCode: '6204',
      gstRate: 5,
      purchasePrice: 520,
      mrp: 1299,
      sellingPrice: 999,
      stockQty: 22,
      lowStockThreshold: 5,
      supplier: suppliers[0]._id,
    },
    {
      name: 'Biba Anarkali Printed Kurti',
      brand: 'Biba',
      category: 'Women',
      subCategory: 'Kurti',
      size: 'L',
      color: 'Mustard',
      sku: 'BIB-KURT-L-MST',
      hsnCode: '6204',
      gstRate: 5,
      purchasePrice: 520,
      mrp: 1299,
      sellingPrice: 999,
      stockQty: 2,
      lowStockThreshold: 5,
      supplier: suppliers[0]._id,
    },
    {
      name: 'Banarasi Zari Silk Saree',
      brand: 'KalaNiketan',
      category: 'Ethnic',
      subCategory: 'Saree',
      size: 'Free Size',
      color: 'Crimson Gold',
      sku: 'KAL-SAR-FS-CRM',
      hsnCode: '5007',
      gstRate: 5,
      purchasePrice: 1850,
      mrp: 4299,
      sellingPrice: 3499,
      stockQty: 12,
      lowStockThreshold: 4,
      supplier: suppliers[0]._id,
    },
    {
      name: 'Manyavar Festive Kurta Pajama Set',
      brand: 'Manyavar',
      category: 'Ethnic',
      subCategory: 'Kurta Set',
      size: 'L',
      color: 'Ivory Cream',
      sku: 'MNY-KUR-L-IVR',
      hsnCode: '6205',
      gstRate: 12,
      purchasePrice: 1350,
      mrp: 2999,
      sellingPrice: 2499,
      stockQty: 10,
      lowStockThreshold: 4,
      supplier: suppliers[0]._id,
    },
    {
      name: 'Gini & Jony Kids Cotton Hoodie',
      brand: 'Gini & Jony',
      category: 'Kids',
      subCategory: 'Hoodie',
      size: 'S',
      color: 'Olive Green',
      sku: 'GNJ-HOD-S-OLV',
      hsnCode: '6110',
      gstRate: 5,
      purchasePrice: 410,
      mrp: 999,
      sellingPrice: 799,
      stockQty: 19,
      lowStockThreshold: 5,
      supplier: suppliers[1]._id,
    },
    {
      name: 'Monte Carlo Quilted Winter Jacket',
      brand: 'Monte Carlo',
      category: 'Winterwear',
      subCategory: 'Jacket',
      size: 'XL',
      color: 'Jet Black',
      sku: 'MTC-JKT-XL-BLK',
      hsnCode: '6201',
      gstRate: 12,
      purchasePrice: 1650,
      mrp: 3999,
      sellingPrice: 3199,
      stockQty: 7,
      lowStockThreshold: 5,
      supplier: suppliers[1]._id,
    },
  ];

  const createdGarments = await Garment.insertMany(demoGarments);

  await StockMovement.insertMany(
    createdGarments.map((g) => ({
      garment: g._id,
      sku: g.sku,
      garmentName: `${g.name} (${g.size}/${g.color})`,
      type: 'OPENING',
      qtyChange: g.stockQty,
      previousQty: 0,
      newQty: g.stockQty,
      referenceType: 'Manual',
      reason: 'Initial shop inventory',
      performedBy: adminUser._id,
    }))
  );

  // Seed 2 realistic recent invoices so dashboard & history have initial data
  const c1 = await Customer.create({
    name: 'Priya Mehta',
    phone: '9898123456',
    totalOrders: 1,
    totalSpent: 4498,
  });

  const inv1Calc = calculateInvoiceTotals({
    items: [
      {
        garmentId: createdGarments[6]._id,
        name: createdGarments[6].name,
        sku: createdGarments[6].sku,
        size: createdGarments[6].size,
        color: createdGarments[6].color,
        hsnCode: createdGarments[6].hsnCode,
        qty: 1,
        mrp: createdGarments[6].mrp,
        unitPrice: createdGarments[6].sellingPrice,
        gstRate: createdGarments[6].gstRate,
      },
      {
        garmentId: createdGarments[8]._id,
        name: createdGarments[8].name,
        sku: createdGarments[8].sku,
        size: createdGarments[8].size,
        color: createdGarments[8].color,
        hsnCode: createdGarments[8].hsnCode,
        qty: 1,
        mrp: createdGarments[8].mrp,
        unitPrice: createdGarments[8].sellingPrice,
        gstRate: createdGarments[8].gstRate,
      },
    ],
    gstMode: 'inclusive',
  });

  await Invoice.create({
    invoiceNumber: 'VH-DEMO-0001',
    customer: c1._id,
    customerName: c1.name,
    customerPhone: c1.phone,
    gstMode: 'inclusive',
    ...inv1Calc,
    paymentMode: 'UPI',
    amountPaid: inv1Calc.grandTotal,
    changeReturned: 0,
    billedBy: adminUser._id,
    billedByName: adminUser.name,
  });
}
