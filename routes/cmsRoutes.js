import express from "express";
import {
  areaHandlers,
  getActivityLogs,
  getSettings,
  mediaHandlers,
  pageHandlers,
  serviceHandlers,
  templateHandlers,
  testimonialHandlers,
  updateSettings,
  uploadMediaAsset,
} from "../controller/cmsContentController.js";
import { requireAccess, verifyAuthToken } from "../middlewares/authMiddleware.js";
import { uploadMedia } from "../middlewares/uploadMiddleware.js";

const router = express.Router();

router.use(verifyAuthToken);

const mountCrudRoutes = (basePath, handlers, moduleName, { publicReadToAuthed = false } = {}) => {
  router.get(
    basePath,
    publicReadToAuthed ? (req, res, next) => next() : requireAccess(moduleName, "read"),
    handlers.list
  );
  router.get(`${basePath}/:id`, requireAccess(moduleName, "read"), handlers.getById);
  router.post(basePath, requireAccess(moduleName, "write"), handlers.create);
  router.patch(`${basePath}/:id`, requireAccess(moduleName, "modify"), handlers.update);
  router.delete(`${basePath}/:id`, requireAccess(moduleName, "delete"), handlers.remove);
};

// Services and areas are readable by any signed-in user for lead/blog dropdowns
mountCrudRoutes("/services", serviceHandlers, "settings", { publicReadToAuthed: true });
mountCrudRoutes("/areas", areaHandlers, "settings", { publicReadToAuthed: true });
mountCrudRoutes("/pages", pageHandlers, "testimonials");
mountCrudRoutes("/testimonials", testimonialHandlers, "testimonials");
mountCrudRoutes("/templates", templateHandlers, "templates");

router.get("/media", requireAccess("blog", "read"), mediaHandlers.list);
router.post(
  "/media/upload",
  requireAccess("blog", "write"),
  uploadMedia.single("file"),
  uploadMediaAsset
);
router.patch("/media/:id", requireAccess("blog", "modify"), mediaHandlers.update);
router.delete("/media/:id", requireAccess("blog", "delete"), mediaHandlers.remove);

router.get("/settings", requireAccess("settings", "read"), getSettings);
router.put("/settings", requireAccess("settings", "modify"), updateSettings);
router.get("/logs", getActivityLogs);

export default router;
