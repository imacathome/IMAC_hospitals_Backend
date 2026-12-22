import Service from "../models/service.js";
import Area from "../models/area.js";
import Page from "../models/page.js";
import Testimonial from "../models/testimonial.js";
import EmailTemplate from "../models/emailTemplate.js";
import MediaAsset from "../models/mediaAsset.js";
import SiteSettings from "../models/siteSettings.js";
import BlogPost from "../models/blogPost.js";
import { ApiError } from "../utils/apiError.js";
import { toSlug } from "../utils/templateHelper.js";
import { configureCloudinary, uploadBufferToCloudinary } from "../utils/cloudinary.js";
import { recordActivityLog } from "./activityLogService.js";
import { recordAuditLog } from "./auditService.js";

/**
 * Shared CRUD helper factory to avoid duplicating Mongoose boilerplate across CMS entities.
 */
const createEntityCrud = (Model, entityName, { defaultSort = { createdAt: 1 }, logChanges = false } = {}) => ({
  async list(filter = {}) {
    return Model.find(filter).sort(defaultSort).lean();
  },
  async getById(id) {
    const doc = await Model.findById(id).lean();
    if (!doc) throw new ApiError(404, `${entityName} not found`);
    return doc;
  },
  async getBySlug(slug, extraFilter = {}) {
    const doc = await Model.findOne({ slug, ...extraFilter }).lean();
    if (!doc) throw new ApiError(404, `${entityName} not found`);
    return doc;
  },
  async create(payload, actor = null, ip = "") {
    const actorName = typeof actor === "string" ? actor : actor?.name || "Admin";
    const data = { ...payload };
    if (!data.slug && (data.title || data.name)) {
      data.slug = toSlug(data.title || data.name);
    }
    const created = await Model.create(data);
    if (logChanges) {
      await recordActivityLog({
        k: "cms",
        x: `${entityName} "${created.title || created.name}" created by ${actorName}`,
        actor: actorName,
      });
    }
    await recordAuditLog({
      actor: typeof actor === "object" ? actor : { name: actorName },
      action: "CREATE",
      resource: entityName.replace(/\s+/g, ""),
      resourceId: created._id.toString(),
      summary: `Created ${entityName} "${created.title || created.name || created._id}"`,
      after: created.toObject(),
      ip,
    });
    return created.toObject();
  },
  async update(id, payload, actor = null, ip = "") {
    const actorName = typeof actor === "string" ? actor : actor?.name || "Admin";
    const before = await Model.findById(id).lean();
    if (!before) throw new ApiError(404, `${entityName} not found`);

    const updated = await Model.findByIdAndUpdate(
      id,
      { $set: payload },
      { new: true, runValidators: true }
    ).lean();
    if (logChanges) {
      await recordActivityLog({
        k: "cms",
        x: `${entityName} "${updated.title || updated.name}" updated by ${actorName}`,
        actor: actorName,
      });
    }
    await recordAuditLog({
      actor: typeof actor === "object" ? actor : { name: actorName },
      action: "UPDATE",
      resource: entityName.replace(/\s+/g, ""),
      resourceId: id,
      summary: `Updated ${entityName} "${updated.title || updated.name || id}"`,
      before,
      after: updated,
      ip,
    });
    return updated;
  },
  async remove(id, actor = null, ip = "") {
    const actorName = typeof actor === "string" ? actor : actor?.name || "Admin";
    const deleted = await Model.findByIdAndDelete(id).lean();
    if (!deleted) throw new ApiError(404, `${entityName} not found`);
    if (logChanges) {
      await recordActivityLog({
        k: "cms",
        x: `${entityName} "${deleted.title || deleted.name}" deleted by ${actorName}`,
        actor: actorName,
      });
    }
    await recordAuditLog({
      actor: typeof actor === "object" ? actor : { name: actorName },
      action: "DELETE",
      resource: entityName.replace(/\s+/g, ""),
      resourceId: id,
      summary: `Deleted ${entityName} "${deleted.title || deleted.name || id}"`,
      before: deleted,
      ip,
    });
    return deleted;
  },
});

export const servicesCrud = createEntityCrud(Service, "Service", {
  defaultSort: { order: 1, createdAt: 1 },
  logChanges: true,
});

