import { Router } from "express";

import { authRouter } from "./auth";
import { dashboardRouter } from "./dashboard/dashboard.routes";
import { healthRouter } from "./health/health.routes";
import { interviewRouter } from "./interview";
import { paymentRouter } from "./payment/payment.routes";
import { reportRouter } from "./report/report.routes";
import { resumeRouter } from "./resume/resume.routes";
import { userRouter } from "./user/user.routes";

const apiRouter = Router();

apiRouter.use("/health", healthRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/interviews", interviewRouter);
apiRouter.use("/dashboard", dashboardRouter);
apiRouter.use("/resume", resumeRouter);
apiRouter.use("/payments", paymentRouter);
apiRouter.use("/user", userRouter);
apiRouter.use("/reports", reportRouter);

export { apiRouter };
