/**
 * Checkout domain service responsible for validating cart items, pharmacy availability,
 * delivery distance/charge calculation, and Gemini-based prescription verification.
 */
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { CartModel } from "../cart/cart.model";
import { AddressModel } from "../customers/address.model";
import { MedicineModel } from "../medicines/medicine.model";
import {
  MAX_DELIVERY_RADIUS_KM,
  calculateDeliveryForDistance,
  calculateHaversineDistanceKm,
} from "../pharmacies/deliveryCalculator";
import { PharmacyModel } from "../pharmacies/pharmacy.model";
import { computePharmacyOperationalStatus } from "../pharmacies/pharmacyStatus";
import { verifyMedicinesInPrescriptionWithGemini } from "../prescriptions/geminiPrescription";
import { PrescriptionModel } from "../prescriptions/prescription.model";

// Input parameters accepted when calculating a checkout preview or placing an order.
export interface CheckoutSummaryInput {
  addressId?: string;
  newAddress?: {
    fullName: string;
    mobile: string;
    division: string;
    district: string;
    area: string;
    fullAddress: string;
    houseRoad: string;
    deliveryInstructions?: string;
    latitude: number;
    longitude: number;
  };
  latitude?: number;
  longitude?: number;
  prescriptionId?: string;
}

/**
 * Backend service: compute checkout summary. Used in: checkout.controller.ts, order.service.ts.
 */
