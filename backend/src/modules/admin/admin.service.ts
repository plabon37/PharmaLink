/**
 * Admin Service
 *
 * Implements Super Admin business logic for dashboard overview metrics, pharmacy
 * application review and store suspension/reactivation, customer moderation,
 * activity logging, landing page CMS management, and subscription analytics.
 */
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { uploadBufferToCloudinary } from "../../utils/cloudinary";
import { sendPharmacyApprovedEmail } from "../../utils/mailer";
import {
  IWebsiteContentBlock,
  WebsiteContentModel,
} from "../content/websiteContent.model";
import { PharmacyModel } from "../pharmacies/pharmacy.model";
import { PharmacyApplicationModel } from "../pharmacyApplications/pharmacyApplication.model";
import {
  backfillExistingPharmaciesSubscriptions,
  computeSubscriptionMetrics,
} from "../subscriptions/subscriptionLifecycle.service";
import { SubscriptionPaymentModel } from "../subscriptions/subscriptionPayment.model";
import { listSubscriptionPlans } from "../subscriptions/subscriptionPlan.service";
import { UserModel } from "../users/user.model";
import { ActivityLogModel } from "./activityLog.model";

// --- Dashboard Overview ---

/**
 * Backend service: get admin overview. Used in: admin.controller.ts, admin.routes.ts, page.tsx, adminApi.ts.
 */
export async function getAdminOverview() {
  // Run summary counts concurrently for dashboard KPI cards
  const [
    totalRegisteredPharmacies,
    approvedActivePharmacies,
    pendingPharmacyApplications,
    suspendedPharmacies,
    totalCustomers,
  ] = await Promise.all([
    PharmacyApplicationModel.countDocuments(),
    PharmacyModel.countDocuments({ isSuspended: false }),
    PharmacyApplicationModel.countDocuments({ status: "pending" }),
    PharmacyModel.countDocuments({ isSuspended: true }),
    UserModel.countDocuments({ role: "customer" }),
  ]);

  return {
    totalRegisteredPharmacies,
    approvedPharmacies: approvedActivePharmacies,
    pendingPharmacyApplications,
    suspendedPharmacies,
    totalCustomers,
  };
}

// --- Pharmacy Applications & Store Management ---

/**
 * Backend service: list pharmacy applications. Used in: admin.controller.ts, admin.routes.ts.
 */
