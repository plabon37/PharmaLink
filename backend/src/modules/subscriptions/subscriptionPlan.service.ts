// Service layer for seeding default subscription plans, listing active tiers,
// looking up plans by key, and updating plan pricing from the Super Admin panel.
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { ActivityLogModel } from "../admin/activityLog.model";
import {
  SubscriptionPlanKey,
  SubscriptionPlanModel,
} from "./subscriptionPlan.model";

// Seed definitions inserted automatically if the collection lacks any of the three standard tiers.
const DEFAULT_PLANS: {
  key: SubscriptionPlanKey;
  label: string;
  durationDays: number;
  price: number;
  description: string;
}[] = [
  {
    key: "1_month",
    label: "1 Month",
    durationDays: 30,
    price: 500,
    description: "Starter monthly pharmacy listing & order management access.",
  },
  {
    key: "6_months",
    label: "6 Months",
    durationDays: 180,
    price: 2500,
    description: "Half-yearly plan with savings for growing pharmacies.",
  },
  {
    key: "1_year",
    label: "1 Year",
    durationDays: 365,
    price: 4500,
    description: "Best value annual subscription with full platform access.",
  },
];

/**
 * Ensures the 3 default subscription plans exist in MongoDB.
 */
export async function ensureDefaultSubscriptionPlans() {
  // Upsert with $setOnInsert so admin-customized prices are never overwritten on subsequent calls.
  for (const plan of DEFAULT_PLANS) {
    await SubscriptionPlanModel.updateOne(
      { key: plan.key },
      { $setOnInsert: { ...plan, isActive: true } },
      { upsert: true }
    );
  }
}

// Lists active subscription plans ordered from shortest to longest billing duration.
export async function listSubscriptionPlans() {
  await ensureDefaultSubscriptionPlans();
  const plans = await SubscriptionPlanModel.find({ isActive: true })
    .sort({ durationDays: 1 })
    .lean();

  return plans.map((p) => ({
    key: p.key,
    label: p.label,
    durationDays: p.durationDays,
    price: p.price,
    description: p.description,
  }));
}

// Fetches a single active subscription plan by its canonical key, throwing 400 if unavailable.
export async function getSubscriptionPlanByKey(key: SubscriptionPlanKey) {
  await ensureDefaultSubscriptionPlans();
  const plan = await SubscriptionPlanModel.findOne({ key, isActive: true }).lean();
  if (!plan) {
    throw new AppError("Selected subscription plan is not available.", 400);
  }
  return plan;
}

// Updates prices for all three plans, records an admin activity log entry, and returns the refreshed list.
export async function updateSubscriptionPlanPrices(
  adminId: string,
  prices: {
    "1_month": number;
    "6_months": number;
    "1_year": number;
  }
) {
  await ensureDefaultSubscriptionPlans();

  const keys: SubscriptionPlanKey[] = ["1_month", "6_months", "1_year"];
  for (const key of keys) {
    await SubscriptionPlanModel.updateOne(
      { key },
      {
        $set: {
          price: Number(prices[key]),
          updatedBy: new mongoose.Types.ObjectId(adminId),
        },
      }
    );
  }

  // Record the pricing change in the Super Admin audit log.
  await ActivityLogModel.create({
    adminId: new mongoose.Types.ObjectId(adminId),
    actionType: "subscription_pricing_updated",
    targetType: "subscription_plan",
    targetId: new mongoose.Types.ObjectId(adminId),
    details: `Updated subscription prices: 1 Month = ৳${prices["1_month"]}, 6 Months = ৳${prices["6_months"]}, 1 Year = ৳${prices["1_year"]}.`,
  });

  return listSubscriptionPlans();
}
