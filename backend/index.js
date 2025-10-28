// ✅ Imports
const express = require("express");
const cors = require("cors");
const dotenv = require("dotenv");
const mongoose = require("mongoose");
const Razorpay = require("razorpay");
const crypto = require("crypto");

// ✅ Config setup
dotenv.config();
const app = express();

app.use(express.json());
app.use(cors());
app.use(express.urlencoded({ extended: true }));

// ✅ MongoDB Connection
mongoose
  .connect(process.env.MONGODB)
  .then(() => console.log("✅ MongoDB connection successful"))
  .catch((error) => console.log("❌ MongoDB connection failed:", error.message));

// ✅ Razorpay Instance
const instance = new Razorpay({
  key_id: process.env.KEY,
  key_secret: process.env.SECRET,
});

// ✅ Payment Schema & Model
const paymentSchema = new mongoose.Schema({
  razorpay_order_id: { type: String, required: true },
  razorpay_payment_id: { type: String, required: true },
  razorpay_signature: { type: String, required: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: "INR" },
  status: { type: String, default: "paid" },
  createdAt: { type: Date, default: Date.now },
});

const Payment = mongoose.model("Payment", paymentSchema);

// ✅ Checkout Route (Order Creation)
app.post("/checkout", async (req, res) => {
  try {
    const options = {
      amount: Number(req.body.amount * 100), // amount in paise
      currency: "INR",
    };

    const order = await instance.orders.create(options);
    console.log("🧾 Order Created:", order);

    res.status(200).json({
      success: true,
      message: "Order created successfully",
      order,
    });
  } catch (error) {
    console.error("Order creation failed:", error);
    res.status(500).json({ success: false, message: "Order creation failed" });
  }
});

// ✅ Payment Verification Route
app.post("/paymentverification", async (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, amount } = req.body;

    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
      .createHmac("sha256", process.env.SECRET)
      .update(body.toString())
      .digest("hex");

    const isAuth = expectedSignature === razorpay_signature;

    if (isAuth) {
      await Payment.create({
        razorpay_order_id,
        razorpay_payment_id,
        razorpay_signature,
        amount,
      });

      // 👉 Postman test ke liye JSON return
      res.status(200).json({
        success: true,
        message: "Payment verified successfully",
        payment_id: razorpay_payment_id,
      });
    } else {
      res.status(400).json({
        success: false,
        message: "Invalid signature, payment verification failed",
      });
    }
  } catch (error) {
    console.error("Verification error:", error);
    res.status(500).json({
      success: false,
      message: "Server error during verification",
    });
  }
});

// ✅ Frontend Key Route
app.get("/api/getkey", (req, res) => {
  res.status(200).json({ key: process.env.KEY });
});

// ✅ Start Server
app.listen(8000, () => {
  console.log("🚀 Server running on http://localhost:8000");
});
