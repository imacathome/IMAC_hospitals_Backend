import BlogPost from "../models/blogPost.js";
import MediaAsset from "../models/mediaAsset.js";
import { ApiError } from "../utils/apiError.js";
import { configureCloudinary, uploadBufferToCloudinary } from "../utils/cloudinary.js";
import { estimateReadTime, toSlug } from "../utils/templateHelper.js";
import { recordActivityLog } from "./activityLogService.js";
import { recordAuditLog } from "./auditService.js";

const buildPublicVisibilityFilter = () => {
  const today = new Date().toISOString().slice(0, 10);
  return {
    $or: [
      { status: "Published" },
      { status: "Scheduled", date: { $lte: today } },
    ],
  };
};

const formatDisplayDate = (dateStr = "") => {
  if (!dateStr) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    const parsed = new Date(`${dateStr}T00:00:00Z`);
    if (!Number.isNaN(parsed.getTime())) {
      return new Intl.DateTimeFormat("en-US", {
        month: "long",
        day: "numeric",
        year: "numeric",
        timeZone: "UTC",
      }).format(parsed);
    }
  }
  return dateStr;
};

/**
 * Parse CMS markdown body into structured contentSections & tableOfContents.
 */
const markdownToSections = (body = "") => {
  const lines = String(body || "").replace(/\r\n/g, "\n").split("\n");
  const sections = [];
  let current = { id: "overview", heading: "Overview", paragraphs: [], bulletPoints: [] };
  let hasExplicitSection = false;
  let paragraphBuffer = [];

  const flushParagraph = () => {
    if (paragraphBuffer.length > 0) {
      current.paragraphs.push(paragraphBuffer.join(" ").trim());
      paragraphBuffer = [];
    }
  };

  const pushCurrent = () => {
    flushParagraph();
    if (hasExplicitSection || current.paragraphs.length || current.bulletPoints.length) {
      sections.push({
        id: current.id,
        heading: current.heading,
        paragraphs: current.paragraphs,
        ...(current.bulletPoints.length ? { bulletPoints: current.bulletPoints } : {}),
      });
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      continue;
    }

    if (line.startsWith("## ")) {
      pushCurrent();
      const heading = line.slice(3).trim();
      const id = toSlug(heading) || `sec-${sections.length + 1}`;
      current = { id, heading, paragraphs: [], bulletPoints: [] };
      hasExplicitSection = true;
    } else if (line.startsWith("### ")) {
      flushParagraph();
      current.paragraphs.push(line.slice(4).trim());
    } else if (line.startsWith("- ") || line.startsWith("* ")) {
      flushParagraph();
      const item = line.slice(2).trim();
      if (item) current.bulletPoints.push(item);
    } else if (line.startsWith("> ")) {
      flushParagraph();
      const quote = line.slice(2).trim();
      if (quote) current.paragraphs.push(quote);
    } else {
      paragraphBuffer.push(line);
    }
  }

  pushCurrent();
  return sections;
};

const normalizePostOutput = (post) => {
  if (!post) return null;
  return {
    ...post,
    category: post.cat || "Guides",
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
    const regex = new RegExp(
      String(filters.search).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&"),
      "i"
    );
    clauses.push({
      $or: [{ title: regex }, { excerpt: regex }, { cat: regex }, { kw: regex }],
    });
  }

  const query = clauses.length ? { $and: clauses } : {};
  const posts = await BlogPost.find(query).sort({ date: -1, createdAt: -1 }).lean();
  return posts.map(normalizePostOutput);
};

export const getBlogPostByIdService = async (id) => {
  const post = await BlogPost.findById(id).lean();
  if (!post) throw new ApiError(404, "Blog post not found");
  return normalizePostOutput(post);
};

export const getBlogPostBySlugService = async (slug, { publicOnly = false } = {}) => {
  const query = publicOnly
    ? { $and: [{ slug }, buildPublicVisibilityFilter()] }
    : { slug };
  const post = await BlogPost.findOne(query).lean();
  if (!post) throw new ApiError(404, "Blog post not found");
  return normalizePostOutput(post);
};

