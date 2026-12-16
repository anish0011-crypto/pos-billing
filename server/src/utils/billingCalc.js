export function round2(num) {
  return Math.round((Number(num) + Number.EPSILON) * 100) / 100;
}

/**
 * Computes itemized GST, discounts, round-off, and grand total for a garment bill.
 * Supports both GST-inclusive (standard retail apparel MRP) and GST-exclusive pricing.
 */
export function calculateInvoiceTotals({
  items,
  billDiscountPercent = 0,
  billDiscountAmount = 0,
  gstMode = 'inclusive',
}) {
  let subtotal = 0;
  let itemDiscountTotal = 0;

  // Step 1: Compute per-item gross and item-level discount
  const preliminaryItems = items.map((item) => {
    const qty = Number(item.qty);
    const unitPrice = Number(item.unitPrice);
    const discountPercent = Math.min(100, Math.max(0, Number(item.discountPercent || 0)));
    const gross = round2(unitPrice * qty);
    const itemDisc =
      item.discountAmount != null && Number(item.discountAmount) > 0
        ? round2(Math.min(gross, Number(item.discountAmount)))
        : round2((gross * discountPercent) / 100);
    const netBeforeBillDisc = round2(gross - itemDisc);

    subtotal = round2(subtotal + gross);
    itemDiscountTotal = round2(itemDiscountTotal + itemDisc);

    return {
      ...item,
      qty,
      unitPrice,
      discountPercent,
      discountAmount: itemDisc,
      netBeforeBillDisc,
    };
  });

  const netAfterItemDiscount = round2(subtotal - itemDiscountTotal);

  // Step 2: Compute bill-level discount
  let resolvedBillDiscount = 0;
  const pct = Math.min(100, Math.max(0, Number(billDiscountPercent || 0)));
  if (pct > 0) {
    resolvedBillDiscount = round2((netAfterItemDiscount * pct) / 100);
  } else if (Number(billDiscountAmount || 0) > 0) {
    resolvedBillDiscount = round2(Math.min(netAfterItemDiscount, Number(billDiscountAmount)));
  }

  // Step 3: Proportionally distribute bill discount across items so GST split stays accurate
  let taxableTotal = 0;
  let cgstTotal = 0;
  let sgstTotal = 0;
  let exactGrandTotal = 0;

  let distributedBillDisc = 0;
  const computedItems = preliminaryItems.map((item, idx) => {
    let shareOfBillDisc = 0;
    if (resolvedBillDiscount > 0 && netAfterItemDiscount > 0) {
      if (idx === preliminaryItems.length - 1) {
        shareOfBillDisc = round2(resolvedBillDiscount - distributedBillDisc);
      } else {
        shareOfBillDisc = round2(
          (item.netBeforeBillDisc / netAfterItemDiscount) * resolvedBillDiscount
        );
        distributedBillDisc = round2(distributedBillDisc + shareOfBillDisc);
      }
    }

    const effectiveNet = round2(Math.max(0, item.netBeforeBillDisc - shareOfBillDisc));
    const gstRate = Number(item.gstRate ?? 5);

    let taxableAmount = 0;
    let totalGst = 0;
    let lineTotal = 0;

    if (gstMode === 'inclusive') {
      taxableAmount = round2(effectiveNet / (1 + gstRate / 100));
      totalGst = round2(effectiveNet - taxableAmount);
      lineTotal = effectiveNet;
    } else {
      taxableAmount = effectiveNet;
      totalGst = round2((taxableAmount * gstRate) / 100);
      lineTotal = round2(taxableAmount + totalGst);
    }

    const cgstAmount = round2(totalGst / 2);
    const sgstAmount = round2(totalGst - cgstAmount);

    taxableTotal = round2(taxableTotal + taxableAmount);
    cgstTotal = round2(cgstTotal + cgstAmount);
    sgstTotal = round2(sgstTotal + sgstAmount);
    exactGrandTotal = round2(exactGrandTotal + lineTotal);

    return {
      garmentId: item.garmentId,
      name: item.name,
      sku: item.sku,
      size: item.size,
      color: item.color,
      hsnCode: item.hsnCode || '6205',
      qty: item.qty,
      mrp: Number(item.mrp ?? item.unitPrice),
      unitPrice: item.unitPrice,
      discountPercent: item.discountPercent,
      discountAmount: item.discountAmount,
      gstRate,
      taxableAmount,
      cgstAmount,
      sgstAmount,
      lineTotal,
    };
  });

  const roundedGrandTotal = Math.round(exactGrandTotal);
  const roundOff = round2(roundedGrandTotal - exactGrandTotal);

  return {
    items: computedItems,
    subtotal,
    itemDiscountTotal,
    billDiscountPercent: pct,
    billDiscountAmount: resolvedBillDiscount,
    taxableTotal,
    cgstTotal,
    sgstTotal,
    roundOff,
    grandTotal: roundedGrandTotal,
  };
}
