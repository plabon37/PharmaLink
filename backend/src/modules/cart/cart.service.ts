import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { MedicineModel } from "../medicines/medicine.model";
import { PharmacyModel } from "../pharmacies/pharmacy.model";
import { computePharmacyOperationalStatus } from "../pharmacies/pharmacyStatus";
import { CartModel, ICart } from "./cart.model";

export interface CartOwnerIdentity {
  customerId?: string;
  guestKey?: string;
}

/**
 * Backend service: find cart by owner.
 */
async function findCartByOwner(owner: CartOwnerIdentity): Promise<ICart | null> {
  if (owner.customerId) {
    return CartModel.findOne({ customerId: owner.customerId });
  }
  if (owner.guestKey) {
    return CartModel.findOne({ guestKey: owner.guestKey });
  }
  return null;
}

/**
 * Backend service: get or create cart.
 */
async function getOrCreateCart(owner: CartOwnerIdentity): Promise<ICart> {
  const existing = await findCartByOwner(owner);
  if (existing) return existing;

  if (owner.customerId) {
    return CartModel.create({
      customerId: new mongoose.Types.ObjectId(owner.customerId),
      items: [],
    });
  }
  if (owner.guestKey) {
    return CartModel.create({
      guestKey: owner.guestKey,
      items: [],
    });
  }
  throw new AppError("Cart session could not be initialized.", 400);
}

/**
 * Backend service: format cart response.
 */
export async function formatCartResponse(cart: ICart | null) {
  if (!cart || !cart.pharmacyId || cart.items.length === 0) {
    return {
      pharmacy: null,
      items: [],
      subtotal: 0,
      totalItems: 0,
      requiresPrescription: false,
    };
  }

  const pharmacy = await PharmacyModel.findOne({
    _id: cart.pharmacyId,
    approvalStatus: "approved",
    isSuspended: false,
  }).lean();

  if (!pharmacy) {
    return {
      pharmacy: null,
      items: [],
      subtotal: 0,
      totalItems: 0,
      requiresPrescription: false,
    };
  }

  const medIds = cart.items.map((i) => i.medicineId);
  const now = new Date();
  const meds = await MedicineModel.find({
    _id: { $in: medIds },
    pharmacyId: pharmacy._id,
    isDeleted: false,
    expiryDate: { $gt: now },
  }).lean();

  const medMap = new Map(meds.map((m) => [m._id.toString(), m]));

  let subtotal = 0;
  let totalItems = 0;
  let requiresPrescription = false;

  const formattedItems = cart.items
    .map((item) => {
      const med = medMap.get(item.medicineId.toString());
      if (!med) return null;

      const qty = Math.min(item.quantity, med.stockQty);
      if (qty <= 0) return null;

      const lineTotal = Number((med.price * qty).toFixed(2));
      subtotal += lineTotal;
      totalItems += qty;
      if (med.prescriptionRequired) {
        requiresPrescription = true;
      }

      return {
        medicineId: med._id.toString(),
        name: med.name,
        genericName: med.genericName,
        strength: med.strength,
        imageUrl: med.imageUrl,
        unitPrice: med.price,
        quantity: qty,
        maxStock: med.stockQty,
        prescriptionRequired: med.prescriptionRequired,
        lineTotal,
      };
    })
    .filter((i): i is NonNullable<typeof i> => i !== null);

  return {
    pharmacy: {
      id: pharmacy._id.toString(),
      name: pharmacy.name,
      logoUrl: pharmacy.logoUrl,
      address: pharmacy.address,
      operationalStatus: computePharmacyOperationalStatus({
        openingTime: pharmacy.openingTime,
        closingTime: pharmacy.closingTime,
        weeklyOffDay: pharmacy.weeklyOffDay,
        isManuallyClosed: pharmacy.isManuallyClosed,
      }),
    },
    items: formattedItems,
    subtotal: Number(subtotal.toFixed(2)),
    totalItems,
    requiresPrescription,
  };
}

/**
 * Backend service: get cart for owner. Used in: cart.controller.ts.
 */
export async function getCartForOwner(owner: CartOwnerIdentity) {
  const cart = await findCartByOwner(owner);
  return formatCartResponse(cart);
}

/**
 * Backend service: add item to cart. Used in: cart.controller.ts.
 */
