# PharmaLink — Complete Technical & Feature Documentation

**PharmaLink** is a full-stack hyperlocal multi-pharmacy medicine ordering marketplace built as a monorepo (`frontend/` + `backend/`). It connects **Customers** with **Super Admin–verified neighborhood pharmacies** within a **5 km delivery radius**, supporting live inventory management, AI-assisted prescription verification, distance-based delivery pricing, real-time notifications, and pharmacy subscription lifecycle management.

---

## 1. System Architecture Overview

| Layer | Directory | Purpose |
| --- | --- | --- |
| **Frontend** | `frontend/` | Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4 |
| **Backend** | `backend/` | Express 4, TypeScript, Mongoose (MongoDB), Zod validation, Socket.IO |
| **API Prefix** | `/api/v1/*` | RESTful JSON API registered in `backend/src/app.ts` |

---

## **CRITICAL HIGHLIGHT: How the 5 km Delivery Radius Is Selected, Calculated & Enforced**

> **If asked in a project defense or interview: *"Where and how is the 5 km radius implemented?"* — everything is enforced server-side using a single source-of-truth constant (`MAX_DELIVERY_RADIUS_KM = 5`), GeoJSON coordinates, and the Haversine great-circle distance formula.**

### **1. Where the 5 km Limit Is Defined**
- **Single Source of Truth Constant**: **`MAX_DELIVERY_RADIUS_KM = 5`** in **`backend/src/modules/pharmacies/deliveryCalculator.ts` (Line 3)**.
- **1–5 km Delivery Slab Schema**: **`IDeliverySlab`** (`upperDistanceKm: 1 | 2 | 3 | 4 | 5`) in **`backend/src/modules/pharmacies/pharmacy.model.ts` (Lines 3–6, 48–50, 77–83)** with default charges `৳10` (`0–1 km`), `৳20` (`1–2 km`), `৳30` (`2–3 km`), `৳40` (`3–4 km`), and `৳50` (`4–5 km`).

### **2. How Coordinates Are Selected**
- **Pharmacy Coordinates**: Stored as a **GeoJSON `Point`** (`location.coordinates: [longitude, latitude]`) in **`PharmacyModel`** (`backend/src/modules/pharmacies/pharmacy.model.ts`), selected by the Pharmacy Owner via **OpenStreetMap + Leaflet** (`frontend/src/components/pharmacy/MapPinPicker.tsx`).
- **Customer Coordinates**: Captured on **`frontend/src/app/page.tsx`** and **`frontend/src/app/checkout/page.tsx`** via:
  1. **Browser GPS** (`navigator.geolocation.getCurrentPosition`)
  2. **Manual Area Search** (OpenStreetMap Nominatim API via `searchManualLocations` in `frontend/src/lib/discoveryApi.ts`)
  3. **Interactive Map Pin** (`MapPinPicker.tsx`) or **Saved Delivery Address** (`AddressModel` in `backend/src/modules/customers/address.model.ts`)

### **3. Exact Mathematical Formula (Haversine Distance)**
- Implemented in **`calculateHaversineDistanceKm(lat1, lng1, lat2, lng2)`** inside **`backend/src/modules/pharmacies/deliveryCalculator.ts` (Lines 8–26)**:
  - Uses Earth's mean radius **`R = 6371` km** to compute the great-circle distance between the customer's `(lat, lng)` and the pharmacy's `(pharmLat, pharmLng)`, rounded to 2 decimal places (`km`).

### **4. Three-Layer Enforcement (Discovery → Storefront → Checkout)**
1. **Layer 1 — Nearby Pharmacy Discovery (`backend/src/modules/discovery/discovery.service.ts`, Lines 15–81)**:
   - **`findNearbyPharmacies(lat, lng)`** loads approved, non-suspended pharmacies with valid coordinates, calculates `distanceKm` for each, **filters out any pharmacy where `distanceKm > MAX_DELIVERY_RADIUS_KM` (`5 km`)**, and sorts the remaining pharmacies nearest-first.
2. **Layer 2 — Storefront Catalogue (`backend/src/modules/discovery/discovery.service.ts` & `frontend/src/app/pharmacies/[id]/page.tsx`)**:
   - **`getPublicPharmacyDetails()`** returns `withinServiceRadius` and `maxDeliveryRadiusKm`. If the customer is outside `5 km`, the UI blocks adding items to cart and displays `"Outside 5 km radius"`.
