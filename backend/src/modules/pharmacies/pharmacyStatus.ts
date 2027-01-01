/**
 * Computes real-time operational Open/Closed status for a pharmacy using Asia/Dhaka local time,
 * accounting for manual closures, weekly off-days, and standard or overnight opening hours.
 */
export interface PharmacyScheduleInput {
  openingTime: string;
  closingTime: string;
  weeklyOffDay?: string;
  isManuallyClosed: boolean;
}

export interface PharmacyOperationalStatus {
  isOpen: boolean;
  label: "Open" | "Closed";
  reason: string;
}

/**
 * Backend helper: parse time to minutes.
 */
function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

/**
 * Backend helper: compute pharmacy operational status. Used in: cart.service.ts, checkout.service.ts, discovery.service.ts, pharmacy.service.ts.
 */
export function computePharmacyOperationalStatus(
  pharmacy: PharmacyScheduleInput,
  now = new Date()
): PharmacyOperationalStatus {
  // Manual closure override takes highest precedence
  if (pharmacy.isManuallyClosed) {
    return {
      isOpen: false,
      label: "Closed",
      reason: "Temporarily closed by pharmacy owner",
    };
  }

  // Resolve current weekday in Bangladesh standard time (Asia/Dhaka)
  const dhakaWeekday = new Intl.DateTimeFormat("en-US", {
    weekday: "long",
    timeZone: "Asia/Dhaka",
  }).format(now);

  // Check if today matches the pharmacy's configured weekly off-day
  if (
    pharmacy.weeklyOffDay &&
    pharmacy.weeklyOffDay.toLowerCase() === dhakaWeekday.toLowerCase()
  ) {
    return {
      isOpen: false,
      label: "Closed",
      reason: `Weekly off day (${pharmacy.weeklyOffDay})`,
    };
  }

  // Format current HH:mm in Asia/Dhaka for schedule comparison
  const timeParts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Asia/Dhaka",
  }).format(now);

  const currentMinutes = parseTimeToMinutes(timeParts);
  const openMinutes = parseTimeToMinutes(pharmacy.openingTime || "00:00");
  const closeMinutes = parseTimeToMinutes(pharmacy.closingTime || "23:59");

  // Support both same-day windows (e.g., 09:00-22:00) and overnight windows
  let withinHours = false;
  if (closeMinutes >= openMinutes) {
    withinHours = currentMinutes >= openMinutes && currentMinutes <= closeMinutes;
  } else {
    // Overnight schedule (e.g., 20:00 to 04:00)
    withinHours = currentMinutes >= openMinutes || currentMinutes <= closeMinutes;
  }

  if (!withinHours) {
    return {
      isOpen: false,
      label: "Closed",
      reason: `Outside opening hours (${pharmacy.openingTime} - ${pharmacy.closingTime})`,
    };
  }

  return {
    isOpen: true,
    label: "Open",
    reason: "Open now",
  };
}
