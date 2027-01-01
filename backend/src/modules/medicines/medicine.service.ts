/**
 * Business logic for pharmacy medicine catalogue CRUD, image uploads, and inventory alerts.
 */
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { uploadBufferToCloudinary } from "../../utils/cloudinary";
import { PharmacyModel } from "../pharmacies/pharmacy.model";
import { IMedicine, MedicineModel } from "./medicine.model";

/**
 * Backend service: format medicine.
 */
function formatMedicine(
  med: IMedicine,
  lowStockThreshold: number
) {
  // Derive live availability flags relative to current time and pharmacy threshold
  const now = new Date();
  const isExpired = med.expiryDate.getTime() <= now.getTime();
  const isOutOfStock = med.stockQty <= 0;
  const isLowStock = !isOutOfStock && med.stockQty <= lowStockThreshold;

  return {
    id: med._id.toString(),
    pharmacyId: med.pharmacyId.toString(),
    name: med.name,
    genericName: med.genericName,
    strength: med.strength,
    imageUrl: med.imageUrl,
    imagePublicId: med.imagePublicId ?? null,
    price: med.price,
    stockQty: med.stockQty,
    prescriptionRequired: med.prescriptionRequired,
    manufacturer: med.manufacturer,
    expiryDate: med.expiryDate.toISOString(),
    availabilityStatus: isExpired
      ? "Expired"
      : isOutOfStock
      ? "Out of Stock"
      : "Available",
    isLowStock,
    isExpired,
    createdAt: med.createdAt.toISOString(),
    updatedAt: med.updatedAt.toISOString(),
  };
}

/**
 * Backend service: get owned active pharmacy.
 */
async function getOwnedActivePharmacy(ownerId: string) {
  // Resolve the owner's pharmacy and block catalogue mutations if suspended
  const pharmacy = await PharmacyModel.findOne({ ownerId });
  if (!pharmacy) {
    throw new AppError("Pharmacy store record not found.", 404);
  }
  if (pharmacy.isSuspended) {
    throw new AppError(
      "Your pharmacy store is currently suspended by Super Admin.",
      403
    );
  }
  return pharmacy;
}

/**
 * Backend service: upload medicine image. Used in: medicine.controller.ts, medicine.routes.ts, page.tsx, medicineApi.ts.
 */
export async function uploadMedicineImage(buffer: Buffer) {
  // Upload image bytes to Cloudinary under the medicines folder
  const uploaded = await uploadBufferToCloudinary(buffer, {
    folder: "pharmalink/medicines",
    resourceType: "image",
  });
  return {
    url: uploaded.url,
    publicId: uploaded.publicId,
  };
}

/**
 * Backend service: list pharmacy medicines. Used in: medicine.controller.ts, medicine.routes.ts.
 */
