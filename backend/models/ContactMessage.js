import mongoose from "mongoose";
const schema = new mongoose.Schema({ name: String, email: String, message: String, read: { type: Boolean, default: false } }, { timestamps: true });
export const ContactMessage = mongoose.model("ContactMessage", schema);
