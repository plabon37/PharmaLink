// Subscription lifecycle management: metric calculation, legacy data backfilling,
// expiry warnings & auto-suspension checks, owner self-renewals, and Super Admin free grants.
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { ActivityLogModel } from "../admin/activityLog.model";
import { createAndEmitNotification } from "../notifications/notification.service";
import { IPharmacy, PharmacyModel } from "../pharmacies/pharmacy.model";
import { PharmacyApplicationModel } from "../pharmacyApplications/pharmacyApplication.model";
import { SubscriptionPaymentModel } from "./subscriptionPayment.model";
import { SubscriptionPlanKey } from "./subscriptionPlan.model";
import { getSubscriptionPlanByKey } from "./subscriptionPlan.service";

const MS_PER_DAY = 24 * 60 * 60 * 1000;

// Computes remaining days, expiration status, and 3-day warning flag for a pharmacy subscription.
export function computeSubscriptionMetrics(
  endDate?: Date | null,
  adminOverride?: boolean
) {
  if (!endDate) {
    return {
      daysRemaining: null as number | null,
      isExpired: false,
      isExpiringSoon: false,
    };
  }
  const diffMs = endDate.getTime() - Date.now();
  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);
  // An active Super Admin override keeps the store from being treated as expired.
  const isExpired = diffMs <= 0 && !adminOverride;
  const isExpiringSoon = daysRemaining > 0 && daysRemaining <= 3;
  return {
    daysRemaining: Math.max(0, daysRemaining),
    isExpired,
    isExpiringSoon,
  };
}

/**
 * Idempotently assigns a 1-month subscription starting from each existing pharmacy's
 * createdAt date if they don't already have one, and ensures all paid applications
 * have a corresponding SubscriptionPayment record.
 */