3. **Layer 3 — Server-Side Checkout & Order Creation (`backend/src/modules/checkout/checkout.service.ts`, Lines 189–206 & `backend/src/modules/orders/order.service.ts`, Lines 110–112)**:
   - **`computeCheckoutSummary()`** recalculates `distanceKm` against the selected delivery address and passes it to **`calculateDeliveryForDistance(distanceKm, pharmacy.deliverySlabs)`** (`deliveryCalculator.ts`, Lines 31–74):
     - `0 – 1 km` → Slab 1 charge
     - `> 1 – 2 km` → Slab 2 charge
     - `> 2 – 3 km` → Slab 3 charge
     - `> 3 – 4 km` → Slab 4 charge
     - `> 4 – 5 km` → Slab 5 charge
     - **`> 5 km`** → returns **`serviceable: false`** and **`createOrderFromCheckout()` throws a `400` error**, strictly preventing any order outside the 5 km radius.

---

## 2. Core Features: How They Work, Why They Are Used & Exact Files

### 2.1 Multi-Role Authentication, OTP Verification & Password Reset
- **Why it is used**: Separates access control cleanly across three portals (**Customer**, **Pharmacy Owner**, **Super Admin**) with strong security—including 2-step email OTP verification for Super Admin login and password resets.
- **How it works**:
  1. Passwords are hashed with `bcryptjs` (`backend/src/utils/password.ts`).
  2. Sessions use signed HTTP-only JWT cookies (`AUTH_COOKIE_NAME` in `backend/src/utils/jwt.ts`, verified by `backend/src/middleware/auth.middleware.ts`).
  3. Super Admin login & forgot-password generate a 6-digit hashed OTP stored in `OtpChallengeModel` (`backend/src/modules/auth/otpChallenge.model.ts`) and send it via Nodemailer (`backend/src/utils/mailer.ts`).
  4. On Customer login/register, any existing guest cart (`guestKey` cookie) is merged into the customer's cart via `mergeGuestCartToCustomer()`.
- **Files**:
  - Backend: `backend/src/modules/auth/auth.routes.ts`, `auth.controller.ts`, `auth.service.ts`, `auth.validation.ts`, `otpChallenge.model.ts`, `adminSeed.ts`, `backend/src/modules/users/user.model.ts`
  - Frontend: `frontend/src/lib/authApi.ts`, `frontend/src/components/layout/PortalMenu.tsx`, `frontend/src/components/auth/ChangePasswordCard.tsx`, `frontend/src/app/login/page.tsx`, `register/page.tsx`, `forgot-password/page.tsx`, `pharmacy/login/page.tsx`, `pharmacy/register/page.tsx`, `pharmacy/forgot-password/page.tsx`, `admin/login/page.tsx`, `admin/verify-otp/page.tsx`, `admin/forgot-password/page.tsx`, `admin/reset-password/page.tsx`

---

### 2.2 Hyperlocal 5 km Pharmacy Discovery & Session Location Persistence
- **Why it is used**: Customers should only order from approved, open, non-suspended pharmacies within a practical 5 km delivery radius, and should not have to re-grant GPS permission every time they return to Home during an active login session.
- **How it works**:
  1. Pharmacies store GeoJSON `location` (`Point` with `[lng, lat]`) in `PharmacyModel` (`backend/src/modules/pharmacies/pharmacy.model.ts`).
  2. `discovery.service.ts` filters approved, non-suspended pharmacies, computes Haversine distance (`calculateHaversineDistanceKm` in `deliveryCalculator.ts`), evaluates live open/closed hours (`computePharmacyOperationalStatus` in `pharmacyStatus.ts`), and calculates the applicable 1–5 km delivery slab fee (`calculateDeliveryForDistance`).
  3. On the frontend, customers can use browser GPS, search areas manually via OpenStreetMap Nominatim (`searchManualLocations` in `discoveryApi.ts`), or pin a location on Leaflet (`MapPinPicker.tsx`).
  4. Once a logged-in customer selects a location, `{ userId, lat, lng, label }` is persisted in `localStorage` (`pharmalink_customer_location`) in `frontend/src/app/page.tsx` so subsequent visits to Home auto-load nearby pharmacy cards until `logoutUser()` clears it.
- **Files**:
  - Backend: `backend/src/modules/discovery/discovery.routes.ts`, `discovery.controller.ts`, `discovery.service.ts`, `backend/src/modules/pharmacies/deliveryCalculator.ts`, `pharmacyStatus.ts`
  - Frontend: `frontend/src/lib/discoveryApi.ts`, `frontend/src/app/page.tsx`, `frontend/src/app/pharmacies/[id]/page.tsx`, `frontend/src/components/pharmacy/MapPinPicker.tsx`

---

