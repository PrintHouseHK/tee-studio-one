import { z } from "zod";
import { createRouter, publicQuery, adminQuery } from "./middleware";
import {
  createOrder,
  getOrderByNumber,
  listOrders,
  updateOrderStatus,
} from "./queries/orders";
import { sendOrderNotification, sendCustomerConfirmation } from "./lib/email";

export const orderRouter = createRouter({
  create: publicQuery
    .input(
      z.object({
        orderNumber: z.string().min(1),
        shirtColor: z.string().min(1),
        shirtSize: z.string().min(1),

        // Front design
        designFileUrl: z.string().min(1),
        designScale: z.number().default(100),
        designPosXPct: z.number().default(0),
        designPosYPct: z.number().default(0),
        // Production dims (mm)
        designPrintWidthMm: z.number().default(0),
        designPrintHeightMm: z.number().default(0),
        designOffsetXMm: z.number().default(0),
        designOffsetYMm: z.number().default(0),

        // Back design
        hasBackPrint: z.number().default(0),
        backDesignFileUrl: z.string().optional(),
        backDesignScale: z.number().default(100),
        backDesignPosXPct: z.number().default(0),
        backDesignPosYPct: z.number().default(0),
        // Production dims for back (mm)
        backDesignPrintWidthMm: z.number().default(0),
        backDesignPrintHeightMm: z.number().default(0),
        backDesignOffsetXMm: z.number().default(0),
        backDesignOffsetYMm: z.number().default(0),

        customerName: z.string().min(1),
        customerEmail: z.string().email(),
        deliveryPhone: z.string().min(1),
        deliveryAddress: z.string().min(1),
        deliveryCity: z.string().min(1),
        deliveryZip: z.string().min(1),
        deliveryCountry: z.string().min(1),
        price: z.number().min(0),
        currency: z.string().default("HKD"),
        paymentMethod: z.string().optional(),
        stripeSessionId: z.string().optional(),
        notes: z.string().optional(),
      })
    )
    .mutation(async ({ input }) => {
      await createOrder({
        ...input,
        paymentMethod: input.paymentMethod ?? null,
        notes: input.notes ?? null,
        backDesignFileUrl: input.backDesignFileUrl ?? null,
      });

      // Send admin notification
      await sendOrderNotification({
        orderNumber: input.orderNumber,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.deliveryPhone,
        deliveryAddress: input.deliveryAddress,
        deliveryCity: input.deliveryCity,
        deliveryZip: input.deliveryZip,
        deliveryCountry: input.deliveryCountry,
        shirtColor: input.shirtColor,
        shirtSize: input.shirtSize,
        price: input.price,
        shippingCost: input.deliveryCountry === "Hong Kong" ? 0 : 78,
        currency: input.currency,
        hasBackPrint: input.hasBackPrint === 1,
        frontDesignUrl: input.designFileUrl,
        backDesignUrl: input.backDesignFileUrl,
        designScale: input.designScale,
        backDesignScale: input.backDesignScale,
      });

      // Send customer confirmation
      await sendCustomerConfirmation({
        orderNumber: input.orderNumber,
        customerName: input.customerName,
        customerEmail: input.customerEmail,
        customerPhone: input.deliveryPhone,
        deliveryAddress: input.deliveryAddress,
        deliveryCity: input.deliveryCity,
        deliveryZip: input.deliveryZip,
        deliveryCountry: input.deliveryCountry,
        shirtColor: input.shirtColor,
        shirtSize: input.shirtSize,
        price: input.price,
        shippingCost: input.deliveryCountry === "Hong Kong" ? 0 : 78,
        currency: input.currency,
        hasBackPrint: input.hasBackPrint === 1,
        frontDesignUrl: input.designFileUrl,
        backDesignUrl: input.backDesignFileUrl,
        designScale: input.designScale,
        backDesignScale: input.backDesignScale,
      });

      return { success: true, orderNumber: input.orderNumber };
    }),

  getByNumber: publicQuery
    .input(z.object({ orderNumber: z.string() }))
    .query(async ({ input }) => {
      const order = await getOrderByNumber(input.orderNumber);
      if (!order) {
        throw new Error("Order not found");
      }
      return order;
    }),

  list: adminQuery.query(async () => {
    return listOrders();
  }),

  updateStatus: adminQuery
    .input(z.object({ id: z.number(), status: z.string() }))
    .mutation(async ({ input }) => {
      await updateOrderStatus(input.id, input.status);
      return { success: true };
    }),
});
