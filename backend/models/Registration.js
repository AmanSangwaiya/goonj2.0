import mongoose from "mongoose";

const registrationSchema = new mongoose.Schema({
  // Short public ID requested by the club (for example AB27). MongoDB's _id is
  // still the real internal identifier and should be used for admin operations.
  registrationId: { type: String, unique: true, index: true, required: true },
  cycle: { type: String, required: true, index: true },
  cycleId: { type: mongoose.Schema.Types.ObjectId, ref: "RecruitmentCycle" },
  name: { type: String, required: true, trim: true },
  course: { type: String, required: true, trim: true },
  department: { type: String, required: true, trim: true },
  year: { type: String, required: true, trim: true },
  rollNo: { type: String, required: true, trim: true, uppercase: true },
  email: { type: String, trim: true, lowercase: true },
  phone: { type: String, trim: true },
  role: { type: String, required: true },
  instrument: { type: String, default: "" },
  experience: { type: String, default: "" },
  customAnswers: { type: mongoose.Schema.Types.Mixed, default: {} },
  // This snapshot protects historical registrations if an admin later edits or
  // removes fields from the active form builder.
  formSchemaSnapshot: { type: [mongoose.Schema.Types.Mixed], default: [] },
  status: {
    type: String,
    enum: ["Registered", "Appeared", "Shortlisted", "Selected", "Rejected", "Absent"],
    default: "Registered"
  },
  auditionSnapshot: {
    date: String,
    time: String,
    venue: String,
    reportingNote: String,
    confirmationMessage: String
  },
  archivedAt: Date
}, { timestamps: true });

// The same roll number cannot register twice in one recruitment cycle.
registrationSchema.index({ cycle: 1, rollNo: 1 }, { unique: true });
registrationSchema.index({ cycle: 1, status: 1 });
registrationSchema.index({ cycle: 1, role: 1 });

export const Registration = mongoose.model("Registration", registrationSchema);
