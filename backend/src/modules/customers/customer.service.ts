/**
 * Customer domain service providing profile retrieval/updates and address book CRUD
 * with automatic default-address management.
 */
import mongoose from "mongoose";
import { AppError } from "../../utils/AppError";
import { UserModel } from "../users/user.model";
import { AddressModel, IAddress } from "./address.model";

/**
 * Backend service: format address.
 */
function formatAddress(addr: IAddress) {
  return {
    id: addr._id.toString(),
    fullName: addr.fullName,
    mobile: addr.mobile,
    division: addr.division,
    district: addr.district,
    area: addr.area,
    fullAddress: addr.fullAddress,
    houseRoad: addr.houseRoad,
    deliveryInstructions: addr.deliveryInstructions ?? "",
    latitude: addr.latitude ?? null,
    longitude: addr.longitude ?? null,
    isDefault: addr.isDefault,
    createdAt: addr.createdAt.toISOString(),
  };
}

/**
 * Backend service: get customer profile. Used in: customer.controller.ts, customer.routes.ts, page.tsx, page.tsx.
 */
export async function getCustomerProfile(customerId: string) {
  const user = await UserModel.findById(customerId).lean();
  if (!user || user.role !== "customer") {
    throw new AppError("Customer account not found.", 404);
  }
  return {
    id: user._id.toString(),
    role: user.role,
    name: user.name,
    email: user.email,
    mobile: user.mobile ?? "",
    accountStatus: user.accountStatus,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * Backend service: update customer profile. Used in: customer.controller.ts, customer.routes.ts, customer.validation.ts, page.tsx.
 */
export async function updateCustomerProfile(
  customerId: string,
  input: { name: string; email: string }
) {
  const user = await UserModel.findById(customerId);
  if (!user || user.role !== "customer") {
    throw new AppError("Customer account not found.", 404);
  }
  // Normalize email casing before saving.
  user.name = input.name;
  user.email = input.email.toLowerCase();
  await user.save();

  return {
    id: user._id.toString(),
    role: user.role,
    name: user.name,
    email: user.email,
    mobile: user.mobile ?? "",
    accountStatus: user.accountStatus,
    createdAt: user.createdAt.toISOString(),
  };
}

/**
 * Backend service: list customer addresses. Used in: customer.controller.ts, customer.routes.ts, page.tsx, page.tsx.
 */
export async function listCustomerAddresses(customerId: string) {
  // Default address is returned first, followed by most recently created addresses.
  const addresses = await AddressModel.find({ customerId }).sort({
    isDefault: -1,
    createdAt: -1,
  });
  return addresses.map(formatAddress);
}

/**
 * Backend service: create customer address. Used in: customer.controller.ts, customer.routes.ts, page.tsx, customerApi.ts.
 */
export async function createCustomerAddress(
  customerId: string,
  input: {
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
) {
  // Automatically make the customer's first address the default.
  const existingCount = await AddressModel.countDocuments({ customerId });
  const shouldBeDefault = existingCount === 0 || Boolean(input.isDefault);

  // Clear previous default flag if this new address becomes default.
  if (shouldBeDefault) {
    await AddressModel.updateMany(
      { customerId, isDefault: true },
      { $set: { isDefault: false } }
    );
  }

  const address = await AddressModel.create({
    customerId: new mongoose.Types.ObjectId(customerId),
    fullName: input.fullName,
    mobile: input.mobile,
    division: input.division,
    district: input.district,
    area: input.area,
    fullAddress: input.fullAddress,
    houseRoad: input.houseRoad,
    deliveryInstructions: input.deliveryInstructions,
    latitude: input.latitude,
    longitude: input.longitude,
    isDefault: shouldBeDefault,
  });

  return formatAddress(address);
}

/**
 * Backend service: update customer address. Used in: customer.controller.ts, customer.routes.ts, page.tsx, customerApi.ts.
 */
export async function updateCustomerAddress(
  customerId: string,
  addressId: string,
  input: Partial<{
    fullName: string;
    mobile: string;
    division: string;
    district: string;
    area: string;
    fullAddress: string;
    houseRoad: string;
    deliveryInstructions: string;
    latitude: number;
    longitude: number;
    isDefault: boolean;
  }>
) {
  if (!mongoose.Types.ObjectId.isValid(addressId)) {
    throw new AppError("Invalid address ID.", 400);
  }

  const address = await AddressModel.findOne({
    _id: addressId,
    customerId,
  });

  if (!address) {
    throw new AppError("Address not found.", 404);
  }

  // Unset existing default on other addresses if this address is being promoted.
  if (input.isDefault) {
    await AddressModel.updateMany(
      { customerId, _id: { $ne: address._id }, isDefault: true },
      { $set: { isDefault: false } }
    );
  }

  // Apply only provided fields to preserve unspecified attributes.
  if (input.fullName !== undefined) address.fullName = input.fullName;
  if (input.mobile !== undefined) address.mobile = input.mobile;
  if (input.division !== undefined) address.division = input.division;
  if (input.district !== undefined) address.district = input.district;
  if (input.area !== undefined) address.area = input.area;
  if (input.fullAddress !== undefined) address.fullAddress = input.fullAddress;
  if (input.houseRoad !== undefined) address.houseRoad = input.houseRoad;
  if (input.deliveryInstructions !== undefined) {
    address.deliveryInstructions = input.deliveryInstructions;
  }
  if (input.latitude !== undefined) address.latitude = input.latitude;
  if (input.longitude !== undefined) address.longitude = input.longitude;
  if (input.isDefault !== undefined) address.isDefault = input.isDefault;

  await address.save();
  return formatAddress(address);
}

/**
 * Backend service: set default customer address. Used in: customer.controller.ts, customer.routes.ts, page.tsx, customerApi.ts.
 */
export async function setDefaultCustomerAddress(
  customerId: string,
  addressId: string
) {
  if (!mongoose.Types.ObjectId.isValid(addressId)) {
    throw new AppError("Invalid address ID.", 400);
  }

  const address = await AddressModel.findOne({ _id: addressId, customerId });
  if (!address) {
    throw new AppError("Address not found.", 404);
  }

  // Ensure only one address per customer carries isDefault = true.
  await AddressModel.updateMany(
    { customerId, _id: { $ne: address._id }, isDefault: true },
    { $set: { isDefault: false } }
  );

  address.isDefault = true;
  await address.save();
  return formatAddress(address);
}

/**
 * Backend service: delete customer address. Used in: customer.controller.ts, customer.routes.ts, page.tsx, customerApi.ts.
 */
export async function deleteCustomerAddress(
  customerId: string,
  addressId: string
) {
  if (!mongoose.Types.ObjectId.isValid(addressId)) {
    throw new AppError("Invalid address ID.", 400);
  }

  const address = await AddressModel.findOneAndDelete({
    _id: addressId,
    customerId,
  });

  if (!address) {
    throw new AppError("Address not found.", 404);
  }

  // Promote the newest remaining address to default if the deleted one was default.
  if (address.isDefault) {
    const newest = await AddressModel.findOne({ customerId }).sort({
      createdAt: -1,
    });
    if (newest) {
      newest.isDefault = true;
      await newest.save();
    }
  }

  return { id: addressId, deleted: true };
}
