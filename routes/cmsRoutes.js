import express from "express";
import {
  areaHandlers,
  getActivityLogs,
  getSettings,
  mediaHandlers,
  pageHandlers,
  resetSeedData,
  serviceHandlers,
  templateHandlers,
  testimonialHandlers,
  updateSettings,
  uploadMediaAsset,
} from "../controller/cmsContentController.js";
import { verifyAdminToken } from "../middlewares/authMiddleware.js";
import { uploadMedia } from "../middlewares/uploadMiddleware.js";

const router = express.Router();

router.use(verifyAdminToken);

const mountCrudRoutes = (basePath, handlers) => {
  router.get(basePath, handlers.list);
  router.get(`${basePath}/:id`, handlers.getById);
  router.post(basePath, handlers.create);
  router.patch(`${basePath}/:id`, handlers.update);
  router.delete(`${basePath}/:id`, handlers.remove);
};

mountCrudRoutes("/services", serviceHandlers);
mountCrudRoutes("/areas", areaHandlers);
mountCrudRoutes("/pages", pageHandlers);
mountCrudRoutes("/testimonials", testimonialHandlers);
mountCrudRoutes("/templates", templateHandlers);

router.get("/media", mediaHandlers.list);
router.post("/media/upload", uploadMedia.single("file"), uploadMediaAsset);
router.patch("/media/:id", mediaHandlers.update);
router.delete("/media/:id", mediaHandlers.remove);

router.get("/settings", getSettings);
router.put("/settings", updateSettings);
router.get("/logs", getActivityLogs);
router.post("/reset-seed", resetSeedData);

export default router;
