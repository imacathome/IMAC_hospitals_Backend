import {
  areasCrud,
  getPublicSiteBootstrapService,
  getSiteSettingsService,
  mediaCrud,
  pagesCrud,
  servicesCrud,
  templatesCrud,
  testimonialsCrud,
  updateSiteSettingsService,
  uploadMediaAssetService,
} from "../services/cmsContentService.js";
import { getRecentLogsService } from "../services/activityLogService.js";
import { seedDatabase } from "../db/seedData.js";

/**
 * Factory for standard list/get/create/update/delete Express handlers.
 */
const createCrudHandlers = (crudService, label) => ({
  list: async (req, res, next) => {
    try {
      const items = await crudService.list(req.query);
      return res.status(200).json({ success: true, response: items });
    } catch (error) {
      return next(error);
    }
  },
  getById: async (req, res, next) => {
    try {
      const item = await crudService.getById(req.params.id);
      return res.status(200).json({ success: true, response: item });
    } catch (error) {
      return next(error);
    }
  },
  create: async (req, res, next) => {
    try {
      const created = await crudService.create(req.body, req.staff?.name);
      return res.status(201).json({
        success: true,
        message: `${label} created`,
        response: created,
      });
    } catch (error) {
      return next(error);
    }
  },
  update: async (req, res, next) => {
    try {
      const updated = await crudService.update(req.params.id, req.body, req.staff?.name);
      return res.status(200).json({
        success: true,
        message: `${label} updated`,
        response: updated,
      });
    } catch (error) {
      return next(error);
    }
  },
  remove: async (req, res, next) => {
    try {
      await crudService.remove(req.params.id, req.staff?.name);
      return res.status(200).json({ success: true, message: `${label} deleted` });
    } catch (error) {
      return next(error);
    }
  },
});

export const serviceHandlers = createCrudHandlers(servicesCrud, "Service");
export const areaHandlers = createCrudHandlers(areasCrud, "Area");
export const pageHandlers = createCrudHandlers(pagesCrud, "Page");
export const testimonialHandlers = createCrudHandlers(testimonialsCrud, "Testimonial");
export const templateHandlers = createCrudHandlers(templatesCrud, "Template");
export const mediaHandlers = createCrudHandlers(mediaCrud, "Media asset");

export const uploadMediaAsset = async (req, res, next) => {
  try {
    const asset = await uploadMediaAssetService(
      { file: req.file, body: req.body },
      req.staff?.name
    );
    return res.status(201).json({
      success: true,
      message: "Media uploaded",
      response: asset,
    });
  } catch (error) {
    return next(error);
  }
};

export const getSettings = async (req, res, next) => {
  try {
    const settings = await getSiteSettingsService();
    return res.status(200).json({ success: true, response: settings });
  } catch (error) {
    return next(error);
  }
};

export const updateSettings = async (req, res, next) => {
  try {
    const updated = await updateSiteSettingsService(req.body, req.staff?.name);
    return res.status(200).json({
      success: true,
      message: "Settings saved",
      response: updated,
    });
  } catch (error) {
    return next(error);
  }
};

export const getActivityLogs = async (req, res, next) => {
  try {
    const logs = await getRecentLogsService(req.query.limit, req.query.kind);
    return res.status(200).json({ success: true, response: logs });
  } catch (error) {
    return next(error);
  }
};

export const resetSeedData = async (req, res, next) => {
  try {
    const summary = await seedDatabase({ reset: true });
    return res.status(200).json({
      success: true,
      message: "Sample CMS & CRM data restored",
      response: summary,
    });
  } catch (error) {
    return next(error);
  }
};

/* ---------------- PUBLIC WEBSITE HANDLERS ---------------- */

export const getPublicBootstrap = async (req, res, next) => {
  try {
    const payload = await getPublicSiteBootstrapService();
    return res.status(200).json({ success: true, response: payload });
  } catch (error) {
    return next(error);
  }
};

export const getPublicServices = async (req, res, next) => {
  try {
    const items = await servicesCrud.list({ status: "Published" });
    return res.status(200).json({ success: true, response: items });
  } catch (error) {
    return next(error);
  }
};

export const getPublicServiceBySlug = async (req, res, next) => {
  try {
    const item = await servicesCrud.getBySlug(req.params.slug, { status: "Published" });
    return res.status(200).json({ success: true, response: item });
  } catch (error) {
    return next(error);
  }
};

export const getPublicAreas = async (req, res, next) => {
  try {
    const items = await areasCrud.list({ status: "Published" });
    return res.status(200).json({ success: true, response: items });
  } catch (error) {
    return next(error);
  }
};

export const getPublicAreaBySlug = async (req, res, next) => {
  try {
    const item = await areasCrud.getBySlug(req.params.slug, { status: "Published" });
    return res.status(200).json({ success: true, response: item });
  } catch (error) {
    return next(error);
  }
};

export const getPublicPage = async (req, res, next) => {
  try {
    const slug = req.query.slug || "/";
    const page = await pagesCrud.getBySlug(slug, { status: "Published" });
    return res.status(200).json({ success: true, response: page });
  } catch (error) {
    return next(error);
  }
};

export const getPublicTestimonials = async (req, res, next) => {
  try {
    const items = await testimonialsCrud.list({ status: "Published" });
    return res.status(200).json({ success: true, response: items });
  } catch (error) {
    return next(error);
  }
};