### 2.3 Real-Time Cart Stock Reservation, Direct Quantity Input & 2-Day Guest Cart Expiry
- **Why it is used**: Prevents overselling when multiple users shop simultaneously, allows fast bulk quantity entry via direct numeric input, and ensures abandoned guest carts do not lock inventory forever.
- **How it works**:
  1. **Immediate Stock Reservation**: `addItemToCart()` and `updateCartItemQuantity()` in `backend/src/modules/cart/cart.service.ts` atomically decrement `MedicineModel.stockQty` (`{ stockQty: { $gte: qty } }`) as soon as items are added or increased. Decreasing quantity, removing items, clearing the cart, or replacing a different-pharmacy cart immediately restores `stockQty`.
  2. **2-Day Guest Cart Expiration**: Guest carts store `expiresAt = now + 48 hours` in `CartModel` (`backend/src/modules/cart/cart.model.ts`). Expired guest carts are cleaned up both lazily in `findCartByOwner()` and periodically every 30 minutes by `cleanupExpiredGuestCarts()` in `backend/src/server.ts`, restoring reserved `stockQty` before deleting the cart.
  3. **UI & Validation**: `cart.validation.ts` validates whole numbers (`>= 1`) without an artificial 100-unit cap so any available stock quantity can be ordered. `frontend/src/app/cart/page.tsx` and `frontend/src/app/pharmacies/[id]/page.tsx` display exact remaining stock, support direct numeric `<input>` alongside `-`/`+` buttons, clamp over-limit inputs to `maxStock`, and update the Cart Summary optimistically. `CartNavLink.tsx` shows a live item count badge in the navbar whenever `totalItems > 0`.
- **Files**:
  - Backend: `backend/src/modules/cart/cart.model.ts`, `cart.service.ts`, `cart.validation.ts`, `cart.controller.ts`, `cart.routes.ts`, `backend/src/server.ts`
  - Frontend: `frontend/src/lib/cartApi.ts`, `frontend/src/components/layout/CartNavLink.tsx`, `frontend/src/app/cart/page.tsx`, `frontend/src/app/pharmacies/[id]/page.tsx`

---

### 2.4 AI-Assisted Prescription Verification
- **Why it is used**: Medicines flagged with `prescriptionRequired: true` require a valid medical prescription. Automated AI verification gives customers instant feedback while still attaching the prescription snapshot to the order for pharmacist inspection.
- **How it works**:
  1. Customer uploads a prescription image (`JPG`, `PNG`, `WEBP`, or `PDF` via `multer` in `upload.middleware.ts`).
  2. The image is stored on **Cloudinary** (`uploadBufferToCloudinary` in `cloudinary.ts`) and analyzed by **Google Gemini Vision AI** (`geminiPrescription.ts`) to check readability, detect doctor name, and verify required prescription medicines.
  3. Results are saved in `PrescriptionModel` (`auto_approved`, `declined`, or `error`), and customers can retry declined uploads (`retryPrescription`).
- **Files**:
  - Backend: `backend/src/modules/prescriptions/geminiPrescription.ts`, `prescription.model.ts`, `prescription.service.ts`, `prescription.controller.ts`, `prescription.routes.ts`, `backend/src/middleware/upload.middleware.ts`
  - Frontend: `frontend/src/lib/prescriptionApi.ts`, `frontend/src/app/prescriptions/page.tsx`, `frontend/src/app/checkout/page.tsx`

---

### 2.5 Checkout, Delivery Slabs, Payments & Order Lifecycle
- **Why it is used**: Enforces single-pharmacy checkout, transparent distance-based delivery fees, prescription validation, and safe order state transitions (`pending` → `confirmed` → `delivered` / `cancelled`).
- **How it works**:
  1. `computeCheckoutSummary()` (`checkout.service.ts`) validates cart items, pharmacy open status, 5 km delivery distance & slab charge, and prescription approval.
  2. Customers pay via **SSLCommerz Demo** (`bKash`, `Nagad`, `Card` via `SslCommerzGatewayModal.tsx`) or **Cash on Delivery (COD)**.
  3. `createOrderFromCheckout()` (`order.service.ts`) creates `OrderModel` with `stockDeducted: true` (using the stock already reserved in the cart), clears the cart, and emits a `new_order` notification.
  4. Pharmacy Owners can accept (`confirmed`), deliver (`delivered`, marking COD `collected`), or cancel (`cancelled`, restoring `stockQty`). Customers can cancel `pending` orders (also restoring `stockQty`). Both can view/print receipts via `PaymentReceiptModal.tsx`.
