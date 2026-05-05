import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import meRouter from "./me";
import modulesRouter from "./modules";
import adminRouter from "./admin";
import usersRouter from "./users";
import jobsRouter from "./jobs";
import candidatesRouter from "./candidates";
import applicationsRouter from "./applications";
import dashboardRouter from "./dashboard";
import chatRouter from "./chat";
import { requireModule } from "../lib/auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(meRouter);
router.use(modulesRouter);
router.use(adminRouter);
router.use(usersRouter);

// All recruitment endpoints require the user to have the recruitment module
const recruitmentGate = requireModule("recruitment");
router.use(recruitmentGate, jobsRouter);
router.use(recruitmentGate, candidatesRouter);
router.use(recruitmentGate, applicationsRouter);
router.use(recruitmentGate, dashboardRouter);
router.use(recruitmentGate, chatRouter);

export default router;
