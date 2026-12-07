import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { payments, invoices } from "@/db/schema.js";
import { eq, and, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const paymentId = parseInt(id);

    if (isNaN(paymentId)) {
      return NextResponse.json({ error: "Invalid payment ID" }, { status: 400 });
    }

    const [payment] = await db
      .select({
        id: payments.id,
        invoiceId: payments.invoiceId,
        amount: payments.amount,
        paymentMethod: payments.paymentMethod,
        paymentReference: payments.paymentReference,
        paymentDate: payments.paymentDate,
        notes: payments.notes,
        status: payments.status,
        refundedAmount: payments.refundedAmount,
        refundReason: payments.refundReason,
        refundedAt: payments.refundedAt,
        createdAt: payments.createdAt,
        updatedAt: payments.updatedAt,
        invoiceNumber: invoices.invoiceNumber,
        saleNumber: invoices.saleNumber,
        customerName: invoices.customerName,
        invoiceTotal: invoices.total,
      })
      .from(payments)
      .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
      .where(eq(payments.id, paymentId))
      .limit(1);

    if (!payment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    return NextResponse.json({ payment });
  } catch (error) {
    console.error("Payment fetch error:", error);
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
    const paymentId = parseInt(id);

    if (isNaN(paymentId)) {
      return NextResponse.json({ error: "Invalid payment ID" }, { status: 400 });
    }

    const [existingPayment] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);

    if (!existingPayment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const body = await request.json();
    const { amount, paymentMethod, paymentReference, paymentDate, notes, status } = body;

    const validMethods = ["cash", "upi", "bank_transfer", "card", "other"];
    if (paymentMethod && !validMethods.includes(paymentMethod)) {
      return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
    }

    const validStatuses = ["pending", "completed", "failed", "refunded"];
    if (status && !validStatuses.includes(status)) {
      return NextResponse.json({ error: "Invalid payment status" }, { status: 400 });
    }

    const updateData = { updatedAt: new Date() };

    if (amount !== undefined) {
      if (amount <= 0) {
        return NextResponse.json({ error: "Amount must be positive" }, { status: 400 });
      }
      updateData.amount = amount.toFixed(2);
    }

    if (paymentMethod) updateData.paymentMethod = paymentMethod;
    if (paymentReference !== undefined) updateData.paymentReference = paymentReference;
    if (paymentDate) updateData.paymentDate = new Date(paymentDate);
    if (notes !== undefined) updateData.notes = notes;
    if (status) updateData.status = status;

    const [updatedPayment] = await db
      .update(payments)
      .set(updateData)
      .where(eq(payments.id, paymentId))
      .returning();

    return NextResponse.json({
      success: true,
      payment: updatedPayment,
      message: "Payment updated successfully",
    });
  } catch (error) {
    console.error("Payment update error:", error);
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
    const paymentId = parseInt(id);

    if (isNaN(paymentId)) {
      return NextResponse.json({ error: "Invalid payment ID" }, { status: 400 });
    }

    const [existingPayment] = await db
      .select()
      .from(payments)
      .where(eq(payments.id, paymentId))
      .limit(1);

    if (!existingPayment) {
      return NextResponse.json({ error: "Payment not found" }, { status: 404 });
    }

    const body = await request.json();
    const { reason } = body;

    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Refund reason is required" }, { status: 400 });
    }

    const paymentAmount = parseFloat(existingPayment.amount);
    const refundedAmount = parseFloat(existingPayment.refundedAmount);
    const availableForRefund = paymentAmount - refundedAmount;

    if (availableForRefund <= 0) {
      return NextResponse.json({ error: "Payment already fully refunded" }, { status: 400 });
    }

    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, existingPayment.invoiceId))
      .limit(1);

    if (!invoice) {
      return NextResponse.json({ error: "Associated invoice not found" }, { status: 404 });
    }

    const currentPaidAmount = parseFloat(invoice.paidAmount);
    const currentBalanceAmount = parseFloat(invoice.balanceAmount);

    const newPaidAmount = currentPaidAmount - paymentAmount;
    const newBalanceAmount = currentBalanceAmount + paymentAmount;

    let newPaymentStatus = "pending";
    if (newPaidAmount >= parseFloat(invoice.total)) {
      newPaymentStatus = "paid";
    } else if (newPaidAmount > 0) {
      newPaymentStatus = "partial";
    }

    await db.transaction(async (tx) => {
      await tx
        .update(payments)
        .set({
          status: "refunded",
          refundedAmount: (refundedAmount + paymentAmount).toFixed(2),
          refundReason: reason.trim(),
          refundedAt: new Date(),
          refundedBy: user.id,
          updatedAt: new Date(),
        })
        .where(eq(payments.id, paymentId));

      await tx
        .update(invoices)
        .set({
          paidAmount: newPaidAmount.toFixed(2),
          balanceAmount: newBalanceAmount.toFixed(2),
          paymentStatus: newPaymentStatus,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoice.id));
    });

    return NextResponse.json({
      success: true,
      message: "Payment refunded successfully",
    });
  } catch (error) {
    console.error("Payment refund error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}