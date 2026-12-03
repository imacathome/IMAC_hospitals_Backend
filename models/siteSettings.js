import mongoose from "mongoose";

const navItemSchema = new mongoose.Schema(
  {
    id: String,
    label: String,
    target: String,
    visible: { type: Boolean, default: true },
  },
  { _id: false }
);

const siteSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    siteTitle: { type: String, default: "IMAC At Home" },
    domain: { type: String, default: "imacathome.co.in" },
    inbox: { type: String, default: "info@imacathome.co.in" },
    phone: { type: String, default: "+91 74997 86044" },
    wa: { type: String, default: "+91 74997 86044" },
    hours: { type: String, default: "8 am – 10 pm, all days" },
    address: {
      type: String,
      default: "Mumbai (service area: Mumbai, Thane, Andheri, Navi Mumbai, Panvel)",
    },
    theme: { type: String, enum: ["light", "dark"], default: "light" },
    navigation: {
      announcement: {
        type: String,
        default: "24×7 Care Helpline across Mumbai, Thane & Navi Mumbai · Coordinator call-back in 30 mins",
      },
      header: { type: [navItemSchema], default: [] },
      footerPolicies: { type: [String], default: [] },
    },
    homePlans: { type: [mongoose.Schema.Types.Mixed], default: [] },
    carouselSlides: { type: [mongoose.Schema.Types.Mixed], default: [] },
    howItWorksSteps: { type: [mongoose.Schema.Types.Mixed], default: [] },
    faqs: { type: mongoose.Schema.Types.Mixed, default: {} },
  },
  { timestamps: true }
);

export const SiteSettings = mongoose.model("SiteSettings", siteSettingsSchema);
export default SiteSettings;
