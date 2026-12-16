import { useState } from 'react';
import { Printer, X, FileText, Receipt } from 'lucide-react';
import { formatCurrency, formatDateTime } from '../utils/api.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function InvoiceModal({ invoice, onClose }) {
  const { settings } = useAuth();
  const [format, setFormat] = useState('a4'); // 'a4' | 'thermal'

  if (!invoice) return null;

  const shop = settings || {
    shopName: 'VastraHub Garments & Fashion',
    address: '42, MG Road, Textile Market, Surat, Gujarat',
    phone: '+91 98765 43210',
    gstin: '24AABCV1234F1Z5',
    terms: 'Exchange within 7 days with original tag & bill.',
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/60 p-4 backdrop-blur-xs">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* Top Action Bar */}
        <div className="no-print flex items-center justify-between border-b border-stone-200 bg-stone-50 px-5 py-3">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-stone-800">
              Invoice {invoice.invoiceNumber}
            </span>
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                invoice.status === 'PAID'
                  ? 'bg-emerald-100 text-emerald-700'
                  : 'bg-rose-100 text-rose-700'
              }`}
            >
              {invoice.status}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="flex rounded-lg border border-stone-200 bg-white p-0.5 text-xs">
              <button
                onClick={() => setFormat('a4')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  format === 'a4' ? 'bg-teal-700 text-white' : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <FileText className="h-3.5 w-3.5" /> A4 Tax Invoice
              </button>
              <button
                onClick={() => setFormat('thermal')}
                className={`flex items-center gap-1 rounded-md px-2.5 py-1 font-medium transition ${
                  format === 'thermal'
                    ? 'bg-teal-700 text-white'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Receipt className="h-3.5 w-3.5" /> 80mm Receipt
              </button>
            </div>

            <button
              onClick={() => window.print()}
              className="flex items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-teal-800"
            >
              <Printer className="h-3.5 w-3.5" /> Print
            </button>

            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-200 hover:text-stone-800"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Printable Invoice Area */}
        <div className="flex-1 overflow-y-auto bg-stone-100 p-4 sm:p-6">
          <div
            id="printable-invoice"
            className={`mx-auto bg-white text-stone-900 shadow-sm ${
              format === 'thermal'
                ? 'max-w-[330px] border border-dashed border-stone-300 p-4 font-mono text-xs'
                : 'max-w-2xl rounded-xl border border-stone-200 p-6 sm:p-8 text-sm'
            }`}
          >
            {format === 'thermal' ? (
              <div>
                <div className="border-b border-dashed border-stone-300 pb-3 text-center">
                  <h3 className="text-sm font-bold uppercase">{shop.shopName}</h3>
                  <p className="text-[11px] text-stone-600">{shop.address}</p>
                  <p className="text-[11px] text-stone-600">Ph: {shop.phone}</p>
                  {shop.gstin && <p className="text-[11px]">GSTIN: {shop.gstin}</p>}
                </div>
                <div className="space-y-0.5 border-b border-dashed border-stone-300 py-2 text-[11px]">
                  <div className="flex justify-between">
                    <span>Bill: {invoice.invoiceNumber}</span>
                    <span>{invoice.paymentMode}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Date: {formatDateTime(invoice.createdAt)}</span>
                  </div>
                  <div>Cust: {invoice.customerName} {invoice.customerPhone ? `(${invoice.customerPhone})` : ''}</div>
                </div>
                <div className="border-b border-dashed border-stone-300 py-2">
                  <div className="mb-1 flex justify-between font-bold">
                    <span>ITEM</span>
                    <span>QTY x RATE = AMT</span>
                  </div>
                  {invoice.items.map((item, idx) => (
                    <div key={idx} className="mb-1.5">
                      <div className="font-semibold">
                        {item.name} ({item.size}/{item.color})
                      </div>
                      <div className="flex justify-between text-[11px] text-stone-700">
                        <span>
                          {item.sku} | GST {item.gstRate}%
                        </span>
                        <span className="tabular-nums">
                          {item.qty} x {item.unitPrice} = {item.lineTotal.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="space-y-1 border-b border-dashed border-stone-300 py-2 text-[11px]">
                  <div className="flex justify-between">
                    <span>Subtotal:</span>
                    <span className="tabular-nums">{formatCurrency(invoice.subtotal)}</span>
                  </div>
                  {(invoice.itemDiscountTotal > 0 || invoice.billDiscountAmount > 0) && (
                    <div className="flex justify-between">
                      <span>Discount:</span>
                      <span className="tabular-nums">
                        -{formatCurrency(invoice.itemDiscountTotal + invoice.billDiscountAmount)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between">
                    <span>Taxable:</span>
                    <span className="tabular-nums">{formatCurrency(invoice.taxableTotal)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>CGST + SGST:</span>
                    <span className="tabular-nums">
                      {formatCurrency(invoice.cgstTotal + invoice.sgstTotal)}
                    </span>
                  </div>
                  <div className="flex justify-between border-t border-dashed border-stone-300 pt-1 text-sm font-bold">
                    <span>GRAND TOTAL:</span>
                    <span className="tabular-nums">{formatCurrency(invoice.grandTotal)}</span>
                  </div>
                </div>
                <div className="pt-2 text-center text-[10px] text-stone-600">
                  <p>Thank you for shopping with us!</p>
                  <p className="mt-1 whitespace-pre-line">{shop.terms}</p>
                </div>
              </div>
            ) : (
              <div>
                {/* A4 Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-200 pb-5">
                  <div>
                    <h2 className="text-xl font-bold text-stone-900">{shop.shopName}</h2>
                    <p className="mt-1 max-w-xs text-xs text-stone-600">{shop.address}</p>
                    <p className="mt-0.5 text-xs text-stone-600">
                      Phone: {shop.phone} {shop.email ? `| ${shop.email}` : ''}
                    </p>
                    {shop.gstin && (
                      <p className="mt-1 font-mono text-xs font-semibold text-stone-700">
                        GSTIN: {shop.gstin}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-md bg-teal-50 px-3 py-1 text-xs font-bold uppercase tracking-wider text-teal-700">
                      Tax Invoice
                    </span>
                    <p className="mt-2 font-mono text-base font-bold text-stone-900">
                      {invoice.invoiceNumber}
                    </p>
                    <p className="text-xs text-stone-500">{formatDateTime(invoice.createdAt)}</p>
                  </div>
                </div>

                {/* Customer & Payment Metadata */}
                <div className="grid grid-cols-2 gap-4 border-b border-stone-200 py-4 text-xs">
                  <div>
                    <p className="font-semibold uppercase tracking-wider text-stone-400">Billed To</p>
                    <p className="mt-1 text-sm font-semibold text-stone-800">
                      {invoice.customerName}
                    </p>
                    {invoice.customerPhone && (
                      <p className="text-stone-600">Phone: {invoice.customerPhone}</p>
                    )}
                    {invoice.customerGstin && (
                      <p className="font-mono text-stone-600">GSTIN: {invoice.customerGstin}</p>
                    )}
                  </div>
                  <div className="text-right">
                    <p className="font-semibold uppercase tracking-wider text-stone-400">
                      Payment Details
                    </p>
                    <p className="mt-1 font-semibold text-stone-800">
                      Mode: {invoice.paymentMode}
                    </p>
                    <p className="text-stone-600">Cashier: {invoice.billedByName}</p>
                    <p className="text-stone-600">
                      GST Pricing: {invoice.gstMode === 'exclusive' ? 'Exclusive' : 'Inclusive'}
                    </p>
                  </div>
                </div>

                {/* Items Table */}
                <div className="mt-4 overflow-x-auto">
                  <table className="w-full border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-stone-200 bg-stone-50 text-left text-stone-600">
                        <th className="px-2 py-2 font-semibold">#</th>
                        <th className="px-2 py-2 font-semibold">Garment & Variant</th>
                        <th className="px-2 py-2 font-semibold">HSN</th>
                        <th className="px-2 py-2 text-right font-semibold">Qty</th>
                        <th className="px-2 py-2 text-right font-semibold">Rate</th>
                        <th className="px-2 py-2 text-right font-semibold">Disc</th>
                        <th className="px-2 py-2 text-right font-semibold">GST%</th>
                        <th className="px-2 py-2 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {invoice.items.map((item, idx) => (
                        <tr key={idx}>
                          <td className="px-2 py-2.5 text-stone-500">{idx + 1}</td>
                          <td className="px-2 py-2.5">
                            <div className="font-medium text-stone-900">{item.name}</div>
                            <div className="text-[11px] text-stone-500">
                              SKU: {item.sku} • Size: {item.size} • {item.color}
                            </div>
                          </td>
                          <td className="px-2 py-2.5 font-mono text-stone-500">{item.hsnCode}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums">{item.qty}</td>
                          <td className="px-2 py-2.5 text-right tabular-nums">
                            {formatCurrency(item.unitPrice)}
                          </td>
                          <td className="px-2 py-2.5 text-right tabular-nums text-stone-600">
                            {item.discountAmount > 0 ? formatCurrency(item.discountAmount) : '-'}
                          </td>
                          <td className="px-2 py-2.5 text-right tabular-nums">{item.gstRate}%</td>
                          <td className="px-2 py-2.5 text-right font-semibold tabular-nums">
                            {formatCurrency(item.lineTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Totals */}
                <div className="mt-6 flex flex-col justify-between gap-6 border-t border-stone-200 pt-4 sm:flex-row">
                  <div className="max-w-xs text-xs text-stone-500">
                    <p className="font-semibold text-stone-700">Terms & Conditions</p>
                    <p className="mt-1 whitespace-pre-line">{shop.terms}</p>
                  </div>

                  <div className="w-full max-w-xs space-y-1.5 text-xs">
                    <div className="flex justify-between text-stone-600">
                      <span>Subtotal</span>
                      <span className="tabular-nums">{formatCurrency(invoice.subtotal)}</span>
                    </div>
                    {invoice.itemDiscountTotal > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Item Discounts</span>
                        <span className="tabular-nums">
                          -{formatCurrency(invoice.itemDiscountTotal)}
                        </span>
                      </div>
                    )}
                    {invoice.billDiscountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Bill Discount</span>
                        <span className="tabular-nums">
                          -{formatCurrency(invoice.billDiscountAmount)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-stone-600">
                      <span>Taxable Value</span>
                      <span className="tabular-nums">{formatCurrency(invoice.taxableTotal)}</span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>CGST</span>
                      <span className="tabular-nums">{formatCurrency(invoice.cgstTotal)}</span>
                    </div>
                    <div className="flex justify-between text-stone-600">
                      <span>SGST</span>
                      <span className="tabular-nums">{formatCurrency(invoice.sgstTotal)}</span>
                    </div>
                    {invoice.roundOff !== 0 && (
                      <div className="flex justify-between text-stone-500">
                        <span>Round Off</span>
                        <span className="tabular-nums">{invoice.roundOff.toFixed(2)}</span>
                      </div>
                    )}
                    <div className="flex justify-between border-t border-stone-200 pt-2 text-base font-bold text-stone-900">
                      <span>Grand Total</span>
                      <span className="tabular-nums">{formatCurrency(invoice.grandTotal)}</span>
                    </div>
                    {invoice.changeReturned > 0 && (
                      <div className="flex justify-between text-stone-600">
                        <span>Paid: {formatCurrency(invoice.amountPaid)}</span>
                        <span>Change: {formatCurrency(invoice.changeReturned)}</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
