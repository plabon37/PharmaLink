/**
 * Diagnostic card component that polls `/health` on mount and allows manual
 * refreshes to display live backend API and MongoDB connection status.
 */
"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiRequest, ApiClientError } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { ErrorBanner, SkeletonCard } from "@/components/ui/Feedback";

interface HealthData {
  service: string;
  status: string;
  environment: string;
  database: string;
  uptimeSeconds: number;
  timestamp: string;
}

/**
 * React UI component: health status card.
 */
export function HealthStatusCard() {
  const [health, setHealth] = useState<HealthData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch health payload from the backend API
  const fetchHealth = useCallback(async (): Promise<HealthData> => {
    const response = await apiRequest<HealthData>("/health");
    return response.data;
  }, []);

  // Triggered by the Refresh button or ErrorBanner retry action
  const handleRefresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchHealth();
      setHealth(data);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError(
          "Unable to reach the backend API. Make sure the backend server is running."
        );
      }
      setHealth(null);
    } finally {
      setLoading(false);
    }
  }, [fetchHealth]);

  // Initial health check on mount with unmount guard to avoid stale state updates
  useEffect(() => {
    let active = true;

    fetchHealth()
      .then((data) => {
        if (!active) return;
        setHealth(data);
        setError(null);
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiClientError) {
          setError(err.message);
        } else {
          setError(
            "Unable to reach the backend API. Make sure the backend server is running."
          );
        }
        setHealth(null);
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [fetchHealth]);

  // Loading, error, and empty guard states
  if (loading) {
    return <SkeletonCard />;
  }

  if (error) {
    return (
      <ErrorBanner
        title="Backend API Connection Failed"
        message={error}
        onRetry={() => void handleRefresh()}
      />
    );
  }

  if (!health) {
    return null;
  }

  const dbConnected = health.database === "connected";

  return (
    <div className="w-full rounded-2xl border border-slate-200/90 bg-white p-6 shadow-md shadow-slate-200/50">
      {/* Header with service name and manual refresh button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <span className="h-3 w-3 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
          </span>
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              {health.service}
            </h2>
            <p className="text-xs text-slate-500">
              Live backend &amp; MongoDB telemetry
            </p>
          </div>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleRefresh()}
        >
          Refresh
        </Button>
      </div>

      <dl className="mt-5 grid grid-cols-1 gap-3 border-t border-slate-100 pt-5 sm:grid-cols-3">
        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            API Status
          </dt>
          <dd className="mt-1.5 flex items-center gap-2 text-sm font-bold text-emerald-700">
            <span className="inline-block h-2 w-2 rounded-full bg-emerald-500" />
            {health.status.toUpperCase()} ({health.environment})
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Database
          </dt>
          <dd
            className={`mt-1.5 flex items-center gap-2 text-sm font-bold ${
              dbConnected ? "text-emerald-700" : "text-amber-600"
            }`}
          >
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                dbConnected ? "bg-emerald-500" : "bg-amber-500"
              }`}
            />
            {health.database}
          </dd>
        </div>

        <div className="rounded-xl bg-slate-50 p-3.5">
          <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Last Checked
          </dt>
          <dd className="mt-1.5 font-mono text-xs font-medium text-slate-700">
            {new Date(health.timestamp).toLocaleTimeString()}
          </dd>
        </div>
      </dl>
    </div>
  );
}
