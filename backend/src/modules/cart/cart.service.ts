/**
 * Cart domain service handling inventory-reserving cart operations, response formatting,
 * expired guest cart cleanup, and guest-to-customer cart merging upon login.
 */
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { MedicineModel } from "../medicines/medicine.model";
import { PharmacyModel } from "../pharmacies/pharmacy.model";
import { computePharmacyOperationalStatus } from "../pharmacies/pharmacyStatus";
import { CartModel, ICart, ICartItem } from "./cart.model";

// Guest carts expire after 2 days of inactivity so reserved stock is released.
const GUEST_CART_TTL_MS = 2 * 24 * 60 * 60 * 1000; // 2 days

// Identifies either an authenticated customer or an anonymous guest session.
export interface CartOwnerIdentity {
  customerId?: string;
  guestKey?: string;
}

// Compute the rolling expiration timestamp for a guest cart.
function getGuestExpiryDate(): Date {
  return new Date(Date.now() + GUEST_CART_TTL_MS);
}

/**
 * Restore reserved stock back to MedicineModel for a list of cart items.
 */
async function restoreCartItemsStock(items: ICartItem[]): Promise<void> {
  for (const item of items) {
    if (item.quantity > 0) {
      await MedicineModel.updateOne(
        { _id: item.medicineId },
        { $inc: { stockQty: item.quantity } }
      );
    }
  }
}

/**
 * Atomically reserve (decrement) stockQty on MedicineModel.
 */
async function reserveMedicineStock(
  medicineId: string | mongoose.Types.ObjectId,
  quantity: number
) {
  const now = new Date();
  // Atomic guard ensures stock cannot go negative and expired/deleted medicines are rejected.
  return MedicineModel.findOneAndUpdate(
    {
      _id: medicineId,
      isDeleted: false,
      expiryDate: { $gt: now },
      stockQty: { $gte: quantity },
    },
    { $inc: { stockQty: -quantity } },
    { new: true }
  ).lean();
}

/**
 * Restore stock and delete all expired guest carts (older than 2 days).
 */
export async function cleanupExpiredGuestCarts(): Promise<number> {
  const now = new Date();
  const expiredCarts = await CartModel.find({
    guestKey: { $exists: true, $ne: null },
    expiresAt: { $lte: now },
  });

  // Return reserved quantities back to medicine inventory before deleting each cart.
  for (const cart of expiredCarts) {
    if (cart.items.length > 0) {
      await restoreCartItemsStock(cart.items);
    }
    await CartModel.deleteOne({ _id: cart._id });
  }

  return expiredCarts.length;
}

/**
 * Backend service: find cart by owner (auto-restores & clears expired guest carts).
 */
async function findCartByOwner(owner: CartOwnerIdentity): Promise<ICart | null> {
  if (owner.customerId) {
    return CartModel.findOne({ customerId: owner.customerId });
  }
  if (owner.guestKey) {
    const cart = await CartModel.findOne({ guestKey: owner.guestKey });
    if (!cart) return null;

    // Lazy expiration check: release stock and purge stale guest carts on access.
    if (cart.expiresAt && cart.expiresAt <= new Date()) {
      if (cart.items.length > 0) {
        await restoreCartItemsStock(cart.items);
      }
      await CartModel.deleteOne({ _id: cart._id });
      return null;
    }

    return cart;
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
      expiresAt: getGuestExpiryDate(),
    });
  }
  throw new AppError("Cart session could not be initialized.", 400);
}

/**
 * Backend service: format cart response.
 */
