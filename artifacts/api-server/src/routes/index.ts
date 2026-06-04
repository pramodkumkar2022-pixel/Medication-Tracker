import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import patientsRouter from "./patients";
import medicationsRouter from "./medications";
import adherenceRouter from "./adherence";
import dashboardRouter from "./dashboard";
import recordsRouter from "./records";
import symptomsRouter from "./symptoms";
import messagesRouter from "./messages";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(patientsRouter);
router.use(medicationsRouter);
router.use(adherenceRouter);
router.use(dashboardRouter);
router.use(recordsRouter);
router.use(symptomsRouter);
router.use(messagesRouter);

export default router;