- **Files**:
  - Backend: `backend/src/modules/checkout/checkout.service.ts`, `checkout.controller.ts`, `checkout.routes.ts`, `backend/src/modules/orders/order.model.ts`, `order.service.ts`, `order.controller.ts`, `order.routes.ts`
  - Frontend: `frontend/src/lib/checkoutApi.ts`, `orderApi.ts`, `frontend/src/app/checkout/page.tsx`, `checkout/payment/page.tsx`, `orders/page.tsx`, `pharmacy/orders/page.tsx`, `frontend/src/components/payment/SslCommerzGatewayModal.tsx`, `PaymentReceiptModal.tsx`

---

### 2.6 Pharmacy Inventory, Low-Stock / Expiry Alerts & Sales Reports
- **Why it is used**: Helps pharmacists track stock levels, avoid selling expired medicines (expired items are automatically filtered out from customer discovery), and monitor daily/total sales.
- **How it works**:
  1. Pharmacists add/edit/delete medicines (`MedicineModel` with soft-delete `isDeleted`), upload images to Cloudinary, and adjust stock/price inline (`pharmacy/medicines/page.tsx`).
  2. `pharmacy/alerts/page.tsx` surfaces low-stock, expiring-soon, and expired medicines with one-click `+20 Restock` or deep-linking directly to `/pharmacy/medicines?medicineId=<id>`.
  3. `pharmacy/reports/page.tsx` summarizes revenue, order counts, and delivery fee collections (excluding cancelled orders).
- **Files**:
  - Backend: `backend/src/modules/medicines/medicine.model.ts`, `medicine.service.ts`, `medicine.controller.ts`, `medicine.routes.ts`, `backend/src/modules/pharmacies/pharmacy.service.ts`
  - Frontend: `frontend/src/lib/medicineApi.ts`, `pharmacyApi.ts`, `frontend/src/components/pharmacy/PharmacyLayout.tsx`, `frontend/src/app/pharmacy/dashboard/page.tsx`, `medicines/page.tsx`, `alerts/page.tsx`, `delivery/page.tsx`, `profile/page.tsx`, `reports/page.tsx`

---

### 2.7 Pharmacy Onboarding, Subscriptions & Super Admin Governance
- **Why it is used**: Ensures only licensed pharmacies operate on the platform and manages recurring pharmacy subscription plans (`Free Trial`, `1 Month`, `6 Months`, `1 Year`).
- **How it works**:
  1. Pharmacy Owners submit `PharmacyApplicationModel` with licence document, logo, and initial subscription plan (`pharmacyApplication.service.ts`).
  2. Super Admin reviews applications in `frontend/src/app/admin/page.tsx`: approving creates `PharmacyModel` and activates the subscription; rejecting marks `SubscriptionPaymentModel` as `refunded`.
  3. `subscriptionLifecycle.service.ts` checks subscription expiry dates, sends `subscription_expiring` / `subscription_expired` alerts, and auto-suspends expired pharmacies until renewed by the owner or overridden/granted a free month by Super Admin.
  4. Super Admin actions are recorded in `ActivityLogModel` (`activityLog.model.ts`), and storefront hero slides/CMS are managed via `WebsiteContentModel` (`websiteContent.model.ts`).
- **Files**:
  - Backend: `backend/src/modules/pharmacyApplications/*`, `backend/src/modules/subscriptions/subscriptionLifecycle.service.ts`, `subscriptionPayment.model.ts`, `subscriptionPlan.model.ts`, `subscriptionPlan.service.ts`, `backend/src/modules/admin/*`, `backend/src/modules/content/*`
  - Frontend: `frontend/src/lib/pharmacyApplicationApi.ts`, `adminApi.ts`, `frontend/src/app/admin/page.tsx`, `pharmacy/register/page.tsx`, `pharmacy/status/page.tsx`

---

### 2.8 Real-Time Notifications & Direct Deep-Linking
- **Why it is used**: Delivers instant alerts for new orders, order status updates, low stock, expiring medicines, and pharmacy applications without polling.
- **How it works**:
  1. `notification.service.ts` persists `NotificationModel` in MongoDB and emits `notification:new` over **Socket.IO** (`socketServer.ts`) to user/role rooms (`user:<id>`, `role:<role>`).
  2. `NotificationBell.tsx` listens to Socket.IO events in real time, displays the unread badge, marks notifications as read on click, and deep-links directly to the exact order (`?orderId=<id>`) or exact medicine (`?medicineId=<id>`).
- **Files**:
  - Backend: `backend/src/realtime/socketServer.ts`, `backend/src/modules/notifications/notification.model.ts`, `notification.service.ts`, `notification.routes.ts`
  - Frontend: `frontend/src/lib/notificationApi.ts`, `frontend/src/components/notifications/NotificationBell.tsx`, `frontend/src/app/notifications/[id]/page.tsx`