export async function listPharmacyApplications(params: {
  status: "all" | "pending" | "approved" | "rejected" | "suspended";
  page: number;
  limit: number;
}) {
  // Ensure legacy pharmacies have normalized subscription metadata before computing metrics
  await backfillExistingPharmaciesSubscriptions();
  const { status, page, limit } = params;
  const skip = (page - 1) * limit;

  // Build query filter; "suspended" and "approved" derive from PharmacyModel.isSuspended
  let filter: Record<string, unknown> = {};

  if (status === "pending" || status === "rejected") {
    filter = { status };
  } else if (status === "suspended") {
    const suspendedPharmacies = await PharmacyModel.find({ isSuspended: true })
      .select("applicationId")
      .lean();
    const ids = suspendedPharmacies.map((p) => p.applicationId);
    filter = { _id: { $in: ids } };
  } else if (status === "approved") {
    const activePharmacies = await PharmacyModel.find({ isSuspended: false })
      .select("applicationId")
      .lean();
    const ids = activePharmacies.map((p) => p.applicationId);
    filter = { _id: { $in: ids } };
  }

  // Fetch paginated applications and matching total count
  const [applications, total] = await Promise.all([
    PharmacyApplicationModel.find(filter)
      .sort({ submittedAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    PharmacyApplicationModel.countDocuments(filter),
  ]);

  // Join corresponding Pharmacy records to attach live suspension and subscription state
  const appIds = applications.map((a) => a._id);
  const pharmacies = await PharmacyModel.find({
    applicationId: { $in: appIds },
  })
    .select(
      "applicationId isSuspended suspendedReason logoUrl subscriptionPlan subscriptionPlanLabel subscriptionAmount subscriptionStartDate subscriptionEndDate subscriptionAdminOverride"
    )
    .lean();

  const pharmacyMap = new Map(
    pharmacies.map((p) => [p.applicationId.toString(), p])
  );

  // Merge application fields, pharmacy state, and derived subscription countdown metrics
  const items = applications.map((app) => {
    const pharmacy = pharmacyMap.get(app._id.toString());
    const subMetrics = computeSubscriptionMetrics(
      pharmacy?.subscriptionEndDate,
      pharmacy?.subscriptionAdminOverride
    );
    return {
      id: app._id.toString(),
      ownerId: app.ownerId.toString(),
      pharmacyName: app.pharmacyName,
      ownerName: app.ownerName,
      email: app.email,
      phone: app.phone,
      address: app.address,
      licenceNumber: app.licenceNumber,
      licenceUrl: app.licenceUrl,
      licenceMimeType: app.licenceMimeType,
      logoUrl: pharmacy?.logoUrl || app.logoUrl,
      status: app.status,
      isSuspended: pharmacy?.isSuspended ?? false,
      suspendedReason: pharmacy?.suspendedReason ?? null,
      rejectionReason: app.rejectionReason ?? null,
      subscriptionPlan:
        pharmacy?.subscriptionPlan ?? app.subscriptionPlan ?? null,
      subscriptionPlanLabel:
        pharmacy?.subscriptionPlanLabel ?? app.subscriptionPlanLabel ?? null,
      subscriptionAmount:
        pharmacy?.subscriptionAmount ?? app.subscriptionAmount ?? null,
      subscriptionStartDate: pharmacy?.subscriptionStartDate
        ? pharmacy.subscriptionStartDate.toISOString()
        : null,
      subscriptionEndDate: pharmacy?.subscriptionEndDate
        ? pharmacy.subscriptionEndDate.toISOString()
        : null,
      daysRemaining: subMetrics.daysRemaining,
      isSubscriptionExpired: subMetrics.isExpired,
      isExpiringSoon: subMetrics.isExpiringSoon,
      subscriptionAdminOverride: Boolean(pharmacy?.subscriptionAdminOverride),
      subscriptionPaymentStatus: app.subscriptionPaymentStatus ?? null,
      subscriptionPaymentChannel: app.subscriptionPaymentChannel ?? null,
      subscriptionPaymentAccount: app.subscriptionPaymentAccount ?? null,
      subscriptionTransactionId: app.subscriptionTransactionId ?? null,
      subscriptionPaidAt: app.subscriptionPaidAt
        ? app.subscriptionPaidAt.toISOString()
        : null,
      submittedAt: app.submittedAt.toISOString(),
      reviewedAt: app.reviewedAt ? app.reviewedAt.toISOString() : null,
    };
  });

  return {
    items,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Backend service: get pharmacy application by id. Used in: admin.controller.ts.
 */
export async function getPharmacyApplicationById(applicationId: string) {
  if (!mongoose.Types.ObjectId.isValid(applicationId)) {
    throw new AppError("Invalid application ID.", 400);
  }

  const app = await PharmacyApplicationModel.findById(applicationId).lean();
  if (!app) {
    throw new AppError("Pharmacy application not found.", 404);
  }

  // Attach live store suspension status and logo if the pharmacy record exists
  const pharmacy = await PharmacyModel.findOne({
    applicationId: app._id,
  })
    .select("isSuspended logoUrl")
    .lean();

  return {
    id: app._id.toString(),
    ownerId: app.ownerId.toString(),
    pharmacyName: app.pharmacyName,
    ownerName: app.ownerName,
    email: app.email,
    phone: app.phone,
    address: app.address,
    licenceNumber: app.licenceNumber,
    licenceUrl: app.licenceUrl,
    licenceMimeType: app.licenceMimeType,
    logoUrl: pharmacy?.logoUrl || app.logoUrl,
    status: app.status,
    isSuspended: pharmacy?.isSuspended ?? false,
    rejectionReason: app.rejectionReason ?? null,
    subscriptionPlan: app.subscriptionPlan ?? null,
    subscriptionPlanLabel: app.subscriptionPlanLabel ?? null,
    subscriptionAmount: app.subscriptionAmount ?? null,
    subscriptionPaymentStatus: app.subscriptionPaymentStatus ?? null,
    subscriptionPaymentChannel: app.subscriptionPaymentChannel ?? null,
    subscriptionPaymentAccount: app.subscriptionPaymentAccount ?? null,
    subscriptionTransactionId: app.subscriptionTransactionId ?? null,
    subscriptionPaidAt: app.subscriptionPaidAt
      ? app.subscriptionPaidAt.toISOString()
      : null,
    submittedAt: app.submittedAt.toISOString(),
    reviewedAt: app.reviewedAt ? app.reviewedAt.toISOString() : null,
  };
}

/**
 * Backend service: approve pharmacy application. Used in: admin.controller.ts, admin.routes.ts.
 */
export async function approvePharmacyApplication(
  applicationId: string,
  adminId: string
) {
  if (!mongoose.Types.ObjectId.isValid(applicationId)) {
    throw new AppError("Invalid application ID.", 400);
  }

  const app = await PharmacyApplicationModel.findById(applicationId);
  if (!app) {
    throw new AppError("Pharmacy application not found.", 404);
  }

  // Prevent re-approving or directly approving rejected submissions
  if (app.status === "approved") {
    throw new AppError("This pharmacy application is already approved.", 400);
  }
  if (app.status !== "pending") {
    throw new AppError(
      "Only pending applications can be approved. Rejected applications must be resubmitted by the pharmacy first.",
      400
    );
  }

  // Compute subscription window starting at approval time
  const startDate = new Date();
  const durationDays = app.subscriptionDurationDays || 30;
  const endDate = new Date(
    startDate.getTime() + durationDays * 24 * 60 * 60 * 1000
  );

  // Upsert the live Pharmacy storefront document from the approved application
  const approvedPharmacy = await PharmacyModel.findOneAndUpdate(
    { ownerId: app.ownerId },
    {
      ownerId: app.ownerId,
      applicationId: app._id,
      name: app.pharmacyName,
      ownerName: app.ownerName,
      email: app.email,
      phone: app.phone,
      address: app.address,
      logoUrl: app.logoUrl,
      licenceNumber: app.licenceNumber,
      approvalStatus: "approved",
      isSuspended: false,
      ...(typeof app.latitude === "number" && typeof app.longitude === "number"
        ? {
            location: {
              type: "Point" as const,
              coordinates: [app.longitude, app.latitude] as [number, number],
            },
          }
        : {}),
      ...(app.subscriptionPlan
        ? {
            subscriptionPlan: app.subscriptionPlan,
            subscriptionPlanLabel: app.subscriptionPlanLabel,
            subscriptionAmount: app.subscriptionAmount,
            subscriptionStartDate: startDate,
            subscriptionEndDate: endDate,
            subscriptionTransactionId: app.subscriptionTransactionId,
          }
        : {}),
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // Link the initial subscription payment record to the newly created pharmacy and period
  if (app.subscriptionTransactionId) {
    await SubscriptionPaymentModel.updateOne(
      { transactionId: app.subscriptionTransactionId },
      {
        $set: {
          pharmacyId: approvedPharmacy._id,
          paymentStatus: "paid",
          periodStart: startDate,
          periodEnd: endDate,
        },
      }
    );
  }

  // Activate the pharmacy owner's user account so they can sign in
  await UserModel.findByIdAndUpdate(app.ownerId, {
    accountStatus: "active",
  });

  app.status = "approved";
  app.subscriptionPaymentStatus = "paid";
  app.rejectionReason = undefined;
  app.reviewedAt = new Date();
  app.reviewedBy = new mongoose.Types.ObjectId(adminId);
  await app.save();

  await ActivityLogModel.create({
    adminId: new mongoose.Types.ObjectId(adminId),
    actionType: "pharmacy_approved",
    targetType: "pharmacy_application",
    targetId: app._id,
    details: `Approved pharmacy "${app.pharmacyName}" (${app.email}).`,
  });

  // Email notification is best-effort; do not fail approval if SMTP errors
  try {
    await sendPharmacyApprovedEmail({
      to: app.email,
      ownerName: app.ownerName,
      pharmacyName: app.pharmacyName,
    });
  } catch (mailError) {
    console.error("[Mailer] Failed to send pharmacy approval email:", mailError);
  }

  return getPharmacyApplicationById(applicationId);
}

/**
 * Backend service: reject pharmacy application. Used in: admin.controller.ts, admin.routes.ts.
 */
export async function rejectPharmacyApplication(
  applicationId: string,
  adminId: string,
  reason: string
) {
  if (!mongoose.Types.ObjectId.isValid(applicationId)) {
    throw new AppError("Invalid application ID.", 400);
  }

  const app = await PharmacyApplicationModel.findById(applicationId);
  if (!app) {
    throw new AppError("Pharmacy application not found.", 404);
  }

  if (app.status === "approved") {
    throw new AppError(
      "Approved pharmacies cannot be rejected. Use suspend instead.",
      400
    );
  }

  // Mark application rejected and flag any onboarding payment as refunded
  app.status = "rejected";
  app.subscriptionPaymentStatus = "refunded";
  app.rejectionReason = reason;
  app.reviewedAt = new Date();
  app.reviewedBy = new mongoose.Types.ObjectId(adminId);
  await app.save();

  if (app.subscriptionTransactionId) {
    await SubscriptionPaymentModel.updateOne(
      { transactionId: app.subscriptionTransactionId },
      { $set: { paymentStatus: "refunded" } }
    );
  }

  // Keep owner account pending until they resubmit
  await UserModel.findByIdAndUpdate(app.ownerId, {
    accountStatus: "pending",
  });

  await ActivityLogModel.create({
    adminId: new mongoose.Types.ObjectId(adminId),
    actionType: "pharmacy_rejected",
    targetType: "pharmacy_application",
    targetId: app._id,
    details: `Rejected pharmacy "${app.pharmacyName}" (${app.email}). Reason: ${reason}`,
  });

  return getPharmacyApplicationById(applicationId);
}

/**
 * Backend service: suspend pharmacy by application. Used in: admin.controller.ts.
 */
export async function suspendPharmacyByApplication(
  applicationId: string,
  adminId: string
) {
  if (!mongoose.Types.ObjectId.isValid(applicationId)) {
    throw new AppError("Invalid application ID.", 400);
  }

  // Backfill the Pharmacy document on demand if an older approved application lacks one
  let pharmacy = await PharmacyModel.findOne({ applicationId });
  if (!pharmacy) {
    const app = await PharmacyApplicationModel.findById(applicationId);
    if (!app || app.status !== "approved") {
      throw new AppError(
        "Only approved pharmacies can be suspended.",
        400
      );
    }
    pharmacy = await PharmacyModel.findOneAndUpdate(
      { ownerId: app.ownerId },
      {
        ownerId: app.ownerId,
        applicationId: app._id,
        name: app.pharmacyName,
        ownerName: app.ownerName,
        email: app.email,
        phone: app.phone,
        address: app.address,
        logoUrl: app.logoUrl,
        licenceNumber: app.licenceNumber,
        approvalStatus: "approved",
        isSuspended: false,
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    );
    if (!pharmacy) {
      throw new AppError("Failed to load pharmacy record.", 500);
    }
  }

  if (pharmacy.isSuspended) {
    throw new AppError("This pharmacy is already suspended.", 400);
  }

  // Suspend both the store listing and the owner's login access
  pharmacy.isSuspended = true;
  pharmacy.suspendedReason = "admin";
  await pharmacy.save();

  await UserModel.findByIdAndUpdate(pharmacy.ownerId, {
    accountStatus: "suspended",
  });

  await ActivityLogModel.create({
    adminId: new mongoose.Types.ObjectId(adminId),
    actionType: "pharmacy_suspended",
    targetType: "pharmacy",
    targetId: pharmacy._id,
    details: `Suspended pharmacy "${pharmacy.name}" (${pharmacy.email}).`,
  });

  return getPharmacyApplicationById(applicationId);
}

/**
 * Backend service: reactivate pharmacy by application. Used in: admin.controller.ts.
 */
export async function reactivatePharmacyByApplication(
  applicationId: string,
  adminId: string
) {
  if (!mongoose.Types.ObjectId.isValid(applicationId)) {
    throw new AppError("Invalid application ID.", 400);
  }

  const pharmacy = await PharmacyModel.findOne({ applicationId });
  if (!pharmacy) {
    throw new AppError("Pharmacy record not found.", 404);
  }

  if (!pharmacy.isSuspended) {
    throw new AppError("This pharmacy is already active.", 400);
  }

  // Lift suspension; grant admin override if the subscription end date has already passed
  pharmacy.isSuspended = false;
  pharmacy.suspendedReason = undefined;
  if (
    pharmacy.subscriptionEndDate &&
    pharmacy.subscriptionEndDate.getTime() <= Date.now()
  ) {
    pharmacy.subscriptionAdminOverride = true;
  }
  await pharmacy.save();

  await UserModel.findByIdAndUpdate(pharmacy.ownerId, {
    accountStatus: "active",
  });

  await ActivityLogModel.create({
    adminId: new mongoose.Types.ObjectId(adminId),
    actionType: "pharmacy_reactivated",
    targetType: "pharmacy",
    targetId: pharmacy._id,
    details: `Reactivated pharmacy "${pharmacy.name}" (${pharmacy.email}).`,
  });

  return getPharmacyApplicationById(applicationId);
}

// --- Customer Moderation ---

/**
 * Backend service: list customers for admin. Used in: admin.controller.ts.
 */
export async function listCustomersForAdmin(query: {
  search: string;
  page: number;
  limit: number;
}) {
  const { search, page, limit } = query;
  const skip = (page - 1) * limit;

  // Escape user input before building a case-insensitive regex across name, email, and mobile
  const filter: Record<string, unknown> = { role: "customer" };
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { email: { $regex: escaped, $options: "i" } },
      { mobile: { $regex: escaped, $options: "i" } },
    ];
  }

  const [docs, total] = await Promise.all([
    UserModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  return {
    items: docs.map((u) => ({
      id: u._id.toString(),
      name: u.name,
      email: u.email,
      mobile: u.mobile ?? "",
      accountStatus: u.accountStatus,
      createdAt: u.createdAt.toISOString(),
    })),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Backend service: set customer account status. Used in: admin.controller.ts.
 */
export async function setCustomerAccountStatus(
  customerId: string,
  adminId: string,
  nextStatus: "active" | "suspended"
) {
  if (!mongoose.Types.ObjectId.isValid(customerId)) {
    throw new AppError("Invalid customer ID.", 400);
  }

  const customer = await UserModel.findOne({
    _id: customerId,
    role: "customer",
  });
  if (!customer) {
    throw new AppError("Customer account not found.", 404);
  }

  customer.accountStatus = nextStatus;
  await customer.save();

  // Record customer moderation action in the admin audit log
  await ActivityLogModel.create({
    adminId: new mongoose.Types.ObjectId(adminId),
    actionType:
      nextStatus === "suspended"
        ? "customer_suspended"
        : "customer_reactivated",
    targetType: "customer",
    targetId: customer._id,
    details: `${
      nextStatus === "suspended" ? "Suspended" : "Reactivated"
    } customer "${customer.name}" (${customer.mobile ?? customer.email}).`,
  });

  return {
    id: customer._id.toString(),
    name: customer.name,
    email: customer.email,
    mobile: customer.mobile ?? "",
    accountStatus: customer.accountStatus,
    createdAt: customer.createdAt.toISOString(),
  };
}

// --- Activity Logs ---

/**
 * Backend service: list activity logs. Used in: admin.controller.ts, admin.routes.ts.
 */
export async function listActivityLogs(page: number, limit: number) {
  const skip = (page - 1) * limit;
  const [logs, total] = await Promise.all([
    ActivityLogModel.find()
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .populate("adminId", "name email")
      .lean(),
    ActivityLogModel.countDocuments(),
  ]);

  // Normalize populated admin metadata with fallback defaults
  return {
    items: logs.map((l) => {
      const admin = l.adminId as unknown as {
        _id?: mongoose.Types.ObjectId;
        name?: string;
        email?: string;
      };
      return {
        id: l._id.toString(),
        actionType: l.actionType,
        targetType: l.targetType,
        details: l.details,
        adminName: admin?.name ?? "Super Admin",
        adminEmail: admin?.email ?? "",
        createdAt: l.createdAt.toISOString(),
      };
    }),
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

// --- Website Content Management (CMS) ---

/**
 * Backend service: get admin website content. Used in: admin.controller.ts.
 */
export async function getAdminWebsiteContent() {
  // Lazily initialize the singleton CMS document if it does not exist yet
  let doc = await WebsiteContentModel.findOne({ key: "default" });
  if (!doc) {
    doc = await WebsiteContentModel.create({ key: "default" });
  }
  return {
    draft: doc.draft,
    published: doc.published,
    publishedAt: doc.publishedAt ? doc.publishedAt.toISOString() : null,
  };
}

/**
 * Backend service: save website content draft. Used in: admin.controller.ts.
 */
export async function saveWebsiteContentDraft(input: IWebsiteContentBlock) {
  let doc = await WebsiteContentModel.findOne({ key: "default" });
  if (!doc) {
    doc = await WebsiteContentModel.create({ key: "default" });
  }
  // Update draft without altering live published content
  doc.draft = input;
  await doc.save();

  return {
    draft: doc.draft,
    published: doc.published,
    publishedAt: doc.publishedAt ? doc.publishedAt.toISOString() : null,
  };
}

/**
 * Backend service: publish website content. Used in: admin.controller.ts.
 */
export async function publishWebsiteContent() {
  let doc = await WebsiteContentModel.findOne({ key: "default" });
  if (!doc) {
    doc = await WebsiteContentModel.create({ key: "default" });
  }
  // Promote current draft snapshot to live published content
  doc.published = doc.draft;
  doc.publishedAt = new Date();
  await doc.save();

  return {
    draft: doc.draft,
    published: doc.published,
    publishedAt: doc.publishedAt.toISOString(),
  };
}

/**
 * Backend service: upload website content asset. Used in: admin.controller.ts.
 */
export async function uploadWebsiteContentAsset(buffer: Buffer) {
  const uploaded = await uploadBufferToCloudinary(buffer, {
    folder: "pharmalink/website-content",
    resourceType: "image",
  });
  return { url: uploaded.url, publicId: uploaded.publicId };
}

// --- Subscription Analytics & Payment History ---

/**
 * Backend service: get subscription overview, plans, and pharmacy subscription payments for Super Admin.
 */
export async function getAdminSubscriptionsDashboard() {
  await backfillExistingPharmaciesSubscriptions();

  const [plans, payments, apps] = await Promise.all([
    listSubscriptionPlans(),
    SubscriptionPaymentModel.find().sort({ paidAt: -1 }).lean(),
    PharmacyApplicationModel.find()
      .select("_id status")
      .lean(),
  ]);

  const appStatusMap = new Map(
    apps.map((a) => [a._id.toString(), a.status])
  );

  // Aggregate net revenue and active paid counts per plan, excluding refunded/rejected entries
  let totalRevenue = 0;
  const byPlan: Record<string, { count: number; revenue: number }> = {
    free_trial: { count: 0, revenue: 0 },
    "1_month": { count: 0, revenue: 0 },
    "6_months": { count: 0, revenue: 0 },
    "1_year": { count: 0, revenue: 0 },
  };

  const paidPharmaciesSet = new Set<string>();

  const records = payments.map((p) => {
    const appStatus = appStatusMap.get(p.applicationId.toString()) ?? "approved";
    const isRefunded = p.paymentStatus === "refunded" || appStatus === "rejected";

    if (!isRefunded) {
      totalRevenue += p.amount;
      if (p.amount > 0) {
        paidPharmaciesSet.add(p.applicationId.toString());
      }
      if (byPlan[p.planKey]) {
        byPlan[p.planKey].count += 1;
        byPlan[p.planKey].revenue += p.amount;
      }
    }

    return {
      id: p._id.toString(),
      applicationId: p.applicationId.toString(),
      pharmacyName: p.pharmacyName,
      ownerName: p.ownerName,
      email: p.email,
      phone: p.paymentAccount || "",
      applicationStatus: appStatus,
      planKey: p.planKey,
      planLabel: p.planLabel,
      amount: p.amount,
      paymentType: p.paymentType,
      paymentStatus: isRefunded ? "refunded" : p.paymentStatus,
      paymentChannel: p.paymentChannel,
      paymentAccount: p.paymentAccount ?? null,
      transactionId: p.transactionId,
      periodEnd: p.periodEnd.toISOString(),
      paidAt: p.paidAt.toISOString(),
    };
  });

  return {
    plans,
    summary: {
      totalRevenue,
      totalPaidPharmacies: paidPharmaciesSet.size,
      byPlan,
    },
    records,
  };
}
