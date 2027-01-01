/**
 * Payment receipt modal and printable HTML/PDF generator for completed orders.
 * Exports formatting helpers (`formatPaymentMethodLabel`, `formatPaymentStatusLabel`),
 * `downloadOrderReceiptPdf`, and the interactive `PaymentReceiptModal`.
 */
"use client";

import React from "react";
import { OrderRecord } from "@/lib/orderApi";
import { Button } from "@/components/ui/Button";

interface PaymentReceiptModalProps {
  order: OrderRecord;
  onClose: () => void;
}

/**
 * Formats an order's payment channel/method into a human-readable label.
 */
export function formatPaymentMethodLabel(order: OrderRecord): string {
  if (order.paymentChannel === "bkash") return "bKash (SSLCommerz)";
  if (order.paymentChannel === "nagad") return "Nagad (SSLCommerz)";
  if (order.paymentChannel === "card") return "Card Payment (SSLCommerz)";
  if (order.paymentMethod === "cod") return "Cash on Delivery";
  return "Online Payment (SSLCommerz)";
}

/**
 * Normalizes backend payment statuses into Paid, Pending, or Failed display labels.
 */
export function formatPaymentStatusLabel(status: OrderRecord["paymentStatus"]): string {
  if (status === "paid" || status === "paid_demo" || status === "collected") {
    return "Paid";
  }
  if (status === "pending") return "Pending";
  return "Failed";
}

/**
 * Escapes HTML special characters before interpolating order fields into a print document.
 */
function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Opens a standalone printable receipt window and triggers the browser print/Save-as-PDF dialog.
 */
export function downloadOrderReceiptPdf(order: OrderRecord) {
  const paidDate = new Date(order.paidAt || order.createdAt).toLocaleString();
  const methodLabel = formatPaymentMethodLabel(order);
  const statusLabel = formatPaymentStatusLabel(order.paymentStatus);

  const itemsRows = order.items
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.name)} (${escapeHtml(item.strength)})</td>
          <td style="text-align:center;">${item.quantity}</td>
          <td style="text-align:right;">&#2547;${item.unitPrice}</td>
          <td style="text-align:right;font-weight:600;">&#2547;${item.lineTotal}</td>
        </tr>
      `
    )
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Payment Receipt - ${escapeHtml(order.orderNumber)}</title>
  <style>
    * { box-sizing: border-box; font-family: Arial, Helvetica, sans-serif; }
    body { margin: 0; padding: 32px; color: #0f172a; background: #fff; }
    .receipt { max-width: 720px; margin: 0 auto; border: 1px solid #cbd5e1; border-radius: 12px; padding: 28px; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #e2e8f0; padding-bottom: 16px; }
    .brand { font-size: 22px; font-weight: 800; color: #047857; }
    .subtitle { font-size: 12px; color: #64748b; margin-top: 4px; }
    .badge { display: inline-block; padding: 4px 12px; border-radius: 999px; font-size: 12px; font-weight: 700; background: #d1fae5; color: #065f46; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px 24px; margin: 20px 0; font-size: 13px; }
    .label { color: #64748b; font-size: 11px; text-transform: uppercase; margin-bottom: 2px; }
    .val { font-weight: 600; color: #0f172a; word-break: break-all; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 13px; }
    th { text-align: left; background: #f8fafc; padding: 10px 8px; border-bottom: 1px solid #cbd5e1; font-size: 12px; color: #475569; }
    td { padding: 10px 8px; border-bottom: 1px solid #e2e8f0; }
    .totals { margin-top: 16px; margin-left: auto; width: 260px; font-size: 13px; }
    .totals-row { display: flex; justify-content: space-between; padding: 4px 0; }
    .totals-grand { border-top: 2px solid #cbd5e1; margin-top: 6px; padding-top: 8px; font-size: 16px; font-weight: 800; color: #047857; }
    .footer { margin-top: 28px; padding-top: 12px; border-top: 1px dashed #cbd5e1; font-size: 11px; color: #64748b; text-align: center; }
    @media print { body { padding: 0; } .receipt { border: none; } }
  </style>
</head>
<body>
  <div class="receipt">
    <div class="header">
      <div>
        <div class="brand">PharmaLink</div>
        <div class="subtitle">Official Payment Receipt (SSLCommerz)</div>
      </div>
      <div style="text-align:right;">
        <span class="badge">${escapeHtml(statusLabel)}</span>
        <div class="subtitle" style="margin-top:6px;">${escapeHtml(paidDate)}</div>
      </div>
    </div>

    <div class="grid">
      <div>
        <div class="label">Order ID</div>
        <div class="val">${escapeHtml(order.orderNumber)}</div>
      </div>
      <div>
        <div class="label">Transaction ID</div>
        <div class="val">${escapeHtml(order.transactionId)}</div>
      </div>
      <div>
        <div class="label">Payment Method</div>
        <div class="val">${escapeHtml(methodLabel)}</div>
      </div>
      <div>
        <div class="label">Payment Number / Account</div>
        <div class="val">${escapeHtml(order.paymentAccount || "N/A")}</div>
      </div>
      <div>
        <div class="label">Pharmacy</div>
        <div class="val">${escapeHtml(order.pharmacyName || order.pharmacyId)}</div>
      </div>
      <div>
        <div class="label">Customer &amp; Delivery</div>
        <div class="val">${escapeHtml(order.addressSnapshot.fullName)} (${escapeHtml(order.addressSnapshot.mobile)})<br/>${escapeHtml(order.addressSnapshot.houseRoad)}, ${escapeHtml(order.addressSnapshot.fullAddress)}, ${escapeHtml(order.addressSnapshot.area)}</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Medicine</th>
          <th style="text-align:center;">Qty</th>
          <th style="text-align:right;">Unit Price</th>
          <th style="text-align:right;">Total</th>
        </tr>
      </thead>
      <tbody>
        ${itemsRows}
      </tbody>
    </table>

    <div class="totals">
      <div class="totals-row">
        <span>Subtotal</span>
        <span>&#2547;${order.subtotal}</span>
      </div>
      <div class="totals-row">
        <span>Delivery (${order.distanceKm} km)</span>
        <span>&#2547;${order.deliveryCharge}</span>
      </div>
      <div class="totals-row totals-grand">
        <span>Total Paid</span>
        <span>&#2547;${order.grandTotal}</span>
      </div>
    </div>

    <div class="footer">
      Thank you for ordering with PharmaLink. This is a computer-generated payment receipt.
    </div>
  </div>
  <script>
    window.onload = function () {
      window.focus();
      window.print();
    };
  </script>
</body>
</html>`;

  // Open standalone print preview; fall back to printing current page if popup is blocked
  const printWin = window.open("", "_blank", "width=820,height=900");
  if (!printWin) {
    window.print();
    return;
  }
  printWin.document.open();
  printWin.document.write(html);
  printWin.document.close();
}

