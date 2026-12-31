import { AppError } from "../../utils/AppError";
import { comparePassword, hashPassword } from "../../utils/password";
import { notifySuperAdmins } from "../notifications/notification.service";
import { SubscriptionPaymentModel } from "../subscriptions/subscriptionPayment.model";
import { getSubscriptionPlanByKey } from "../subscriptions/subscriptionPlan.service";
import { UserModel } from "../users/user.model";
import { PharmacyApplicationModel } from "./pharmacyApplication.model";
import {
  ResubmitPharmacyApplicationInput,
  SubmitPharmacyApplicationInput,
} from "./pharmacyApplication.validation";

async function resolveRegistrationSubscription(input: {
  subscriptionPlan: "free_trial" | "1_month" | "6_months" | "1_year";
  paymentChannel?: "bkash" | "nagad" | "card" | "free_trial";
  paymentAccount?: string;
  transactionId?: string;
}) {
  if (input.subscriptionPlan === "free_trial") {
    return {
      planKey: "free_trial" as const,
      planLabel: "1 Month Free Trial",
      totalDurationDays: 30,
      amount: 0,
      paymentChannel: "free_trial" as const,
      paymentAccount: "Free Trial",
      transactionId: `SUB-TRIAL-${Date.now().toString(36).toUpperCase()}`,
      paymentType: "free_trial" as const,
    };
  }

  if (
    !input.paymentChannel ||
    input.paymentChannel === "free_trial" ||
    !input.paymentAccount ||
    !input.transactionId
  ) {
    throw new AppError(
      "Payment details are required for paid subscription plans.",
      400
    );
  }

  const plan = await getSubscriptionPlanByKey(input.subscriptionPlan);
  const planLabel =
    plan.key === "1_month"
      ? "1 Month + 1 Month Free (2 Months)"
      : plan.key === "6_months"
      ? "6 Months + 1 Month Free (7 Months)"
      : "1 Year + 1 Month Free (13 Months)";

  return {
    planKey: plan.key,
    planLabel,
    totalDurationDays: plan.durationDays + 30,
    amount: plan.price,
    paymentChannel: input.paymentChannel,
    paymentAccount: input.paymentAccount,
    transactionId: input.transactionId,
    paymentType: "registration" as const,
  };
}

/**
 * Backend service: submit pharmacy application. Used in: pharmacyApplication.controller.ts, pharmacyApplication.routes.ts, pharmacyApplication.validation.ts, page.tsx.
 */
