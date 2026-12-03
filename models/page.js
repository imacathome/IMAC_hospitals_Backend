import mongoose from "mongoose";

const pageSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, trim: true, index: true },
    status: { type: String, enum: ["Draft", "Published"], default: "Published", index: true },
    metaTitle: { type: String, default: "" },
    metaDesc: { type: String, default: "" },
    sections: { type: [mongoose.Schema.Types.Mixed], default: [] },
    updatedBy: { type: String, default: "" },
  },
  { timestamps: true }
);

export const Page = mongoose.model("Page", pageSchema);
export default Page;
