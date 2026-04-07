import { Router, type IRouter } from "express";
import healthRouter from "./health";
import propertiesRouter from "./properties";
import amenitiesRouter from "./amenities";
import inventoryRouter from "./inventory";
import thresholdsRouter from "./thresholds";
import marketplaceRouter from "./marketplace";
import ordersRouter from "./orders";
import notificationsRouter from "./notifications";
import dashboardRouter from "./dashboard";
import authRouter from "./auth";
import adminRouter from "./admin";
import invoicesRouter from "./invoices";
import stripeRouter from "./stripe";

const router: IRouter = Router();

router.use(authRouter);
router.use(adminRouter);
router.use(healthRouter);
router.use(propertiesRouter);
router.use(amenitiesRouter);
router.use(inventoryRouter);
router.use(thresholdsRouter);
router.use(marketplaceRouter);
router.use(ordersRouter);
router.use(notificationsRouter);
router.use(dashboardRouter);
router.use(invoicesRouter);
router.use(stripeRouter);

export default router;
