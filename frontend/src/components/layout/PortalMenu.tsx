"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { getCurrentUser, type AuthUser } from "@/lib/authApi";

type ModalMode = "login" | "register" | null;

/**
 * React UI component: portal menu. Used in: page.tsx, BaseLayout.tsx.
 */
export function PortalMenu() {
  const router = useRouter();
  const [modalMode, setModalMode] = useState<ModalMode>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoaded, setAuthLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((res) => {
        if (active) {
          setUser(res.data.user);
        }
      })
      .catch(() => {
        if (active) {
          setUser(null);
        }
      })
      .finally(() => {
        if (active) {
          setAuthLoaded(true);
        }
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!modalMode) return;

    function handleEscape(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setModalMode(null);
      }
    }

    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("keydown", handleEscape);
    };
  }, [modalMode]);

  useEffect(() => {
    function handleAdminShortcut(event: KeyboardEvent) {
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === "a") {
        event.preventDefault();
        router.push("/admin/login");
      }
    }
    window.addEventListener("keydown", handleAdminShortcut);
    return () => window.removeEventListener("keydown", handleAdminShortcut);
  }, [router]);

  function navigateTo(href: string) {
    setModalMode(null);
    router.push(href);
  }

  if (authLoaded && user?.role === "super_admin") {
    return (
      <Link
        href="/admin"
        className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
      >
        Admin Console
      </Link>
    );
  }

  if (authLoaded && user?.role === "pharmacy_owner") {
    return (
      <Link
        href="/pharmacy/dashboard"
        className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
      >
        Pharmacy Dashboard
      </Link>
    );
  }

  if (authLoaded && user?.role === "customer") {
    return (
      <div className="flex items-center gap-2">
        <Link
          href="/orders"
          className="hidden rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 lg:inline-flex"
        >
          My Orders
        </Link>
        <Link
          href="/account"
          className="rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
        >
          My Account
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setModalMode("login")}
          className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          Sign In
        </button>
        <button
          type="button"
          onClick={() => setModalMode("register")}
          className="rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
        >
          Register
        </button>
      </div>

      {modalMode && typeof document !== "undefined"
        ? createPortal(
            <div
              className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
              role="dialog"
              aria-modal="true"
              aria-labelledby="auth-role-modal-title"
              onClick={(e) => {
                if (e.target === e.currentTarget) {
                  setModalMode(null);
                }
              }}
            >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2
                  id="auth-role-modal-title"
                  className="text-xl font-bold text-slate-900"
                >
                  {modalMode === "login"
                    ? "Sign In to PharmaLink"
                    : "Create an Account"}
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  {modalMode === "login"
                    ? "Select your account type to continue."
                    : "Choose how you would like to join PharmaLink."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMode(null)}
                aria-label="Close modal"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
              >
                <svg
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>

            <div className="mt-6 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              {/* Customer Card */}
              <button
                type="button"
                onClick={() =>
                  navigateTo(
                    modalMode === "login"
                      ? "/login?role=customer"
                      : "/register?role=customer"
                  )
                }
                className="group flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-left transition-all hover:border-emerald-500 hover:bg-emerald-50/50 hover:shadow-sm"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700 transition-colors group-hover:bg-emerald-600 group-hover:text-white">
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
                    />
                  </svg>
                </span>
                <span className="mt-3 text-sm font-bold text-slate-900">
                  Customer
                </span>
                <span className="mt-1 text-xs leading-relaxed text-slate-600">
                  {modalMode === "login"
                    ? "Order medicines from local pharmacies and track deliveries."
                    : "Create a personal account to order medicines and upload prescriptions."}
                </span>
                <span className="mt-3 text-xs font-semibold text-emerald-700 group-hover:underline">
                  {modalMode === "login"
                    ? "Sign in as Customer →"
                    : "Register as Customer →"}
                </span>
              </button>

              {/* Pharmacist / Pharmacy Partner Card */}
              <button
                type="button"
                onClick={() =>
                  navigateTo(
                    modalMode === "login"
                      ? "/pharmacy/login"
                      : "/pharmacy/register"
                  )
                }
                className="group flex flex-col items-start rounded-xl border border-slate-200 bg-slate-50/60 p-4 text-left transition-all hover:border-sky-500 hover:bg-sky-50/50 hover:shadow-sm"
              >
                <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-sky-100 text-sky-700 transition-colors group-hover:bg-sky-600 group-hover:text-white">
                  <svg
                    className="h-5 w-5"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={2}
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d="M13.5 21v-7.5a.75.75 0 01.75-.75h3a.75.75 0 01.75.75V21m-4.5 0H2.36m11.14 0H18m0 0h3.64m-1.39 0V9.349m-16.5 11.65V9.35m0 0a3.001 3.001 0 003.75-.615A2.993 2.993 0 009.75 9.75c.896 0 1.7-.393 2.25-1.016a2.993 2.993 0 002.25 1.016c.896 0 1.7-.393 2.25-1.016a3.001 3.001 0 003.75.614m-16.5 0a3.004 3.004 0 01-.621-4.72L4.318 3.44A1.5 1.5 0 015.378 3h13.243a1.5 1.5 0 011.06.44l1.19 1.189a3 3 0 01-.621 4.72m-13.5 8.65h3.75a.75.75 0 00.75-.75V13.5a.75.75 0 00-.75-.75H6.75a.75.75 0 00-.75.75v3.75c0 .415.336.75.75.75z"
                    />
                  </svg>
                </span>
                <span className="mt-3 text-sm font-bold text-slate-900">
                  Pharmacist / Pharmacy
                </span>
                <span className="mt-1 text-xs leading-relaxed text-slate-600">
                  {modalMode === "login"
                    ? "Manage your pharmacy storefront, inventory, and live orders."
                    : "Apply to register your licensed pharmacy on PharmaLink."}
                </span>
                <span className="mt-3 text-xs font-semibold text-sky-700 group-hover:underline">
                  {modalMode === "login"
                    ? "Sign in as Pharmacist →"
                    : "Register Pharmacy →"}
                </span>
              </button>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
              {modalMode === "login" ? (
                <>
                  <span>
                    Don&apos;t have an account?{" "}
                    <button
                      type="button"
                      onClick={() => setModalMode("register")}
                      className="font-semibold text-emerald-700 hover:underline"
                    >
                      Register here
                    </button>
                  </span>
                  <Link
                    href="/pharmacy/status"
                    onClick={() => setModalMode(null)}
                    className="font-medium text-slate-600 hover:text-slate-900 hover:underline"
                  >
                    Check Pharmacy Status
                  </Link>
                </>
              ) : (
                <span>
                  Already have an account?{" "}
                  <button
                    type="button"
                    onClick={() => setModalMode("login")}
                    className="font-semibold text-emerald-700 hover:underline"
                  >
                    Sign in
                  </button>
                </span>
              )}
            </div>
          </div>
        </div>,
            document.body
          )
        : null}
    </>
  );
}
