import mongoose from "mongoose";

const automationConfigSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    leadEmail: {
      on: { type: Boolean, default: true },
      delay: { type: Number, default: 0 },
      subject: { type: String, default: "We've received your request, {{first_name}}" },
      body: { type: String, default: "" },
    },
    teamAlert: {
      on: { type: Boolean, default: true },
      to: { type: String, default: "info@imacathome.co.in, imacatyourhome@gmail.com" },
      subject: { type: String, default: "New lead {{ref}}: {{service}} · {{area}}" },
      body: { type: String, default: "" },
    },
    whatsapp: {
      on: { type: Boolean, default: true },
      provider: {
        type: String,
        enum: ["Interakt", "WATI", "Gupshup", "AiSensy", "Meta Cloud API"],
        default: "Interakt",
      },
      apiKey: { type: String, default: "" },
      template: { type: String, default: "lead_welcome_v1" },
      body: { type: String, default: "" },
    },
    followUp: {
      on: { type: Boolean, default: false },
      hours: { type: Number, default: 24, min: 1 },
      body: { type: String, default: "" },
    },
    exotel: {
      autoCallOnLead: { type: Boolean, default: false },
      agentNumber: { type: String, default: "+91 7499 786 044" },
      callerId: { type: String, default: "02249345444" },
      record: { type: Boolean, default: true },
    },
  },
  { timestamps: true }
);

export const AutomationConfig = mongoose.model("AutomationConfig", automationConfigSchema);
export default AutomationConfig;
