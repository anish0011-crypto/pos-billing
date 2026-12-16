import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import app from '../src/app.js';
import { ensureDefaultData } from '../src/seed/seedHelper.js';
import { calculateInvoiceTotals, round2 } from '../src/utils/billingCalc.js';

let mongoServer;
let token;
let testGarmentId;
let testSupplierId;

before(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
  await ensureDefaultData({ forceDemoSeed: true });

  const loginRes = await request(app)
    .post('/api/auth/login')
    .send({ email: 'admin@vastrahub.in', password: 'admin123' });

  assert.equal(loginRes.status, 200);
  token = loginRes.body.token;
});

after(async () => {
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('Billing GST Calculation', () => {
  it('computes GST-inclusive invoice totals accurately', () => {
    const res = calculateInvoiceTotals({
      items: [
        {
          garmentId: '1',
          name: 'Cotton Shirt',
          sku: 'SHRT-1',
          size: 'M',
          color: 'Blue',
          qty: 2,
          unitPrice: 1000,
          discountPercent: 10,
          gstRate: 5,
        },
      ],
      gstMode: 'inclusive',
    });

    assert.equal(res.subtotal, 2000);
    assert.equal(res.itemDiscountTotal, 200);
    assert.equal(res.grandTotal, 1800);
    assert.equal(res.taxableTotal, 1714.29);
    assert.equal(round2(res.cgstTotal + res.sgstTotal), 85.71);
  });

  it('computes GST-exclusive invoice totals accurately', () => {
    const res = calculateInvoiceTotals({
      items: [
        {
          garmentId: '2',
          name: 'Denim Jeans',
          sku: 'JNS-1',
          size: '32',
          color: 'Indigo',
          qty: 1,
          unitPrice: 1000,
          discountPercent: 0,
          gstRate: 12,
        },
      ],
      gstMode: 'exclusive',
    });

    assert.equal(res.taxableTotal, 1000);
    assert.equal(res.cgstTotal, 60);
    assert.equal(res.sgstTotal, 60);
    assert.equal(res.grandTotal, 1120);
  });
});

describe('Garments Shop API End-to-End', () => {
  it('lists seeded garments and creates a new garment variant', async () => {
    const listRes = await request(app)
      .get('/api/garments')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(listRes.status, 200);
    assert.ok(listRes.body.items.length >= 10);

    const createRes = await request(app)
      .post('/api/garments')
      .set('Authorization', `Bearer ${token}`)
      .send({
        name: 'Linen Summer Shirt',
        brand: 'Fabindia',
        category: 'Men',
        subCategory: 'Shirt',
        size: 'L',
        color: 'Beige',
        sku: 'FAB-LIN-L-BGE',
        hsnCode: '6205',
        gstRate: 5,
        purchasePrice: 600,
        mrp: 1499,
        sellingPrice: 1200,
        stockQty: 10,
      });

    assert.equal(createRes.status, 201);
    testGarmentId = createRes.body._id;
    assert.equal(createRes.body.stockQty, 10);
  });

  it('generates a bill, deducts stock, prevents overselling, and restores stock on return', async () => {
    // Attempt oversell (request 15 when 10 in stock)
    const oversellRes = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        items: [{ garmentId: testGarmentId, qty: 15 }],
      });
    assert.equal(oversellRes.status, 400);

    // Valid sale of 3 units
    const saleRes = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerName: 'Test Buyer',
        customerPhone: '9876500001',
        paymentMode: 'UPI',
        items: [{ garmentId: testGarmentId, qty: 3 }],
      });
    assert.equal(saleRes.status, 201);
    assert.equal(saleRes.body.grandTotal, 3600);
    const invoiceId = saleRes.body._id;

    // Verify stock deducted to 7
    const garmentCheck1 = await request(app)
      .get(`/api/garments/sku/FAB-LIN-L-BGE`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(garmentCheck1.body.stockQty, 7);

    // Return invoice -> restores stock back to 10
    const returnRes = await request(app)
      .post(`/api/invoices/${invoiceId}/cancel`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'RETURNED', reason: 'Size issue' });
    assert.equal(returnRes.status, 200);
    assert.equal(returnRes.body.status, 'RETURNED');

    const garmentCheck2 = await request(app)
      .get(`/api/garments/sku/FAB-LIN-L-BGE`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(garmentCheck2.body.stockQty, 10);
  });

  it('records supplier purchase and increments stock', async () => {
    const supRes = await request(app)
      .post('/api/suppliers')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Jaipur Prints Co', phone: '9829012345' });
    assert.equal(supRes.status, 201);
    testSupplierId = supRes.body._id;

    const poRes = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${token}`)
      .send({
        supplierId: testSupplierId,
        supplierInvoiceNo: 'JP-101',
        items: [{ garmentId: testGarmentId, qty: 5, purchasePrice: 580 }],
      });
    assert.equal(poRes.status, 201);
    assert.equal(poRes.body.totalAmount, 2900);

    const garmentCheck = await request(app)
      .get(`/api/garments/sku/FAB-LIN-L-BGE`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(garmentCheck.body.stockQty, 15);
  });

  it('returns dashboard summary metrics', async () => {
    const dashRes = await request(app)
      .get('/api/dashboard/summary')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(dashRes.status, 200);
    assert.ok(dashRes.body.kpis.totalSkus >= 13);
    assert.equal(dashRes.body.salesTrend.length, 7);
  });

  it('tracks Customer Udhaar, Receipt vouchers, Supplier Payables, Day Book, and GST reports', async () => {
    // 1. Create a Credit (Udhaar) bill of 2400 with 400 paid -> 2000 Udhaar
    const udhaarBill = await request(app)
      .post('/api/invoices')
      .set('Authorization', `Bearer ${token}`)
      .send({
        customerName: 'Ramesh Verma',
        customerPhone: '9811122233',
        paymentMode: 'Credit',
        amountPaid: 400,
        items: [{ garmentId: testGarmentId, qty: 2 }],
      });
    assert.equal(udhaarBill.status, 201);
    assert.equal(udhaarBill.body.dueAmount, 2000);

    // 2. Check Khata Summary & receive ₹1500
    const khataBefore = await request(app)
      .get('/api/khata/summary?search=9811122233')
      .set('Authorization', `Bearer ${token}`);
    assert.equal(khataBefore.status, 200);
    const cust = khataBefore.body.customers.find((c) => c.phone === '9811122233');
    assert.equal(cust.creditBalance, 2000);

    const rcptRes = await request(app)
      .post('/api/khata/receipt')
      .set('Authorization', `Bearer ${token}`)
      .send({ customerId: cust._id, amount: 1500, paymentMode: 'UPI', notes: 'Part Udhaar' });
    assert.equal(rcptRes.status, 201);
    assert.equal(rcptRes.body.customer.creditBalance, 500);

    // 3. Supplier pending purchase + Payment voucher
    const pendingPo = await request(app)
      .post('/api/purchases')
      .set('Authorization', `Bearer ${token}`)
      .send({
        supplierId: testSupplierId,
        supplierInvoiceNo: 'JP-202',
        paymentStatus: 'PENDING',
        items: [{ garmentId: testGarmentId, qty: 2, purchasePrice: 500 }],
      });
    assert.equal(pendingPo.status, 201);
    assert.equal(pendingPo.body.dueAmount, 1000);

    const payRes = await request(app)
      .post('/api/khata/payment')
      .set('Authorization', `Bearer ${token}`)
      .send({ supplierId: testSupplierId, amount: 600, paymentMode: 'Bank' });
    assert.equal(payRes.status, 201);
    assert.equal(payRes.body.supplier.payableBalance, 400);

    // 4. Day Book & GST Reports
    const today = new Date().toISOString().slice(0, 10);
    const dayBookRes = await request(app)
      .get(`/api/reports/daybook?date=${today}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(dayBookRes.status, 200);
    assert.ok(dayBookRes.body.entries.length >= 4);

    const gstRes = await request(app)
      .get(`/api/reports/gst?startDate=${today}&endDate=${today}`)
      .set('Authorization', `Bearer ${token}`);
    assert.equal(gstRes.status, 200);
    assert.ok(gstRes.body.totals.totalBills >= 1);
    assert.ok(gstRes.body.hsnSummary.length >= 1);
  });
});