export async function computeCheckoutSummary(
  customerId: string,
  input: CheckoutSummaryInput
) {
  // 1. Load customer's active cart and ensure it has items.
  const cart = await CartModel.findOne({ customerId });
  if (!cart || !cart.pharmacyId || cart.items.length === 0) {
    throw new AppError("Your cart is empty.", 400);
  }

  // 2. Verify the target pharmacy is approved, unsuspended, open, and geolocated.
  const pharmacy = await PharmacyModel.findOne({
    _id: cart.pharmacyId,
    approvalStatus: "approved",
    isSuspended: false,
  }).lean();

  if (!pharmacy) {
    throw new AppError("The selected pharmacy is no longer available.", 404);
  }

  const operationalStatus = computePharmacyOperationalStatus({
    openingTime: pharmacy.openingTime,
    closingTime: pharmacy.closingTime,
    weeklyOffDay: pharmacy.weeklyOffDay,
    isManuallyClosed: pharmacy.isManuallyClosed,
  });

  if (!operationalStatus.isOpen) {
    throw new AppError(
      `Cannot checkout while "${pharmacy.name}" is closed (${operationalStatus.reason}).`,
      400
    );
  }

  if (
    !pharmacy.location?.coordinates ||
    pharmacy.location.coordinates.length !== 2
  ) {
    throw new AppError(
      "This pharmacy has not configured its map coordinates yet.",
      400
    );
  }

  // 3. Re-validate cart medicines (not deleted or expired) and compute subtotal.
  const now = new Date();
  const medIds = cart.items.map((i) => i.medicineId);
  const meds = await MedicineModel.find({
    _id: { $in: medIds },
    pharmacyId: pharmacy._id,
    isDeleted: false,
    expiryDate: { $gt: now },
  }).lean();

  const medMap = new Map(meds.map((m) => [m._id.toString(), m]));

  let subtotal = 0;
  let requiresPrescription = false;
  const validatedItems = [];

  for (const cartItem of cart.items) {
    const med = medMap.get(cartItem.medicineId.toString());
    if (!med) {
      throw new AppError(
        "One or more medicines in your cart are no longer available or have expired.",
        400
      );
    }

    const lineTotal = Number((med.price * cartItem.quantity).toFixed(2));
    subtotal += lineTotal;
    if (med.prescriptionRequired) {
      requiresPrescription = true;
    }

    validatedItems.push({
      medicineId: med._id.toString(),
      name: med.name,
      genericName: med.genericName,
      strength: med.strength,
      imageUrl: med.imageUrl,
      unitPrice: med.price,
      quantity: cartItem.quantity,
      prescriptionRequired: med.prescriptionRequired,
      lineTotal,
    });
  }

  subtotal = Number(subtotal.toFixed(2));

  // Resolve delivery coordinates from selected saved address, newAddress, or explicit lat/lng
  let deliveryLat = input.latitude;
  let deliveryLng = input.longitude;
  let resolvedAddress: Record<string, unknown> | null = null;

  if (input.addressId) {
    if (!mongoose.Types.ObjectId.isValid(input.addressId)) {
      throw new AppError("Invalid address ID.", 400);
    }
    const savedAddr = await AddressModel.findOne({
      _id: input.addressId,
      customerId,
    }).lean();
    if (!savedAddr) {
      throw new AppError("Selected delivery address not found.", 404);
    }
    resolvedAddress = {
      id: savedAddr._id.toString(),
      fullName: savedAddr.fullName,
      mobile: savedAddr.mobile,
      division: savedAddr.division,
      district: savedAddr.district,
      area: savedAddr.area,
      fullAddress: savedAddr.fullAddress,
      houseRoad: savedAddr.houseRoad,
      deliveryInstructions: savedAddr.deliveryInstructions ?? "",
    };
    if (
      deliveryLat === undefined &&
      deliveryLng === undefined &&
      savedAddr.latitude !== undefined &&
      savedAddr.longitude !== undefined
    ) {
      deliveryLat = savedAddr.latitude;
      deliveryLng = savedAddr.longitude;
    }
  } else if (input.newAddress) {
    resolvedAddress = {
      fullName: input.newAddress.fullName,
      mobile: input.newAddress.mobile,
      division: input.newAddress.division,
      district: input.newAddress.district,
      area: input.newAddress.area,
      fullAddress: input.newAddress.fullAddress,
      houseRoad: input.newAddress.houseRoad,
      deliveryInstructions: input.newAddress.deliveryInstructions ?? "",
    };
    deliveryLat = input.newAddress.latitude;
    deliveryLng = input.newAddress.longitude;
  }

  // 4. Compute Haversine distance and slab-based delivery charge if coordinates exist.
  let distanceKm: number | null = null;
  let deliveryCharge: number | null = null;
  let serviceable = false;
  let deliveryMessage = "Please select or pin a delivery location to calculate delivery charge.";

  if (deliveryLat !== undefined && deliveryLng !== undefined) {
    const [pharmLng, pharmLat] = pharmacy.location.coordinates;
    distanceKm = calculateHaversineDistanceKm(
      deliveryLat,
      deliveryLng,
      pharmLat,
      pharmLng
    );
    const calc = calculateDeliveryForDistance(
      distanceKm,
      pharmacy.deliverySlabs
    );
    serviceable = calc.serviceable;
    deliveryCharge = calc.deliveryCharge;
    deliveryMessage = calc.serviceable
      ? `Within ${MAX_DELIVERY_RADIUS_KM} km service radius (${distanceKm} km).`
      : `Delivery location is ${distanceKm} km away, which exceeds the ${MAX_DELIVERY_RADIUS_KM} km maximum delivery radius.`;
  }

  // Validate prescription if required
  let prescriptionValid = !requiresPrescription;
  let prescriptionError: string | null = null;
  let missingPrescriptionMedicines: string[] = [];
  let selectedPrescription: {
    id: string;
    statusLabel: string;
    detectedDoctorName: string | null;
  } | null = null;

  if (requiresPrescription && input.prescriptionId) {
    if (!mongoose.Types.ObjectId.isValid(input.prescriptionId)) {
      throw new AppError("Invalid prescription ID.", 400);
    }
    const rx = await PrescriptionModel.findOne({
      _id: input.prescriptionId,
      customerId,
    }).lean();
    if (!rx || rx.status !== "auto_approved") {
      throw new AppError(
        "Please select an approved prescription (Auto Approved - Name Detected).",
        400
      );
    }

    // Extract only prescription-required items to verify against the uploaded prescription image.
    const requiredMeds = validatedItems
      .filter((item) => item.prescriptionRequired)
      .map((item) => ({
        name: item.name,
        genericName: item.genericName,
        strength: item.strength,
      }));

    const medCheck = await verifyMedicinesInPrescriptionWithGemini(
      rx.imageUrl,
      requiredMeds
    );

    if (medCheck.allFound) {
      prescriptionValid = true;
    } else {
      prescriptionValid = false;
      missingPrescriptionMedicines = medCheck.missingMedicines;
      prescriptionError =
        medCheck.errorMessage ||
        `Medicine not found in your prescription (${medCheck.missingMedicines.join(
          ", "
        )}). Please use another prescription or upload another prescription.`;
    }

    selectedPrescription = {
      id: rx._id.toString(),
      statusLabel: rx.statusLabel,
      detectedDoctorName: rx.detectedDoctorName ?? null,
    };
  }

  // 5. Calculate final total and return full checkout readiness payload.
  const grandTotal =
    deliveryCharge !== null
      ? Number((subtotal + deliveryCharge).toFixed(2))
      : subtotal;

  return {
    pharmacy: {
      id: pharmacy._id.toString(),
      name: pharmacy.name,
      logoUrl: pharmacy.logoUrl,
      address: pharmacy.address,
      operationalStatus,
    },
    items: validatedItems,
    address: resolvedAddress,
    distanceKm,
    deliveryCharge,
    serviceable,
    deliveryMessage,
    maxDeliveryRadiusKm: MAX_DELIVERY_RADIUS_KM,
    requiresPrescription,
    prescriptionValid,
    prescriptionError,
    missingPrescriptionMedicines,
    selectedPrescription,
    subtotal,
    grandTotal,
    readyForPayment: Boolean(
      resolvedAddress && serviceable && prescriptionValid
    ),
  };
}
