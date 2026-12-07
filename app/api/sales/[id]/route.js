import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, products, stockMovements } from "@/db/schema.js";
import { eq, and, desc } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const saleId = parseInt(id);

    if (isNaN(saleId)) {
      return NextResponse.json({ error: "Invalid sale ID" }, { status: 400 });
    }

    const [sale] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, saleId))
      .limit(1);

    if (!sale) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    const items = await db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, saleId));

    const paymentsResult = await db
      .select()
      .from(payments)
      .where(eq(payments.invoiceId, saleId))
      .orderBy(desc(payments.paymentDate));

    return NextResponse.json({
      sale: {
        ...sale,
        items,
        payments: paymentsResult,
      },
    });
  } catch (error) {
    console.error("Sale fetch error:", error);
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
    const saleId = parseInt(id);

    if (isNaN(saleId)) {
      return NextResponse.json({ error: "Invalid sale ID" }, { status: 400 });
    }

    const [existingSale] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, saleId))
      .limit(1);

    if (!existingSale) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    if (existingSale.status === "cancelled") {
      return NextResponse.json({ error: "Cannot update a cancelled sale" }, { status: 400 });
    }

    const body = await request.json();
    const { status, paymentStatus, notes, dueDate } = body;

    const updateData = { updatedAt: new Date() };

    if (status) updateData.status = status;
    if (paymentStatus) updateData.paymentStatus = paymentStatus;
    if (notes !== undefined) updateData.notes = notes;
    if (dueDate) updateData.dueDate = dueDate ? new Date(dueDate) : null;

    const [updatedSale] = await db
      .update(invoices)
      .set(updateData)
      .where(eq(invoices.id, saleId))
      .returning();

    return NextResponse.json({
      success: true,
      sale: updatedSale,
      message: "Sale updated successfully",
    });
  } catch (error) {
    console.error("Sale update error:", error);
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
    const saleId = parseInt(id);

    if (isNaN(saleId)) {
      return NextResponse.json({ error: "Invalid sale ID" }, { status: 400 });
    }

    const [existingSale] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, saleId))
      .limit(1);

    if (!existingSale) {
      return NextResponse.json({ error: "Sale not found" }, { status: 404 });
    }

    if (existingSale.status === "cancelled") {
      return NextResponse.json({ error: "Sale is already cancelled" }, { status: 400 });
    }

    const body = await request.json();
    const { reason } = body;

    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Cancellation reason is required" }, { status: 400 });
    }

    const items = await db
      .select()
      .from(invoiceItems)
      .where(eq(invoiceItems.invoiceId, saleId));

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
            reason: `Sale cancelled: ${existingSale.saleNumber}`,
            referenceType: "sale_cancellation",
            referenceId: saleId,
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
        .where(eq(invoices.id, saleId));
    });

    return NextResponse.json({
      success: true,
      message: "Sale cancelled successfully. Stock restored.",
    });
  } catch (error) {
    console.error("Sale cancellation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

import { payments } from "@/db/schema.js";