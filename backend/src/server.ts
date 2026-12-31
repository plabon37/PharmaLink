import http from "http";
import { app } from "./app";
import { connectDatabase } from "./config/db";
import { env } from "./config/env";
import { ensureSuperAdminSeeded } from "./modules/auth/adminSeed";
import { initSocketServer } from "./realtime/socketServer";

/**
 * Backend helper: bootstrap.
 */
async function bootstrap(): Promise<void> {
  try {
    await connectDatabase();
    await ensureSuperAdminSeeded();

    const httpServer = http.createServer(app);
    initSocketServer(httpServer);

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
