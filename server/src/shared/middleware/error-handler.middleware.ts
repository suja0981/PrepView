import type { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";
import multer from "multer";
import { ZodError } from "zod";

import { env } from "../../config/env";
import { logger } from "../../config/logger";
import { AppError } from "../errors/app-error";

export function errorHandlerMiddleware(
  error: unknown,
  _request: Request,
  response: Response,
  _next: NextFunction,
): void {
  if (error instanceof ZodError) {
    response.status(400).json({
      success: false,
      error: {
        message: "Validation failed",
        details: error.flatten(),
      },
    });
    return;
  }

  if (error instanceof multer.MulterError) {
    const message =
      error.code === "LIMIT_FILE_SIZE"
        ? "Uploaded file is too large."
        : error.message;
    response.status(400).json({
      success: false,
      error: { message },
    });
    return;
  }

  if (error instanceof mongoose.Error.CastError) {
    response.status(400).json({
      success: false,
      error: { message: "Invalid resource identifier." },
    });
    return;
  }

  if (error instanceof AppError) {
    response.status(error.statusCode).json({
      success: false,
      // Surface upgradeRequired at the top level so the frontend interceptor
      // can detect it without digging into error.details
      ...(error.statusCode === 403 && error.details === true
        ? { upgradeRequired: true }
        : {}),
      error: {
        message: error.message,
        details: error.details,
      },
    });
    return;
  }

  const errMsg = error instanceof Error ? error.message : String(error);
  const errStack = error instanceof Error ? error.stack : undefined;
  logger.error({ err: { message: errMsg, stack: errStack } }, "Unhandled application error");

  response.status(500).json({
    success: false,
    error: {
      message: "Internal server error",
      details:
        env.NODE_ENV === "development"
          ? error instanceof Error
            ? error.stack
            : error
          : undefined,
    },
  });
}
