/**
 * Customer HTTP controllers for managing customer profile details and saved delivery addresses.
 */
import { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse";
import {
  createCustomerAddress,
  deleteCustomerAddress,
  getCustomerProfile,
  listCustomerAddresses,
  setDefaultCustomerAddress,
  updateCustomerAddress,
  updateCustomerProfile,
} from "./customer.service";
import {
  addressInputSchema,
  updateAddressSchema,
  updateCustomerProfileSchema,
} from "./customer.validation";

/**
 * Express HTTP controller: get customer profile controller. Used in: customer.routes.ts.
 */
export async function getCustomerProfileController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Load profile for the authenticated customer.
    const user = await getCustomerProfile(req.user!.id);
    sendSuccess(res, { user }, "Customer profile fetched.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update customer profile controller. Used in: customer.routes.ts.
 */
export async function updateCustomerProfileController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate editable profile fields (name, email) and persist changes.
    const body = updateCustomerProfileSchema.parse(req.body);
    const user = await updateCustomerProfile(req.user!.id, body);
    sendSuccess(res, { user }, "Profile updated successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: list customer addresses controller. Used in: customer.routes.ts.
 */
export async function listCustomerAddressesController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Fetch all saved delivery addresses for the current customer.
    const addresses = await listCustomerAddresses(req.user!.id);
    sendSuccess(res, { addresses }, "Addresses fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: create customer address controller. Used in: customer.routes.ts.
 */
export async function createCustomerAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate address payload and create a new saved address record.
    const body = addressInputSchema.parse(req.body);
    const address = await createCustomerAddress(req.user!.id, body);
    sendSuccess(res, { address }, "Address added successfully.", 201);
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: update customer address controller. Used in: customer.routes.ts.
 */
export async function updateCustomerAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Validate partial address fields and apply updates to the matching customer address.
    const body = updateAddressSchema.parse(req.body);
    const address = await updateCustomerAddress(
      req.user!.id,
      String(req.params.id),
      body
    );
    sendSuccess(res, { address }, "Address updated successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: set default customer address controller. Used in: customer.routes.ts.
 */
export async function setDefaultCustomerAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Promote the selected address as the customer's default delivery address.
    const address = await setDefaultCustomerAddress(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, { address }, "Default address updated.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: delete customer address controller. Used in: customer.routes.ts.
 */
export async function deleteCustomerAddressController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    // Delete the target address and promote another address to default if needed.
    const result = await deleteCustomerAddress(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, result, "Address deleted successfully.");
  } catch (error) {
    next(error);
  }
}
