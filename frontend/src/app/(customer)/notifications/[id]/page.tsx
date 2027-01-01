"use client";

// Notification detail page: displays a single notification and links to its related portal section
import React, { useEffect, useState } from "react";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { BaseLayout } from "@/components/layout/BaseLayout";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, LoadingSpinner } from "@/components/ui/Feedback";
import { NotificationItem, listMyNotifications } from "@/lib/notificationApi";

// Map notification types and originating portal path to the appropriate destination route
function resolveRelatedHref(item: NotificationItem, fromPath: string): string {
  switch (item.type) {
    case "new_order":
      return "/pharmacy/orders?status=pending";
    case "low_stock":
    case "medicine_expiry":
      return "/pharmacy/alerts";
    case "subscription_expiring":
    case "subscription_expired":
      return "/pharmacy/dashboard";
    case "new_pharmacy_application":
      return "/admin?tab=pharmacies&status=pending";
    case "order_confirmed":
      return fromPath.startsWith("/pharmacy")
        ? "/pharmacy/orders?status=confirmed"
        : "/orders";
    case "order_delivered":
      return fromPath.startsWith("/pharmacy")
        ? "/pharmacy/orders?status=delivered"
        : "/orders";
    case "order_cancelled":
      return fromPath.startsWith("/pharmacy")
        ? "/pharmacy/orders?status=cancelled"
        : "/orders";
    default:
      if (fromPath.startsWith("/pharmacy")) return "/pharmacy/dashboard";
      if (fromPath.startsWith("/admin")) return "/admin";
      return "/orders";
  }
}

/**
 * Next.js page component: notification detail page.
 */
export default function NotificationDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const searchParams = useSearchParams();
  const notificationId = params?.id || "";
  const fromPath = searchParams.get("from") || "";

  const [item, setItem] = useState<NotificationItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load notification from sessionStorage cache first, falling back to API fetch
  useEffect(() => {
    let active = true;

    try {
      const cached = sessionStorage.getItem(
        `pharmalink_notification_${notificationId}`
      );
      if (cached) {
        setItem(JSON.parse(cached) as NotificationItem);
        setLoading(false);
        return;
      }
    } catch {
      // ignore storage errors
    }

    listMyNotifications()
      .then((res) => {
        if (!active) return;
        const found = res.data.items.find((n) => n.id === notificationId);
        if (!found) {
          setError("Notification not found.");
        } else {
          setItem(found);
        }
      })
      .catch((err) => {
        if (!active) return;
        // Redirect unauthenticated users to sign-in
        if (
          err &&
          typeof err === "object" &&
          "status" in err &&
          ((err as { status: number }).status === 401 ||
            (err as { status: number }).status === 403)
        ) {
          router.replace("/login");
          return;
        }
        setError("Unable to load notification details.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [notificationId]);

  // Return to originating page if provided, otherwise navigate back in history
  const handleClose = () => {
    if (fromPath) {
      router.push(fromPath);
      return;
    }
    router.back();
  };

  if (loading) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-2xl px-4 py-14">
          <LoadingSpinner label="Loading notification..." />
        </div>
      </BaseLayout>
    );
  }

  if (error || !item) {
    return (
      <BaseLayout>
        <div className="mx-auto w-full max-w-2xl space-y-4 px-4 py-14">
          <ErrorBanner
            title="Notification Unavailable"
            message={error || "This notification could not be found."}
          />
          <Button variant="outline" onClick={handleClose}>
            Close
          </Button>
        </div>
      </BaseLayout>
    );
  }

  const relatedHref = resolveRelatedHref(item, fromPath);

  return (
    <BaseLayout>
      {/* Notification detail card */}
      <div className="mx-auto w-full max-w-2xl px-4 py-10 sm:py-14">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-4">
            <div>
              <span className="inline-flex rounded-full bg-emerald-100 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                {item.type.replace(/_/g, " ")}
              </span>
              <h1 className="mt-2 text-xl font-extrabold text-slate-900 sm:text-2xl">
                {item.title}
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                {new Date(item.createdAt).toLocaleString()}
              </p>
            </div>

            <button
              type="button"
              onClick={handleClose}
              aria-label="Close notification"
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              ✕ Close
            </button>
          </div>

          {/* Notification body */}
          <div className="mt-5 rounded-xl bg-slate-50 p-5">
            <p className="text-sm leading-relaxed text-slate-800">
              {item.message}
            </p>
          </div>

          {/* Navigation actions */}
          <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-slate-100 pt-4">
            <Button variant="outline" size="md" onClick={handleClose}>
              Close
            </Button>
            <Button size="md" onClick={() => router.push(relatedHref)}>
              Open Related Section →
            </Button>
          </div>
        </div>
      </div>
    </BaseLayout>
  );
}
