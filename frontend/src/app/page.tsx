"use client";

// Public customer home page: loads dynamic storefront content, lets customers discover
// approved pharmacies within 5 km via GPS/manual search/map pin, and showcases marketplace info.
import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { Button } from "@/components/ui/Button";
import { HeroSlider } from "@/components/home/HeroSlider";
import { CartNavLink } from "@/components/layout/CartNavLink";
import { PortalMenu } from "@/components/layout/PortalMenu";
import { NotificationBell } from "@/components/notifications/NotificationBell";
import { EmptyState, ErrorBanner, SkeletonCard } from "@/components/ui/Feedback";
import { Input } from "@/components/ui/Input";
import { ApiClientError } from "@/lib/api";
import { getCurrentUser } from "@/lib/authApi";
import {
  NearbyPharmacyCard,
  NominatimPlace,
  PublicWebsiteContent,
  getNearbyPharmacies,
  getPublicWebsiteContent,
  searchManualLocations,
} from "@/lib/discoveryApi";

// Dynamically load Leaflet map picker client-side only to avoid SSR window references
const MapPinPicker = dynamic(
  () =>
    import("@/components/pharmacy/MapPinPicker").then(
      (mod) => mod.MapPinPicker
    ),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-80 w-full items-center justify-center rounded-xl border border-slate-200 bg-slate-100 text-sm text-slate-500">
        Loading OpenStreetMap...
      </div>
    ),
  }
);

// Fallback storefront copy used before/if public content API responds
const DEFAULT_CONTENT: PublicWebsiteContent = {
  siteName: "PharmaLink",
  logoUrl: "",
  heroBadge: "5 km Verified Local Pharmacy Network",
  heroTitle: "Trusted Local Pharmacies, Delivered Within 5 km.",
  heroSubtitle:
    "Discover approved pharmacies near your location, browse live medicine catalogues, upload prescriptions when required, and track orders effortlessly.",
  heroImageUrl: "",
  aboutTitle: "About PharmaLink",
  aboutDescription:
    "PharmaLink connects patients directly with licensed, Super Admin-verified neighborhood pharmacies within a 5 km radius. Each pharmacy manages its own live inventory, transparent distance-based delivery charges, and direct fulfillment.",
  contactEmail: "support@pharmalink.local",
  contactPhone: "+880 1700-000000",
  contactAddress: "Dhaka, Bangladesh",
  footerText:
    "Multi-pharmacy medicine ordering marketplace connecting customers with approved local pharmacies within 5 km.",
};

// Static 3-step onboarding/ordering overview cards
const HOW_IT_WORKS_STEPS = [
  {
    step: "01",
    title: "Select Your Location",
    description:
      "Use your browser GPS or enter your area manually to find Super Admin-approved pharmacies within 5 km.",
  },
  {
    step: "02",
    title: "Browse Store & Upload Prescription",
    description:
      "Open a pharmacy store, search medicines, add items to your cart, and upload a prescription if required.",
  },
  {
    step: "03",
    title: "Checkout & Track Delivery",
    description:
      "Pay online via SSLCommerz (bKash, Nagad, or Card) and follow your order from Pending to Delivered.",
  },
];

/**
 * Next.js page component: customer home page.
 */
