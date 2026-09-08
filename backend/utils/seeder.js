require("dotenv").config();
const mongoose = require("mongoose");
const connectDB = require("../db/connectDB");
const Plan = require("../models/Plan");

const DEFAULT_PLANS = [
  {
    name: "Starter",
    tier: "starter",
    price: 0,
    userLimit: 50,
    storageLimit: 1024,
    features: ["basic_dashboard", "student_management", "faculty_management"],
    status: "active",
  },
  {
    name: "Pro",
    tier: "pro",
    price: 49,
    userLimit: 500,
    storageLimit: 10240,
    features: [
      "basic_dashboard",
      "student_management",
      "faculty_management",
      "analytics",
      "custom_branding",
    ],
    status: "active",
  },
  {
    name: "Enterprise",
    tier: "enterprise",
    price: 199,
    userLimit: 5000,
    storageLimit: 102400,
    features: [
      "basic_dashboard",
      "student_management",
      "faculty_management",
      "analytics",
      "custom_branding",
      "priority_support",
      "advanced_security",
      "api_access",
    ],
    status: "active",
  },
];

const seedPlans = async () => {
  await connectDB();

  const existing = await Plan.countDocuments();
  if (existing > 0) {
    console.log(`ℹ️   ${existing} plan(s) already exist — skipping seed.`);
    return;
  }

  await Plan.insertMany(DEFAULT_PLANS);
  console.log(`✅  Seeded ${DEFAULT_PLANS.length} default plans: Starter, Pro, Enterprise.`);
};

seedPlans()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("❌  Seeding failed:", err.message);
    process.exit(1);
  });
