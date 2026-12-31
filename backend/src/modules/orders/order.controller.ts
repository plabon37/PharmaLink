import { NextFunction, Request, Response } from "express";
import { sendSuccess } from "../../utils/apiResponse";
import {
  acceptPharmacyOrder,
  cancelOrderAsCustomer,
  cancelPharmacyOrder,
  completeSslCommerzDemoPayment,
  initSslCommerzDemoPayment,
  listCustomerOrders,
  listPharmacyOrders,
  markPharmacyOrderDelivered,
} from "./order.service";
import {
  completeDemoPaymentSchema,
  initDemoPaymentSchema,
  listPharmacyOrdersQuerySchema,
} from "./order.validation";

/**
 * Express HTTP controller: init ssl commerz demo controller. Used in: order.routes.ts.
 */
export async function initSslCommerzDemoController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = initDemoPaymentSchema.parse(req.body);
    const { idempotencyKey, ...checkoutInput } = body;
    const session = await initSslCommerzDemoPayment(
      req.user!.id,
      checkoutInput,
      idempotencyKey
    );
    sendSuccess(res, { session }, "SSLCommerz demo payment initialized.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: complete ssl commerz demo controller. Used in: order.routes.ts.
 */
export async function completeSslCommerzDemoController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const body = completeDemoPaymentSchema.parse(req.body);
    const { transactionId, paymentChannel, paymentAccount, ...checkoutInput } =
      body;
    const order = await completeSslCommerzDemoPayment(
      req.user!.id,
      checkoutInput,
      transactionId,
      paymentChannel,
      paymentAccount
    );
    sendSuccess(
      res,
      { order },
      "Demo payment verified and order placed successfully.",
      201
    );
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: list customer orders controller. Used in: order.routes.ts.
 */
export async function listCustomerOrdersController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const orders = await listCustomerOrders(req.user!.id);
    sendSuccess(res, { orders }, "Customer orders fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: cancel customer order controller. Used in: order.routes.ts.
 */
export async function cancelCustomerOrderController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const order = await cancelOrderAsCustomer(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, { order }, "Order cancelled and stock restored.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: list pharmacy orders controller. Used in: pharmacy.routes.ts.
 */
export async function listPharmacyOrdersController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const query = listPharmacyOrdersQuerySchema.parse(req.query);
    const result = await listPharmacyOrders(req.user!.id, query);
    sendSuccess(res, result, "Pharmacy orders fetched successfully.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: accept pharmacy order controller. Used in: pharmacy.routes.ts.
 */
export async function acceptPharmacyOrderController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const order = await acceptPharmacyOrder(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, { order }, "Order confirmed.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: cancel pharmacy order controller. Used in: pharmacy.routes.ts.
 */
export async function cancelPharmacyOrderController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const order = await cancelPharmacyOrder(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, { order }, "Order cancelled and stock restored.");
  } catch (error) {
    next(error);
  }
}

/**
 * Express HTTP controller: deliver pharmacy order controller. Used in: pharmacy.routes.ts.
 */
export async function deliverPharmacyOrderController(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const order = await markPharmacyOrderDelivered(
      req.user!.id,
      String(req.params.id)
    );
    sendSuccess(res, { order }, "Order marked as Delivered.");
  } catch (error) {
    next(error);
  }
}
