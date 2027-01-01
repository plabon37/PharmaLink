"use client";

// Super Admin dashboard page: verifies super_admin session and manages pharmacy applications,
// subscription pricing & revenue, customers, CMS storefront content (draft/publish), activity logs, and security.
import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ChangePasswordCard } from "@/components/auth/ChangePasswordCard";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { PortalMenu } from "@/components/layout/PortalMenu";
import { Button } from "@/components/ui/Button";
import {
  EmptyState,
  ErrorBanner,
  LoadingSpinner,
  SkeletonCard,
} from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import {
  AdminActivityLogItem,
  AdminCustomerItem,
  AdminOverview,
  AdminPharmacyApplicationItem,
  AdminSubscriptionsDashboardResponse,
  ApplicationFilterStatus,
  WebsiteContentBlock,
  approveAdminApplication,
  getAdminContent,
  getAdminOverview,
  getAdminSubscriptions,
  grantAdminFreeMonth,
  listAdminActivityLogs,
  listAdminApplications,
  listAdminCustomers,
  publishAdminContent,
  reactivateAdminCustomer,
  reactivateAdminPharmacy,
  rejectAdminApplication,
  saveAdminContentDraft,
  suspendAdminCustomer,
  suspendAdminPharmacy,
  updateAdminSubscriptionPlans,
  uploadAdminContentAsset,
} from "@/lib/adminApi";
import { AuthUser, getCurrentUser, logoutUser } from "@/lib/authApi";

// Dashboard section tabs and pharmacy application status filter pills
type AdminTab =
  | "pharmacies"
  | "subscriptions"
  | "customers"
  | "content"
  | "logs"
  | "security";

const STATUS_TABS: { key: ApplicationFilterStatus; label: string }[] = [
  { key: "all", label: "All Pharmacies" },
  { key: "pending", label: "Pending Review" },
  { key: "approved", label: "Approved Active" },
  { key: "rejected", label: "Rejected" },
  { key: "suspended", label: "Suspended" },
];

/**
 * Next.js page component: admin dashboard page.
 */
