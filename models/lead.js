import mongoose from "mongoose";

export const LEAD_SOURCES = [
  "Website form",
  "Google Ads",
  "WhatsApp",
  "Phone call",
  "Meta Ads",
  "Referral",
];

export const LEAD_STATUSES = ["New", "Contacted", "Qualified", "Converted", "Lost"];

const activityEntrySchema = new mongoose.Schema(
  {
    t: { type: Date, default: Date.now },
    k: { type: String, enum: ["in", "em", "wa", "al", "st", "nt", "call"], required: true },
    x: { type: String, required: true, trim: true },
  },
  { _id: false }
);

const callLogSchema = new mongoose.Schema(
  {
    callSid: { type: String, trim: true, index: true },
    direction: {
      type: String,
      enum: ["outbound-api", "inbound", "missed"],
      default: "outbound-api",
    },
    status: { type: String, trim: true, default: "initiated" },
    from: { type: String, trim: true, default: "" },
    to: { type: String, trim: true, default: "" },
    callerId: { type: String, trim: true, default: "" },
    duration: { type: Number, default: 0 },
    recordingUrl: { type: String, trim: true, default: "" },
    initiatedBy: { type: String, trim: true, default: "Website" },
    startedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const leadCommentSchema = new mongoose.Schema(
  {
    authorId: { type: String, required: true },
    authorName: { type: String, required: true, trim: true },
    authorRole: { type: String, required: true, trim: true },
    text: { type: String, required: true, trim: true },
    isEdited: { type: Boolean, default: false },
    editedAt: { type: Date },
  },
  { timestamps: true }
);

const leadSchema = new mongoose.Schema(
  {
    ref: { type: String, required: true, unique: true, index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, lowercase: true, trim: true, default: "" },
    service: { type: String, trim: true, default: "Nursing care at home" },
    area: { type: String, trim: true, default: "Mumbai" },
    source: { type: String, enum: LEAD_SOURCES, default: "Website form" },
    status: { type: String, enum: LEAD_STATUSES, default: "New", index: true },
    owner: { type: String, trim: true, default: "Kshitij N." },
    message: { type: String, trim: true, default: "" },
    nri: { type: Boolean, default: false, index: true },
    value: { type: Number, default: 0, min: 0 },
    followUpSent: { type: Boolean, default: false },
    created: { type: Date, default: Date.now, index: true },
    comments: { type: [leadCommentSchema], default: [] },
    calls: { type: [callLogSchema], default: [] },
    activity: { type: [activityEntrySchema], default: [] },
  },
  { timestamps: true }
);

leadSchema.index({ name: "text", phone: "text", email: "text", ref: "text", message: "text" });

export const Lead = mongoose.model("Lead", leadSchema);
export default Lead;
