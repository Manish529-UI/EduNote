import mongoose from "mongoose"
const notesSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "UserModel",
      required: true,
    },

    topic: {
      type: String,
      required: true,
    },

    classLevel: String,
    examType: String,

    revisionMode: {
      type: Boolean,
      default: false,
    },

    includeDiagram: Boolean,
    includeChart: Boolean,

    folder: { type: String, default: "", maxlength: 64 },
    diagramSaved: { type: Boolean, default: false },
    cacheKey: String,
    content: {
      type: mongoose.Schema.Types.Mixed, // AI response (string / JSON)
      required: true,
    },
  },
  { timestamps: true },
)

notesSchema.index({ user: 1, _id: -1 })
notesSchema.index({ user: 1, folder: 1, _id: -1 })
notesSchema.index({ user: 1, diagramSaved: 1, _id: -1 })
notesSchema.index(
  { user: 1, cacheKey: 1 },
  { unique: true, partialFilterExpression: { cacheKey: { $type: "string" } } },
)
const Notes = mongoose.model("Notes", notesSchema)

export default Notes
