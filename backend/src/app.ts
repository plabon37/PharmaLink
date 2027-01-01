// Express application configuration: global middleware, v1 API route mounting, and error handling.
import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { notFoundHandler } from "./middleware/notFound";
import { adminRouter } from "./modules/admin/admin.routes";
import { authRouter } from "./modules/auth/auth.routes";
import { cartRouter } from "./modules/cart/cart.routes";
import { checkoutRouter } from "./modules/checkout/checkout.routes";
import { contentRouter } from "./modules/content/content.routes";
import { customerRouter } from "./modules/customers/customer.routes";
import { discoveryRouter } from "./modules/discovery/discovery.routes";
import { healthRouter } from "./modules/health/health.routes";
import { notificationRouter } from "./modules/notifications/notification.routes";
import { orderRouter } from "./modules/orders/order.routes";
import { pharmacyRouter } from "./modules/pharmacies/pharmacy.routes";
import { pharmacyApplicationRouter } from "./modules/pharmacyApplications/pharmacyApplication.routes";
import { prescriptionRouter } from "./modules/prescriptions/prescription.routes";

const app = express();

// Security headers, credentialed CORS for the frontend client, body parsers, and cookie parsing
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true,
  })
);
app.use(express.json({ limit: "2mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Versioned REST API routes
app.use("/api/v1/health", healthRouter);
app.use("/api/v1/auth", authRouter);
app.use("/api/v1/admin", adminRouter);
app.use("/api/v1/content", contentRouter);
app.use("/api/v1/cart", cartRouter);
app.use("/api/v1/checkout", checkoutRouter);
app.use("/api/v1/customers", customerRouter);
app.use("/api/v1/notifications", notificationRouter);
app.use("/api/v1/orders", orderRouter);
app.use("/api/v1/pharmacies", discoveryRouter);
app.use("/api/v1/pharmacy", pharmacyRouter);
app.use("/api/v1/pharmacy-applications", pharmacyApplicationRouter);
app.use("/api/v1/prescriptions", prescriptionRouter);

// Catch-all 404 handler followed by centralized error formatter (must be registered last)
app.use(notFoundHandler);
app.use(errorHandler);

export { app };
