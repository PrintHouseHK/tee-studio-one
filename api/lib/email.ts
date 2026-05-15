import { Resend } from "resend";
import { env } from "../lib/env";

const resend = env.resendApiKey ? new Resend(env.resendApiKey) : null;

const FROM_EMAIL = "orders@tee-studio.one";
const TO_EMAIL = "info@print-house.hk";

interface OrderEmailData {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  deliveryCity: string;
  deliveryZip: string;
  deliveryCountry: string;
  shirtColor: string;
  shirtSize: string;
  price: number;
  shippingCost: number;
  currency: string;
  hasBackPrint: boolean;
  frontDesignUrl: string;
  backDesignUrl?: string;
  designScale: number;
  backDesignScale: number;
}

export async function sendOrderNotification(data: OrderEmailData) {
  if (!resend) {
    console.warn("Resend not configured — skipping email notification");
    return;
  }

  try {
    const backPrintInfo = data.hasBackPrint
      ? `Yes (+ front + back) — Back scale: ${data.backDesignScale}%`
      : "No (front only)";

    const addressBlock = [
      data.deliveryAddress,
      data.deliveryCity,
      `${data.deliveryZip}`,
      data.deliveryCountry,
    ].join("\n");

    const shippingLine = data.shippingCost > 0
      ? `<div class="row"><span>Shipping (overseas)</span><span>$${data.shippingCost}.00 ${data.currency}</span></div>`
      : `<div class="row"><span>Shipping</span><span>Free (Hong Kong)</span></div>`;

    const shippingText = data.shippingCost > 0
      ? `Shipping (overseas): $${data.shippingCost}.00 ${data.currency}`
      : `Shipping: Free (Hong Kong)`;

    await resend.emails.send({
      from: `TEE-STUDIO.ONE <${FROM_EMAIL}>`,
      to: [TO_EMAIL],
      subject: `New Order — ${data.orderNumber} — ${data.shirtColor} / ${data.shirtSize}`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; }
    .container { max-width: 600px; margin: 0 auto; padding: 24px; }
    .header { background: #1a1a1a; color: white; padding: 24px; border-radius: 12px 12px 0 0; }
    .header h1 { margin: 0; font-size: 20px; }
    .header p { margin: 4px 0 0; opacity: 0.7; font-size: 14px; }
    .content { background: #f5f7fa; padding: 24px; }
    .section { background: white; padding: 16px; border-radius: 8px; margin-bottom: 16px; }
    .section h3 { margin: 0 0 12px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; }
    .row { display: flex; justify-content: space-between; padding: 4px 0; }
    .row span:first-child { color: #6b7280; }
    .row span:last-child { font-weight: 600; }
    .total { font-size: 18px; border-top: 2px solid #e5e7eb; padding-top: 12px; margin-top: 12px; }
    .links { margin-top: 16px; }
    .links a { display: inline-block; background: #3b82f6; color: white; padding: 10px 20px; border-radius: 6px; text-decoration: none; font-size: 14px; margin-right: 8px; margin-bottom: 8px; }
    .footer { text-align: center; padding: 16px; font-size: 12px; color: #9ca3af; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>New Order Received</h1>
      <p>TEE-STUDIO.ONE — ${data.orderNumber}</p>
    </div>
    <div class="content">
      <div class="section">
        <h3>Customer</h3>
        <div class="row"><span>Name</span><span>${data.customerName}</span></div>
        <div class="row"><span>Email</span><span>${data.customerEmail}</span></div>
        <div class="row"><span>Phone</span><span>${data.customerPhone}</span></div>
      </div>

      <div class="section">
        <h3>Delivery Address</h3>
        <p style="margin:0;white-space:pre-line">${addressBlock}</p>
      </div>

      <div class="section">
        <h3>Order Details</h3>
        <div class="row"><span>Shirt</span><span>${data.shirtColor} / ${data.shirtSize}</span></div>
        <div class="row"><span>Front print scale</span><span>${data.designScale}% of A3</span></div>
        <div class="row"><span>Back print</span><span>${backPrintInfo}</span></div>
        <div class="row"><span>Subtotal</span><span>$${data.price - data.shippingCost}.00 ${data.currency}</span></div>
        ${shippingLine}
        <div class="row total"><span>Total</span><span>$${data.price}.00 ${data.currency}</span></div>
      </div>

      <div class="section links">
        <h3>Design Files</h3>
        <a href="${data.frontDesignUrl}" target="_blank">Download Front</a>
        ${data.backDesignUrl ? `<a href="${data.backDesignUrl}" target="_blank">Download Back</a>` : ""}
      </div>
    </div>
    <div class="footer">
      tee-studio.one — Single Pieces All Day
    </div>
  </div>
</body>
</html>
      `,
      text: `New Order — ${data.orderNumber}

Customer: ${data.customerName}
Email: ${data.customerEmail}
Phone: ${data.customerPhone}

Delivery:
${addressBlock}

Order:
- Shirt: ${data.shirtColor} / ${data.shirtSize}
- Front print: ${data.designScale}% of A3
- Back print: ${backPrintInfo}
- Subtotal: $${data.price - data.shippingCost}.00 ${data.currency}
${shippingText}
- Total: $${data.price}.00 ${data.currency}

Design Files:
- Front: ${data.frontDesignUrl}
${data.backDesignUrl ? `- Back: ${data.backDesignUrl}` : ""}

View in admin dashboard: https://tee-studio.one/admin
`,
    });

    console.log(`Order notification sent for ${data.orderNumber}`);
  } catch (err) {
    console.error("Failed to send order email:", err);
    // Don't throw — email failure should not break order creation
  }
}

export async function sendCustomerConfirmation(data: OrderEmailData) {
  if (!resend) {
    console.warn("Resend not configured — skipping customer confirmation");
    return;
  }

  try {
    const isHongKong = data.deliveryCountry.toLowerCase().includes("hong kong");
    const leadTime = isHongKong
      ? "4-6 working days"
      : "14-21 days";
    const leadTimeHtml = isHongKong
      ? `<strong>4-6 working days</strong> (Hong Kong local delivery)`
      : `<strong>14-21 days</strong> (international delivery)`;

    const backPrintLine = data.hasBackPrint
      ? `<div class="row"><span>Back print</span><span>Yes (+$50)</span></div>`
      : "";

    const shippingLine = data.shippingCost > 0
      ? `<div class="row"><span>Shipping (overseas)</span><span>$${data.shippingCost}.00 ${data.currency}</span></div>`
      : `<div class="row"><span>Shipping</span><span>Free (Hong Kong)</span></div>`;

    await resend.emails.send({
      from: `TEE-STUDIO.ONE <${FROM_EMAIL}>`,
      to: [data.customerEmail],
      subject: `Order Confirmed — ${data.orderNumber} — TEE-STUDIO.ONE`,
      html: `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1a1a1a; }
    .container { max-width: 600px; margin: 0 auto; padding: 24px; }
    .header { background: #1a1a1a; color: white; padding: 24px; border-radius: 12px 12px 0 0; }
    .header h1 { margin: 0; font-size: 20px; }
    .header p { margin: 4px 0 0; opacity: 0.7; font-size: 14px; }
    .banner { background: #dbeafe; border-left: 4px solid #3b82f6; padding: 16px 20px; margin: 0; }
    .banner h2 { margin: 0 0 4px; font-size: 16px; color: #1e40af; }
    .banner p { margin: 0; font-size: 14px; color: #1e40af; }
    .content { background: #f5f7fa; padding: 24px; }
    .section { background: white; padding: 16px; border-radius: 8px; margin-bottom: 16px; }
    .section h3 { margin: 0 0 12px; font-size: 14px; text-transform: uppercase; letter-spacing: 0.05em; color: #6b7280; }
    .row { display: flex; justify-content: space-between; padding: 4px 0; }
    .row span:first-child { color: #6b7280; }
    .row span:last-child { font-weight: 600; }
    .total { font-size: 18px; border-top: 2px solid #e5e7eb; padding-top: 12px; margin-top: 12px; }
    .footer { text-align: center; padding: 16px; font-size: 12px; color: #9ca3af; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>Order Confirmed</h1>
      <p>TEE-STUDIO.ONE — ${data.orderNumber}</p>
    </div>
    <div class="banner">
      <h2>Thank you for your order, ${data.customerName}!</h2>
      <p>Your order has been passed on to our printing partner, <strong>Print House</strong>, and will be dispatched for delivery as soon as it's ready. Estimated delivery: ${leadTimeHtml}.</p>
    </div>
    <div class="content">
      <div class="section">
        <h3>Order Summary</h3>
        <div class="row"><span>Order number</span><span class="mono">${data.orderNumber}</span></div>
        <div class="row"><span>Shirt</span><span>${data.shirtColor} / ${data.shirtSize}</span></div>
        <div class="row"><span>Front print scale</span><span>${data.designScale}% of A3</span></div>
        ${backPrintLine}
        <div class="row"><span>Subtotal</span><span>$${data.price - data.shippingCost}.00 ${data.currency}</span></div>
        ${shippingLine}
        <div class="row total"><span>Total</span><span>$${data.price}.00 ${data.currency}</span></div>
      </div>

      <div class="section">
        <h3>Delivery Address</h3>
        <p style="margin:0">${data.customerName}<br>${data.deliveryAddress}<br>${data.deliveryCity}, ${data.deliveryZip}<br>${data.deliveryCountry}</p>
      </div>

      <div class="section">
        <h3>What happens next?</h3>
        <p style="margin:0; color: #6b7280;">Your order has been passed on to our printing partner, <strong>Print House</strong>. They will print your design using DTF (Direct to Film) technology, press it onto your chosen tee, and dispatch it for delivery as soon as it's ready.</p>
        <p style="margin: 8px 0 0; color: #6b7280;">Estimated delivery: <strong>${leadTime}</strong>.</p>
      </div>
    </div>
    <div class="footer">
      tee-studio.one — Single Pieces All Day<br>
      Questions? Reply to this email or contact us at info@print-house.hk
    </div>
  </div>
</body>
</html>
      `,
      text: `Order Confirmed — ${data.orderNumber} — TEE-STUDIO.ONE

Thank you for your order, ${data.customerName}!

Your order has been passed on to our printing partner, Print House, and will be dispatched for delivery as soon as it's ready.
Estimated delivery: ${leadTime}.

Order Summary:
- Order number: ${data.orderNumber}
- Shirt: ${data.shirtColor} / ${data.shirtSize}
- Front print: ${data.designScale}% of A3
${data.hasBackPrint ? "- Back print: Yes (+$50)\n" : ""}- Subtotal: $${data.price - data.shippingCost}.00 ${data.currency}
${data.shippingCost > 0 ? `- Shipping (overseas): $${data.shippingCost}.00 ${data.currency}` : "- Shipping: Free (Hong Kong)"}
- Total: $${data.price}.00 ${data.currency}

Delivery address:
${data.customerName}
${data.deliveryAddress}
${data.deliveryCity}, ${data.deliveryZip}
${data.deliveryCountry}

What happens next?
Your order has been passed on to our printing partner, Print House. They will print your design using DTF (Direct to Film) technology, press it onto your chosen tee, and dispatch it for delivery as soon as it's ready.

Estimated delivery: ${leadTime}.

Questions? Reply to this email or contact us at info@print-house.hk

tee-studio.one — Single Pieces All Day
`,
    });

    console.log(`Customer confirmation sent to ${data.customerEmail} for ${data.orderNumber}`);
  } catch (err) {
    console.error("Failed to send customer confirmation:", err);
    // Don't throw — email failure should not break order creation
  }
}
