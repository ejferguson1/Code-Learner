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

const router: IRouter = Router();

router.use(healthRouter);
router.use(propertiesRouter);
router.use(amenitiesRouter);
router.use(inventoryRouter);
router.use(thresholdsRouter);
router.use(marketplaceRouter);
router.use(ordersRouter);
router.use(notificationsRouter);
router.use(dashboardRouter);

export default router;