export default function AdminDashboardPage() {
  const router = useRouter();
  const [admin, setAdmin] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const [activeTab, setActiveTab] = useState<AdminTab>(() => {
    if (typeof window === "undefined") return "pharmacies";
    const t = new URLSearchParams(window.location.search).get("tab");
    if (
      t === "pharmacies" ||
      t === "subscriptions" ||
      t === "customers" ||
      t === "content" ||
      t === "logs" ||
      t === "security"
    ) {
      return t;
    }
    return "pharmacies";
  });
  const [overview, setOverview] = useState<AdminOverview | null>(null);

  // Pharmacies state
  const [statusFilter, setStatusFilter] = useState<ApplicationFilterStatus>(
    () => {
      if (typeof window === "undefined") return "all";
      const s = new URLSearchParams(window.location.search).get("status");
      if (
        s === "all" ||
        s === "pending" ||
        s === "approved" ||
        s === "rejected" ||
        s === "suspended"
      ) {
        return s;
      }
      return "all";
    }
  );
  const [page, setPage] = useState(1);
  const [applications, setApplications] = useState<
    AdminPharmacyApplicationItem[]
  >([]);
  const [totalPages, setTotalPages] = useState(1);
  const [listLoading, setListLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [actionMessage, setActionMessage] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Customers state
  const [customerSearch, setCustomerSearch] = useState("");
  const [customers, setCustomers] = useState<AdminCustomerItem[]>([]);
  const [customersLoading, setCustomersLoading] = useState(false);

  // Logs state
  const [logs, setLogs] = useState<AdminActivityLogItem[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);

  // Subscriptions state
  const [subscriptionsData, setSubscriptionsData] =
    useState<AdminSubscriptionsDashboardResponse | null>(null);
  const [subscriptionsLoading, setSubscriptionsLoading] = useState(false);
  const [planPrices, setPlanPrices] = useState<{
    "1_month": string;
    "6_months": string;
    "1_year": string;
  }>({
    "1_month": "500",
    "6_months": "2500",
    "1_year": "4500",
  });
  const [savingPlans, setSavingPlans] = useState(false);

  // Website Content state
  const [draftContent, setDraftContent] = useState<WebsiteContentBlock | null>(
    null
  );
  const [publishedAt, setPublishedAt] = useState<string | null>(null);
  const [savingContent, setSavingContent] = useState(false);
  const [publishingContent, setPublishingContent] = useState(false);
  const [previewContentOpen, setPreviewContentOpen] = useState(false);
  const [newSlideUrl, setNewSlideUrl] = useState("");
  const [uploadingAsset, setUploadingAsset] = useState(false);

  // Modals
  const [previewApp, setPreviewApp] =
    useState<AdminPharmacyApplicationItem | null>(null);
  const [rejectTarget, setRejectTarget] =
    useState<AdminPharmacyApplicationItem | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);

  // Fetch overview KPIs and paginated pharmacy applications for the active filter
  const loadPharmacies = useCallback(
    async (filter: ApplicationFilterStatus, targetPage: number) => {
      setListLoading(true);
      setErrorMessage(null);
      try {
        const [overviewRes, listRes] = await Promise.all([
          getAdminOverview(),
          listAdminApplications(filter, targetPage, 9),
        ]);
        setOverview(overviewRes.data.overview);
        setApplications(listRes.data.items);
        setTotalPages(listRes.data.pagination.totalPages);
      } catch (err) {
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Failed to load pharmacy applications."
        );
      } finally {
        setListLoading(false);
      }
    },
    []
  );

  // Fetch registered customers filtered by name, mobile, or email
  const loadCustomers = useCallback(async (search: string) => {
    setCustomersLoading(true);
    try {
      const res = await listAdminCustomers(search, 1, 30);
      setCustomers(res.data.items);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load customers."
      );
    } finally {
      setCustomersLoading(false);
    }
  }, []);

  // Fetch recent Super Admin audit activity logs
  const loadLogs = useCallback(async () => {
    setLogsLoading(true);
    try {
      const res = await listAdminActivityLogs(1, 30);
      setLogs(res.data.items);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load logs."
      );
    } finally {
      setLogsLoading(false);
    }
  }, []);

  // Fetch draft website content and hydrate heroSlides from legacy heroImages if needed
  const loadContent = useCallback(async () => {
    try {
      const res = await getAdminContent();
      const draft = res.data.draft;
      const hydratedSlides =
        draft.heroSlides && draft.heroSlides.length > 0
          ? draft.heroSlides
          : (draft.heroImages ?? []).map((url) => ({
              imageUrl: url,
              badge: draft.heroBadge,
              title: draft.heroTitle,
              subtitle: draft.heroSubtitle,
            }));
      setDraftContent({ ...draft, heroSlides: hydratedSlides });
      setPublishedAt(res.data.publishedAt);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to load content."
      );
    }
  }, []);

  // Fetch subscription plan pricing, revenue summary, and pharmacy payment records
  const loadSubscriptions = useCallback(async () => {
    setSubscriptionsLoading(true);
    try {
      const res = await getAdminSubscriptions();
      setSubscriptionsData(res.data);
      const nextPrices = {
        "1_month": "500",
        "6_months": "2500",
        "1_year": "4500",
      };
      for (const plan of res.data.plans) {
        if (plan.key !== "free_trial") {
          nextPrices[plan.key] = String(plan.price);
        }
      }
      setPlanPrices(nextPrices);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to load subscription data."
      );
    } finally {
      setSubscriptionsLoading(false);
    }
  }, []);

  // Guard dashboard route: require authenticated super_admin session
  useEffect(() => {
    let active = true;

    getCurrentUser()
      .then((res) => {
        if (!active) return;
        if (res.data.user.role !== "super_admin") {
          router.replace("/admin/login");
          return;
        }
        setAdmin(res.data.user);
      })
      .catch(() => {
        if (!active) return;
        router.replace("/admin/login");
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    return () => {
      active = false;
    };
  }, [router]);

  // Reload overview stats and pharmacy applications when admin, filter, or page changes
  useEffect(() => {
    if (!admin) return;
    let active = true;

    Promise.all([
      getAdminOverview(),
      listAdminApplications(statusFilter, page, 9),
    ])
      .then(([overviewRes, listRes]) => {
        if (!active) return;
        setOverview(overviewRes.data.overview);
        setApplications(listRes.data.items);
        setTotalPages(listRes.data.pagination.totalPages);
        setErrorMessage(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setErrorMessage(
          err instanceof ApiClientError
            ? err.message
            : "Failed to load pharmacy applications."
        );
      })
      .finally(() => {
        if (active) setListLoading(false);
      });

    return () => {
      active = false;
    };
  }, [admin, statusFilter, page]);

  // Switch active dashboard tab and lazily fetch data for the selected section
  const handleTabSwitch = (tab: AdminTab) => {
    setActiveTab(tab);
    setErrorMessage(null);
    setActionMessage(null);
    if (tab === "subscriptions") void loadSubscriptions();
    if (tab === "customers") void loadCustomers(customerSearch);
    if (tab === "logs") void loadLogs();
    if (tab === "content") void loadContent();
  };

  // Save updated BDT subscription plan prices for pharmacy registrations
  const handleSaveSubscriptionPrices = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingPlans(true);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      await updateAdminSubscriptionPlans({
        "1_month": Number(planPrices["1_month"]) || 0,
        "6_months": Number(planPrices["6_months"]) || 0,
        "1_year": Number(planPrices["1_year"]) || 0,
      });
      setActionMessage(
        "Subscription plan prices updated! New pharmacy registrations will immediately see these prices."
      );
      await loadSubscriptions();
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to update subscription prices."
      );
    } finally {
      setSavingPlans(false);
    }
  };

  // Grant a complimentary 1-month subscription extension to an approved pharmacy
  const handleGrantFreeMonth = async (item: AdminPharmacyApplicationItem) => {
    setBusyId(item.id);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await grantAdminFreeMonth(item.id);
      setActionMessage(res.message);
      await loadPharmacies(statusFilter, page);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError
          ? err.message
          : "Failed to grant 1 month free subscription."
      );
    } finally {
      setBusyId(null);
    }
  };

  // End admin session and redirect to /admin/login
  const handleLogout = async () => {
    setIsLoggingOut(true);
    try {
      await logoutUser();
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  };

  // Approve a pending pharmacy application
  const handleApprove = async (item: AdminPharmacyApplicationItem) => {
    setBusyId(item.id);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      await approveAdminApplication(item.id);
      setActionMessage(`Approved "${item.pharmacyName}".`);
      await loadPharmacies(statusFilter, page);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to approve."
      );
    } finally {
      setBusyId(null);
    }
  };

  // Reject a pending pharmacy application with a mandatory reason
  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectTarget) return;

    if (rejectReason.trim().length < 5) {
      setRejectError("Please provide a clear reason (at least 5 characters).");
      return;
    }

    setRejectError(null);
    setBusyId(rejectTarget.id);
    setErrorMessage(null);
    setActionMessage(null);

    try {
      await rejectAdminApplication(rejectTarget.id, rejectReason.trim());
      setActionMessage(`Rejected "${rejectTarget.pharmacyName}".`);
      setRejectTarget(null);
      setRejectReason("");
      await loadPharmacies(statusFilter, page);
    } catch (err) {
      setRejectError(
        err instanceof ApiClientError ? err.message : "Failed to reject."
      );
    } finally {
      setBusyId(null);
    }
  };

  // Suspend an approved pharmacy account
  const handleSuspend = async (item: AdminPharmacyApplicationItem) => {
    setBusyId(item.id);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      await suspendAdminPharmacy(item.id);
      setActionMessage(`Suspended "${item.pharmacyName}".`);
      await loadPharmacies(statusFilter, page);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to suspend."
      );
    } finally {
      setBusyId(null);
    }
  };

  // Reactivate a suspended pharmacy (or reopen via admin override if subscription expired)
  const handleReactivate = async (item: AdminPharmacyApplicationItem) => {
    setBusyId(item.id);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      await reactivateAdminPharmacy(item.id);
      setActionMessage(`Reactivated "${item.pharmacyName}".`);
      await loadPharmacies(statusFilter, page);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to reactivate."
      );
    } finally {
      setBusyId(null);
    }
  };

  // Suspend or reactivate a customer account and refresh the customer table
  const handleToggleCustomerStatus = async (c: AdminCustomerItem) => {
    setBusyId(c.id);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      if (c.accountStatus === "suspended") {
        await reactivateAdminCustomer(c.id);
        setActionMessage(`Reactivated customer "${c.name}".`);
      } else {
        await suspendAdminCustomer(c.id);
        setActionMessage(`Suspended customer "${c.name}".`);
      }
      await loadCustomers(customerSearch);
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Action failed."
      );
    } finally {
      setBusyId(null);
    }
  };

  // Upload logo or hero slide image asset to Cloudinary and merge into draft content state
  const handleUploadAsset = async (
    field: "logoUrl" | "heroImageUrl" | "heroSlide",
    file: File
  ) => {
    if (!draftContent) return;
    setErrorMessage(null);
    setUploadingAsset(true);
    try {
      const res = await uploadAdminContentAsset(file);
      if (field === "heroSlide") {
        const nextSlides = [
          ...(draftContent.heroSlides ?? []),
          {
            imageUrl: res.data.url,
            badge: draftContent.heroBadge,
            title: draftContent.heroTitle,
            subtitle: draftContent.heroSubtitle,
          },
        ];
        setDraftContent({
          ...draftContent,
          heroSlides: nextSlides,
          heroImages: nextSlides.map((s) => s.imageUrl),
          heroImageUrl: draftContent.heroImageUrl || res.data.url,
        });
        setActionMessage("Hero slide uploaded! Customize its title/subtitle below and click Save Draft or Publish Live.");
      } else {
        setDraftContent({ ...draftContent, [field]: res.data.url });
        setActionMessage("Asset uploaded to Cloudinary (save draft or publish live).");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Asset upload failed."
      );
    } finally {
      setUploadingAsset(false);
    }
  };

  // Persist current CMS draft without publishing to the live storefront
  const handleSaveDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftContent) return;
    setSavingContent(true);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      const res = await saveAdminContentDraft(draftContent);
      setDraftContent(res.data.draft);
      setActionMessage("Website content draft saved (not live yet).");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to save draft."
      );
    } finally {
      setSavingContent(false);
    }
  };

  // Save draft changes and publish them live to the public customer storefront
  const handlePublishContent = async () => {
    if (!draftContent) return;
    setPublishingContent(true);
    setErrorMessage(null);
    setActionMessage(null);
    try {
      await saveAdminContentDraft(draftContent);
      const res = await publishAdminContent();
      setDraftContent(res.data.draft);
      setPublishedAt(res.data.publishedAt);
      setActionMessage("Website content published live on customer website!");
    } catch (err) {
      setErrorMessage(
        err instanceof ApiClientError ? err.message : "Failed to publish."
      );
    } finally {
      setPublishingContent(false);
    }
  };

  if (authLoading || !admin) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <LoadingSpinner label="Verifying Super Admin session..." />
      </div>
    );
  }

  // Clickable KPI summary cards mapped to corresponding tabs/status filters
  const overviewCards = [
    {
      label: "Total Registered Pharmacies",
      value: overview?.totalRegisteredPharmacies ?? 0,
      onClick: () => {
        handleTabSwitch("pharmacies");
        setStatusFilter("all");
        setPage(1);
      },
    },
    {
      label: "Approved Pharmacies",
      value: overview?.approvedPharmacies ?? 0,
      onClick: () => {
        handleTabSwitch("pharmacies");
        setStatusFilter("approved");
        setPage(1);
      },
    },
    {
      label: "Pending Pharmacy Applications",
      value: overview?.pendingPharmacyApplications ?? 0,
      onClick: () => {
        handleTabSwitch("pharmacies");
        setStatusFilter("pending");
        setPage(1);
      },
    },
    {
      label: "Suspended Pharmacies",
      value: overview?.suspendedPharmacies ?? 0,
      onClick: () => {
        handleTabSwitch("pharmacies");
        setStatusFilter("suspended");
        setPage(1);
      },
    },
    {
      label: "Total Customers",
      value: overview?.totalCustomers ?? 0,
      onClick: () => {
        handleTabSwitch("customers");
      },
    },
  ];

  // Render status pill badge accounting for suspended approved pharmacies
  const getStatusBadge = (item: AdminPharmacyApplicationItem) => {
    if (item.status === "approved" && item.isSuspended) {
      return (
        <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
          Suspended
        </span>
      );
    }
    if (item.status === "approved") {
      return (
        <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
          Approved
        </span>
      );
    }
    if (item.status === "rejected") {
      return (
        <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
        Pending
      </span>
    );
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-transparent text-slate-900">
      <header className="sticky top-0 z-30 border-b border-white/60 bg-white/75 shadow-xs backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-3.5 lg:px-10">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-base font-bold text-white">
              P
            </span>
            <div>
              <span className="block max-w-[140px] truncate text-sm font-bold text-slate-900 sm:max-w-none sm:text-base">
                PharmaLink Admin
              </span>
              <span className="hidden text-[11px] font-medium text-emerald-700 sm:block">
                Super Admin Dashboard
              </span>
            </div>
          </Link>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <NotificationBell />
            <PortalMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-8 px-4 py-8 sm:px-6 lg:px-10">
        {/* Overview */}
        <section>
          <div className="rounded-2xl border border-emerald-200/50 bg-gradient-to-r from-slate-900 via-emerald-950 to-teal-900 p-6 text-white shadow-md sm:p-7">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              Platform Control Center
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">
              Super Admin Overview
            </h1>
            <p className="mt-1 text-sm text-slate-300">
              Manage pharmacy approvals, monitor platform users, and publish live storefront content.
            </p>
          </div>
          <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {overviewCards.map((card, idx) => {
              const accents = [
                "border-l-slate-700",
                "border-l-emerald-500",
                "border-l-amber-500",
                "border-l-rose-500",
                "border-l-sky-500",
              ];
              return (
                <button
                  key={card.label}
                  type="button"
                  onClick={card.onClick}
                  className={`group rounded-2xl border border-white/75 border-l-4 ${accents[idx % accents.length]} bg-white/75 p-5 text-left shadow-sm backdrop-blur-md transition-all hover:-translate-y-0.5 hover:border-emerald-300 hover:bg-white/95 hover:shadow-md`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 group-hover:text-emerald-700">
                      {card.label}
                    </p>
                    <span className="text-xs font-semibold text-slate-400 opacity-0 transition-opacity group-hover:text-emerald-600 group-hover:opacity-100">
                      →
                    </span>
                  </div>
                  <p className="mt-3 text-3xl font-extrabold text-slate-900">
                    {card.value}
                  </p>
                </button>
              );
            })}
          </div>
        </section>

        {/* Main Section Tabs */}
        <div className="flex flex-wrap gap-2 rounded-2xl border border-white/75 bg-white/65 p-2 shadow-xs backdrop-blur-md">
          {(
            [
              { key: "pharmacies", label: "Pharmacy Management (Cards)" },
              { key: "subscriptions", label: "Subscriptions & Commission" },
              { key: "customers", label: "Customer Management (List)" },
              { key: "content", label: "Website Content (Draft & Publish)" },
              { key: "logs", label: "Activity Logs" },
              { key: "security", label: "Account Security" },
            ] as { key: AdminTab; label: string }[]
          ).map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => handleTabSwitch(t.key)}
              className={`rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                activeTab === t.key
                  ? "bg-gradient-to-r from-slate-900 to-emerald-950 text-white shadow-sm"
                  : "text-slate-700 hover:bg-white/80"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {errorMessage && (
          <ErrorBanner title="Action Error" message={errorMessage} />
        )}
        {actionMessage && (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm font-medium text-emerald-800">
            {actionMessage}
          </div>
        )}

        {/* TAB 1: Pharmacies */}
        {activeTab === "pharmacies" && (
          <section className="space-y-5">
            <div className="flex flex-wrap gap-2">
              {STATUS_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.key);
                    setPage(1);
                  }}
                  className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    statusFilter === tab.key
                      ? "bg-emerald-600 text-white"
                      : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {listLoading ? (
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                <SkeletonCard />
                <SkeletonCard />
                <SkeletonCard />
              </div>
            ) : applications.length === 0 ? (
              <EmptyState
                title="No Pharmacy Applications Found"
                description="There are no pharmacy records matching the selected filter."
              />
            ) : (
              <>
                <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
                  {applications.map((item) => {
                    const isBusy = busyId === item.id;
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                      >
                        <div className="space-y-4">
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex shrink-0 items-center gap-2 sm:gap-3">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={item.logoUrl}
                                alt={item.pharmacyName}
                                className="h-12 w-12 rounded-xl border border-slate-200 object-cover"
                              />
                              <div>
                                <h3 className="text-base font-bold text-slate-900">
                                  {item.pharmacyName}
                                </h3>
                                <p className="text-xs text-slate-500">
                                  Owner: {item.ownerName}
                                </p>
                              </div>
                            </div>
                            {getStatusBadge(item)}
                          </div>

                          <dl className="space-y-1.5 text-xs text-slate-600">
                            <div className="flex justify-between gap-2">
                              <dt className="font-medium text-slate-500">
                                Email:
                              </dt>
                              <dd className="truncate font-medium text-slate-800">
                                {item.email}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="font-medium text-slate-500">
                                Phone:
                              </dt>
                              <dd className="font-medium text-slate-800">
                                {item.phone}
                              </dd>
                            </div>
                            <div className="flex justify-between gap-2">
                              <dt className="font-medium text-slate-500">
                                Licence No:
                              </dt>
                              <dd className="font-mono font-semibold text-slate-800">
                                {item.licenceNumber}
                              </dd>
                            </div>
                            <div className="pt-1">
                              <dt className="font-medium text-slate-500">
                                Address:
                              </dt>
                              <dd className="mt-0.5 text-slate-700">
                                {item.address}
                              </dd>
                            </div>
                            {item.subscriptionPlanLabel && (
                              <div className="mt-2 rounded-xl border border-slate-200 bg-slate-50 p-2.5 text-xs">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-slate-700">
                                    {item.subscriptionPlanLabel}
                                  </span>
                                  <span className="font-bold text-emerald-700">
                                    ৳{item.subscriptionAmount ?? 0}
                                  </span>
                                </div>
                                {item.subscriptionEndDate && (
                                  <div className="mt-1 flex items-center justify-between gap-2 text-[11px]">
                                    <span className="text-slate-500">
                                      Ends:{" "}
                                      {new Date(
                                        item.subscriptionEndDate
                                      ).toLocaleDateString()}
                                    </span>
                                    {item.isSubscriptionExpired ? (
                                      <span className="rounded-full bg-rose-100 px-2 py-0.5 font-bold text-rose-700">
                                        Expired
                                      </span>
                                    ) : item.isExpiringSoon ? (
                                      <span className="rounded-full bg-amber-100 px-2 py-0.5 font-bold text-amber-800">
                                        {item.daysRemaining}d left
                                      </span>
                                    ) : item.daysRemaining !== null &&
                                      item.daysRemaining !== undefined ? (
                                      <span className="rounded-full bg-emerald-100 px-2 py-0.5 font-bold text-emerald-800">
                                        {item.daysRemaining}d left
                                      </span>
                                    ) : null}
                                  </div>
                                )}
                                {item.subscriptionAdminOverride && (
                                  <p className="mt-1 text-[10px] font-semibold text-sky-700">
                                    Reopened by Admin (No active subscription)
                                  </p>
                                )}
                              </div>
                            )}
                          </dl>

                          {item.status === "rejected" &&
                            item.rejectionReason && (
                              <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                                <strong>Rejection Reason:</strong>{" "}
                                {item.rejectionReason}
                              </div>
                            )}
                        </div>

                        <div className="mt-5 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPreviewApp(item)}
                          >
                            Preview Licence
                          </Button>

                          {item.status === "pending" && (
                            <>
                              <Button
                                variant="primary"
                                size="sm"
                                isLoading={isBusy}
                                onClick={() => void handleApprove(item)}
                              >
                                Approve
                              </Button>
                              <Button
                                variant="danger"
                                size="sm"
                                disabled={isBusy}
                                onClick={() => {
                                  setRejectTarget(item);
                                  setRejectReason("");
                                  setRejectError(null);
                                }}
                              >
                                Reject
                              </Button>
                            </>
                          )}

                          {item.status === "approved" && !item.isSuspended && (
                            <Button
                              variant="danger"
                              size="sm"
                              isLoading={isBusy}
                              onClick={() => void handleSuspend(item)}
                            >
                              Suspend
                            </Button>
                          )}

                          {item.status === "approved" && item.isSuspended && (
                            <Button
                              variant="primary"
                              size="sm"
                              isLoading={isBusy}
                              onClick={() => void handleReactivate(item)}
                            >
                              {item.suspendedReason === "subscription_expired"
                                ? "Reopen (Admin Override)"
                                : "Reactivate"}
                            </Button>
                          )}

                          {item.status === "approved" && (
                            <Button
                              variant="secondary"
                              size="sm"
                              isLoading={isBusy}
                              onClick={() => void handleGrantFreeMonth(item)}
                            >
                              +1 Month Free
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {totalPages > 1 && (
                  <div className="flex items-center justify-center gap-3 pt-4">
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                    >
                      Previous
                    </Button>
                    <span className="text-xs font-medium text-slate-600">
                      Page {page} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      disabled={page >= totalPages}
                      onClick={() =>
                        setPage((p) => Math.min(totalPages, p + 1))
                      }
                    >
                      Next
                    </Button>
                  </div>
                )}
              </>
            )}
          </section>
        )}

        {/* TAB 2: Customers Table (SRS 4.10.3) */}
        {activeTab === "customers" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="w-full sm:max-w-sm">
                <Input
                  placeholder="Search customers by name, mobile, or email..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                onClick={() => void loadCustomers(customerSearch)}
              >
                Search
              </Button>
            </div>

            {customersLoading ? (
              <LoadingSpinner label="Loading customers..." />
            ) : customers.length === 0 ? (
              <EmptyState
                title="No Customers Found"
                description="No registered customer accounts match your search."
              />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="px-5 py-3.5">Customer Name</th>
                        <th className="px-5 py-3.5">Mobile</th>
                        <th className="px-5 py-3.5">Email</th>
                        <th className="px-5 py-3.5">Registered</th>
                        <th className="px-5 py-3.5">Status</th>
                        <th className="px-5 py-3.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {customers.map((c) => (
                        <tr key={c.id}>
                          <td className="px-5 py-3.5 font-semibold text-slate-900">
                            {c.name}
                          </td>
                          <td className="px-5 py-3.5 font-mono text-xs">
                            {c.mobile}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            {c.email}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">
                            {new Date(c.createdAt).toLocaleDateString()}
                          </td>
                          <td className="px-5 py-3.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                c.accountStatus === "suspended"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {c.accountStatus}
                            </span>
                          </td>
                          <td className="px-5 py-3.5 text-right">
                            <Button
                              size="sm"
                              variant={
                                c.accountStatus === "suspended"
                                  ? "primary"
                                  : "danger"
                              }
                              isLoading={busyId === c.id}
                              onClick={() => void handleToggleCustomerStatus(c)}
                            >
                              {c.accountStatus === "suspended"
                                ? "Reactivate"
                                : "Suspend"}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: Website Content Management (SRS 4.10.5) */}
        {activeTab === "content" && draftContent && (
          <form
            onSubmit={handleSaveDraft}
            className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Website Content Draft &amp; Publish
                </h2>
                <p className="text-xs text-slate-500">
                  {publishedAt
                    ? `Last published: ${new Date(publishedAt).toLocaleString()}`
                    : "Using default published content."}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPreviewContentOpen(true)}
                >
                  Preview Draft
                </Button>
                <Button type="submit" size="sm" isLoading={savingContent}>
                  Save Draft
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  isLoading={publishingContent}
                  onClick={() => void handlePublishContent()}
                >
                  Publish Live
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <Input
                label="Site Name (Navbar & Footer)"
                value={draftContent.siteName}
                onChange={(e) =>
                  setDraftContent({ ...draftContent, siteName: e.target.value })
                }
                required
              />
              <Input
                label="Site Tagline (Navbar Subtitle)"
                value={draftContent.siteTagline ?? "Trusted Pharmacy Marketplace"}
                onChange={(e) =>
                  setDraftContent({
                    ...draftContent,
                    siteTagline: e.target.value,
                  })
                }
              />
              <Input
                label="Hero Badge"
                value={draftContent.heroBadge}
                onChange={(e) =>
                  setDraftContent({
                    ...draftContent,
                    heroBadge: e.target.value,
                  })
                }
                required
              />
              <Input
                label="Hero Title"
                value={draftContent.heroTitle}
                onChange={(e) =>
                  setDraftContent({
                    ...draftContent,
                    heroTitle: e.target.value,
                  })
                }
                required
              />
              <Input
                label="About Us Title"
                value={draftContent.aboutTitle}
                onChange={(e) =>
                  setDraftContent({
                    ...draftContent,
                    aboutTitle: e.target.value,
                  })
                }
                required
              />
              <Input
                label="Contact Email"
                value={draftContent.contactEmail}
                onChange={(e) =>
                  setDraftContent({
                    ...draftContent,
                    contactEmail: e.target.value,
                  })
                }
                required
              />
              <Input
                label="Contact Phone"
                value={draftContent.contactPhone}
                onChange={(e) =>
                  setDraftContent({
                    ...draftContent,
                    contactPhone: e.target.value,
                  })
                }
                required
              />
              <Input
                label="Contact Address"
                value={draftContent.contactAddress}
                onChange={(e) =>
                  setDraftContent({
                    ...draftContent,
                    contactAddress: e.target.value,
                  })
                }
                required
              />
              <Input
                label="Footer Text"
                value={draftContent.footerText}
                onChange={(e) =>
                  setDraftContent({
                    ...draftContent,
                    footerText: e.target.value,
                  })
                }
                required
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  Hero Subtitle
                </label>
                <textarea
                  rows={3}
                  value={draftContent.heroSubtitle}
                  onChange={(e) =>
                    setDraftContent({
                      ...draftContent,
                      heroSubtitle: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-sm font-medium text-slate-700">
                  About Us Description
                </label>
                <textarea
                  rows={3}
                  value={draftContent.aboutDescription}
                  onChange={(e) =>
                    setDraftContent({
                      ...draftContent,
                      aboutDescription: e.target.value,
                    })
                  }
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Navbar & Footer Logo */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                    Navbar &amp; Footer Logo
                  </p>
                  {draftContent.logoUrl ? (
                    <button
                      type="button"
                      onClick={() =>
                        setDraftContent({ ...draftContent, logoUrl: "" })
                      }
                      className="text-xs font-semibold text-rose-600 hover:underline"
                    >
                      Remove Logo
                    </button>
                  ) : null}
                </div>

                <div className="mt-3 flex items-center gap-4">
                  {draftContent.logoUrl ? (
                    /* eslint-disable-next-line @next/next/no-img-element */
                    <img
                      src={draftContent.logoUrl}
                      alt="Site Logo Preview"
                      className="h-14 w-14 rounded-xl border border-slate-200 bg-white object-contain p-1"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded-xl bg-emerald-600 text-xl font-bold text-white">
                      {draftContent.siteName.charAt(0).toUpperCase() || "P"}
                    </div>
                  )}
                  <div className="flex-1">
                    <input
                      type="file"
                      disabled={uploadingAsset}
                      accept="image/jpeg,image/png,image/webp"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadAsset("logoUrl", f);
                      }}
                      className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-600 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-emerald-700"
                    />
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      Recommended: Square PNG/WEBP logo. Updates Navbar &amp; Footer dynamically.
                    </p>
                  </div>
                </div>
              </div>

              {/* Dynamic Hero Slider Manager */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-slate-800">
                      Hero Full-Background Slides ({(draftContent.heroSlides ?? []).length})
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Each slide covers the full hero background with its own badge, title, and subtitle.
                    </p>
                  </div>

                  <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
                    <span>Slide Speed:</span>
                    <select
                      value={draftContent.heroSlideIntervalMs ?? 4000}
                      onChange={(e) =>
                        setDraftContent({
                          ...draftContent,
                          heroSlideIntervalMs: Number(e.target.value),
                        })
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800"
                    >
                      <option value={3000}>3 seconds</option>
                      <option value={4000}>4 seconds</option>
                      <option value={5000}>5 seconds</option>
                    </select>
                  </label>
                </div>

                <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                  <input
                    type="file"
                    disabled={uploadingAsset}
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadAsset("heroSlide", f);
                    }}
                    className="block w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-900 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-white hover:file:bg-slate-800"
                  />
                </div>

                <div className="mt-2.5 flex gap-2">
                  <input
                    type="url"
                    placeholder="Or paste image URL (https://...) and click Add"
                    value={newSlideUrl}
                    onChange={(e) => setNewSlideUrl(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-800"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const trimmed = newSlideUrl.trim();
                      if (!trimmed) return;
                      const nextSlides = [
                        ...(draftContent.heroSlides ?? []),
                        {
                          imageUrl: trimmed,
                          badge: draftContent.heroBadge,
                          title: draftContent.heroTitle,
                          subtitle: draftContent.heroSubtitle,
                        },
                      ];
                      setDraftContent({
                        ...draftContent,
                        heroSlides: nextSlides,
                        heroImages: nextSlides.map((s) => s.imageUrl),
                        heroImageUrl: draftContent.heroImageUrl || trimmed,
                      });
                      setNewSlideUrl("");
                    }}
                  >
                    Add Slide
                  </Button>
                </div>

                {(draftContent.heroSlides ?? []).length > 0 ? (
                  <div className="mt-4 space-y-3">
                    {(draftContent.heroSlides ?? []).map((slide, idx) => (
                      <div
                        key={`${slide.imageUrl}-${idx}`}
                        className="rounded-xl border border-slate-200 bg-white p-3"
                      >
                        <div className="flex items-start gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={slide.imageUrl}
                            alt={`Hero Slide ${idx + 1}`}
                            className="h-20 w-28 shrink-0 rounded-lg border border-slate-200 object-cover"
                          />
                          <div className="flex-1 space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-800">
                                Slide {idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  const filtered = (
                                    draftContent.heroSlides ?? []
                                  ).filter((_, i) => i !== idx);
                                  setDraftContent({
                                    ...draftContent,
                                    heroSlides: filtered,
                                    heroImages: filtered.map((s) => s.imageUrl),
                                    heroImageUrl: filtered[0]?.imageUrl ?? "",
                                  });
                                }}
                                className="text-xs font-semibold text-rose-600 hover:underline"
                              >
                                Remove
                              </button>
                            </div>
                            <input
                              type="text"
                              placeholder="Slide Badge"
                              value={slide.badge}
                              onChange={(e) => {
                                const updated = [...(draftContent.heroSlides ?? [])];
                                updated[idx] = { ...slide, badge: e.target.value };
                                setDraftContent({ ...draftContent, heroSlides: updated });
                              }}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-800"
                            />
                            <input
                              type="text"
                              placeholder="Slide Title"
                              value={slide.title}
                              onChange={(e) => {
                                const updated = [...(draftContent.heroSlides ?? [])];
                                updated[idx] = { ...slide, title: e.target.value };
                                setDraftContent({ ...draftContent, heroSlides: updated });
                              }}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-900"
                            />
                            <textarea
                              rows={2}
                              placeholder="Slide Subtitle / Description"
                              value={slide.subtitle}
                              onChange={(e) => {
                                const updated = [...(draftContent.heroSlides ?? [])];
                                updated[idx] = { ...slide, subtitle: e.target.value };
                                setDraftContent({ ...draftContent, heroSlides: updated });
                              }}
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-700"
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-slate-500">
                    No custom hero slides uploaded yet. Default marketplace showcase slides will display until you add images.
                  </p>
                )}
              </div>
            </div>
          </form>
        )}

        {/* TAB 2: Subscriptions & Commission */}
        {activeTab === "subscriptions" && (
          <section className="space-y-6">
            {subscriptionsLoading ? (
              <LoadingSpinner label="Loading subscriptions & commission data..." />
            ) : (
              <>
                {/* Dynamic Pricing Configuration */}
                <form
                  onSubmit={(e) => void handleSaveSubscriptionPrices(e)}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-900">
                        Subscription Plan Pricing (BDT)
                      </h2>
                      <p className="text-xs text-slate-500">
                        Set the registration subscription fees for 1 Month, 6
                        Months, and 1 Year. Pharmacies will pay these amounts
                        during registration.
                      </p>
                    </div>
                    <Button type="submit" size="sm" isLoading={savingPlans}>
                      Save Plan Prices
                    </Button>
                  </div>

                  <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Input
                      label="1 Month Plan Price (৳)"
                      type="number"
                      min={0}
                      value={planPrices["1_month"]}
                      onChange={(e) =>
                        setPlanPrices((prev) => ({
                          ...prev,
                          "1_month": e.target.value,
                        }))
                      }
                      required
                    />
                    <Input
                      label="6 Months Plan Price (৳)"
                      type="number"
                      min={0}
                      value={planPrices["6_months"]}
                      onChange={(e) =>
                        setPlanPrices((prev) => ({
                          ...prev,
                          "6_months": e.target.value,
                        }))
                      }
                      required
                    />
                    <Input
                      label="1 Year Plan Price (৳)"
                      type="number"
                      min={0}
                      value={planPrices["1_year"]}
                      onChange={(e) =>
                        setPlanPrices((prev) => ({
                          ...prev,
                          "1_year": e.target.value,
                        }))
                      }
                      required
                    />
                  </div>
                </form>

                {/* Commission & Revenue Summary */}
                {subscriptionsData && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
                      <p className="text-xs font-semibold uppercase text-emerald-700">
                        Total Commission Revenue
                      </p>
                      <p className="mt-2 text-2xl font-extrabold text-emerald-900">
                        ৳{subscriptionsData.summary.totalRevenue}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        Paid Pharmacies
                      </p>
                      <p className="mt-2 text-2xl font-extrabold text-slate-900">
                        {subscriptionsData.summary.totalPaidPharmacies}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        1 Month Plan
                      </p>
                      <p className="mt-2 text-lg font-bold text-slate-900">
                        {subscriptionsData.summary.byPlan["1_month"].count}{" "}
                        stores
                      </p>
                      <p className="text-xs text-emerald-700">
                        ৳{subscriptionsData.summary.byPlan["1_month"].revenue}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        6 Months Plan
                      </p>
                      <p className="mt-2 text-lg font-bold text-slate-900">
                        {subscriptionsData.summary.byPlan["6_months"].count}{" "}
                        stores
                      </p>
                      <p className="text-xs text-emerald-700">
                        ৳{subscriptionsData.summary.byPlan["6_months"].revenue}
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <p className="text-xs font-semibold uppercase text-slate-500">
                        1 Year Plan
                      </p>
                      <p className="mt-2 text-lg font-bold text-slate-900">
                        {subscriptionsData.summary.byPlan["1_year"].count}{" "}
                        stores
                      </p>
                      <p className="text-xs text-emerald-700">
                        ৳{subscriptionsData.summary.byPlan["1_year"].revenue}
                      </p>
                    </div>
                  </div>
                )}

                {/* Pharmacy Subscription Payments Table */}
                <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                  <div className="border-b border-slate-100 px-6 py-4">
                    <h3 className="text-base font-bold text-slate-900">
                      Pharmacy Subscription Payments
                    </h3>
                    <p className="text-xs text-slate-500">
                      All pharmacy registration subscription plans, payment
                      methods, and approval status.
                    </p>
                  </div>

                  {!subscriptionsData ||
                  subscriptionsData.records.length === 0 ? (
                    <div className="p-8 text-center text-sm text-slate-500">
                      No pharmacy subscription payments recorded yet.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                          <tr>
                            <th className="px-5 py-3.5">Pharmacy</th>
                            <th className="px-5 py-3.5">Plan</th>
                            <th className="px-5 py-3.5">Amount</th>
                            <th className="px-5 py-3.5">Payment Method</th>
                            <th className="px-5 py-3.5">Transaction ID</th>
                            <th className="px-5 py-3.5">Payment</th>
                            <th className="px-5 py-3.5">Approval</th>
                            <th className="px-5 py-3.5">Date</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {subscriptionsData.records.map((rec, idx) => (
                            <tr
                              key={
                                rec.id ||
                                `${rec.applicationId}-${rec.transactionId ?? rec.paidAt}-${idx}`
                              }
                            >
                              <td className="px-5 py-3.5">
                                <p className="font-semibold text-slate-900">
                                  {rec.pharmacyName}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {rec.ownerName} &bull; {rec.email}
                                </p>
                              </td>
                              <td className="px-5 py-3.5 font-semibold text-slate-800">
                                {rec.planLabel}
                              </td>
                              <td className="px-5 py-3.5 font-bold text-emerald-700">
                                {rec.paymentStatus === "refunded" ? (
                                  <span className="text-rose-600 line-through">
                                    ৳{rec.amount}
                                  </span>
                                ) : (
                                  `৳${rec.amount}`
                                )}
                              </td>
                              <td className="px-5 py-3.5 text-xs text-slate-700">
                                <span className="uppercase font-semibold">
                                  {rec.paymentChannel || "SSLCommerz"}
                                </span>
                                {rec.paymentAccount && (
                                  <span className="block font-mono text-[11px] text-slate-500">
                                    {rec.paymentAccount}
                                  </span>
                                )}
                              </td>
                              <td className="px-5 py-3.5 font-mono text-xs text-slate-700">
                                {rec.transactionId || "—"}
                              </td>
                              <td className="px-5 py-3.5">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                                    rec.paymentStatus === "refunded"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-emerald-100 text-emerald-800"
                                  }`}
                                >
                                  {rec.paymentStatus === "refunded"
                                    ? "Refunded / Deducted"
                                    : rec.paymentStatus}
                                </span>
                              </td>
                              <td className="px-5 py-3.5">
                                <span
                                  className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold uppercase ${
                                    rec.applicationStatus === "approved"
                                      ? "bg-emerald-100 text-emerald-800"
                                      : rec.applicationStatus === "rejected"
                                      ? "bg-rose-100 text-rose-800"
                                      : "bg-amber-100 text-amber-800"
                                  }`}
                                >
                                  {rec.applicationStatus}
                                </span>
                              </td>
                              <td className="px-5 py-3.5 text-xs text-slate-500">
                                {new Date(rec.paidAt).toLocaleString()}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB 4: Activity Logs */}
        {activeTab === "logs" && (
          <section>
            {logsLoading ? (
              <LoadingSpinner label="Loading activity logs..." />
            ) : logs.length === 0 ? (
              <EmptyState
                title="No Activity Logs Yet"
                description="Administrative actions will appear here."
              />
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600">
                      <tr>
                        <th className="px-5 py-3.5">Action</th>
                        <th className="px-5 py-3.5">Details</th>
                        <th className="px-5 py-3.5">Admin</th>
                        <th className="px-5 py-3.5">Date &amp; Time</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {logs.map((log) => (
                        <tr key={log.id}>
                          <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-800">
                            {log.actionType}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-700">
                            {log.details}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-600">
                            {log.adminName}
                          </td>
                          <td className="px-5 py-3.5 text-xs text-slate-500">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 5: Account Security */}
        {activeTab === "security" && (
          <section className="max-w-4xl">
            <ChangePasswordCard />
          </section>
        )}
      </main>

      {/* Licence Preview Modal */}
      {previewApp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Licence Document &mdash; {previewApp.pharmacyName}
                </h3>
                <p className="text-xs text-slate-500">
                  Licence No: {previewApp.licenceNumber}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewApp(null)}
                className="rounded-lg px-2.5 py-1 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-4">
              {previewApp.licenceMimeType === "application/pdf" ? (
                <iframe
                  src={previewApp.licenceUrl}
                  title="Pharmacy Licence PDF"
                  className="h-[60vh] w-full rounded-lg border border-slate-200 bg-white"
                />
              ) : (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewApp.licenceUrl}
                  alt="Pharmacy Licence"
                  className="mx-auto max-h-[65vh] rounded-lg object-contain"
                />
              )}
            </div>

            <div className="flex items-center justify-end gap-3 border-t border-slate-200 px-6 py-3.5">
              <a
                href={previewApp.licenceUrl}
                target="_blank"
                rel="noreferrer"
                download
              >
                <Button variant="primary" size="sm">
                  Open / Download Licence
                </Button>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <form
            onSubmit={handleRejectSubmit}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <h3 className="text-lg font-bold text-slate-900">
              Reject Pharmacy Application
            </h3>
            <p className="mt-1 text-xs text-slate-600">
              Provide a mandatory reason for rejecting{" "}
              <strong>{rejectTarget.pharmacyName}</strong>.
            </p>

            <textarea
              rows={4}
              placeholder="e.g. Uploaded drug licence document is blurry or expired."
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              className="mt-4 w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-200"
              required
            />

            {rejectError && (
              <p className="mt-2 text-xs font-medium text-rose-600">
                {rejectError}
              </p>
            )}

            <div className="mt-5 flex justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRejectTarget(null)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="danger"
                size="sm"
                isLoading={busyId === rejectTarget.id}
              >
                Confirm Reject
              </Button>
            </div>
          </form>
        </div>
      )}

      {/* Content Draft Preview Modal */}
      {previewContentOpen && draftContent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900">
                Draft Content Preview (Not Published Yet)
              </h3>
              <button
                type="button"
                onClick={() => setPreviewContentOpen(false)}
                className="text-sm font-semibold text-slate-500"
              >
                Close
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <span className="inline-block rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-800">
                {draftContent.heroBadge}
              </span>
              <h4 className="text-2xl font-bold text-slate-900">
                {draftContent.heroTitle}
              </h4>
              <p className="text-sm text-slate-600">
                {draftContent.heroSubtitle}
              </p>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="text-sm font-bold text-slate-900">
                  {draftContent.aboutTitle}
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {draftContent.aboutDescription}
                </p>
              </div>
              <p className="text-xs text-slate-500">
                Contact: {draftContent.contactEmail} |{" "}
                {draftContent.contactPhone} | {draftContent.contactAddress}
              </p>
            </div>
          </div>
        </div>
      )}

      <footer className="mt-auto w-full border-t border-slate-800 bg-slate-900 text-slate-300">
        <div className="mx-auto flex w-full max-w-[1440px] flex-col items-center justify-between gap-3 px-4 py-6 text-xs sm:flex-row sm:px-6 lg:px-10">
          <p className="text-slate-400">
            &copy; {new Date().getFullYear()} PharmaLink Super Admin Portal. All
            rights reserved.
          </p>
          <div className="flex items-center gap-5 text-slate-400">
            <Link href="/admin" className="hover:text-emerald-400">
              Admin Dashboard
            </Link>
            <Link href="/" className="hover:text-emerald-400">
              Storefront
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
