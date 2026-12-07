import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { payments, invoices, customers } from "@/db/schema.js";
import { eq, count, desc, and, or, ilike, gte, lte, sql, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status") || "";
    const paymentMethod = searchParams.get("paymentMethod") || "";
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const invoiceId = searchParams.get("invoiceId") ? parseInt(searchParams.get("invoiceId")) : null;
    const offset = (page - 1) * limit;

    const whereConditions = [];

    if (search) {
      whereConditions.push(
        or(
          ilike(payments.paymentReference, `%${search}%`),
          ilike(invoices.invoiceNumber, `%${search}%`),
          ilike(invoices.customerName, `%${search}%`)
        )
      );
    }

    if (status) {
      whereConditions.push(eq(payments.status, status));
    }

    if (paymentMethod) {
      whereConditions.push(eq(payments.paymentMethod, paymentMethod));
    }

    if (invoiceId) {
      whereConditions.push(eq(payments.invoiceId, invoiceId));
    }

    if (startDate) {
      whereConditions.push(gte(payments.paymentDate, new Date(startDate)));
    }

    if (endDate) {
      whereConditions.push(lte(payments.paymentDate, new Date(endDate + "T23:59:59")));
    }

    const [paymentsList, totalResult] = await Promise.all([
      db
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
          invoicePaidAmount: invoices.paidAmount,
          invoiceBalanceAmount: invoices.balanceAmount,
        })
        .from(payments)
        .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
        .where(and(...whereConditions))
        .orderBy(desc(payments.paymentDate))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(payments).where(and(...whereConditions)),
    ]);

    return NextResponse.json({
      payments: paymentsList,
      pagination: {
        page,
        limit,
        total: totalResult[0]?.count || 0,
        totalPages: Math.ceil((totalResult[0]?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Payments fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const { invoiceId, amount, paymentMethod, paymentReference, paymentDate, notes } = body;

    if (!invoiceId || !amount || amount <= 0) {
      return NextResponse.json({ error: "Invoice ID and positive amount are required" }, { status: 400 });
    }

    const validMethods = ["cash", "upi", "bank_transfer", "card", "other"];
    if (!validMethods.includes(paymentMethod)) {
      return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
    }

    const [invoice] = await db
      .select()
      .from(invoices)
      .where(eq(invoices.id, invoiceId))
      .limit(1);

    if (!invoice) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }

    if (invoice.status === "cancelled") {
      return NextResponse.json({ error: "Cannot add payment to cancelled invoice" }, { status: 400 });
    }

    const paidAmount = parseFloat(invoice.paidAmount);
    const balanceAmount = parseFloat(invoice.balanceAmount);
    const paymentAmount = parseFloat(amount);

    if (paymentAmount > balanceAmount) {
      return NextResponse.json({ error: `Payment amount exceeds balance. Balance: ${balanceAmount.toFixed(2)}` }, { status: 400 });
    }

    const newPaidAmount = paidAmount + paymentAmount;
    const newBalanceAmount = balanceAmount - paymentAmount;
    let paymentStatus = "pending";

    if (newBalanceAmount <= 0) {
      paymentStatus = "paid";
    } else if (newPaidAmount > 0) {
      paymentStatus = "partial";
    }

    const [newPayment] = await db.transaction(async (tx) => {
      const [payment] = await tx
        .insert(payments)
        .values({
          invoiceId,
          amount: paymentAmount.toFixed(2),
          paymentMethod,
          paymentReference: paymentReference || null,
          paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
          notes: notes || null,
          status: "completed",
        })
        .returning();

      await tx
        .update(invoices)
        .set({
          paidAmount: newPaidAmount.toFixed(2),
          balanceAmount: newBalanceAmount.toFixed(2),
          paymentStatus,
          updatedAt: new Date(),
        })
        .where(eq(invoices.id, invoiceId));

      return [payment];
    });

    return NextResponse.json({
      success: true,
      payment: newPayment,
      message: "Payment recorded successfully",
    });
  } catch (error) {
    console.error("Payment creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}