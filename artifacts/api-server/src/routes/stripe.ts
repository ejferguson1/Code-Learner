import { Router } from "express";
import { db } from "../db";
import { invoicesTable, invoiceItemsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { getStripeClient, isStripeConfigured } from "../stripeClient";
import { logger } from "../lib/logger";
import { markInvoicePaid } from "../lib/markInvoicePaid";

const router = Router();

router.get("/stripe/status", (_req, res) => {
  res.json({ configured: isStripeConfigured() });
});

router.post("/stripe/invoices/:id/checkout", async (req, res) => {
  if (!isStripeConfigured()) {
    return res.status(503).json({ error: "Stripe is not configured. Add STRIPE_SECRET_KEY in the admin Payments tab." });
  }

  const invoiceId = parseInt(req.params.id);
  if (isNaN(invoiceId)) {
    return res.status(400).json({ error: "Invalid invoice ID" });
  }

  const [invoice] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, invoiceId));
  if (!invoice) {
    return res.status(404).json({ error: "Invoice not found" });
  }
  if (invoice.status === "paid") {
    return res.status(400).json({ error: "Invoice is already paid" });
  }

  const items = await db.select().from(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, invoiceId));
  if (items.length === 0) {
    return res.status(400).json({ error: "Invoice has no line items" });
  }

  const { successUrl, cancelUrl } = req.body;
  if (!successUrl || !cancelUrl) {
    return res.status(400).json({ error: "successUrl and cancelUrl are required" });
  }

  try {
    const stripe = getStripeClient();

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      line_items: items.map(item => ({
        price_data: {
          currency: "usd",
          unit_amount: Math.round(parseFloat(item.unitPrice as unknown as string) * 100),
          product_data: {
            name: item.amenityName,
          },
        },
        quantity: item.qty,
      })),
      metadata: {
        invoiceId: String(invoiceId),
      },
      success_url: `${successUrl}?session_id={CHECKOUT_SESSION_ID}&invoice_id=${invoiceId}`,
      cancel_url: cancelUrl,
    });

    res.json({ url: session.url, sessionId: session.id });
  } catch (err: any) {
    logger.error({ err }, "Stripe checkout creation failed");
    res.status(500).json({ error: err.message || "Failed to create checkout session" });
  }
});

router.post("/stripe/bulk-checkout", async (req, res) => {
  if (!isStripeConfigured()) {
    return res.status(503).json({ error: "Stripe is not configured. Add STRIPE_SECRET_KEY in the admin Payments tab." });
  }

  const { invoiceIds, successUrl, cancelUrl } = req.body;
  if (!Array.isArray(invoiceIds) || invoiceIds.length === 0) {
    return res.status(400).json({ error: "invoiceIds array required" });
  }
  if (!successUrl || !cancelUrl) {
    return res.status(400).json({ error: "successUrl and cancelUrl are required" });
  }

  const allLineItems: any[] = [];
  const paidInvoiceIds: number[] = [];

  for (const invoiceId of invoiceIds) {
    const id = parseInt(invoiceId);
    const [invoice] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, id));
    if (!invoice || invoice.status === "paid") continue;

    const items = await db.select().from(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, id));
    for (const item of items) {
      allLineItems.push({
        price_data: {
          currency: "usd",
          unit_amount: Math.round(parseFloat(item.unitPrice as unknown as string) * 100),
          product_data: { name: item.amenityName },
        },
        quantity: item.qty,
      });
    }
    paidInvoiceIds.push(id);
  }

  if (allLineItems.length === 0) {
    return res.status(400).json({ error: "No payable invoices found" });
  }

  try {
    const stripe = getStripeClient();
    const session = await stripe.checkout.sessions.create({
      payment_method_types: ["card"],
      mode: "payment",
      line_items: allLineItems,
      metadata: {
        invoiceIds: paidInvoiceIds.join(","),
      },
      success_url: `${successUrl}?session_id={CHECKOUT_SESSION_ID}&invoice_ids=${paidInvoiceIds.join(",")}`,
      cancel_url: cancelUrl,
    });

    res.json({ url: session.url, sessionId: session.id });
  } catch (err: any) {
    logger.error({ err }, "Stripe bulk checkout creation failed");
    res.status(500).json({ error: err.message || "Failed to create checkout session" });
  }
});

export async function handleStripeWebhook(payload: Buffer, sig: string): Promise<void> {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret) {
    logger.warn("STRIPE_WEBHOOK_SECRET not set — skipping webhook signature verification");
    return;
  }

  const stripe = getStripeClient();
  let event: any;

  try {
    event = stripe.webhooks.constructEvent(payload, sig, webhookSecret);
  } catch (err: any) {
    logger.error({ err }, "Stripe webhook signature verification failed");
    throw new Error(`Webhook signature verification failed: ${err.message}`);
  }

  if (event.type === "checkout.session.completed") {
    const session = event.data.object as any;

    // Support single invoiceId and bulk invoiceIds
    const singleId = session.metadata?.invoiceId ? parseInt(session.metadata.invoiceId) : null;
    const bulkIds = session.metadata?.invoiceIds
      ? session.metadata.invoiceIds.split(",").map((s: string) => parseInt(s)).filter((n: number) => !isNaN(n))
      : [];

    const idsToProcess: number[] = singleId ? [singleId] : bulkIds;

    if (idsToProcess.length === 0) {
      logger.warn({ sessionId: session.id }, "Stripe checkout.session.completed missing invoiceId(s) metadata");
      return;
    }

    for (const invoiceId of idsToProcess) {
      await markInvoicePaid(invoiceId);
    }
  }
}

export default router;
