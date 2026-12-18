import mongoose from "mongoose"
import bcryptjs from "bcryptjs"

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
    },
    email: {
      type: String,
      unique: true,
      required: [true, "Email is required"],
      lowercase: true,
      trim: true,
      match: [/^\S+@\S+\.\S+$/, "Please provide a valid email address"],
    },
    firebaseUid: { type: String, unique: true, sparse: true },
    tokenVersion: { type: Number, default: 0 },
    password: {
      type: String,
      required: function () {
        return !this.firebaseUid
      },
      minlength: [8, "Password must be at least 8 characters"],
      select: false,
    },
    credits: {
      type: Number,
      default: 50,
      min: 0,
    },
    isCreditAvailable: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: [mongoose.Schema.Types.ObjectId],
      ref: "Notes",
      select: false,
      default: undefined,
    },
    resetPasswordToken: {
      type: String,
      default: null,
      select: false,
    },
    resetPasswordExpires: {
      type: Date,
      default: null,
      select: false,
    },
  },
  { timestamps: true },
)

// Pre-save hook to hash password before saving
userSchema.pre("save", async function () {
  if (!this.password || !this.isModified("password")) return
  const salt = await bcryptjs.genSalt(10)
  this.password = await bcryptjs.hash(this.password, salt)
})

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) return false
  return await bcryptjs.compare(candidatePassword, this.password)
}

const UserModel = mongoose.models.UserModel || mongoose.model("UserModel", userSchema)

export default UserModel