export async function formatCartResponse(cart: ICart | null) {
  // Return an empty cart payload when no cart, pharmacy, or line items exist.
  if (!cart || !cart.pharmacyId || cart.items.length === 0) {
    return {
      pharmacy: null,
      items: [],
      subtotal: 0,
      totalItems: 0,
      requiresPrescription: false,
    };
  }

  // Verify the associated pharmacy is still approved and active.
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

  // Load non-deleted, non-expired medicines for the cart items in a single query.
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

  // Compute line totals, max selectable stock, and prescription requirement flags.
  const formattedItems = cart.items
    .map((item) => {
      const med = medMap.get(item.medicineId.toString());
      if (!med || item.quantity <= 0) return null;

      const qty = item.quantity;
      const remainingStock = med.stockQty;
      const maxStock = qty + remainingStock;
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
        remainingStock,
        maxStock,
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
 * Backend service: add item to cart (reserves stock immediately). Used in: cart.controller.ts.
 */
export async function addItemToCart(
  owner: CartOwnerIdentity,
  input: { medicineId: string; quantity: number; replaceCart: boolean }
) {
  if (!mongoose.Types.ObjectId.isValid(input.medicineId)) {
    throw new AppError("Invalid medicine ID.", 400);
  }

  // Validate medicine exists, is not deleted/expired, and has sufficient stock.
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

  // Ensure the medicine's pharmacy is approved, unsuspended, and currently open.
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

  // Enforce single-pharmacy cart rule unless the client explicitly confirms replaceCart.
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

  // Atomically reserve stock before mutating cart items.
  const reserved = await reserveMedicineStock(medicine._id, input.quantity);
  if (!reserved) {
    const latest = await MedicineModel.findById(medicine._id)
      .select("stockQty")
      .lean();
    const available = latest?.stockQty ?? 0;
    throw new AppError(
      available === 0
        ? "This medicine is currently out of stock."
        : `Only ${available} unit(s) available in stock.`,
      400
    );
  }

  try {
    // Release items from the previous pharmacy if replacing the cart.
    if (isDifferentPharmacy && input.replaceCart) {
      await restoreCartItemsStock(cart.items);
      cart.items = [];
    }

    cart.pharmacyId = pharmacy._id;
    if (owner.guestKey) {
      cart.expiresAt = getGuestExpiryDate();
    }

    const existingIdx = cart.items.findIndex(
      (item) => item.medicineId.toString() === medicine._id.toString()
    );

    if (existingIdx >= 0) {
      cart.items[existingIdx].quantity += input.quantity;
    } else {
      cart.items.push({
        medicineId: medicine._id,
        quantity: input.quantity,
      });
    }

    await cart.save();
    return formatCartResponse(cart);
  } catch (error) {
    // Compensate by returning reserved stock if saving the cart fails.
    await MedicineModel.updateOne(
      { _id: medicine._id },
      { $inc: { stockQty: input.quantity } }
    );
    throw error;
  }
}

/**
 * Backend service: update cart item quantity (adjusts reserved stock). Used in: cart.controller.ts.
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

  const item = cart.items.find((i) => i.medicineId.toString() === medicineId);
  if (!item) {
    throw new AppError("Item not found in cart.", 404);
  }

  // Setting quantity to 0 removes the item and restores all of its reserved stock.
  if (quantity === 0) {
    const qtyToRestore = item.quantity;
    cart.items = cart.items.filter(
      (i) => i.medicineId.toString() !== medicineId
    );
    if (cart.items.length === 0) {
      cart.pharmacyId = undefined;
    }
    if (owner.guestKey) {
      cart.expiresAt = getGuestExpiryDate();
    }
    await cart.save();
    await MedicineModel.updateOne(
      { _id: medicineId },
      { $inc: { stockQty: qtyToRestore } }
    );
    return formatCartResponse(cart);
  }

  // Compute stock delta: reserve additional units when increasing, release when decreasing.
  const delta = quantity - item.quantity;

  if (delta > 0) {
    const reserved = await reserveMedicineStock(medicineId, delta);
    if (!reserved) {
      const latest = await MedicineModel.findOne({
        _id: medicineId,
        isDeleted: false,
        expiryDate: { $gt: new Date() },
      })
        .select("stockQty")
        .lean();

      if (!latest) {
        throw new AppError("Medicine is no longer available.", 404);
      }

      const maxAllowed = item.quantity + latest.stockQty;
      throw new AppError(
        `Only ${latest.stockQty} additional unit(s) available in stock (maximum ${maxAllowed}).`,
        400
      );
    }
  } else if (delta < 0) {
    await MedicineModel.updateOne(
      { _id: medicineId },
      { $inc: { stockQty: -delta } }
    );
  }

  item.quantity = quantity;
  if (owner.guestKey) {
    cart.expiresAt = getGuestExpiryDate();
  }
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
 * Backend service: clear cart for owner and restore reserved stock. Used in: cart.controller.ts.
 */
export async function clearCartForOwner(owner: CartOwnerIdentity) {
  const cart = await findCartByOwner(owner);
  if (cart) {
    if (cart.items.length > 0) {
      await restoreCartItemsStock(cart.items);
    }
    cart.items = [];
    cart.pharmacyId = undefined;
    if (owner.guestKey) {
      cart.expiresAt = getGuestExpiryDate();
    }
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
  if (!guestCart) return;

  // Discard expired guest carts after restoring their reserved stock.
  if (guestCart.expiresAt && guestCart.expiresAt <= new Date()) {
    if (guestCart.items.length > 0) {
      await restoreCartItemsStock(guestCart.items);
    }
    await CartModel.deleteOne({ _id: guestCart._id });
    return;
  }

  if (guestCart.items.length === 0) {
    await CartModel.deleteOne({ _id: guestCart._id });
    return;
  }

  const customerCart = await CartModel.findOne({ customerId });

  // If the customer has no active items, promote the guest cart to belong to the customer.
  if (!customerCart || customerCart.items.length === 0) {
    if (customerCart) {
      await CartModel.deleteOne({ _id: customerCart._id });
    }
    guestCart.customerId = new mongoose.Types.ObjectId(customerId);
    guestCart.guestKey = undefined;
    guestCart.expiresAt = undefined;
    await guestCart.save();
    return;
  }

  const samePharmacy =
    customerCart.pharmacyId &&
    guestCart.pharmacyId &&
    customerCart.pharmacyId.toString() === guestCart.pharmacyId.toString();

  // Same pharmacy: combine quantities into the existing customer cart.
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

  // Different pharmacy: restore old customer cart stock before replacing with guest cart
  await restoreCartItemsStock(customerCart.items);
  await CartModel.deleteOne({ _id: customerCart._id });
  guestCart.customerId = new mongoose.Types.ObjectId(customerId);
  guestCart.guestKey = undefined;
  guestCart.expiresAt = undefined;
  await guestCart.save();
}
