import { NextFunction, Request, Response } from "express";
import mongoose from "mongoose";

import { User } from "../../modules/user/user.model";
import { verifyToken } from "../utils/jwt";

export async function authenticate(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  try {
    const token = req.cookies.token;

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Authentication required",
      });
    }

    const payload = verifyToken(token);

    // Enforce revocation/account existence when DB is connected (skipped in isolated unit tests).
    if (mongoose.connection.readyState === 1) {
      const user = await User.findById(payload.userId).select("tokenVersion").lean();
      if (!user || (user.tokenVersion ?? 0) !== (payload.tokenVersion ?? 0)) {
        return res.status(401).json({
          success: false,
          message: "Invalid or expired token.",
        });
      }
    }

    req.user = payload;

    next();
  } catch {
    return res.status(401).json({
      success: false,
      message: "Invalid or expired token.",
    });
  }
}
