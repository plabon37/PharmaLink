/**
 * Public storefront & discovery API client module:
 * fetches published CMS content, nearby 5 km pharmacies, public store details,
 * paginated medicine catalogues, and Nominatim location search results.
 */
import { apiRequest } from "./api";

// ---------------------------------------------------------------------------
// Public Storefront & Discovery Types
// ---------------------------------------------------------------------------

export interface HeroSlideItem {
  imageUrl: string;
  badge: string;
  title: string;
  subtitle: string;
}

export interface PublicWebsiteContent {
  siteName: string;
  siteTagline?: string;
  logoUrl: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
  heroImages?: string[];
  heroSlides?: HeroSlideItem[];
  heroSlideIntervalMs?: number;
  aboutTitle: string;
  aboutDescription: string;
  contactEmail: string;
  contactPhone: string;
  contactAddress: string;
  footerText: string;
}

export interface NearbyPharmacyCard {
  id: string;
  name: string;
  logoUrl: string;
  address: string;
  phone: string;
  distanceKm: number;
  operationalStatus: {
    isOpen: boolean;
    label: "Open" | "Closed";
    reason: string;
  };
  openingTime: string;
  closingTime: string;
  weeklyOffDay: string;
  deliveryCharge: number | null;
  deliveryAvailable: boolean;
  latitude?: number;
  longitude?: number;
}

export interface PublicPharmacyStore {
  id: string;
  name: string;
  logoUrl: string;
  address: string;
  phone: string;
  description: string;
  openingTime: string;
  closingTime: string;
  weeklyOffDay: string;
  operationalStatus: {
    isOpen: boolean;
    label: "Open" | "Closed";
    reason: string;
  };
  distanceKm: number | null;
  deliveryCharge: number | null;
  withinServiceRadius: boolean;
  maxDeliveryRadiusKm: number;
  deliverySlabs: {
    upperDistanceKm: 1 | 2 | 3 | 4 | 5;
    chargeAmount: number;
  }[];
}

export interface PublicMedicineCard {
  id: string;
  pharmacyId: string;
  name: string;
  genericName: string;
  strength: string;
  imageUrl: string;
  price: number;
  stockQty: number;
  availabilityStatus: "Available" | "Out of Stock";
  prescriptionRequired: boolean;
  manufacturer: string;
}

export interface NominatimPlace {
  place_id: number;
  display_name: string;
  lat: string;
  lon: string;
}

// ---------------------------------------------------------------------------
// Public Content, Store Discovery & Geocoding Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: get public website content. Used in: page.tsx, BaseLayout.tsx.
 */
export function getPublicWebsiteContent() {
  return apiRequest<{ content: PublicWebsiteContent }>("/content/public", {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: get nearby pharmacies. Used in: discovery.controller.ts, discovery.routes.ts, page.tsx.
 */
export function getNearbyPharmacies(lat: number, lng: number) {
  const params = new URLSearchParams({
    lat: String(lat),
    lng: String(lng),
  });
  return apiRequest<{
    radiusKm: number;
    count: number;
    pharmacies: NearbyPharmacyCard[];
  }>(`/pharmacies/nearby?${params.toString()}`, {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: get public pharmacy details. Used in: discovery.controller.ts, discovery.routes.ts, discovery.service.ts, page.tsx.
 */
export function getPublicPharmacyDetails(
  id: string,
  lat?: number,
  lng?: number
) {
  const params = new URLSearchParams();
  if (lat !== undefined && lng !== undefined) {
    params.set("lat", String(lat));
    params.set("lng", String(lng));
  }
  const qs = params.toString();
  return apiRequest<{ pharmacy: PublicPharmacyStore }>(
    `/pharmacies/${id}${qs ? `?${qs}` : ""}`,
    { method: "GET" }
  );
}

/**
 * Frontend API / client helper: get public pharmacy medicines. Used in: discovery.controller.ts, discovery.routes.ts, discovery.service.ts, page.tsx.
 */
export function getPublicPharmacyMedicines(
  id: string,
  search = "",
  page = 1,
  limit = 24
) {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(limit),
  });
  if (search.trim()) {
    params.set("search", search.trim());
  }
  return apiRequest<{
    items: PublicMedicineCard[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      totalPages: number;
    };
  }>(`/pharmacies/${id}/medicines?${params.toString()}`, {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: search manual locations. Used in: page.tsx.
 */
export async function searchManualLocations(
  query: string
): Promise<NominatimPlace[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];
  const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
    trimmed
  )}&limit=5`;
  const res = await fetch(url, {
    headers: { Accept: "application/json" },
  });
  if (!res.ok) return [];
  return (await res.json()) as NominatimPlace[];
}
