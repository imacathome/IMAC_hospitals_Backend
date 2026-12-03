import mongoose from "mongoose";

const testimonialSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    area: { type: String, trim: true, default: "Mumbai" },
    service: { type: String, trim: true, default: "" },
    nri: { type: Boolean, default: false },
    rating: { type: Number, default: 5, min: 1, max: 5 },
    status: { type: String, enum: ["Draft", "Published"], default: "Published", index: true },
    quote: { type: String, required: true, trim: true },
  },
  { timestamps: true }
);

export const Testimonial = mongoose.model("Testimonial", testimonialSchema);
export default Testimonial;
