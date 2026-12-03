import mongoose from "mongoose";

const serviceSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    shortTitle: { type: String, trim: true, default: "" },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    route: { type: String, default: "" },
    status: { type: String, enum: ["Draft", "Published"], default: "Published", index: true },
    featured: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    priceLabel: { type: String, default: "" },
    blurb: { type: String, default: "" },
    subtitle: { type: String, default: "" },
    description: { type: String, default: "" },
    eyebrow: { type: String, default: "" },
    heroH1: { type: String, default: "" },
    heroLead: { type: String, default: "" },
    imageKey: { type: String, default: "" },
    cardImageKey: { type: String, default: "" },
    icon: { type: String, default: "steth" },
    chips: { type: [String], default: [] },
    inclusions: { type: [String], default: [] },
    packages: {
      type: [{ name: String, price: String }],
      default: [],
    },
    tasksTitle: { type: String, default: "" },
    tasksLead: { type: String, default: "" },
    tasks: {
      type: [{ icon: String, title: String, desc: String }],
      default: [],
    },
    plans: {
      type: [{ name: String, desc: String, features: [String] }],
      default: [],
    },
    catalogue: {
      type: [{ key: String, title: String, desc: String }],
      default: [],
    },
    mosaic: { type: [String], default: [] },
    mosaicTitle: { type: String, default: "" },
    metaTitle: { type: String, default: "" },
    metaDesc: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Service = mongoose.model("Service", serviceSchema);
export default Service;