export async function backfillExistingPharmaciesSubscriptions() {
  const oneMonthPlan = await getSubscriptionPlanByKey("1_month");

  // 1. Backfill pharmacies without subscriptionEndDate
  const pharmaciesWithoutSub = await PharmacyModel.find({
    $or: [
      { subscriptionEndDate: { $exists: false } },
      { subscriptionEndDate: null },
    ],
  });

  for (const pharm of pharmaciesWithoutSub) {
    const startDate = pharm.createdAt || new Date();
    const endDate = new Date(
      startDate.getTime() + oneMonthPlan.durationDays * MS_PER_DAY
    );
    // Deterministic transaction ID ensures repeated backfill runs remain idempotent.
    const trxId = `SUB-BACKFILL-${pharm._id.toString().slice(-8).toUpperCase()}`;

    pharm.subscriptionPlan = "1_month";
    pharm.subscriptionPlanLabel = oneMonthPlan.label;
    pharm.subscriptionAmount = oneMonthPlan.price;
    pharm.subscriptionStartDate = startDate;
    pharm.subscriptionEndDate = endDate;
    pharm.subscriptionTransactionId = trxId;
    await pharm.save();

    // Populate matching subscription metadata on the source application if missing.
    await PharmacyApplicationModel.updateOne(
      {
        _id: pharm.applicationId,
        $or: [
          { subscriptionPlan: { $exists: false } },
          { subscriptionPlan: null },
        ],
      },
      {
        $set: {
          subscriptionPlan: "1_month",
          subscriptionPlanLabel: oneMonthPlan.label,
          subscriptionDurationDays: oneMonthPlan.durationDays,
          subscriptionAmount: oneMonthPlan.price,
          subscriptionPaymentStatus: "paid",
          subscriptionPaymentChannel: "bkash",
          subscriptionPaymentAccount: pharm.phone,
          subscriptionTransactionId: trxId,
          subscriptionPaidAt: startDate,
        },
      }
    );

    // Insert a backfill ledger entry only if it does not already exist.
    const existingPayment = await SubscriptionPaymentModel.findOne({
      transactionId: trxId,
    }).lean();

    if (!existingPayment) {
      await SubscriptionPaymentModel.create({
        pharmacyId: pharm._id,
        applicationId: pharm.applicationId,
        ownerId: pharm.ownerId,
        pharmacyName: pharm.name,
        ownerName: pharm.ownerName,
        email: pharm.email,
        planKey: "1_month",
        planLabel: oneMonthPlan.label,
        durationDays: oneMonthPlan.durationDays,
        amount: oneMonthPlan.price,
        paymentType: "backfill",
        paymentChannel: "system_backfill",
        paymentAccount: pharm.phone,
        transactionId: trxId,
        paymentStatus: "paid",
        periodStart: startDate,
        periodEnd: endDate,
        paidAt: startDate,
      });
    }
  }

  // 2. Ensure any registration-paid applications also exist in SubscriptionPaymentModel
  const paidApps = await PharmacyApplicationModel.find({
    subscriptionTransactionId: { $exists: true, $ne: null },
    subscriptionPaymentStatus: "paid",
  }).lean();

  for (const app of paidApps) {
    if (!app.subscriptionTransactionId || !app.subscriptionPlan) continue;
    const exists = await SubscriptionPaymentModel.findOne({
      transactionId: app.subscriptionTransactionId,
    }).lean();
    if (!exists) {
      const pharm = await PharmacyModel.findOne({
        applicationId: app._id,
      })
        .select("_id")
        .lean();
      const paidAt = app.subscriptionPaidAt || app.submittedAt || new Date();
      const durationDays = app.subscriptionDurationDays || 30;
      await SubscriptionPaymentModel.create({
        pharmacyId: pharm?._id,
        applicationId: app._id,
        ownerId: app.ownerId,
        pharmacyName: app.pharmacyName,
        ownerName: app.ownerName,
        email: app.email,
        planKey: app.subscriptionPlan,
        planLabel: app.subscriptionPlanLabel || app.subscriptionPlan,
        durationDays,
        amount: app.subscriptionAmount ?? 0,
        paymentType: "registration",
        paymentChannel: app.subscriptionPaymentChannel || "bkash",
        paymentAccount: app.subscriptionPaymentAccount,
        transactionId: app.subscriptionTransactionId,
        paymentStatus: "paid",
        periodStart: paidAt,
        periodEnd: new Date(paidAt.getTime() + durationDays * MS_PER_DAY),
        paidAt,
      });
    }
  }
}

/**
 * Evaluates a pharmacy's subscription:
 * - Sends 3-day expiry warning notification (once per billing cycle).
 * - Auto-suspends if expired (unless admin override is active).
 */
export async function evaluatePharmacySubscription(pharmacy: IPharmacy) {
  // Lazily backfill legacy pharmacy records that lack an end date before evaluating.
  if (!pharmacy.subscriptionEndDate) {
    await backfillExistingPharmaciesSubscriptions();
    const refreshed = await PharmacyModel.findById(pharmacy._id);
    if (!refreshed || !refreshed.subscriptionEndDate) {
      return computeSubscriptionMetrics(null, pharmacy.subscriptionAdminOverride);
    }
    pharmacy = refreshed;
  }

  const endDate = pharmacy.subscriptionEndDate!;
  const now = new Date();
  const diffMs = endDate.getTime() - now.getTime();
  const daysRemaining = Math.ceil(diffMs / MS_PER_DAY);

  // 3-day warning notification
  if (
    daysRemaining > 0 &&
    daysRemaining <= 3 &&
    (!pharmacy.subscriptionWarningSentFor ||
      pharmacy.subscriptionWarningSentFor.getTime() !== endDate.getTime())
  ) {
    // Track the exact endDate warned for so we don't spam duplicate alerts this cycle.
    pharmacy.subscriptionWarningSentFor = endDate;
    await pharmacy.save();

    void createAndEmitNotification({
      recipientId: pharmacy.ownerId.toString(),
      type: "subscription_expiring",
      title: `Subscription Expiring in ${daysRemaining} Day${daysRemaining === 1 ? "" : "s"}`,
      message: `Your ${pharmacy.subscriptionPlanLabel || "pharmacy"} subscription expires on ${endDate.toLocaleDateString()}. Please renew to avoid automatic suspension.`,
      relatedEntityId: pharmacy._id.toString(),
    }).catch(() => {});
  }

  // Auto-suspend on expiry if not overridden by Super Admin
  if (
    diffMs <= 0 &&
    !pharmacy.subscriptionAdminOverride &&
    !pharmacy.isSuspended
  ) {
    pharmacy.isSuspended = true;
    pharmacy.suspendedReason = "subscription_expired";
    await pharmacy.save();

    void createAndEmitNotification({
      recipientId: pharmacy.ownerId.toString(),
      type: "subscription_expired",
      title: "Subscription Expired — Store Suspended",
      message:
        "Your pharmacy subscription has expired and your store has been automatically suspended. Renew your subscription to reactivate.",
      relatedEntityId: pharmacy._id.toString(),
    }).catch(() => {});
  }

  return computeSubscriptionMetrics(endDate, pharmacy.subscriptionAdminOverride);
}

