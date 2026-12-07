import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { payments, invoices } from "@/db/schema.js";
import { eq, count, desc, gte, lte, sql, and, lt, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const startOfLastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59);
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59);

    const [
      totalPayments,
      totalAmount,
      todayPayments,
      todayAmount,
      thisMonthPayments,
      thisMonthAmount,
      lastMonthPayments,
      lastMonthAmount,
      byMethod,
      byStatus,
      recentPayments,
      overdueInvoices,
    ] = await Promise.all([
      db.select({ count: count(), total: sum(payments.amount) }).from(payments),
      db.select({ count: count(), total: sum(payments.amount) }).from(payments).where(and(gte(payments.paymentDate, startOfToday), lte(payments.paymentDate, endOfToday))),
      db.select({ count: count(), total: sum(payments.amount) }).from(payments).where(gte(payments.paymentDate, startOfMonth)),
      db.select({ count: count(), total: sum(payments.amount) }).from(payments).where(and(gte(payments.paymentDate, startOfLastMonth), lte(payments.paymentDate, endOfLastMonth))),
      db
        .select({
          method: payments.paymentMethod,
          count: count(),
          total: sum(payments.amount),
        })
        .from(payments)
        .where(gte(payments.paymentDate, startOfMonth))
        .groupBy(payments.paymentMethod),
      db
        .select({
          status: payments.status,
          count: count(),
          total: sum(payments.amount),
        })
        .from(payments)
        .where(gte(payments.paymentDate, startOfMonth))
        .groupBy(payments.status),
      db
        .select({
          id: payments.id,
          amount: payments.amount,
          paymentMethod: payments.paymentMethod,
          paymentDate: payments.paymentDate,
          invoiceNumber: invoices.invoiceNumber,
          customerName: invoices.customerName,
        })
        .from(payments)
        .leftJoin(invoices, eq(payments.invoiceId, invoices.id))
        .orderBy(desc(payments.paymentDate))
        .limit(10),
      db
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          saleNumber: invoices.saleNumber,
          customerName: invoices.customerName,
          total: invoices.total,
          balanceAmount: invoices.balanceAmount,
          dueDate: invoices.dueDate,
        })
        .from(invoices)
        .where(and(
          eq(invoices.paymentStatus, "pending"),
          lt(invoices.dueDate, now)
        ))
        .orderBy(invoices.dueDate)
        .limit(10),
    ]);

    const growth = (lastMonthAmount[0]?.total || 0) > 0
      ? (((thisMonthAmount[0]?.total || 0) - (lastMonthAmount[0]?.total || 0)) / (lastMonthAmount[0]?.total || 1)) * 100
      : (thisMonthAmount[0]?.total || 0) > 0 ? 100 : 0;

    return NextResponse.json({
      stats: {
        totalPayments: totalPayments[0]?.count || 0,
        totalAmount: totalAmount[0]?.total || 0,
        todayPayments: todayPayments[0]?.count || 0,
        todayAmount: todayAmount[0]?.total || 0,
        thisMonthPayments: thisMonthPayments[0]?.count || 0,
        thisMonthAmount: thisMonthAmount[0]?.total || 0,
        lastMonthPayments: lastMonthPayments[0]?.count || 0,
        lastMonthAmount: lastMonthAmount[0]?.total || 0,
        growth: Math.round(growth * 100) / 100,
      },
      byMethod: (byMethod || []).map(m => ({
        method: m.method,
        count: m.count,
        total: m.total,
      })),
      byStatus: (byStatus || []).map(s => ({
        status: s.status,
        count: s.count,
        total: s.total,
      })),
      recentPayments: (recentPayments || []).map(p => ({
        id: p.id,
        amount: p.amount,
        paymentMethod: p.paymentMethod,
        paymentDate: p.paymentDate,
        invoiceNumber: p.invoiceNumber,
        customerName: p.customerName,
      })),
      overdueInvoices: (overdueInvoices || []).map(i => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        saleNumber: i.saleNumber,
        customerName: i.customerName,
        total: i.total,
        balanceAmount: i.balanceAmount,
        dueDate: i.dueDate,
      })),
    });
  } catch (error) {
    console.error("Payments stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}