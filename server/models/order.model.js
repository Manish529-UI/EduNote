import mongoose from "mongoose"
const order = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, required: true, ref: "UserModel" },
    orderId: { type: String, unique: true, required: true },
    paymentId: { type: String, unique: true, sparse: true },
    amount: { type: Number, required: true },
    currency: { type: String, required: true, enum: ["INR"] },
    credits: { type: Number, required: true },
    paidAt: Date,
  },
  { timestamps: true },
)
export default mongoose.model("CreditOrder", order)
