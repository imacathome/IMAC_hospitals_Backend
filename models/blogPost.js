import mongoose from "mongoose";

const contentSectionSchema = new mongoose.Schema(
  {
    id: String,
    heading: String,
    paragraphs: [String],
    bulletPoints: [String],
    checklist: [mongoose.Schema.Types.Mixed],
    callout: mongoose.Schema.Types.Mixed,
  },
  { _id: false }
);

const blogPostSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, lowercase: true, index: true },
    subtitle: { type: String, default: "" },
    cat: { type: String, default: "Guides", index: true },
    tags: { type: [String], default: [] },
    status: {
      type: String,
      enum: ["Draft", "Scheduled", "Published"],
      default: "Draft",
      index: true,
    },
    featured: { type: Boolean, default: false },
    date: { type: String, default: () => new Date().toISOString().slice(0, 10) },
    publishDate: { type: String, default: "" },
    updatedDate: { type: String, default: "" },
    readTime: { type: String, default: "5 min read" },
    area: { type: String, default: "Mumbai" },
    author: { type: String, default: "Editorial" },
    authorProfile: {
      name: String,
      role: String,
      avatar: String,
      bio: String,
    },
    reviewer: {
      name: String,
      role: String,
      verified: Boolean,
    },
    coverImage: { type: String, default: "" },
    coverImagePublicId: { type: String, default: "" },
    coverImageAlt: { type: String, default: "" },
    kw: { type: String, default: "" },
    metaT: { type: String, default: "" },
    metaD: { type: String, default: "" },
    excerpt: { type: String, default: "" },
    body: { type: String, default: "" },
    color: { type: String, default: "#2F4164" },
    keyTakeaways: { type: [String], default: [] },
    tableOfContents: {
      type: [{ id: String, title: String }],
      default: [],
    },
    tableData: {
      caption: String,
      headers: [String],
      rows: [[String]],
    },
    contentSections: { type: [contentSectionSchema], default: [] },
    relatedPostSlugs: { type: [String], default: [] },
  },
  { timestamps: true }
);

export const BlogPost = mongoose.model("BlogPost", blogPostSchema);
export default BlogPost;
