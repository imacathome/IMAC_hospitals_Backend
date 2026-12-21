import express from "express";
import { rateLimit } from "express-rate-limit";
import { createPublicLead } from "../controller/leadController.js";
import {
  exotelIncomingWebhook,
  exotelStatusWebhook,
  getPublicExotelMeta,
  triggerWebsiteCallLead,
} from "../controller/exotelController.js";
import { getPublicBlogBySlug, listPublicBlogs } from "../controller/blogController.js";
import {
  getPublicAreaBySlug,
  getPublicAreas,
  getPublicBootstrap,
  getPublicPage,
  getPublicServiceBySlug,
  getPublicServices,
  getPublicTestimonials,
} from "../controller/cmsContentController.js";

const router = express.Router();

const leadFormLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  message: { success: false, message: "Too many callback requests. Please try again shortly." },
});

/* Public website bootstrap & content */
router.get("/site-data", getPublicBootstrap);
router.get("/pages", getPublicPage);
router.get("/services", getPublicServices);
router.get("/services/:slug", getPublicServiceBySlug);
router.get("/areas", getPublicAreas);
router.get("/areas/:slug", getPublicAreaBySlug);
router.get("/testimonials", getPublicTestimonials);

/* Public blog routes */
router.get("/blogs", listPublicBlogs);
router.get("/blogs/:slug", getPublicBlogBySlug);

/* Public lead capture (CallbackForm, BookingBar, Contact, WebsitePreview) */
router.post("/leads", leadFormLimiter, createPublicLead);

/* Exotel Click-to-Call & Webhooks */
router.get("/exotel/meta", getPublicExotelMeta);
router.post("/exotel/click-to-call", leadFormLimiter, triggerWebsiteCallLead);
router.get("/exotel/webhook/incoming", exotelIncomingWebhook);
router.post("/exotel/webhook/incoming", exotelIncomingWebhook);
router.get("/exotel/webhook/status", exotelStatusWebhook);
router.post("/exotel/webhook/status", exotelStatusWebhook);

export default router;