export async function submitPharmacyApplication(
  input: SubmitPharmacyApplicationInput
) {
  const normalizedEmail = input.email.toLowerCase();

  const existingOwner = await UserModel.findOne({
    email: normalizedEmail,
    role: "pharmacy_owner",
  }).lean();

  if (existingOwner) {
    throw new AppError(
      "A pharmacy application or account already exists with this email.",
      409
    );
  }

  const {
    planKey,
    planLabel,
    totalDurationDays,
    amount,
    paymentChannel,
    paymentAccount,
    transactionId,
    paymentType,
  } = await resolveRegistrationSubscription(input);

  const passwordHash = await hashPassword(input.password);

  const owner = await UserModel.create({
    role: "pharmacy_owner",
    name: input.ownerName,
    email: normalizedEmail,
    mobile: input.phone,
    passwordHash,
    accountStatus: "pending",
  });

  try {
    const application = await PharmacyApplicationModel.create({
      ownerId: owner._id,
      pharmacyName: input.pharmacyName,
      ownerName: input.ownerName,
      email: normalizedEmail,
      phone: input.phone,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      licenceNumber: input.licenceNumber,
      licenceUrl: input.licenceUrl,
      licencePublicId: input.licencePublicId,
      licenceMimeType: input.licenceMimeType,
      logoUrl: input.logoUrl,
      logoPublicId: input.logoPublicId,
      status: "pending",
      subscriptionPlan: planKey,
      subscriptionPlanLabel: planLabel,
      subscriptionDurationDays: totalDurationDays,
      subscriptionAmount: amount,
      subscriptionPaymentStatus: "paid",
      subscriptionPaymentChannel: paymentChannel,
      subscriptionPaymentAccount: paymentAccount,
      subscriptionTransactionId: transactionId,
      subscriptionPaidAt: new Date(),
      submittedAt: new Date(),
    });

    const paidAt = application.subscriptionPaidAt || new Date();
    await SubscriptionPaymentModel.create({
      applicationId: application._id,
      ownerId: owner._id,
      pharmacyName: application.pharmacyName,
      ownerName: application.ownerName,
      email: application.email,
      planKey,
      planLabel,
      durationDays: totalDurationDays,
      amount,
      paymentType,
      paymentChannel,
      paymentAccount,
      transactionId,
      paymentStatus: "paid",
      periodStart: paidAt,
      periodEnd: new Date(
        paidAt.getTime() + totalDurationDays * 24 * 60 * 60 * 1000
      ),
      paidAt,
    });

    void notifySuperAdmins({
      type: "new_pharmacy_application",
      title: "New Pharmacy Application",
      message: `${application.pharmacyName} (${application.ownerName}) selected ${planLabel} (৳${amount}) and submitted a registration application.`,
      relatedEntityId: application._id.toString(),
    }).catch(() => {});

    return {
      id: application._id.toString(),
      pharmacyName: application.pharmacyName,
      ownerName: application.ownerName,
      email: application.email,
      phone: application.phone,
      address: application.address,
      licenceNumber: application.licenceNumber,
      licenceUrl: application.licenceUrl,
      licenceMimeType: application.licenceMimeType,
      logoUrl: application.logoUrl,
      status: application.status,
      subscriptionPlan: application.subscriptionPlan ?? null,
      subscriptionPlanLabel: application.subscriptionPlanLabel ?? null,
      subscriptionAmount: application.subscriptionAmount ?? null,
      subscriptionPaymentStatus: application.subscriptionPaymentStatus ?? null,
      subscriptionPaymentChannel: application.subscriptionPaymentChannel ?? null,
      subscriptionPaymentAccount: application.subscriptionPaymentAccount ?? null,
      subscriptionTransactionId: application.subscriptionTransactionId ?? null,
      subscriptionPaidAt: application.subscriptionPaidAt
        ? application.subscriptionPaidAt.toISOString()
        : null,
      submittedAt: application.submittedAt.toISOString(),
    };
  } catch (error) {
    await UserModel.findByIdAndDelete(owner._id);
    throw error;
  }
}

/**
 * Backend service: check pharmacy application status. Used in: pharmacyApplication.controller.ts, page.tsx, pharmacyApplicationApi.ts.
 */
export async function checkPharmacyApplicationStatus(
  email: string,
  password: string
) {
  const normalizedEmail = email.toLowerCase();
  const owner = await UserModel.findOne({
    email: normalizedEmail,
    role: "pharmacy_owner",
  }).select("+passwordHash");

  if (!owner) {
    throw new AppError("Invalid email or password.", 401);
  }

  const isMatch = await comparePassword(password, owner.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid email or password.", 401);
  }

  const application = await PharmacyApplicationModel.findOne({
    ownerId: owner._id,
  }).lean();

  if (!application) {
    throw new AppError("Pharmacy application not found.", 404);
  }

  return {
    id: application._id.toString(),
    pharmacyName: application.pharmacyName,
    ownerName: application.ownerName,
    email: application.email,
    phone: application.phone,
    address: application.address,
    licenceNumber: application.licenceNumber,
    licenceUrl: application.licenceUrl,
    licencePublicId: application.licencePublicId,
    licenceMimeType: application.licenceMimeType,
    logoUrl: application.logoUrl,
    logoPublicId: application.logoPublicId,
    status: application.status,
    isSuspended: owner.accountStatus === "suspended",
    rejectionReason: application.rejectionReason ?? null,
    submittedAt: application.submittedAt.toISOString(),
  };
}

/**
 * Backend service: resubmit pharmacy application. Used in: pharmacyApplication.controller.ts, pharmacyApplication.routes.ts, pharmacyApplication.validation.ts, page.tsx.
 */