/**
 * Pharmacy Owner renews or upgrades their subscription from their dashboard.
 */
export async function renewPharmacySubscription(
  ownerId: string,
  input: {
    planKey: SubscriptionPlanKey;
    paymentChannel: "bkash" | "nagad" | "card";
    paymentAccount: string;
    transactionId: string;
  }
) {
  const pharmacy = await PharmacyModel.findOne({ ownerId });
  if (!pharmacy) {
    throw new AppError("Pharmacy store record not found.", 404);
  }

  // Block self-renewal if the store was suspended for reasons other than subscription expiry.
  if (pharmacy.isSuspended && pharmacy.suspendedReason !== "subscription_expired") {
    throw new AppError(
      "Your pharmacy was suspended by Super Admin. Please contact support.",
      403
    );
  }

  // Guard against duplicate transaction submissions.
  const existingPayment = await SubscriptionPaymentModel.findOne({
    transactionId: input.transactionId,
  }).lean();
  if (existingPayment) {
    throw new AppError("This transaction has already been processed.", 409);
  }

  // Extend from current end date if still active, or from now if already expired.
  const plan = await getSubscriptionPlanByKey(input.planKey);
  const now = new Date();
  const baseDate =
    pharmacy.subscriptionEndDate && pharmacy.subscriptionEndDate > now
      ? pharmacy.subscriptionEndDate
      : now;
  const newEndDate = new Date(
    baseDate.getTime() + plan.durationDays * MS_PER_DAY
  );

  pharmacy.subscriptionPlan = plan.key;
  pharmacy.subscriptionPlanLabel = plan.label;
  pharmacy.subscriptionAmount = plan.price;
  pharmacy.subscriptionStartDate = now;
  pharmacy.subscriptionEndDate = newEndDate;
  pharmacy.subscriptionTransactionId = input.transactionId;
  pharmacy.subscriptionAdminOverride = false;
  pharmacy.subscriptionWarningSentFor = undefined;

  // Automatically reactivate stores that were suspended due to subscription expiry.
  if (pharmacy.suspendedReason === "subscription_expired") {
    pharmacy.isSuspended = false;
    pharmacy.suspendedReason = undefined;
  }

  await pharmacy.save();

  // Record the renewal payment in the subscription payment ledger.
  await SubscriptionPaymentModel.create({
    pharmacyId: pharmacy._id,
    applicationId: pharmacy.applicationId,
    ownerId: pharmacy.ownerId,
    pharmacyName: pharmacy.name,
    ownerName: pharmacy.ownerName,
    email: pharmacy.email,
    planKey: plan.key,
    planLabel: plan.label,
    durationDays: plan.durationDays,
    amount: plan.price,
    paymentType: "renewal",
    paymentChannel: input.paymentChannel,
    paymentAccount: input.paymentAccount,
    transactionId: input.transactionId,
    paymentStatus: "paid",
    periodStart: baseDate,
    periodEnd: newEndDate,
    paidAt: now,
  });

  return {
    pharmacy,
    newEndDate: newEndDate.toISOString(),
  };
}

