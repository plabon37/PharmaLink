/**
 * Interactive SSLCommerz demo payment gateway modal supporting bKash, Nagad,
 * and Card payment tabs with channel-specific formatting and input validation.
 */
"use client";

import React, { useState } from "react";
import { PaymentChannel } from "@/lib/orderApi";

interface SslCommerzGatewayModalProps {
  transactionId: string;
  amount: number;
  pharmacyName: string;
  processing: boolean;
  onConfirm: (channel: PaymentChannel, paymentAccount: string) => Promise<void>;
  onCancel: () => void;
}

// ---------------------------------------------------------------------------
// Inline Payment Channel SVG Badges & Input Formatters
// ---------------------------------------------------------------------------

/**
 * Branded bKash icon badge.
 */
function BkashLogo() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="h-8 w-8 shrink-0"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="8" fill="#E2136E" />
      <path
        d="M10 10l9.5 6.2-3.3 9.8L10 10zm10.2 6.8L27 12l-3.8 11.2-3-6.4z"
        fill="#FFFFFF"
      />
      <path d="M16.2 26l4-9.2 3 6.4L16.2 26z" fill="#FAD2E4" />
    </svg>
  );
}

function NagadLogo() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="h-8 w-8 shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="nagadGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F7941D" />
          <stop offset="100%" stopColor="#EC1C24" />
        </linearGradient>
      </defs>
      <rect width="36" height="36" rx="8" fill="url(#nagadGrad)" />
      <circle cx="18" cy="18" r="8.5" fill="none" stroke="#FFFFFF" strokeWidth="2.5" />
      <path d="M14.5 22V14l7 8v-8" fill="none" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CardLogo() {
  return (
    <svg
      viewBox="0 0 36 36"
      className="h-8 w-8 shrink-0"
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="8" fill="#1E3A8A" />
      <rect x="7" y="11" width="22" height="14" rx="2.5" fill="#FFFFFF" fillOpacity="0.15" stroke="#FFFFFF" strokeWidth="1.6" />
      <line x1="7" y1="15.5" x2="29" y2="15.5" stroke="#FFFFFF" strokeWidth="2" />
      <rect x="10" y="19" width="6" height="3" rx="0.8" fill="#FBBF24" />
    </svg>
  );
}

/**
 * Formats a raw string into grouped 4-digit card blocks (max 16 digits).
 */
function formatCardNumberInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 16);
  return digits.replace(/(\d{4})(?=\d)/g, "$1 ");
}

/**
 * Formats a raw expiry string as `MM/YY`.
 */
