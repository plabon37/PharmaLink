// Health-check router reporting API liveness, environment, DB connectivity, and process uptime.
import { Router, Request, Response } from "express";
import { getDatabaseStatus } from "../../config/db";
import { env } from "../../config/env";
import { sendSuccess } from "../../utils/apiResponse";

const healthRouter = Router();

// GET /api/v1/health — returns basic service diagnostics for monitoring and readiness probes
healthRouter.get("/", (_req: Request, res: Response) => {
  return sendSuccess(
    res,
    {
      service: "PharmaLink API",
      status: "ok",
      environment: env.NODE_ENV,
      database: getDatabaseStatus(),
      uptimeSeconds: Math.floor(process.uptime()),
      timestamp: new Date().toISOString(),
    },
    "PharmaLink API is running"
  );
});

export { healthRouter };
