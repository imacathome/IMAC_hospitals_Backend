import slugify from "slugify";

/**
 * Interpolate {{placeholders}} against a lead object.
 */
export const fillTemplate = (tpl, lead = {}) => {
  if (!tpl) return "";
  const map = {
    first_name: String(lead.name || "").trim().split(/\s+/)[0] || "",
    name: lead.name || "",
    phone: lead.phone || "",
    email: lead.email || "",
    service: lead.service || "",
    area: lead.area || "",
    ref: lead.ref || "",
    source: lead.source || "",
    message: lead.message || "",
    owner: lead.owner || "",
  };
  return String(tpl).replace(/\{\{(\w+)\}\}/g, (match, key) =>
    map[key] !== undefined ? map[key] : match
  );
};

/**
 * Create a clean URL-safe slug.
 */
export const toSlug = (text = "") =>
  slugify(String(text), {
    lower: true,
    strict: true,
    trim: true,
  });

/**
 * Estimate reading time from markdown or structured blog content.
 */
export const estimateReadTime = (post = {}) => {
  const parts = [post.body || ""];
  if (Array.isArray(post.contentSections)) {
    for (const sec of post.contentSections) {
      if (sec.heading) parts.push(sec.heading);
      if (Array.isArray(sec.paragraphs)) parts.push(...sec.paragraphs);
      if (Array.isArray(sec.bulletPoints)) parts.push(...sec.bulletPoints);
    }
  }
  const words = parts.join(" ").trim().split(/\s+/).filter(Boolean).length;
  const minutes = Math.max(1, Math.round(words / 200));
  return `${minutes} min read`;
};