/**
 * Modal dialog displaying an order's payment metadata, itemized breakdown, and PDF download trigger.
 */
export function PaymentReceiptModal({
  order,
  onClose,
}: PaymentReceiptModalProps) {
  const paidDate = new Date(order.paidAt || order.createdAt).toLocaleString();
  const methodLabel = formatPaymentMethodLabel(order);
  const statusLabel = formatPaymentStatusLabel(order.paymentStatus);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl sm:p-8">
        {/* Header */}
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <p className="text-xl font-extrabold text-emerald-700">PharmaLink</p>
            <h2 className="text-base font-bold text-slate-900">
              Payment Receipt
            </h2>
            <p className="text-xs text-slate-500">Date: {paidDate}</p>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`rounded-full px-3 py-1 text-xs font-extrabold uppercase ${
                statusLabel === "Paid"
                  ? "bg-emerald-100 text-emerald-800"
                  : "bg-amber-100 text-amber-800"
              }`}
            >
              {statusLabel}
            </span>
          </div>
        </div>

        {/* Payment Metadata Grid */}
        <div className="mt-5 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-2">
          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              Order ID
            </p>
            <p className="font-mono font-bold text-slate-900">
              {order.orderNumber}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              Transaction ID
            </p>
            <p className="break-all font-mono text-xs font-bold text-slate-900">
              {order.transactionId}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              Payment Method
            </p>
            <p className="font-semibold text-slate-900">{methodLabel}</p>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              Payment Number
            </p>
            <p className="font-mono font-semibold text-slate-900">
              {order.paymentAccount || "N/A"}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              Pharmacy
            </p>
            <p className="font-semibold text-slate-900">
              {order.pharmacyName || order.pharmacyId}
            </p>
          </div>

          <div>
            <p className="text-[11px] font-semibold uppercase text-slate-500">
              Delivery To
            </p>
            <p className="text-xs font-medium text-slate-700">
              {order.addressSnapshot.fullName} ({order.addressSnapshot.mobile})
              <br />
              {order.addressSnapshot.houseRoad},{" "}
              {order.addressSnapshot.fullAddress}, {order.addressSnapshot.area}
            </p>
          </div>
        </div>

        {/* Order Items Table */}
        <div className="mt-5 overflow-hidden rounded-xl border border-slate-200">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Item</th>
                <th className="px-3 py-2.5 text-center font-semibold">Qty</th>
                <th className="px-3 py-2.5 text-right font-semibold">Price</th>
                <th className="px-4 py-2.5 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {order.items.map((item) => (
                <tr key={item.medicineId}>
                  <td className="px-4 py-2.5 font-medium text-slate-900">
                    {item.name}{" "}
                    <span className="text-xs text-slate-500">
                      ({item.strength})
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-center text-slate-700">
                    {item.quantity}
                  </td>
                  <td className="px-3 py-2.5 text-right text-slate-700">
                    ৳{item.unitPrice}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                    ৳{item.lineTotal}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals */}
        <div className="mt-4 flex flex-col items-end space-y-1.5 text-sm">
          <div className="flex w-full max-w-xs justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-semibold text-slate-900">
              ৳{order.subtotal}
            </span>
          </div>
          <div className="flex w-full max-w-xs justify-between text-slate-600">
            <span>Delivery ({order.distanceKm} km)</span>
            <span className="font-semibold text-slate-900">
              ৳{order.deliveryCharge}
            </span>
          </div>
          <div className="flex w-full max-w-xs justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-emerald-700">
            <span>Total Paid</span>
            <span>৳{order.grandTotal}</span>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
          <Button variant="outline" size="md" onClick={onClose}>
            Close
          </Button>
          <Button
            size="md"
            onClick={() => downloadOrderReceiptPdf(order)}
          >
            Download Receipt (PDF / Print)
          </Button>
        </div>
      </div>
    </div>
  );
}