export const getRelatedBlogPostsService = async (currentSlug, limit = 3) => {
  const current = await BlogPost.findOne({ slug: currentSlug }).lean();
  const publicFilter = buildPublicVisibilityFilter();

  if (!current) {
    const fallback = await BlogPost.find(publicFilter).sort({ date: -1 }).limit(limit).lean();
    return fallback.map(normalizePostOutput);
  }

  const relatedSlugs = current.relatedPostSlugs || [];
  const matches = await BlogPost.find({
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

  return matches.map(normalizePostOutput);
};

const resolveSlug = async (rawSlug, title, excludeId = null) => {
  const base = toSlug(rawSlug || title || `post-${Date.now()}`);
  let candidate = base;
  let counter = 1;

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

const FEMALE_NAME_REGEX =
  /\b(priya|ananya|meenakshi|neha|sneha|pooja|kavita|kavya|sunita|asha|divya|shreya|nisha|ritu|sonal|aditi|swati|radha|meera|anita|geeta|lata|sita|naina|anjali|rashmi|bhavna|shilpa|pallavi|deepika|jyoti|komal|lakshmi|madhu|mamta|manisha|maya|padma|preeti|rani|rekha|roshni|ruchi|sakshi|sarika|seema|shikha|shobha|simran|smriti|sonali|sonia|suman|sujata|sushma|tanvi|vandana|varsha|vidya|aparna|mrs|ms|miss)\b/i;

const resolveDefaultAuthorAvatar = (authorName = "", currentAvatar = "") => {
  if (currentAvatar && String(currentAvatar).trim()) {
    return String(currentAvatar).trim();
  }
  return FEMALE_NAME_REGEX.test(String(authorName || ""))
    ? "/images/avatars/avatar-female.svg"
    : "/images/avatars/avatar-male.svg";
};

export const uploadBlogCoverService = async ({ file, alt = "", title = "" }, actor = "Editorial") => {
  if (!file) {
    throw new ApiError(400, "Cover image file is required");
  }
  if (!configureCloudinary()) {
    throw new ApiError(500, "Cloudinary credentials are not configured on the server");
  }

  const uploaded = await uploadBufferToCloudinary(file.buffer, "imac-blogs");
  const filename = file.originalname || `blog-cover-${Date.now()}.jpg`;

  const asset = await MediaAsset.create({
    title: title || filename,
    filename,
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
    folder: "Blog",
    alt: alt || title || "IMAC At Home blog cover image",
    dimensions:
      uploaded.width && uploaded.height ? `${uploaded.width} × ${uploaded.height}` : "",
    size: `${Math.max(1, Math.round((uploaded.bytes || file.size) / 1024))} KB`,
    usedIn: ["Blog"],
  });

  await recordActivityLog({
    k: "cms",
    x: `Blog cover "${asset.title}" uploaded by ${actor}`,
    actor,
  });

  return {
    url: uploaded.secure_url,
    publicId: uploaded.public_id,
    asset: asset.toObject(),
  };
};

export const createBlogPostService = async (payload, actor = null, ip = "") => {
  const actorName = typeof actor === "string" ? actor : actor?.name || "Editorial";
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
  const cat = payload.cat || payload.category || "Guides";
  const contentSections =
    Array.isArray(payload.contentSections) && payload.contentSections.length
      ? payload.contentSections
      : payload.body
      ? markdownToSections(payload.body)
      : [];
  const tableOfContents =
    Array.isArray(payload.tableOfContents) && payload.tableOfContents.length
      ? payload.tableOfContents
      : contentSections.map((s) => ({ id: s.id, title: s.heading }));

  const resolvedAuthorName = payload.authorProfile?.name || payload.author || actorName;
  const resolvedAuthorProfile = {
    name: resolvedAuthorName,
    role: payload.authorProfile?.role || "Home Healthcare Editorial",
    avatar: resolveDefaultAuthorAvatar(resolvedAuthorName, payload.authorProfile?.avatar),
    bio: payload.authorProfile?.bio || "",
  };

  const post = await BlogPost.create({
    ...payload,
    cat,
    title: payload.title.trim(),
    slug,
    date,
    publishDate: payload.publishDate || formatDisplayDate(date),
    status: resolvedStatus,
    author: resolvedAuthorName,
    authorProfile: resolvedAuthorProfile,
    readTime: payload.readTime || estimateReadTime({ ...payload, contentSections }),
    contentSections,
    tableOfContents,
  });

  await recordActivityLog({
    k: "cms",
    x: `Blog "${post.title}" saved as ${post.status}`,
    actor: actorName,
  });

  await recordAuditLog({
    actor: typeof actor === "object" ? actor : { name: actorName },
    action: "CREATE",
    resource: "BlogPost",
    resourceId: post._id.toString(),
    summary: `Created blog "${post.title}" (${post.status})`,
    after: { title: post.title, slug: post.slug, status: post.status, cat: post.cat },
    ip,
  });

  return normalizePostOutput(post.toObject());
};

export const updateBlogPostService = async (id, payload, actor = null, ip = "") => {
  const actorName = typeof actor === "string" ? actor : actor?.name || "Editorial";
  const existing = await BlogPost.findById(id);
  if (!existing) throw new ApiError(404, "Blog post not found");

  const before = {
    title: existing.title,
    slug: existing.slug,
    status: existing.status,
    cat: existing.cat,
    featured: existing.featured,
  };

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

  const nextCat = payload.cat || payload.category || existing.cat;
  const nextBody = payload.body !== undefined ? payload.body : existing.body;

  let nextSections =
    payload.contentSections !== undefined ? payload.contentSections : existing.contentSections;
  if (payload.body !== undefined && payload.contentSections === undefined) {
    nextSections = markdownToSections(nextBody);
  }

  let nextToc =
    payload.tableOfContents !== undefined ? payload.tableOfContents : existing.tableOfContents;
  if (payload.body !== undefined && payload.tableOfContents === undefined) {
    nextToc = nextSections.map((s) => ({ id: s.id, title: s.heading }));
  }

  const mergedAuthorProfile = {
    ...(existing.authorProfile?.toObject?.() || existing.authorProfile || {}),
    ...(payload.authorProfile || {}),
  };
  const nextAuthorName = mergedAuthorProfile.name || payload.author || existing.author || actorName;
  mergedAuthorProfile.name = nextAuthorName;
  mergedAuthorProfile.avatar = resolveDefaultAuthorAvatar(nextAuthorName, mergedAuthorProfile.avatar);

  const updated = await BlogPost.findByIdAndUpdate(
    id,
    {
      $set: {
        ...payload,
        cat: nextCat,
        title: nextTitle,
        slug: nextSlug,
        date: nextDate,
        publishDate: payload.publishDate ?? (existing.publishDate || formatDisplayDate(nextDate)),
        updatedDate: payload.updatedDate ?? formatDisplayDate(today),
        status: nextStatus,
        author: payload.author ?? nextAuthorName,
        authorProfile: mergedAuthorProfile,
        contentSections: nextSections,
        tableOfContents: nextToc,
        readTime: payload.readTime || estimateReadTime({ body: nextBody, contentSections: nextSections }),
      },
    },
    { new: true, runValidators: true }
  ).lean();

  await recordActivityLog({
    k: "cms",
    x: `Blog "${updated.title}" updated (${updated.status})`,
    actor: actorName,
  });

  await recordAuditLog({
    actor: typeof actor === "object" ? actor : { name: actorName },
    action: "UPDATE",
    resource: "BlogPost",
    resourceId: updated._id.toString(),
    summary: `Updated blog "${updated.title}" (${updated.status})`,
    before,
    after: {
      title: updated.title,
      slug: updated.slug,
      status: updated.status,
      cat: updated.cat,
      featured: updated.featured,
    },
    ip,
  });

  return normalizePostOutput(updated);
};

export const deleteBlogPostService = async (id, actor = null, ip = "") => {
  const actorName = typeof actor === "string" ? actor : actor?.name || "Editorial";
  const deleted = await BlogPost.findByIdAndDelete(id).lean();
  if (!deleted) throw new ApiError(404, "Blog post not found");

  await recordActivityLog({
    k: "cms",
    x: `Blog "${deleted.title}" deleted`,
    actor: actorName,
  });

  await recordAuditLog({
    actor: typeof actor === "object" ? actor : { name: actorName },
    action: "DELETE",
    resource: "BlogPost",
    resourceId: id,
    summary: `Deleted blog "${deleted.title}"`,
    before: { title: deleted.title, slug: deleted.slug, status: deleted.status },
    ip,
  });

  return deleted;
};
