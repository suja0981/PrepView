import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";

import { corsOptions } from "./config/cors";
import { env } from "./config/env";
import { logger } from "./config/logger";
import { apiRouter } from "./modules";
import { apiRateLimit } from "./shared/middleware/rate-limit.middleware";
import { errorHandlerMiddleware } from "./shared/middleware/error-handler.middleware";
import { notFoundMiddleware } from "./shared/middleware/not-found.middleware";

export function createApp() {
  const app = express();

  app.disable("x-powered-by");
  // Trust first proxy hop (Render / Vercel / Cloudflare) for express-rate-limit IP detection
  app.set("trust proxy", 1);

  app.use(
    pinoHttp({
      logger,
    }),
  );
  app.use(helmet());
  app.use(cors(corsOptions));

  // Razorpay Webhook MUST receive raw Buffer BEFORE express.json() parses the request
  app.use(
    `${env.API_PREFIX}/payments/webhook`,
    express.raw({ type: "application/json" }),
  );

  app.use(express.json({ limit: "5mb" }));
  app.use(express.urlencoded({ extended: true }));
  app.use(cookieParser());

  app.get("/", (_request, response) => {
    response.status(200).json({
      success: true,
      data: {
        service: "prepview-server",
        docs: `${env.API_PREFIX}/health`,
      },
    });
  });

  app.use(env.API_PREFIX, apiRateLimit, apiRouter);
  app.use(notFoundMiddleware);
  app.use(errorHandlerMiddleware);

  return app;
}
