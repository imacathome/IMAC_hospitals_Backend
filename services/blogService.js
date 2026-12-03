import BlogPost from "../models/blogPost.js";
import { ApiError } from "../utils/apiError.js";
import { estimateReadTime, toSlug } from "../utils/templateHelper.js";
import { recordActivityLog } from "./activityLogService.js";

const buildPublicVisibilityFilter = () => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    $or: [
      { status: "Published" },
      { status: "Scheduled", date: { $lte: today } },
    ],
  };
};

export const listBlogPostsService = async (filters = {}, { publicOnly = false } = {}) => {
  const clauses = [];

  if (publicOnly) {
    clauses.push(buildPublicVisibilityFilter());
  } else if (filters.status) {
    clauses.push({ status: filters.status });
  }

  if (filters.category && filters.category !== "All") {
    clauses.push({ cat: { $regex: new RegExp(`^${filters.category}$`, "i") } });
  }

  if (filters.area) {
    clauses.push({ area: filters.area });
  }

  if (filters.featured === true || filters.featured === "true") {
    clauses.push({ featured: true });
  }

  if (filters.search && String(filters.search).trim()) {
    const regex = new RegExp(String(filters.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    clauses.push({
      $or: [{ title: regex }, { excerpt: regex }, { cat: regex }, { kw: regex }],
    });
  }

  const query = clauses.length ? { $and: clauses } : {};
  return BlogPost.find(query).sort({ date: -1, createdAt: -1 }).lean();
};

export const getBlogPostByIdService = async (id) => {
  const post = await BlogPost.findById(id).lean();
  if (!post) throw new ApiError(404, "Blog post not found");
  return post;
};

export const getBlogPostBySlugService = async (slug, { publicOnly = false } = {}) => {
  const query = publicOnly
    ? { $and: [{ slug }, buildPublicVisibilityFilter()] }
    : { slug };
  const post = await BlogPost.findOne(query).lean();
  if (!post) throw new ApiError(404, "Blog post not found");
  return post;
};

export const getRelatedBlogPostsService = async (currentSlug, limit = 3) => {
  const current = await BlogPost.findOne({ slug: currentSlug }).lean();
  const publicFilter = buildPublicVisibilityFilter();

  if (!current) {
    return BlogPost.find(publicFilter).sort({ date: -1 }).limit(limit).lean();
  }

  const relatedSlugs = current.relatedPostSlugs || [];
  return BlogPost.find({
    $and: [
      publicFilter,
      { slug: { $ne: currentSlug } },
      {
        $or: [
          ...(relatedSlugs.length ? [{ slug: { $in: relatedSlugs } }] : []),
          { cat: current.cat },
        ],
      },
    ],
  })
    .sort({ date: -1 })
    .limit(limit)
    .lean();
};

const resolveSlug = async (rawSlug, title, excludeId = null) => {
  const base = toSlug(rawSlug || title || `post-${Date.now()}`);
  let candidate = base;
  let counter = 1;

  // Ensure slug uniqueness
  while (true) {
    const query = excludeId
      ? { slug: candidate, _id: { $ne: excludeId } }
      : { slug: candidate };
    const exists = await BlogPost.exists(query);
    if (!exists) return candidate;
    counter += 1;
    candidate = `${base}-${counter}`;
  }
};

export const createBlogPostService = async (payload, actor = "Editorial") => {
  if (!payload.title || !String(payload.title).trim()) {
    throw new ApiError(400, "Post title is required");
  }

  const today = new Date().toISOString().slice(0, 10);
  const date = payload.date || today;
  const resolvedStatus =
    payload.status === "Published" && date > today
      ? "Scheduled"
      : payload.status || "Draft";

  const slug = await resolveSlug(payload.slug, payload.title);

  const post = await BlogPost.create({
    ...payload,
    title: payload.title.trim(),
    slug,
    date,
    status: resolvedStatus,
    author: payload.author || actor,
    readTime: payload.readTime || estimateReadTime(payload),
  });

  await recordActivityLog({
    k: "cms",
    x: `Blog "${post.title}" saved as ${post.status}`,
    actor,
  });

  return post.toObject();
};

export const updateBlogPostService = async (id, payload, actor = "Editorial") => {
  const existing = await BlogPost.findById(id);
  if (!existing) throw new ApiError(404, "Blog post not found");

  const today = new Date().toISOString().slice(0, 10);
  const nextDate = payload.date ?? existing.date;
  let nextStatus = payload.status ?? existing.status;
  if (nextStatus === "Published" && nextDate > today) {
    nextStatus = "Scheduled";
  }

  const nextTitle = payload.title !== undefined ? payload.title.trim() : existing.title;
  const nextSlug =
    payload.slug !== undefined
      ? await resolveSlug(payload.slug, nextTitle, id)
      : existing.slug;

  const mergedForReadTime = {
    body: payload.body !== undefined ? payload.body : existing.body,
    contentSections:
      payload.contentSections !== undefined ? payload.contentSections : existing.contentSections,
  };

  const updated = await BlogPost.findByIdAndUpdate(
    id,
    {
      $set: {
        ...payload,
        title: nextTitle,
        slug: nextSlug,
        date: nextDate,
        status: nextStatus,
        readTime: payload.readTime || estimateReadTime(mergedForReadTime),
      },
    },
    { new: true, runValidators: true }
  ).lean();

  await recordActivityLog({
    k: "cms",
    x: `Blog "${updated.title}" updated (${updated.status})`,
    actor,
  });

  return updated;
};

export const deleteBlogPostService = async (id, actor = "Editorial") => {
  const deleted = await BlogPost.findByIdAndDelete(id).lean();
  if (!deleted) throw new ApiError(404, "Blog post not found");

  await recordActivityLog({
    k: "cms",
    x: `Blog "${deleted.title}" deleted`,
    actor,
  });

  return deleted;
};
