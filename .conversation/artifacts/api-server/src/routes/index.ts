import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import botRouter from "./bot";
import videosRouter from "./videos";
import { requireAdmin } from "../lib/auth";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use(requireAdmin);
router.use(botRouter);
router.use(videosRouter);

export default router;
