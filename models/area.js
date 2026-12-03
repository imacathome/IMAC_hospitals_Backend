import mongoose from "mongoose";

const areaSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    publicSlug: { type: String, trim: true, lowercase: true, default: "" },
    status: { type: String, enum: ["Draft", "Published"], default: "Published", index: true },
    order: { type: Number, default: 0 },
    sla: { type: String, default: "" },
    headline: { type: String, default: "" },
    lead: { type: String, default: "" },
    neighborhoods: { type: String, default: "" },
    localities: { type: [String], default: [] },
    hospitals: { type: [String], default: [] },
    imageKey: { type: String, default: "mum0" },
    metaTitle: { type: String, default: "" },
    metaDesc: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Area = mongoose.model("Area", areaSchema);
export default Area;
