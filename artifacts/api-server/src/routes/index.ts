import { Router, type IRouter } from "express";
import healthRouter from "./health";
import uploadRouter from "./upload";
import cdrRouter from "./cdr";
import ipdrRouter from "./ipdr";
import targetsRouter from "./targets";
import analysisRouter from "./analysis";
import reportRouter from "./report";

const router: IRouter = Router();

router.use(healthRouter);
router.use(uploadRouter);
router.use(cdrRouter);
router.use(ipdrRouter);
router.use(targetsRouter);
router.use(analysisRouter);
router.use(reportRouter);

export default router;
