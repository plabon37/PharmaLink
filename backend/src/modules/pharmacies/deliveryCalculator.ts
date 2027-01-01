/**
 * Geospatial distance and distance-slab delivery fee calculator for pharmacies.
 * Enforces the platform's 5 km maximum delivery radius.
 */
import { IDeliverySlab } from "./pharmacy.model";

// Maximum straight-line service radius (in kilometers) allowed for pharmacy deliveries
export const MAX_DELIVERY_RADIUS_KM = 5;

/**
 * Backend helper: calculate haversine distance km. Used in: checkout.service.ts, discovery.service.ts.
 */
export function calculateHaversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371; // Earth radius in km
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  // Haversine formula central angle components
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  // Round to two decimal places for consistent slab matching and display
  return Number((R * c).toFixed(2));
}

/**
 * Backend helper: calculate delivery for distance. Used in: checkout.service.ts, discovery.service.ts.
 */
export function calculateDeliveryForDistance(
  distanceKm: number,
  slabs: IDeliverySlab[]
): {
  serviceable: boolean;
  distanceKm: number;
  slabUpperKm: number | null;
  deliveryCharge: number | null;
} {
  // Reject negative distances or distances exceeding the 5 km delivery cap
  if (distanceKm < 0 || distanceKm > MAX_DELIVERY_RADIUS_KM) {
    return {
      serviceable: false,
      distanceKm,
      slabUpperKm: null,
      deliveryCharge: null,
    };
  }

  // Sort slabs ascending so the first matching upper bound is the tightest bracket
  const sorted = [...slabs].sort(
    (a, b) => a.upperDistanceKm - b.upperDistanceKm
  );

  // 0-1 km inclusive uses slab 1; >1-2 uses slab 2; ... >4-5 uses slab 5.
  const matched =
    distanceKm === 0
      ? sorted.find((s) => s.upperDistanceKm === 1)
      : sorted.find((s) => distanceKm <= s.upperDistanceKm);

  // Fail safely if the pharmacy has an incomplete slab configuration
  if (!matched) {
    return {
      serviceable: false,
      distanceKm,
      slabUpperKm: null,
      deliveryCharge: null,
    };
  }

  return {
    serviceable: true,
    distanceKm,
    slabUpperKm: matched.upperDistanceKm,
    deliveryCharge: matched.chargeAmount,
  };
}
