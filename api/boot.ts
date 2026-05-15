import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import type { HttpBindings } from "@hono/node-server";
import { fetchRequestHandler } from "@trpc/server/adapters/fetch";
import { appRouter } from "./router";
import { createContext } from "./context";
import { env } from "./lib/env";
import { createOAuthCallbackHandler } from "./kimi/auth";
import { Paths } from "@contracts/constants";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { getDb } from "./queries/connection";
import { orders } from "@db/schema";
import { eq } from "drizzle-orm";

const app = new Hono<{ Bindings: HttpBindings }>();

app.use(bodyLimit({ maxSize: 50 * 1024 * 1024 }));
app.get(Paths.oauthCallback, createOAuthCallbackHandler());

// ─── R2 / S3 Storage Client ───
const s3Client = env.r2AccountId
  ? new S3Client({
      region: "auto",
      endpoint: `https://${env.r2AccountId}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: env.r2AccessKeyId,
        secretAccessKey: env.r2SecretAccessKey,
      },
    })
  : null;

// ─── Airwallex Authentication ───
const AIRWALLEX_API_BASE = env.isProduction
  ? "https://api.airwallex.com"
  : "https://api-demo.airwallex.com";

let airwallexToken: { token: string; expiresAt: number } | null = null;

async function getAirwallexToken(): Promise<string> {
  // Reuse cached token if valid
  if (airwallexToken && airwallexToken.expiresAt > Date.now()) {
    return airwallexToken.token;
  }

  const res = await fetch(`${AIRWALLEX_API_BASE}/api/v1/authentication/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      api_key: env.airwallexApiKey,
      client_id: env.airwallexClientId,
    }),
  });

  const data = (await res.json()) as { token: string; expires_at: number };
  airwallexToken = {
    token: data.token,
    expiresAt: (data.expires_at * 1000) - 60000, // 1 min buffer
  };
  return data.token;
}

// ─── File Upload → R2 ───
app.post("/api/upload", async (c) => {
  const formData = await c.req.formData();
  const file = formData.get("file") as File;
  if (!file) return c.json({ error: "No file uploaded" }, 400);

  const buffer = Buffer.from(await file.arrayBuffer());
  const fileName = `${Date.now()}-${Math.random().toString(36).substring(2, 15)}-${file.name}`;

  // If R2 is configured, upload there
  if (s3Client && env.r2BucketName) {
    try {
      const key = `uploads/${fileName}`;
      await s3Client.send(
        new PutObjectCommand({
          Bucket: env.r2BucketName,
          Key: key,
          Body: buffer,
          ContentType: file.type || "image/png",
        })
      );
      const publicUrl = env.r2PublicUrl
        ? `${env.r2PublicUrl.replace(/\/$/, "")}/${key}`
        : `https://${env.r2AccountId}.r2.cloudflarestorage.com/${env.r2BucketName}/${key}`;
      return c.json({ url: publicUrl });
    } catch (err) {
      console.error("R2 upload failed:", err);
      // Fall through to local filesystem as fallback
    }
  }

  // Fallback: local filesystem (dev mode)
  const { writeFileSync, mkdirSync, existsSync } = await import("fs");
  const { join } = await import("path");
  const uploadsDir = join(process.cwd(), "public", "uploads");
  if (!existsSync(uploadsDir)) mkdirSync(uploadsDir, { recursive: true });
  const filePath = join(uploadsDir, fileName);
  writeFileSync(filePath, buffer);
  return c.json({ url: `/uploads/${fileName}` });
});

// ─── Airwallex Checkout: Create PaymentIntent ───
app.post("/api/checkout", async (c) => {
  if (!env.airwallexClientId || !env.airwallexApiKey) {
    return c.json({ error: "Airwallex not configured" }, 500);
  }

  try {
    const body = await c.req.json();
    const {
      orderNumber,
      price,
      currency,
      customerEmail,
      frontDesignUrl,
      backDesignUrl,
      shirtColor,
      shirtSize,
      shippingCost,
      country,
    } = body;

    const origin = c.req.header("origin") || `https://${c.req.header("host")}`;
    const token = await getAirwallexToken();

    // Create PaymentIntent
    const requestId = `req-${Date.now()}`;
    const res = await fetch(`${AIRWALLEX_API_BASE}/api/v1/pa/payment_intents/create`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        "x-api-version": "2.0",
        "x-client-id": env.airwallexClientId,
        "x-request-id": requestId,
      },
      body: JSON.stringify({
        amount: price,
        currency: currency.toUpperCase(),
        merchant_order_id: orderNumber,
        customer_id: `c_${orderNumber}`,
        email: customerEmail,
        return_url: `${origin}/?checkout=success&order=${orderNumber}`,
        request_id: requestId,
        descriptor: `TEE-STUDIO.ONE ${shirtColor}/${shirtSize}`,
        metadata: {
          orderNumber,
          frontDesignUrl: frontDesignUrl || "",
          backDesignUrl: backDesignUrl || "",
          country: country || "",
          shippingCost: shippingCost || 0,
        },
      }),
    });

    const data = (await res.json()) as any;
    if (!data.client_secret || !data.id) {
      console.error("Airwallex create intent failed:", data);
      return c.json({ error: "Failed to create payment intent" }, 500);
    }

    return c.json({
      intentId: data.id,
      clientSecret: data.client_secret,
      currency: currency.toUpperCase(),
    });
  } catch (err) {
    console.error("Checkout error:", err);
    return c.json({ error: "Checkout failed" }, 500);
  }
});

// ─── Airwallex Webhook ───
app.post("/api/webhooks/airwallex", async (c) => {
  const body = await c.req.json();
  const signature = c.req.header("x-airwallex-signature") || "";

  // Verify signature if secret is configured
  if (env.airwallexWebhookSecret && signature) {
    const { createHmac } = await import("crypto");
    const payload = JSON.stringify(body);
    const expected = createHmac("sha256", env.airwallexWebhookSecret)
      .update(payload)
      .digest("hex");
    if (signature !== expected) {
      return c.json({ error: "Invalid signature" }, 400);
    }
  }

  const event = body.name || body.event_type;
  const intent = body.data || body;

  if (event === "payment_intent.succeeded" || event === "payment_intent.payment_success") {
    const orderNumber = intent.merchant_order_id || intent.metadata?.orderNumber;

    if (orderNumber) {
      try {
        const db = getDb();
        await db
          .update(orders)
          .set({
            paymentStatus: "completed",
            status: "paid",
            paymentMethod: "airwallex_card",
          })
          .where(eq(orders.orderNumber, orderNumber));
        console.log(`Payment confirmed for order ${orderNumber}`);
      } catch (err) {
        console.error("Failed to update order:", err);
      }
    }
  }

  return c.json({ received: true });
});

// ─── tRPC ───
app.use("/api/trpc/*", async (c) => {
  return fetchRequestHandler({
    endpoint: "/api/trpc",
    req: c.req.raw,
    router: appRouter,
    createContext,
  });
});
app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

export default app;

if (env.isProduction) {
  const { serve } = await import("@hono/node-server");
  const { serveStaticFiles } = await import("./lib/vite");
  serveStaticFiles(app);

  const port = parseInt(process.env.PORT || "3000");
  serve({ fetch: app.fetch, port }, () => {
    console.log(`Server running on http://localhost:${port}/`);
  });
}