export async function resubmitPharmacyApplication(
  applicationId: string,
  input: ResubmitPharmacyApplicationInput
) {
  const normalizedEmail = input.email.toLowerCase();
  const owner = await UserModel.findOne({
    email: normalizedEmail,
    role: "pharmacy_owner",
  }).select("+passwordHash");

  if (!owner) {
    throw new AppError("Invalid email or password.", 401);
  }

  const isMatch = await comparePassword(input.password, owner.passwordHash);
  if (!isMatch) {
    throw new AppError("Invalid email or password.", 401);
  }

  const application = await PharmacyApplicationModel.findById(applicationId);
  if (!application || application.ownerId.toString() !== owner._id.toString()) {
    throw new AppError("Pharmacy application not found.", 404);
  }

  if (application.status !== "rejected") {
    throw new AppError(
      "Only rejected applications can be edited and resubmitted.",
      400
    );
  }

  const sub = await resolveRegistrationSubscription(input);

  owner.name = input.ownerName;
  owner.mobile = input.phone;
  owner.accountStatus = "pending";
  await owner.save();

  const paidAt = new Date();
  application.pharmacyName = input.pharmacyName;
  application.ownerName = input.ownerName;
  application.phone = input.phone;
  application.address = input.address;
  application.licenceNumber = input.licenceNumber;
  application.licenceUrl = input.licenceUrl;
  application.licencePublicId = input.licencePublicId;
  application.licenceMimeType = input.licenceMimeType;
  application.logoUrl = input.logoUrl;
  application.logoPublicId = input.logoPublicId;
  application.status = "pending";
  application.rejectionReason = undefined;
  application.subscriptionPlan = sub.planKey;
  application.subscriptionPlanLabel = sub.planLabel;
  application.subscriptionDurationDays = sub.totalDurationDays;
  application.subscriptionAmount = sub.amount;
  application.subscriptionPaymentStatus = "paid";
  application.subscriptionPaymentChannel = sub.paymentChannel;
  application.subscriptionPaymentAccount = sub.paymentAccount;
  application.subscriptionTransactionId = sub.transactionId;
  application.subscriptionPaidAt = paidAt;
  application.submittedAt = paidAt;
  await application.save();

  await SubscriptionPaymentModel.create({
    applicationId: application._id,
    ownerId: owner._id,
    pharmacyName: application.pharmacyName,
    ownerName: application.ownerName,
    email: application.email,
    planKey: sub.planKey,
    planLabel: sub.planLabel,
    durationDays: sub.totalDurationDays,
    amount: sub.amount,
    paymentType: sub.paymentType,
    paymentChannel: sub.paymentChannel,
    paymentAccount: sub.paymentAccount,
    transactionId: sub.transactionId,
    paymentStatus: "paid",
    periodStart: paidAt,
    periodEnd: new Date(
      paidAt.getTime() + sub.totalDurationDays * 24 * 60 * 60 * 1000
    ),
    paidAt,
  });

  void notifySuperAdmins({
    type: "new_pharmacy_application",
    title: "Pharmacy Application Resubmitted",
    message: `${application.pharmacyName} (${application.ownerName}) resubmitted with ${sub.planLabel} (৳${sub.amount}).`,
    relatedEntityId: application._id.toString(),
  }).catch(() => {});

  return {
    id: application._id.toString(),
    pharmacyName: application.pharmacyName,
    ownerName: application.ownerName,
    email: application.email,
    phone: application.phone,
    address: application.address,
    licenceNumber: application.licenceNumber,
    licenceUrl: application.licenceUrl,
    licenceMimeType: application.licenceMimeType,
    logoUrl: application.logoUrl,
    status: application.status,
    subscriptionPlan: application.subscriptionPlan ?? null,
    subscriptionPlanLabel: application.subscriptionPlanLabel ?? null,
    subscriptionAmount: application.subscriptionAmount ?? null,
    subscriptionPaymentStatus: application.subscriptionPaymentStatus ?? null,
    subscriptionPaymentChannel: application.subscriptionPaymentChannel ?? null,
    subscriptionPaymentAccount: application.subscriptionPaymentAccount ?? null,
    subscriptionTransactionId: application.subscriptionTransactionId ?? null,
    subscriptionPaidAt: application.subscriptionPaidAt
      ? application.subscriptionPaidAt.toISOString()
      : null,
    submittedAt: application.submittedAt.toISOString(),
  };
}