/**
 * Super Admin grants 1 free month (30 days) to a pharmacy.
 */
export async function grantFreeMonthToPharmacy(
  applicationId: string,
  adminId: string
) {
  if (!mongoose.Types.ObjectId.isValid(applicationId)) {
    throw new AppError("Invalid application ID.", 400);
  }

  const pharmacy = await PharmacyModel.findOne({ applicationId });
  if (!pharmacy) {
    throw new AppError(
      "Approved pharmacy store not found for this application.",
      404
    );
  }

  // Stack 30 days onto the active period (or start from now if already expired).
  const now = new Date();
  const baseDate =
    pharmacy.subscriptionEndDate && pharmacy.subscriptionEndDate > now
      ? pharmacy.subscriptionEndDate
      : now;
  const newEndDate = new Date(baseDate.getTime() + 30 * MS_PER_DAY);
  const trxId = `SUB-FREE-${Date.now().toString(36).toUpperCase()}-${pharmacy._id.toString().slice(-4).toUpperCase()}`;

  pharmacy.subscriptionPlan = "1_month";
  pharmacy.subscriptionPlanLabel = "1 Month (Admin Free Grant)";
  pharmacy.subscriptionAmount = 0;
  pharmacy.subscriptionStartDate = pharmacy.subscriptionStartDate || now;
  pharmacy.subscriptionEndDate = newEndDate;
  pharmacy.subscriptionTransactionId = trxId;
  pharmacy.subscriptionAdminOverride = false;
  pharmacy.subscriptionWarningSentFor = undefined;

  // Lift any suspension when the admin grants a complimentary month.
  if (pharmacy.isSuspended) {
    pharmacy.isSuspended = false;
    pharmacy.suspendedReason = undefined;
  }

  await pharmacy.save();

  // Record the zero-amount admin grant in SubscriptionPaymentModel for billing history consistency.
  await SubscriptionPaymentModel.create({
    pharmacyId: pharmacy._id,
    applicationId: pharmacy.applicationId,
    ownerId: pharmacy.ownerId,
    pharmacyName: pharmacy.name,
    ownerName: pharmacy.ownerName,
    email: pharmacy.email,
    planKey: "1_month",
    planLabel: "1 Month (Free Grant)",
    durationDays: 30,
    amount: 0,
    paymentType: "free_grant",
    paymentChannel: "admin_free",
    paymentAccount: "Super Admin",
    transactionId: trxId,
    paymentStatus: "paid",
    periodStart: baseDate,
    periodEnd: newEndDate,
    paidAt: now,
  });

  // Audit log the Super Admin action and notify the pharmacy owner.
  await ActivityLogModel.create({
    adminId: new mongoose.Types.ObjectId(adminId),
    actionType: "subscription_free_granted",
    targetType: "pharmacy",
    targetId: pharmacy._id,
    details: `Granted 1 Month Free subscription to "${pharmacy.name}" (valid until ${newEndDate.toLocaleDateString()}).`,
  });

  void createAndEmitNotification({
    recipientId: pharmacy.ownerId.toString(),
    type: "subscription_expiring",
    title: "1 Month Free Subscription Granted!",
    message: `Super Admin granted your pharmacy 1 month of free subscription. Valid until ${newEndDate.toLocaleDateString()}.`,
    relatedEntityId: pharmacy._id.toString(),
  }).catch(() => {});

  return {
    pharmacyName: pharmacy.name,
    newEndDate: newEndDate.toISOString(),
  };
}
