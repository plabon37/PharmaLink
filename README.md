# PharmaLink — Hyperlocal Multi-Pharmacy Medicine Ordering Marketplace

PharmaLink is a full-stack hyperlocal medicine ordering and pharmacy management platform. Customers can discover approved pharmacies within a 5 km radius, search medicines by brand or generic name, verify prescriptions with Gemini Vision AI, and place orders via SSLCommerz (demo) or Cash on Delivery—while Pharmacy Owners manage inventory, orders, delivery slabs, and subscriptions, and Super Admins oversee onboarding, plans, and platform governance.

---

## Key Features

### Customer Portal
- **Geospatial Pharmacy Discovery**: Filter active, open, non-suspended pharmacies within 5 km using GPS or saved delivery addresses, with distance-based delivery slab pricing.
- **Smart Cart & Checkout**: Guest cart (`guestKey`) automatically merges into the customer cart on login; single-pharmacy cart validation; checkout with SSLCommerz Demo (bKash / Nagad / Card) or Cash on Delivery (COD).
- **AI Prescription Verification**: Upload prescriptions (`JPG`, `PNG`, `PDF`) to Cloudinary and verify doctor name, validity, and status automatically using Google Gemini Vision AI.
- **Order Tracking & Notifications**: Live order status updates (`pending` → `confirmed` → `delivered` / `cancelled`), customer cancellation with automatic stock restoration, and in-app notifications.

### Pharmacy Owner Portal
- **Onboarding & Subscriptions**: Submit pharmacy application with licence document and logo, choose a subscription plan (Free Trial, 1 Month, 6 Months, 1 Year), and renew plans seamlessly.
- **Inventory & Alerting**: Manage medicines, pricing, stock quantities, and expiry dates with automated low-stock and expiry alerts.
- **Order Fulfillment & Delivery Slabs**: Confirm, deliver, or cancel orders (with automatic stock deduction/restoration) and configure 1–5 km distance-based delivery charges.

### Super Admin Portal
- **Pharmacy Governance**: Review pharmacy applications (approve/reject with automatic refund tracking), suspend/unsuspend pharmacies, and grant free-month subscription overrides.
- **Subscription & Revenue Analytics**: Manage subscription plan pricing, track revenue across plans, and inspect payment records.
- **Content & Audit Logs**: Manage website content/hero slides and view system activity logs.

---

## Tech Stack

| Layer | Technologies |
| --- | --- |
| **Frontend** | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Leaflet, Socket.IO Client |
| **Backend** | Node.js, Express 4, TypeScript, Mongoose (MongoDB), Zod, JWT, Socket.IO |
| **Integrations** | Google Gemini Vision AI (Rx verification), Cloudinary (media storage), Nodemailer (OTP/emails) |

---

## Project Structure

```text
PharmaLink/
├── frontend/          # Next.js 16 App Router frontend (deployable to Vercel)
│   ├── src/
│   │   ├── app/       # Customer, Pharmacy Owner, and Super Admin pages
│   │   ├── components/
│   │   └── lib/       # Typed API clients & helpers
│   └── .env.example
├── backend/           # Express + TypeScript + MongoDB API (deployable to Render / Railway)
│   ├── src/
│   │   ├── modules/   # auth, customers, discovery, cart, checkout, orders,
│   │   │              # prescriptions, pharmacies, pharmacyApplications,
│   │   │              # medicines, subscriptions, notifications, admin, content
│   │   └── scripts/
│   └── .env.example
└── README.md
```

---

## Local Development

### 1. Backend Setup
```bash
cd backend
cp .env.example .env   # Fill in MongoDB URI, JWT secret, Cloudinary, Gemini API key, etc.
npm install
npm run dev
```

### 2. Frontend Setup
```bash
cd frontend
cp .env.example .env.local   # Set NEXT_PUBLIC_API_BASE_URL=http://localhost:5000/api
npm install
npm run dev
```

---

## Deployment Guide

- **Frontend (Vercel)**: Import this repository in Vercel, set **Root Directory** to `frontend`, and configure `NEXT_PUBLIC_API_BASE_URL` in Vercel Environment Variables.
- **Backend (Render / Railway / Fly.io)**: Deploy from the `backend` directory with Build Command `npm install && npm run build` and Start Command `npm start`, configuring the variables from `backend/.env.example`.
