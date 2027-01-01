/**
 * Shared UI feedback primitives for async states:
 * LoadingSpinner, SkeletonCard, ErrorBanner (with optional retry), and EmptyState.
 */
import React from "react";

/**
 * React UI component: loading spinner. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function LoadingSpinner({
  label = "Loading...",
}: {
  label?: string;
}) {
  return (
    <div className="flex items-center justify-center gap-3 py-6 text-sm text-slate-600">
      <span
        className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-600 border-t-transparent"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}

/**
 * React UI component: skeleton card. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-2xl border border-white/70 bg-white/70 p-5 backdrop-blur-md">
      <div className="h-4 w-1/3 rounded bg-slate-200/80" />
      <div className="mt-3 h-3 w-2/3 rounded bg-slate-200/80" />
      <div className="mt-2 h-3 w-1/2 rounded bg-slate-200/80" />
    </div>
  );
}

/**
 * React UI component: error banner. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function ErrorBanner({
  title = "Something went wrong",
  message,
  onRetry,
}: {
  title?: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-900 sm:flex-row sm:items-center sm:justify-between"
    >
      <div>
        <p className="text-sm font-semibold">{title}</p>
        <p className="mt-0.5 text-sm text-rose-700">{message}</p>
      </div>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="self-start rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:self-auto"
        >
          Retry
        </button>
      )}
    </div>
  );
}

/**
 * React UI component: empty state. Used in: page.tsx, page.tsx, page.tsx, page.tsx.
 */
export function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300/80 bg-white/65 px-6 py-10 text-center backdrop-blur-md">
      <h3 className="text-base font-semibold text-slate-800">{title}</h3>
      <p className="mt-1 text-sm text-slate-600">{description}</p>
    </div>
  );
}