export async function addItemToCart(
  owner: CartOwnerIdentity,
  input: { medicineId: string; quantity: number; replaceCart: boolean }
) {
  if (!mongoose.Types.ObjectId.isValid(input.medicineId)) {
    throw new AppError("Invalid medicine ID.", 400);
  }

  const now = new Date();
  const medicine = await MedicineModel.findOne({
    _id: input.medicineId,
    isDeleted: false,
    expiryDate: { $gt: now },
  }).lean();

  if (!medicine) {
    throw new AppError("Medicine not found or expired.", 404);
  }

  if (medicine.stockQty < input.quantity) {
    throw new AppError(
      medicine.stockQty === 0
        ? "This medicine is currently out of stock."
        : `Only ${medicine.stockQty} unit(s) available in stock.`,
      400
    );
  }

  const pharmacy = await PharmacyModel.findOne({
    _id: medicine.pharmacyId,
    approvalStatus: "approved",
    isSuspended: false,
  }).lean();

  if (!pharmacy) {
    throw new AppError("Pharmacy is currently unavailable.", 404);
  }

  const opStatus = computePharmacyOperationalStatus({
    openingTime: pharmacy.openingTime,
    closingTime: pharmacy.closingTime,
    weeklyOffDay: pharmacy.weeklyOffDay,
    isManuallyClosed: pharmacy.isManuallyClosed,
  });

  if (!opStatus.isOpen) {
    throw new AppError(
      `Cannot order while ${pharmacy.name} is closed (${opStatus.reason}).`,
      400
    );
  }

  const cart = await getOrCreateCart(owner);

  const isDifferentPharmacy =
    cart.pharmacyId &&
    cart.items.length > 0 &&
    cart.pharmacyId.toString() !== pharmacy._id.toString();

  if (isDifferentPharmacy && !input.replaceCart) {
    const currentPharmacy = await PharmacyModel.findById(cart.pharmacyId)
      .select("name")
      .lean();
    throw new AppError(
      `Your cart currently contains medicines from "${
        currentPharmacy?.name ?? "another pharmacy"
      }". Replace your cart to add medicines from "${pharmacy.name}"?`,
      409,
      {
        code: ["DIFFERENT_PHARMACY"],
        currentPharmacyName: [currentPharmacy?.name ?? "another pharmacy"],
        newPharmacyName: [pharmacy.name],
      }
    );
  }

  if (isDifferentPharmacy && input.replaceCart) {
    cart.items = [];
  }

  cart.pharmacyId = pharmacy._id;

  const existingIdx = cart.items.findIndex(
    (item) => item.medicineId.toString() === medicine._id.toString()
  );

  if (existingIdx >= 0) {
    const nextQty = cart.items[existingIdx].quantity + input.quantity;
    if (nextQty > medicine.stockQty) {
      throw new AppError(
        `Cannot exceed available stock (${medicine.stockQty} units).`,
        400
      );
    }
    cart.items[existingIdx].quantity = nextQty;
  } else {
    cart.items.push({
      medicineId: medicine._id,
      quantity: input.quantity,
    });
  }

  await cart.save();
  return formatCartResponse(cart);
}

/**
 * Backend service: update cart item quantity. Used in: cart.controller.ts.
 */
export async function updateCartItemQuantity(
  owner: CartOwnerIdentity,
  medicineId: string,
  quantity: number
) {
  if (!mongoose.Types.ObjectId.isValid(medicineId)) {
    throw new AppError("Invalid medicine ID.", 400);
  }

  const cart = await findCartByOwner(owner);
  if (!cart) {
    throw new AppError("Cart is empty.", 404);
  }

  if (quantity === 0) {
    cart.items = cart.items.filter(
      (item) => item.medicineId.toString() !== medicineId
    );
    if (cart.items.length === 0) {
      cart.pharmacyId = undefined;
    }
    await cart.save();
    return formatCartResponse(cart);
  }

  const medicine = await MedicineModel.findOne({
    _id: medicineId,
    isDeleted: false,
    expiryDate: { $gt: new Date() },
  }).lean();

  if (!medicine) {
    throw new AppError("Medicine is no longer available.", 404);
  }

  if (quantity > medicine.stockQty) {
    throw new AppError(
      `Only ${medicine.stockQty} unit(s) available in stock.`,
      400
    );
  }

  const item = cart.items.find((i) => i.medicineId.toString() === medicineId);
  if (!item) {
    throw new AppError("Item not found in cart.", 404);
  }

  item.quantity = quantity;
  await cart.save();
  return formatCartResponse(cart);
}

/**
 * Backend service: remove cart item. Used in: cart.controller.ts, cart.routes.ts, page.tsx, cartApi.ts.
 */
export async function removeCartItem(
  owner: CartOwnerIdentity,
  medicineId: string
) {
  return updateCartItemQuantity(owner, medicineId, 0);
}

/**
 * Backend service: clear cart for owner. Used in: cart.controller.ts.
 */
export async function clearCartForOwner(owner: CartOwnerIdentity) {
  const cart = await findCartByOwner(owner);
  if (cart) {
    cart.items = [];
    cart.pharmacyId = undefined;
    await cart.save();
  }
  return formatCartResponse(null);
}

/**
 * Backend service: merge guest cart to customer. Used in: auth.controller.ts.
 */
export async function mergeGuestCartToCustomer(
  guestKey: string | undefined,
  customerId: string
): Promise<void> {
  if (!guestKey) return;

  const guestCart = await CartModel.findOne({ guestKey });
  if (!guestCart || guestCart.items.length === 0) {
    if (guestCart) {
      await CartModel.deleteOne({ _id: guestCart._id });
    }
    return;
  }

  const customerCart = await CartModel.findOne({ customerId });

  if (!customerCart || customerCart.items.length === 0) {
    if (customerCart) {
      await CartModel.deleteOne({ _id: customerCart._id });
    }
    guestCart.customerId = new mongoose.Types.ObjectId(customerId);
    guestCart.guestKey = undefined;
    await guestCart.save();
    return;
  }

  const samePharmacy =
    customerCart.pharmacyId &&
    guestCart.pharmacyId &&
    customerCart.pharmacyId.toString() === guestCart.pharmacyId.toString();

  if (samePharmacy) {
    for (const gItem of guestCart.items) {
      const existing = customerCart.items.find(
        (c) => c.medicineId.toString() === gItem.medicineId.toString()
      );
      if (existing) {
        existing.quantity += gItem.quantity;
      } else {
        customerCart.items.push(gItem);
      }
    }
    await customerCart.save();
    await CartModel.deleteOne({ _id: guestCart._id });
    return;
  }

  // Different pharmacy: preserve the latest guest cart per FR-024
  await CartModel.deleteOne({ _id: customerCart._id });
  guestCart.customerId = new mongoose.Types.ObjectId(customerId);
  guestCart.guestKey = undefined;
  await guestCart.save();
}
