import mongoose from "mongoose";

const mediaAssetSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    filename: { type: String, required: true, trim: true },
    url: { type: String, default: "" },
    publicId: { type: String, default: "" },
    folder: { type: String, default: "Services", trim: true },
    alt: { type: String, default: "", trim: true },
    dimensions: { type: String, default: "" },
    size: { type: String, default: "" },
    accent: { type: String, default: "#07A6BD" },
    usedIn: { type: [String], default: [] },
    uploadedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export const MediaAsset = mongoose.model("MediaAsset", mediaAssetSchema);
export default MediaAsset;