---

## 3. External Services, Libraries & Technologies Matrix

| Technology / Service | Category | Exact Files Used In | How It Is Used | Why It Is Used |
| --- | --- | --- | --- | --- |
| **Next.js 16 (App Router + Turbopack)** | Frontend Framework | `frontend/package.json`, `frontend/src/app/**` | Client/Server routing, layouts, dynamic routes (`/pharmacies/[id]`, `/notifications/[id]`) | Fast development with Turbopack, clean file-based routing, easy Vercel deployment |
| **React 19 & TypeScript** | UI & Type Safety | `frontend/src/**`, `frontend/tsconfig.json` | Typed components, hooks, API clients (`frontend/src/lib/*Api.ts`) | Catch UI/API contract mismatches at compile time |
| **Tailwind CSS v4** | Styling | `frontend/src/app/globals.css`, all `frontend/src/**` | Utility-first responsive styling across mobile (`320px+`), tablet, and desktop | Rapid, consistent glassmorphic & gradient UI without CSS bloat |
| **Express 4 & TypeScript** | Backend API | `backend/src/app.ts`, `backend/src/server.ts`, `backend/src/modules/**` | Modular REST API (`/api/v1/*`) with centralized `errorHandler` & `notFoundHandler` | Lightweight, structured Node.js backend architecture |
| **MongoDB & Mongoose 8** | Database & ODM | `backend/src/config/db.ts`, `backend/src/modules/*/*.model.ts` | Schemas, 2dsphere GeoJSON indexes, atomic `$inc` stock updates | Flexible document schemas + native geospatial queries |
| **Zod** | Schema Validation | `backend/src/modules/*/*.validation.ts` | Request body/query validation before hitting services | Prevents malformed payloads and enforces strict API contracts |
| **Google Gemini Vision AI** | External AI API | `backend/src/modules/prescriptions/geminiPrescription.ts` | Calls `generativelanguage.googleapis.com` `generateContent` with base64 prescription image | Automates doctor-name & readability verification on uploaded prescriptions |
| **Cloudinary** | Cloud Media Storage | `backend/src/utils/cloudinary.ts`, `admin.service.ts`, `medicine.service.ts`, `pharmacy.service.ts`, `pharmacyApplication.controller.ts`, `prescription.service.ts` | Streams uploaded buffers via `cloudinary.uploader.upload_stream` | Secure, CDN-backed storage for medicine photos, logos, licences, and prescriptions |
| **Socket.IO** | Real-Time WebSockets | `backend/src/realtime/socketServer.ts`, `notification.service.ts`, `frontend/src/components/notifications/NotificationBell.tsx` | Authenticates JWT cookie on handshake and pushes `notification:new` events | Instant order, stock, and approval notifications without page refresh |
| **Nodemailer (SMTP)** | Email / OTP Delivery | `backend/src/utils/mailer.ts`, `backend/src/modules/auth/auth.service.ts` | Sends HTML OTP emails for Super Admin login & password reset (with dev console fallback) | Reliable 2FA/OTP delivery over SMTP |
| **Leaflet & OpenStreetMap (Nominatim)** | Maps & Geocoding | `frontend/src/components/pharmacy/MapPinPicker.tsx`, `frontend/src/lib/discoveryApi.ts` | Interactive map pin selection, store markers, and area text search | Free, API-keyless map rendering and geocoding for Bangladesh locations |
| **JWT, bcryptjs, Helmet, CORS, Multer** | Security & Uploads | `backend/src/utils/jwt.ts`, `password.ts`, `backend/src/app.ts`, `upload.middleware.ts` | HTTP-only cookie auth, password hashing, security headers, in-memory file parsing | Production-grade authentication, CORS protection, and safe multipart uploads |

---

## 4. Unified Portal Layouts & Responsive Design
- **Customer Portal**: `frontend/src/components/layout/BaseLayout.tsx` + `frontend/src/app/page.tsx` (shared navbar with `NotificationBell`, `CartNavLink`, `PortalMenu` profile dropdown, and unified footer) + `CustomerPortalNav.tsx` (hero banner & tabs).
- **Pharmacy Portal**: `frontend/src/components/pharmacy/PharmacyLayout.tsx` (shared across all 7 pharmacy pages, displaying the pharmacy's own logo & name on the left, full navigation links, `NotificationBell`, `PortalMenu`, mobile drawer, and footer).
- **Super Admin Portal**: `frontend/src/app/admin/page.tsx` (branded `PharmaLink Admin` header with `NotificationBell`, `PortalMenu`, tabbed management console, and footer).