export default function CustomerHomePage() {
  const [content, setContent] = useState<PublicWebsiteContent>(DEFAULT_CONTENT);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Location & Nearby Discovery (FR-003: do NOT request permission on initial load)
  const [selectedCoords, setSelectedCoords] = useState<{
    lat: number;
    lng: number;
    label: string;
  } | null>(null);
  const [manualQuery, setManualQuery] = useState("");
  const [manualResults, setManualResults] = useState<NominatimPlace[]>([]);
  const [searchingArea, setSearchingArea] = useState(false);
  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapLat, setMapLat] = useState(23.8103);
  const [mapLng, setMapLng] = useState(90.4125);

  const [pharmacies, setPharmacies] = useState<NearbyPharmacyCard[]>([]);
  const [hasSearched, setHasSearched] = useState(false);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const customerUserIdRef = useRef<string | null>(null);

  // Persist selected coordinates to localStorage and query pharmacies within 5 km
  const fetchNearby = useCallback(
    async (
      lat: number,
      lng: number,
      label: string,
      userIdOverride?: string | null
    ) => {
      setLoadingNearby(true);
      setLocationError(null);
      setHasSearched(true);
      setSelectedCoords({ lat, lng, label });
      const activeUserId =
        userIdOverride !== undefined
          ? userIdOverride
          : customerUserIdRef.current;
      try {
        localStorage.setItem(
          "pharmalink_customer_location",
          JSON.stringify({
            ...(activeUserId ? { userId: activeUserId } : {}),
            lat,
            lng,
            label,
          })
        );
      } catch {
        // Ignore storage errors
      }

      try {
        const res = await getNearbyPharmacies(lat, lng);
        setPharmacies(res.data.pharmacies);
      } catch (err) {
        setPharmacies([]);
        setLocationError(
          err instanceof ApiClientError
            ? err.message
            : "Failed to load nearby pharmacies."
        );
      } finally {
        setLoadingNearby(false);
      }
    },
    []
  );

  // On mount, fetch CMS storefront content and restore saved location only for signed-in customers
  useEffect(() => {
    let active = true;
    getPublicWebsiteContent()
      .then((res) => {
        if (active && res.data.content) {
          setContent(res.data.content);
        }
      })
      .catch(() => {
        // Fallback to default content silently
      });

    getCurrentUser()
      .then((res) => {
        if (!active) return;
        const user = res.data.user;
        if (user.role !== "customer") return;
        customerUserIdRef.current = user.id;

        try {
          const raw = localStorage.getItem("pharmalink_customer_location");
          if (!raw) return;
          const saved = JSON.parse(raw) as {
            userId?: string;
            lat?: number;
            lng?: number;
            label?: string;
          };
          // Discard cached location if it belongs to a different user
          if (saved.userId && saved.userId !== user.id) {
            localStorage.removeItem("pharmalink_customer_location");
            return;
          }
          if (
            typeof saved.lat === "number" &&
            typeof saved.lng === "number"
          ) {
            setMapLat(saved.lat);
            setMapLng(saved.lng);
            void fetchNearby(
              saved.lat,
              saved.lng,
              saved.label || "Saved Location",
              user.id
            );
          }
        } catch {
          // Ignore malformed localStorage
        }
      })
      .catch(() => {
        // Not logged in; do not auto-request or auto-load location
      });

    return () => {
      active = false;
    };
  }, [fetchNearby]);

  // Request browser geolocation on explicit user click and search nearby pharmacies
  const handleUseBrowserLocation = () => {
    if (!navigator.geolocation) {
      setLocationError(
        "Geolocation is not supported by your browser. Please enter your area manually."
      );
      return;
    }

    setLocationError(null);
    setLoadingNearby(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        setMapLat(lat);
        setMapLng(lng);
        void fetchNearby(lat, lng, "Your Current Location");
      },
      () => {
        setLoadingNearby(false);
        setLocationError(
          "Location permission was denied or timed out. Please search your area manually or pick a point on the map."
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 }
    );
  };

  // Geocode manually typed area query via Nominatim search
  const handleManualSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQuery.trim()) return;
    setSearchingArea(true);
    setLocationError(null);
    try {
      const results = await searchManualLocations(manualQuery);
      setManualResults(results);
      if (results.length === 0) {
        setLocationError(
          "No matching area found. Try a broader area name or use the map pin."
        );
      }
    } catch {
      setLocationError("Area search failed. Please try picking on the map.");
    } finally {
      setSearchingArea(false);
    }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-transparent text-slate-900">
      {/* 1. Header */}
      <header className="sticky top-0 z-40 w-full border-b border-white/60 bg-white/75 shadow-xs backdrop-blur-xl">
        <div className="mx-auto flex w-full max-w-[1440px] items-center justify-between gap-2 px-3 py-3 sm:px-6 sm:py-3.5 lg:px-10">
          <Link href="/" className="flex min-w-0 items-center gap-2 sm:gap-3">
            {content.logoUrl ? (
              /* eslint-disable-next-line @next/next/no-img-element */
              <img
                src={content.logoUrl}
                alt={content.siteName}
                className="h-10 w-10 rounded-xl object-cover"
              />
            ) : (
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-lg font-bold text-white shadow-sm">
                P
              </span>
            )}
            <div>
              <span className="block text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                {content.siteName}
              </span>
              <span className="hidden text-xs font-medium text-emerald-700 sm:block">
                {content.siteTagline || "Trusted Pharmacy Marketplace"}
              </span>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex">
            <a href="#location" className="hover:text-emerald-700">
              Nearby Pharmacies
            </a>
            <a href="#how-it-works" className="hover:text-emerald-700">
              How It Works
            </a>
            <a href="#about-us" className="hover:text-emerald-700">
              About Us
            </a>
            <a href="#contact" className="hover:text-emerald-700">
              Contact
            </a>
          </nav>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <NotificationBell />
            <CartNavLink />
            <PortalMenu />

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label="Toggle menu"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 md:hidden"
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
                  d={
                    mobileMenuOpen
                      ? "M6 18L18 6M6 6l12 12"
                      : "M4 6h16M4 12h16M4 18h16"
                  }
                />
              </svg>
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-1.5 text-sm font-medium text-slate-700">
              <a
                href="#location"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                Nearby Pharmacies
              </a>
              <a
                href="#how-it-works"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                How It Works
              </a>
              <a
                href="#about-us"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                About Us
              </a>
              <a
                href="#contact"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg px-3 py-2 hover:bg-slate-100"
              >
                Contact
              </a>

              <div className="mt-2 border-t border-slate-100 pt-3">
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-center text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileMenuOpen(false)}
                    className="rounded-lg bg-emerald-600 px-3 py-2 text-center text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Register
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex w-full flex-1 flex-col">
        {/* 2. Hero Section */}
        <HeroSlider
          slides={content.heroSlides}
          images={content.heroImages}
          fallbackImage={content.heroImageUrl}
          defaultBadge={content.heroBadge}
          defaultTitle={content.heroTitle}
          defaultSubtitle={content.heroSubtitle}
          intervalMs={content.heroSlideIntervalMs}
          siteName={content.siteName}
        />

        {/* 3. Location Section */}
        <section
          id="location"
          className="mx-auto w-full max-w-[1440px] px-4 pt-12 sm:px-6 lg:px-10"
        >
          <div className="overflow-hidden rounded-3xl border border-white/80 bg-white/75 shadow-md backdrop-blur-xl">
            <div className="border-b border-emerald-100/70 bg-gradient-to-r from-emerald-50/90 via-white/70 to-teal-50/90 px-6 py-6 sm:px-8">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                <div className="flex items-start gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-600 text-white shadow-sm">
                    <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                        Location Discovery
                      </span>
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800">
                        5 km Service Radius
                      </span>
                    </div>
                    <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                      Set Your Delivery Location
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-600 sm:text-sm">
                      Use GPS, search your area, or pin on the map to discover verified pharmacies near you.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  <Button
                    size="md"
                    isLoading={loadingNearby}
                    onClick={handleUseBrowserLocation}
                  >
                    Use My Current Location
                  </Button>
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => setShowMapPicker((prev) => !prev)}
                  >
                    {showMapPicker ? "Hide Map Pin" : "Pick on Map"}
                  </Button>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-8">
            {/* Manual area search */}
            <form
              onSubmit={handleManualSearch}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <div className="flex-1">
                <Input
                  placeholder="Enter your area manually (e.g. Uttara Sector 11, Kamarpara, Dhaka)"
                  value={manualQuery}
                  onChange={(e) => setManualQuery(e.target.value)}
                />
              </div>
              <Button
                type="submit"
                variant="secondary"
                isLoading={searchingArea}
              >
                Search Area
              </Button>
            </form>

            {manualResults.length > 0 && (
              <div className="mt-3 divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white/90 shadow-xs">
                {manualResults.map((place) => (
                  <button
                    key={place.place_id}
                    type="button"
                    onClick={() => {
                      const lat = Number(place.lat);
                      const lng = Number(place.lon);
                      setMapLat(lat);
                      setMapLng(lng);
                      setManualResults([]);
                      void fetchNearby(lat, lng, place.display_name);
                    }}
                    className="block w-full px-4 py-2.5 text-left text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
                  >
                    {place.display_name}
                  </button>
                ))}
              </div>
            )}

            {showMapPicker && (
              <div className="mt-5 space-y-3 rounded-2xl border border-slate-200/80 bg-white/80 p-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                  <p className="font-medium">
                    Click or drag the green pin to set your location. Blue pins show nearby pharmacy stores.
                  </p>
                  <div className="flex items-center gap-3 text-[11px] font-semibold">
                    <span className="inline-flex items-center gap-1.5 text-emerald-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                      Your Pin
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-sky-700">
                      <span className="h-2.5 w-2.5 rounded-full bg-sky-600" />
                      Pharmacy Store
                    </span>
                  </div>
                </div>
                <MapPinPicker
                  latitude={mapLat}
                  longitude={mapLng}
                  storeMarkers={pharmacies
                    .filter(
                      (p): p is NearbyPharmacyCard & { latitude: number; longitude: number } =>
                        typeof p.latitude === "number" && typeof p.longitude === "number"
                    )
                    .map((p) => ({
                      id: p.id,
                      name: p.name,
                      latitude: p.latitude,
                      longitude: p.longitude,
                      distanceKm: p.distanceKm,
                    }))}
                  onChange={(lat, lng) => {
                    setMapLat(lat);
                    setMapLng(lng);
                  }}
                />
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-slate-600">
                    Lat: {mapLat}, Lng: {mapLng}
                  </span>
                  <Button
                    size="sm"
                    onClick={() =>
                      void fetchNearby(mapLat, mapLng, "Pinned Map Location")
                    }
                  >
                    Find Pharmacies Here
                  </Button>
                </div>
              </div>
            )}

            {selectedCoords && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
                Showing approved pharmacies within 5 km of:{" "}
                <strong>{selectedCoords.label}</strong>
              </div>
            )}
            {locationError && (
              <div className="mt-4">
                <ErrorBanner title="Location Notice" message={locationError} />
              </div>
            )}
            </div>
          </div>
        </section>

        {/* 4. Nearby Pharmacies Section */}
        <section
          id="nearby-pharmacies"
          className="mx-auto w-full max-w-[1440px] px-4 py-10 sm:px-6 lg:px-10"
        >
          <div className="mb-6 flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">
                Nearby Pharmacies
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Both Open and Closed approved pharmacies within 5 km are listed
                below.
              </p>
            </div>
            {hasSearched && (
              <span className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                {pharmacies.length} Found
              </span>
            )}
          </div>

          {loadingNearby ? (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              <SkeletonCard />
              <SkeletonCard />
              <SkeletonCard />
            </div>
          ) : !hasSearched ? (
            <EmptyState
              title="Select a Location to See Nearby Pharmacies"
              description="Click 'Use My Current Location', search an area, or pick a point on the map above."
            />
          ) : pharmacies.length === 0 ? (
            <EmptyState
              title="No Pharmacies Found Within 5 km"
              description="There are no approved, active pharmacies within 5 km of the selected location."
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {pharmacies.map((pharmacy) => (
                <div
                  key={pharmacy.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/75 bg-white/75 p-6 shadow-sm backdrop-blur-md transition-all hover:-translate-y-0.5 hover:bg-white/90 hover:shadow-md"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3.5">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pharmacy.logoUrl}
                          alt={pharmacy.name}
                          className="h-20 w-20 shrink-0 rounded-2xl border border-slate-200/80 bg-white object-cover shadow-xs"
                        />
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-bold text-slate-900">
                            {pharmacy.name}
                          </h3>
                          <p className="mt-0.5 text-[11px] font-semibold text-emerald-700">
                            {pharmacy.distanceKm} km away
                          </p>
                          <span
                            className={`mt-1.5 inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                              pharmacy.operationalStatus.isOpen
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-rose-100 text-rose-800"
                            }`}
                          >
                            {pharmacy.operationalStatus.label}
                          </span>
                        </div>
                      </div>
                    </div>

                    <dl className="space-y-1 border-t border-slate-200/60 pt-3 text-[11px] text-slate-600">
                      <div>
                        <dt className="inline font-semibold text-slate-700">
                          Address:{" "}
                        </dt>
                        <dd className="inline">{pharmacy.address}</dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-slate-700">
                          Phone:{" "}
                        </dt>
                        <dd className="inline">{pharmacy.phone}</dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-slate-700">
                          Hours:{" "}
                        </dt>
                        <dd className="inline">
                          {pharmacy.openingTime} &ndash; {pharmacy.closingTime}
                          {pharmacy.weeklyOffDay
                            ? ` (Off: ${pharmacy.weeklyOffDay})`
                            : ""}
                        </dd>
                      </div>
                      <div>
                        <dt className="inline font-semibold text-slate-700">
                          Delivery:{" "}
                        </dt>
                        <dd className="inline font-semibold text-emerald-700">
                          {pharmacy.deliveryAvailable &&
                          pharmacy.deliveryCharge !== null
                            ? `Available (৳${pharmacy.deliveryCharge})`
                            : "Not available"}
                        </dd>
                      </div>
                    </dl>
                  </div>

                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <Link
                      href={
                        selectedCoords
                          ? `/pharmacies/${pharmacy.id}?lat=${selectedCoords.lat}&lng=${selectedCoords.lng}`
                          : `/pharmacies/${pharmacy.id}`
                      }
                      className="block"
                    >
                      <Button className="w-full">View Pharmacy</Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* 5. How It Works */}
        <section
          id="how-it-works"
          className="w-full border-t border-white/60 bg-white/50 backdrop-blur-md"
        >
          <div className="mx-auto w-full max-w-[1440px] px-4 py-12 sm:px-6 sm:py-16 lg:px-10">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              How It Works
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
              Simple 3-Step Medicine Ordering
            </h2>

            <div className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {HOW_IT_WORKS_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6"
                >
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-600 text-sm font-bold text-white">
                    {item.step}
                  </span>
                  <h3 className="mt-4 text-lg font-semibold text-slate-900">
                    {item.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">
                    {item.description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 6. About Us & 7. Contact */}
        <section className="mx-auto grid w-full max-w-[1440px] grid-cols-1 gap-6 px-4 py-12 sm:px-6 lg:grid-cols-12 lg:px-10">
          <div
            id="about-us"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:col-span-7"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              About Us
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              {content.aboutTitle}
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600">
              {content.aboutDescription}
            </p>
          </div>

          <div
            id="contact"
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8 lg:col-span-5"
          >
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
              Contact
            </p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              Get in Touch
            </h2>
            <dl className="mt-4 space-y-2.5 text-sm text-slate-600">
              <div>
                <dt className="inline font-semibold text-slate-800">
                  Email:{" "}
                </dt>
                <dd className="inline">{content.contactEmail}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-slate-800">
                  Phone:{" "}
                </dt>
                <dd className="inline">{content.contactPhone}</dd>
              </div>
              <div>
                <dt className="inline font-semibold text-slate-800">
                  Address:{" "}
                </dt>
                <dd className="inline">{content.contactAddress}</dd>
              </div>
            </dl>
          </div>
        </section>
      </main>

      {/* 8. Footer */}
      <footer className="w-full border-t border-emerald-900/30 bg-gradient-to-br from-slate-950 via-slate-900 to-emerald-950 text-slate-300">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-12 sm:px-6 lg:px-10">
          <div className="grid grid-cols-1 gap-10 sm:grid-cols-2 lg:grid-cols-12">
            <div className="space-y-4 lg:col-span-5">
              <div className="flex items-center gap-3">
                {content.logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={content.logoUrl}
                    alt={content.siteName}
                    className="h-10 w-10 rounded-xl border border-white/15 bg-white object-contain p-1 shadow-sm"
                  />
                ) : (
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 text-lg font-bold text-white shadow-sm">
                    {content.siteName.charAt(0).toUpperCase() || "P"}
                  </span>
                )}
                <div>
                  <span className="block text-lg font-bold tracking-tight text-white">
                    {content.siteName}
                  </span>
                  <span className="block text-xs font-medium text-emerald-400">
                    {content.siteTagline || "Trusted Pharmacy Marketplace"}
                  </span>
                </div>
              </div>
              <p className="max-w-sm text-xs leading-relaxed text-slate-400">
                {content.footerText}
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                  5 km Verified Radius
                </span>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                  100% Licensed Stores
                </span>
                <span className="rounded-full border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-300">
                  AI Prescription Check
                </span>
              </div>
            </div>

            <div className="text-xs lg:col-span-2">
              <p className="font-semibold uppercase tracking-wider text-white">
                Explore
              </p>
              <ul className="mt-3.5 space-y-2 text-slate-400">
                <li>
                  <a href="#location" className="transition-colors hover:text-emerald-300">
                    Nearby Pharmacies
                  </a>
                </li>
                <li>
                  <a href="#how-it-works" className="transition-colors hover:text-emerald-300">
                    How It Works
                  </a>
                </li>
                <li>
                  <a href="#about-us" className="transition-colors hover:text-emerald-300">
                    About Us
                  </a>
                </li>
                <li>
                  <a href="#contact" className="transition-colors hover:text-emerald-300">
                    Contact Support
                  </a>
                </li>
              </ul>
            </div>

            <div className="text-xs lg:col-span-2">
              <p className="font-semibold uppercase tracking-wider text-white">
                Portals
              </p>
              <ul className="mt-3.5 space-y-2 text-slate-400">
                <li>
                  <Link href="/login" className="transition-colors hover:text-emerald-300">
                    Customer Sign In
                  </Link>
                </li>
                <li>
                  <Link href="/register" className="transition-colors hover:text-emerald-300">
                    Customer Register
                  </Link>
                </li>
                <li>
                  <Link href="/pharmacy/login" className="transition-colors hover:text-emerald-300">
                    Pharmacy Partner
                  </Link>
                </li>
                <li>
                  <Link href="/orders" className="transition-colors hover:text-emerald-300">
                    My Orders
                  </Link>
                </li>
              </ul>
            </div>

            <div className="text-xs lg:col-span-3">
              <p className="font-semibold uppercase tracking-wider text-white">
                Contact &amp; Support
              </p>
              <div className="mt-3.5 space-y-2 text-slate-400">
                <p>{content.contactAddress}</p>
                <p className="text-slate-300">{content.contactPhone}</p>
                <p className="text-emerald-400">{content.contactEmail}</p>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row">
            <p>
              &copy; 2026 <span className="font-semibold text-white">{content.siteName}</span>. All rights reserved.
            </p>
            <p className="text-slate-500">
              Multi-Pharmacy Medicine Ordering Marketplace
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
