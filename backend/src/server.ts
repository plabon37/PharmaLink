// Application entrypoint: connects MongoDB, runs startup seed/cleanup tasks, initializes Socket.IO, and starts HTTP listening.
import http from "http";
import { app } from "./app";
import { connectDatabase } from "./config/db";
import { env } from "./config/env";
import { ensureSuperAdminSeeded } from "./modules/auth/adminSeed";
import { cleanupExpiredGuestCarts } from "./modules/cart/cart.service";
import { initSocketServer } from "./realtime/socketServer";

/**
 * Backend helper: bootstrap.
 */
async function bootstrap(): Promise<void> {
  try {
    // Connect to MongoDB and ensure baseline super-admin account exists
    await connectDatabase();
    await ensureSuperAdminSeeded();

    // Purge expired guest carts immediately and schedule periodic cleanup every 30 minutes
    await cleanupExpiredGuestCarts();
    setInterval(() => {
      void cleanupExpiredGuestCarts().catch((err) => {
        console.error("[Cart] Failed to cleanup expired guest carts:", err);
      });
    }, 30 * 60 * 1000);

    // Wrap Express app in a Node HTTP server so Socket.IO can share the same port
    const httpServer = http.createServer(app);
    initSocketServer(httpServer);

    // Begin accepting incoming HTTP and WebSocket connections
    httpServer.listen(env.PORT, () => {
      console.log(
        `[Server] PharmaLink API running on http://localhost:${env.PORT} (${env.NODE_ENV})`
      );
    });
  } catch (error) {
    console.error("[Server] Failed to start:", error);
    process.exit(1);
  }
}

void bootstrap();
