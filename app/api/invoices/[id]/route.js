import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, products, stockMovements, payments, customers } from "@/db/schema.js";
import { eq, and, desc, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    const items = await db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, invoiceId));

    const paymentsResult = await db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, invoiceId))
      .orderBy(desc(payments.paymentDate));

    return NextResponse.json({
      invoice: {
        ...invoice,
        items,
        payments: paymentsResult,
      },
    });
  } catch (error) {
    console.error("Invoice fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    const [existingInvoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (!existingInvoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (existingInvoice.status === "cancelled") {
      return NextResponse.json({ error: "Cannot update a cancelled invoice" }, { status: 400 });
    }

    const body = await request.json();
    const { status, paymentStatus, notes, dueDate, customerId } = body;

    const updateData = { updatedAt: new Date() };

    if (status) updateData.status = status;
    if (paymentStatus) updateData.paymentStatus = paymentStatus;
    if (notes !== undefined) updateData.notes = notes;
    if (dueDate) updateData.dueDate = dueDate ? new Date(dueDate) : null;
    if (customerId) {
      const [customer] = await db.select().from(customers).where(eq(customers.id, customerId)).limit(1);
      if (customer) {
        updateData.customerId = customer.id;
        updateData.customerName = customer.name;
        updateData.customerPhone = customer.phone;
        updateData.customerAddress = customer.address;
        updateData.customerGstin = customer.gstin;
        updateData.customerState = customer.state;
      }
    }

    const [updatedInvoice] = await db
      .update(invoices)
      .set(updateData)
      .where(eq(invoices.id, invoiceId))
      .returning();

    return NextResponse.json({
      success: true,
      invoice: updatedInvoice,
      message: "Invoice updated successfully",
    });
  } catch (error) {
    console.error("Invoice update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const invoiceId = parseInt(id);

    if (isNaN(invoiceId)) {
      return NextResponse.json({ error: "Invalid invoice ID" }, { status: 400 });
    }

    const [existingInvoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (!existingInvoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (existingInvoice.status === "cancelled") {
      return NextResponse.json({ error: "Invoice is already cancelled" }, { status: 400 });
    }

    const body = await request.json();
    const { reason } = body;

    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Cancellation reason is required" }, { status: 400 });
    }

    const items = await db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, invoiceId));

    const invoicePayments = await db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, invoiceId));

    if (invoicePayments.length > 0) {
      return NextResponse.json({ error: "Cannot cancel invoice with existing payments. Refund payments first." }, { status: 400 });
    }

    await db.transaction(async (tx) => {
      for (const item of items) {
        const [product] = await tx
          .select({ stock: products.stock })
          .from(products)
          .where(eq(products.id, item.productId))
          .limit(1);

        if (product) {
          const previousStock = product.stock;
          const newStock = previousStock + item.quantity;

          await tx
            .update(products)
            .set({ stock: newStock, updatedAt: new Date() })
            .where(eq(products.id, item.productId));

          await tx.insert(stockMovements).values({
            productId: item.productId,
            type: "in",
            quantity: item.quantity,
            previousStock,
            newStock,
            reason: `Invoice cancelled: ${existingInvoice.invoiceNumber}`,
            referenceType: "invoice_cancellation",
            referenceId: invoiceId,
            userId: user.id,
          });
        }
      }

      await tx
        .update(invoices)
        .set({
          status: "cancelled",
          paymentStatus: "cancelled",
          cancelledAt: new Date(),
          cancelledBy: user.id,
          cancellationReason: reason.trim(),
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoiceId));
    });

    return NextResponse.json({
      success: true,
      message: "Invoice cancelled successfully. Stock restored.",
    });
  } catch (error) {
    console.error("Invoice cancellation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}