export const areasCrud = createEntityCrud(Area, "Area", {
  defaultSort: { order: 1, createdAt: 1 },
  logChanges: true,
});

export const pagesCrud = createEntityCrud(Page, "Page", {
  defaultSort: { createdAt: 1 },
  logChanges: true,
});

export const testimonialsCrud = createEntityCrud(Testimonial, "Testimonial", {
  defaultSort: { createdAt: -1 },
  logChanges: true,
});

export const templatesCrud = createEntityCrud(EmailTemplate, "Email template", {
  defaultSort: { createdAt: 1 },
});

export const mediaCrud = createEntityCrud(MediaAsset, "Media asset", {
  defaultSort: { uploadedAt: -1 },
});

export const uploadMediaAssetService = async ({ file, body }, actor = "Admin") => {
  let url = body.url || "";
  let publicId = "";
  let filename = body.filename || file?.originalname || `asset-${Date.now()}`;
  let size = body.size || (file ? `${Math.max(1, Math.round(file.size / 1024))} KB` : "");

  if (file && configureCloudinary()) {
    const uploaded = await uploadBufferToCloudinary(file.buffer, body.folder || "imac-cms");
    url = uploaded.secure_url;
    publicId = uploaded.public_id;
  }

  const asset = await MediaAsset.create({
    title: body.title || filename,
    filename,
    url,
    publicId,
    folder: body.folder || "Services",
    alt: body.alt || "",
    dimensions: body.dimensions || "",
    size,
    accent: body.accent || "#07A6BD",
    usedIn: body.usedIn ? (Array.isArray(body.usedIn) ? body.usedIn : [body.usedIn]) : [],
  });

  await recordActivityLog({
    k: "cms",
    x: `Media "${asset.title}" uploaded by ${actor}`,
    actor,
  });

  return asset.toObject();
};

export const getSiteSettingsService = async () => {
  let settings = await SiteSettings.findOne({ key: "default" }).lean();
  if (!settings) {
    settings = (await SiteSettings.create({ key: "default" })).toObject();
  }
  return settings;
};

export const updateSiteSettingsService = async (payload, actor = null, ip = "") => {
  const actorName = typeof actor === "string" ? actor : actor?.name || "Admin";
  const before = await getSiteSettingsService();
  const updated = await SiteSettings.findOneAndUpdate(
    { key: "default" },
    { $set: payload },
    { new: true, upsert: true, runValidators: true }
  ).lean();

  await recordActivityLog({
    k: "cms",
    x: `Site settings updated by ${actorName}`,
    actor: actorName,
  });

  await recordAuditLog({
    actor: typeof actor === "object" ? actor : { name: actorName },
    action: "UPDATE",
    resource: "SiteSettings",
    resourceId: "default",
    summary: "Updated site settings",
    before: {
      inbox: before?.inbox,
      phone: before?.phone,
      wa: before?.wa,
      hours: before?.hours,
      theme: before?.theme,
    },
    after: {
      inbox: updated?.inbox,
      phone: updated?.phone,
      wa: updated?.wa,
      hours: updated?.hours,
      theme: updated?.theme,
    },
    ip,
  });

  return updated;
};

/**
 * Aggregated bootstrap payload for the public IMAC AT HOME website.
 */
export const getPublicSiteBootstrapService = async () => {
  const today = new Date().toISOString().slice(0, 10);
  const [settings, services, areas, pages, testimonials, latestPosts] = await Promise.all([
    getSiteSettingsService(),
    Service.find({ status: "Published" }).sort({ order: 1, createdAt: 1 }).lean(),
    Area.find({ status: "Published" }).sort({ order: 1, createdAt: 1 }).lean(),
    Page.find({ status: "Published" }).lean(),
    Testimonial.find({ status: "Published" }).sort({ createdAt: -1 }).lean(),
    BlogPost.find({
      $or: [
        { status: "Published" },
        { status: "Scheduled", date: { $lte: today } },
      ],
    })
      .sort({ date: -1 })
      .limit(6)
      .lean(),
  ]);

  return {
    settings,
    services,
    areas,
    pages,
    testimonials,
    latestPosts,
  };
};
