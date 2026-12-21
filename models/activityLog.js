import mongoose from "mongoose";

const activityLogSchema = new mongoose.Schema(
  {
    t: { type: Date, default: Date.now, index: true },
    k: { type: String, enum: ["em", "wa", "al", "cms", "call"], required: true, index: true },
    x: { type: String, required: true, trim: true },
    leadRef: { type: String, default: "" },
    actor: { type: String, default: "System" },
  },
  { timestamps: true }
);

export const ActivityLog = mongoose.model("ActivityLog", activityLogSchema);
export default ActivityLog;
