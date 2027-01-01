/**
 * Customer account API client module covering registration, login,
 * profile updates, and saved delivery address CRUD operations.
 */
import { apiRequest } from "./api";
import { AuthUser } from "./authApi";

// ---------------------------------------------------------------------------
// Customer & Address Types
// ---------------------------------------------------------------------------

export interface CustomerProfile extends AuthUser {
  createdAt?: string;
}

export interface CustomerAddress {
  id: string;
  fullName: string;
  mobile: string;
  division: string;
  district: string;
  area: string;
  fullAddress: string;
  houseRoad: string;
  deliveryInstructions: string;
  latitude: number | null;
  longitude: number | null;
  isDefault: boolean;
  createdAt: string;
}

export interface AddressInputPayload {
  fullName: string;
  mobile: string;
  division: string;
  district: string;
  area: string;
  fullAddress: string;
  houseRoad: string;
  deliveryInstructions?: string;
  latitude?: number;
  longitude?: number;
  isDefault?: boolean;
}

// ---------------------------------------------------------------------------
// Customer Auth & Profile Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: customer register. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, page.tsx.
 */
export function customerRegister(payload: {
  name: string;
  email: string;
  mobile: string;
  password: string;
}) {
  return apiRequest<{ user: AuthUser }>("/auth/customer/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: customer login. Used in: auth.controller.ts, auth.routes.ts, auth.validation.ts, page.tsx.
 */
export function customerLogin(mobile: string, password: string) {
  return apiRequest<{ user: AuthUser }>("/auth/customer/login", {
    method: "POST",
    body: JSON.stringify({ mobile, password }),
  });
}

/**
 * Frontend API / client helper: get customer profile. Used in: customer.controller.ts, customer.routes.ts, customer.service.ts, page.tsx.
 */
export function getCustomerProfile() {
  return apiRequest<{ user: CustomerProfile }>("/customers/me", {
    method: "GET",
  });
}

/**
 * Frontend API / client helper: update customer profile. Used in: customer.controller.ts, customer.routes.ts, customer.service.ts, customer.validation.ts.
 */
export function updateCustomerProfile(payload: {
  name: string;
  email: string;
}) {
  return apiRequest<{ user: CustomerProfile }>("/customers/me", {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

// ---------------------------------------------------------------------------
// Customer Address Book Endpoints
// ---------------------------------------------------------------------------

/**
 * Frontend API / client helper: list customer addresses. Used in: customer.controller.ts, customer.routes.ts, customer.service.ts, page.tsx.
 */
export function listCustomerAddresses() {
  return apiRequest<{ addresses: CustomerAddress[] }>(
    "/customers/me/addresses",
    { method: "GET" }
  );
}

/**
 * Frontend API / client helper: create customer address. Used in: customer.controller.ts, customer.routes.ts, customer.service.ts, page.tsx.
 */
export function createCustomerAddress(payload: AddressInputPayload) {
  return apiRequest<{ address: CustomerAddress }>("/customers/me/addresses", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/**
 * Frontend API / client helper: update customer address. Used in: customer.controller.ts, customer.routes.ts, customer.service.ts, page.tsx.
 */
export function updateCustomerAddress(
  id: string,
  payload: Partial<AddressInputPayload>
) {
  return apiRequest<{ address: CustomerAddress }>(
    `/customers/me/addresses/${id}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
    }
  );
}

/**
 * Frontend API / client helper: set default customer address. Used in: customer.controller.ts, customer.routes.ts, customer.service.ts, page.tsx.
 */
export function setDefaultCustomerAddress(id: string) {
  return apiRequest<{ address: CustomerAddress }>(
    `/customers/me/addresses/${id}/default`,
    { method: "PATCH" }
  );
}

/**
 * Frontend API / client helper: delete customer address. Used in: customer.controller.ts, customer.routes.ts, customer.service.ts, page.tsx.
 */
export function deleteCustomerAddress(id: string) {
  return apiRequest<{ id: string; deleted: boolean }>(
    `/customers/me/addresses/${id}`,
    { method: "DELETE" }
  );
}
