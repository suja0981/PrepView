import type { Request, Response } from "express";
import mongoose from "mongoose";

import { env } from "../../config/env";

export function getHealth(_request: Request, response: Response): void {
  const dbReady = mongoose.connection.readyState === 1;
  response.status(dbReady ? 200 : 503).json({
    success: dbReady,
    data: {
      service: "prepview-server",
      environment: env.NODE_ENV,
      database: dbReady ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    },
  });
}
