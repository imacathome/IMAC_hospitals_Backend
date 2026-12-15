import mongoose from "mongoose";

export const USER_ROLES = ["super_user", "business_head", "employee"];

export const APP_MODULES = [
  "dashboard",
  "leads",
  "blog",
  "testimonials",
  "automations",
  "templates",
  "settings",
  "audit",
];

const permissionsSchema = new mongoose.Schema(
  {
    read: { type: Boolean, default: true },
    write: { type: Boolean, default: false },
    modify: { type: Boolean, default: false },
    delete: { type: Boolean, default: false },
    commentsOnly: { type: Boolean, default: false },
  },
  { _id: false }
);

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    initials: { type: String, required: true, trim: true, uppercase: true, maxlength: 4 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, required: true, minlength: 6, select: false },
    role: { type: String, enum: USER_ROLES, required: true, default: "employee", index: true },
    permissions: { type: permissionsSchema, default: () => ({}) },
    modules: {
      type: [String],
      enum: APP_MODULES,
      default: ["leads"],
    },
    leadVisibility: {
      type: String,
      enum: ["all", "assigned"],
      default: "all",
    },
    mustChangePassword: { type: Boolean, default: true },
    tokenVersion: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true, index: true },
    createdBy: { type: String, default: "System" },
    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

export const User = mongoose.model("User", userSchema);
export default User;