function formatExpiryInput(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}/${digits.slice(2)}`;
}

/**
 * Modal simulating the SSLCommerz checkout gateway for bKash, Nagad, and card payments.
 */
export function SslCommerzGatewayModal({
  transactionId,
  amount,
  pharmacyName,
  processing,
  onConfirm,
  onCancel,
}: SslCommerzGatewayModalProps) {
  const [channel, setChannel] = useState<PaymentChannel>("bkash");
  const [mobileNumber, setMobileNumber] = useState("");
  const [cardNumber, setCardNumber] = useState("");
  const [cardExpiry, setCardExpiry] = useState("");
  const [cardCvv, setCardCvv] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleTabChange = (next: PaymentChannel) => {
    setChannel(next);
    setValidationError(null);
  };

  // Validate active channel fields and forward payment confirmation to parent checkout handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setValidationError(null);

    if (channel === "bkash" || channel === "nagad") {
      const cleaned = mobileNumber.replace(/\D/g, "");
      if (!/^01\d{9}$/.test(cleaned)) {
        setValidationError(
          `Please enter a valid 11-digit Bangladeshi ${
            channel === "bkash" ? "bKash" : "Nagad"
          } number (01XXXXXXXXX).`
        );
        return;
      }
      await onConfirm(channel, cleaned);
      return;
    }

    const cardDigits = cardNumber.replace(/\D/g, "");
    const expiryDigits = cardExpiry.replace(/\D/g, "");
    const cvvDigits = cardCvv.replace(/\D/g, "");

    if (cardDigits.length !== 16) {
      setValidationError("Please enter a 16-digit demo card number.");
      return;
    }
    if (expiryDigits.length !== 4) {
      setValidationError("Please enter card expiry in MM/YY format.");
      return;
    }
    if (cvvDigits.length < 3 || cvvDigits.length > 4) {
      setValidationError("Please enter a valid 3 or 4 digit CVV.");
      return;
    }

    const maskedCard = `**** **** **** ${cardDigits.slice(-4)}`;
    await onConfirm("card", maskedCard);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 p-4 backdrop-blur-xs">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl bg-white shadow-2xl">
        {/* SSLCommerz Gateway Header */}
        <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-emerald-500 font-extrabold text-white">
              SSL
            </div>
            <div>
              <h2 className="text-sm font-bold tracking-wide">
                SSLCommerz Payment Gateway
              </h2>
              <p className="text-[11px] text-slate-300">
                Secure Checkout &bull; {pharmacyName}
              </p>
            </div>
          </div>
          <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
            VERIFIED
          </span>
        </div>

        {/* Amount & Transaction Bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-6 py-3 text-xs">
          <div>
            <span className="text-slate-500">TrxID: </span>
            <span className="font-mono font-semibold text-slate-800">
              {transactionId}
            </span>
          </div>
          <div className="text-sm font-extrabold text-slate-900">
            Payable: <span className="text-emerald-700">৳{amount} BDT</span>
          </div>
        </div>

        {/* 3 Payment Method Tabs: bKash, Nagad, Card */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-200 bg-white px-6 py-3">
          <button
            type="button"
            disabled={processing}
            onClick={() => handleTabChange("bkash")}
            className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-bold transition-all ${
              channel === "bkash"
                ? "border-[#E2136E] bg-[#E2136E]/10 text-[#E2136E] ring-2 ring-[#E2136E]/30"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <BkashLogo />
            <span>bKash</span>
          </button>

          <button
            type="button"
            disabled={processing}
            onClick={() => handleTabChange("nagad")}
            className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-bold transition-all ${
              channel === "nagad"
                ? "border-[#EC1C24] bg-[#F7941D]/10 text-[#EC1C24] ring-2 ring-[#EC1C24]/30"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <NagadLogo />
            <span>Nagad</span>
          </button>

          <button
            type="button"
            disabled={processing}
            onClick={() => handleTabChange("card")}
            className={`flex flex-col items-center gap-1.5 rounded-xl border p-2.5 text-xs font-bold transition-all ${
              channel === "card"
                ? "border-[#1E3A8A] bg-blue-50 text-[#1E3A8A] ring-2 ring-blue-200"
                : "border-slate-200 text-slate-600 hover:bg-slate-50"
            }`}
          >
            <CardLogo />
            <span>Card Payment</span>
          </button>
        </div>

        {/* Branded Payment Dashboard Body */}
        <form onSubmit={(e) => void handleSubmit(e)} className="p-6">
          {channel === "bkash" && (
            <div className="overflow-hidden rounded-xl border border-[#E2136E]/30 bg-white">
              <div className="flex items-center justify-between bg-[#E2136E] px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5">
                  <BkashLogo />
                  <div>
                    <p className="text-sm font-bold">bKash Merchant Payment</p>
                    <p className="text-[11px] text-pink-100">
                      {pharmacyName} &bull; ৳{amount}
                    </p>
                  </div>
                </div>
                <span className="rounded bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                  bKash
                </span>
              </div>

              <div className="space-y-4 bg-pink-50/40 p-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Your bKash Account Number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="01XXXXXXXXX"
                    value={mobileNumber}
                    onChange={(e) =>
                      setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 11))
                    }
                    className="mt-1.5 w-full rounded-lg border border-pink-300 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#E2136E] focus:outline-none focus:ring-2 focus:ring-[#E2136E]/25"
                    required
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Enter your 11-digit Bangladeshi mobile number (01XXXXXXXXX) to
                    complete payment.
                  </p>
                </div>
              </div>
            </div>
          )}

          {channel === "nagad" && (
            <div className="overflow-hidden rounded-xl border border-[#EC1C24]/30 bg-white">
              <div className="flex items-center justify-between bg-gradient-to-r from-[#F7941D] to-[#EC1C24] px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5">
                  <NagadLogo />
                  <div>
                    <p className="text-sm font-bold">Nagad Merchant Payment</p>
                    <p className="text-[11px] text-orange-100">
                      {pharmacyName} &bull; ৳{amount}
                    </p>
                  </div>
                </div>
                <span className="rounded bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
                  Nagad
                </span>
              </div>

              <div className="space-y-4 bg-orange-50/40 p-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Your Nagad Account Number
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={11}
                    placeholder="01XXXXXXXXX"
                    value={mobileNumber}
                    onChange={(e) =>
                      setMobileNumber(e.target.value.replace(/\D/g, "").slice(0, 11))
                    }
                    className="mt-1.5 w-full rounded-lg border border-orange-300 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#EC1C24] focus:outline-none focus:ring-2 focus:ring-[#EC1C24]/25"
                    required
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Enter your 11-digit Bangladeshi mobile number (01XXXXXXXXX) to
                    complete payment.
                  </p>
                </div>
              </div>
            </div>
          )}

          {channel === "card" && (
            <div className="overflow-hidden rounded-xl border border-blue-200 bg-white">
              <div className="flex items-center justify-between bg-[#1E3A8A] px-5 py-3.5 text-white">
                <div className="flex items-center gap-2.5">
                  <CardLogo />
                  <div>
                    <p className="text-sm font-bold">Card Payment (Visa / Mastercard)</p>
                    <p className="text-[11px] text-blue-200">
                      {pharmacyName} &bull; ৳{amount}
                    </p>
                  </div>
                </div>
                <div className="flex gap-1.5 text-[10px] font-bold">
                  <span className="rounded bg-white/20 px-2 py-0.5">VISA</span>
                  <span className="rounded bg-white/20 px-2 py-0.5">MC</span>
                </div>
              </div>

              <div className="space-y-3.5 bg-slate-50/70 p-5">
                <div>
                  <label className="block text-xs font-bold text-slate-700">
                    Card Number
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={19}
                    placeholder="4242 4242 4242 4242"
                    value={cardNumber}
                    onChange={(e) =>
                      setCardNumber(formatCardNumberInput(e.target.value))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-blue-200"
                    required
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      Expiry Date
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={5}
                      placeholder="MM/YY"
                      value={cardExpiry}
                      onChange={(e) =>
                        setCardExpiry(formatExpiryInput(e.target.value))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-blue-200"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700">
                      CVV / CVC
                    </label>
                    <input
                      type="password"
                      inputMode="numeric"
                      maxLength={4}
                      placeholder="123"
                      value={cardCvv}
                      onChange={(e) =>
                        setCardCvv(e.target.value.replace(/\D/g, "").slice(0, 4))
                      }
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm font-semibold text-slate-900 placeholder:text-slate-400 focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-blue-200"
                      required
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  Enter your 16-digit card number, expiry, and CVV.
                </p>
              </div>
            </div>
          )}

          {validationError && (
            <p className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {validationError}
            </p>
          )}

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              disabled={processing}
              onClick={onCancel}
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={processing}
              className={`flex-[2] rounded-xl px-4 py-2.5 text-sm font-bold text-white shadow-sm transition-opacity disabled:opacity-60 ${
                channel === "bkash"
                  ? "bg-[#E2136E] hover:bg-[#c81060]"
                  : channel === "nagad"
                  ? "bg-gradient-to-r from-[#F7941D] to-[#EC1C24] hover:opacity-95"
                  : "bg-[#1E3A8A] hover:bg-[#172e6e]"
              }`}
            >
              {processing
                ? "Processing Payment..."
                : `Confirm & Pay ৳${amount}`}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