export async function listPharmacyMedicines(
  ownerId: string,
  query: { search: string; page: number; limit: number }
) {
  const pharmacy = await getOwnedActivePharmacy(ownerId);
  const { search, page, limit } = query;
  const skip = (page - 1) * limit;

  const filter: Record<string, unknown> = {
    pharmacyId: pharmacy._id,
    isDeleted: false,
  };

  // Apply case-insensitive regex filter across brand name, generic name, and manufacturer
  if (search) {
    const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    filter.$or = [
      { name: { $regex: escaped, $options: "i" } },
      { genericName: { $regex: escaped, $options: "i" } },
      { manufacturer: { $regex: escaped, $options: "i" } },
    ];
  }

  // Run paginated query and total document count in parallel
  const [items, total] = await Promise.all([
    MedicineModel.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    MedicineModel.countDocuments(filter),
  ]);

  return {
    items: items.map((m) => formatMedicine(m, pharmacy.lowStockThreshold)),
    lowStockThreshold: pharmacy.lowStockThreshold,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

/**
 * Backend service: create pharmacy medicine. Used in: medicine.controller.ts, medicine.routes.ts.
 */
export async function createPharmacyMedicine(
  ownerId: string,
  input: {
    name: string;
    genericName: string;
    strength: string;
    imageUrl: string;
    imagePublicId?: string;
    price: number;
    stockQty: number;
    prescriptionRequired: boolean;
    manufacturer: string;
    expiryDate: string;
  }
) {
  const pharmacy = await getOwnedActivePharmacy(ownerId);

  // Create medicine document scoped to the verified pharmacy
  const med = await MedicineModel.create({
    pharmacyId: pharmacy._id,
    name: input.name,
    genericName: input.genericName,
    strength: input.strength,
    imageUrl: input.imageUrl,
    imagePublicId: input.imagePublicId,
    price: input.price,
    stockQty: input.stockQty,
    prescriptionRequired: input.prescriptionRequired,
    manufacturer: input.manufacturer,
    expiryDate: new Date(input.expiryDate),
    isDeleted: false,
  });

  return formatMedicine(med, pharmacy.lowStockThreshold);
}

/**
 * Backend service: update pharmacy medicine. Used in: medicine.controller.ts, medicine.routes.ts.
 */
export async function updatePharmacyMedicine(
  ownerId: string,
  medicineId: string,
  input: Partial<{
    name: string;
    genericName: string;
    strength: string;
    imageUrl: string;
    imagePublicId?: string;
    price: number;
    stockQty: number;
    prescriptionRequired: boolean;
    manufacturer: string;
    expiryDate: string;
  }>
) {
  if (!mongoose.Types.ObjectId.isValid(medicineId)) {
    throw new AppError("Invalid medicine ID.", 400);
  }

  const pharmacy = await getOwnedActivePharmacy(ownerId);

  // Ensure the medicine exists, is not soft-deleted, and belongs to this pharmacy
  const med = await MedicineModel.findOne({
    _id: medicineId,
    pharmacyId: pharmacy._id,
    isDeleted: false,
  });

  if (!med) {
    throw new AppError("Medicine not found.", 404);
  }

  // Apply only the fields explicitly supplied in the partial update payload
  if (input.name !== undefined) med.name = input.name;
  if (input.genericName !== undefined) med.genericName = input.genericName;
  if (input.strength !== undefined) med.strength = input.strength;
  if (input.imageUrl !== undefined) med.imageUrl = input.imageUrl;
  if (input.imagePublicId !== undefined) med.imagePublicId = input.imagePublicId;
  if (input.price !== undefined) med.price = input.price;
  if (input.stockQty !== undefined) med.stockQty = input.stockQty;
  if (input.prescriptionRequired !== undefined) {
    med.prescriptionRequired = input.prescriptionRequired;
  }
  if (input.manufacturer !== undefined) med.manufacturer = input.manufacturer;
  if (input.expiryDate !== undefined) {
    med.expiryDate = new Date(input.expiryDate);
  }

  await med.save();

  return formatMedicine(med, pharmacy.lowStockThreshold);
}

/**
 * Backend service: delete pharmacy medicine. Used in: medicine.controller.ts, medicine.routes.ts.
 */
export async function deletePharmacyMedicine(
  ownerId: string,
  medicineId: string
) {
  if (!mongoose.Types.ObjectId.isValid(medicineId)) {
    throw new AppError("Invalid medicine ID.", 400);
  }

  const pharmacy = await getOwnedActivePharmacy(ownerId);

  const med = await MedicineModel.findOne({
    _id: medicineId,
    pharmacyId: pharmacy._id,
    isDeleted: false,
  });

  if (!med) {
    throw new AppError("Medicine not found.", 404);
  }

  // Soft delete preserves historical order snapshots and calculations (SRS 4.9.3)
  med.isDeleted = true;
  await med.save();

  return { id: med._id.toString(), deleted: true };
}

/**
 * Backend service: get pharmacy inventory alerts. Used in: medicine.controller.ts, medicine.routes.ts.
 */
export async function getPharmacyInventoryAlerts(ownerId: string) {
  const pharmacy = await getOwnedActivePharmacy(ownerId);
  const now = new Date();
  const alertDays = pharmacy.expiryAlertDays ?? 30;
  const upcomingCutoff = new Date(
    now.getTime() + alertDays * 24 * 60 * 60 * 1000
  );

  // Query low-stock (non-expired), expiring-soon, and already-expired medicines concurrently
  const [lowStockDocs, expiringSoonDocs, expiredDocs] = await Promise.all([
    MedicineModel.find({
      pharmacyId: pharmacy._id,
      isDeleted: false,
      expiryDate: { $gt: now },
      stockQty: { $lte: pharmacy.lowStockThreshold },
    })
      .sort({ stockQty: 1, name: 1 })
      .limit(100),
    MedicineModel.find({
      pharmacyId: pharmacy._id,
      isDeleted: false,
      expiryDate: { $gt: now, $lte: upcomingCutoff },
    })
      .sort({ expiryDate: 1 })
      .limit(100),
    MedicineModel.find({
      pharmacyId: pharmacy._id,
      isDeleted: false,
      expiryDate: { $lte: now },
    })
      .sort({ expiryDate: -1 })
      .limit(100),
  ]);

  return {
    lowStockThreshold: pharmacy.lowStockThreshold,
    expiryAlertDays: alertDays,
    lowStockMedicines: lowStockDocs.map((m) =>
      formatMedicine(m, pharmacy.lowStockThreshold)
    ),
    expiringSoonMedicines: expiringSoonDocs.map((m) =>
      formatMedicine(m, pharmacy.lowStockThreshold)
    ),
    expiredMedicines: expiredDocs.map((m) =>
      formatMedicine(m, pharmacy.lowStockThreshold)
    ),
    counts: {
      lowStockCount: lowStockDocs.length,
      expiringSoonCount: expiringSoonDocs.length,
      expiredCount: expiredDocs.length,
    },
  };
}
