import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, payments, products } from "@/db/schema.js";
import { eq, count, desc, gte, lte, sql, and, or, lt, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

async function safeQuery(queryFn, label) {
  try {
    const result = await queryFn();
    console.log(`[SAFE QUERY] ${label}:`, Array.isArray(result) ? `OK (${result.length} rows)` : `UNEXPECTED: ${typeof result}`);
    return result;
  } catch (e) {
    console.error(`[SAFE QUERY ERROR] ${label}:`, e.message);
    return [];
  }
}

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
      totalSales,
      totalRevenue,
      todaySales,
      todayRevenue,
      thisMonthSales,
      thisMonthRevenue,
      lastMonthSales,
      lastMonthRevenue,
      pendingSales,
      completedSales,
      cancelledSales,
      pendingPayments,
      partialPayments,
      completedPayments,
      overduePayments,
      topProducts,
    ] = await Promise.all([
      safeQuery(() => db.select({ count: count(), total: sum(invoices.total) }).from(invoices), "totalSales"),
      safeQuery(() => db.select({ count: count(), total: sum(invoices.total) }).from(invoices), "totalRevenue"),
      safeQuery(() => db.select({ count: count() }).from(invoices).where(and(gte(invoices.createdAt, startOfToday), lte(invoices.createdAt, endOfToday))), "todaySales"),
      safeQuery(() => db.select({ total: sum(invoices.total) }).from(invoices).where(and(gte(invoices.createdAt, startOfToday), lte(invoices.createdAt, endOfToday))), "todayRevenue"),
      safeQuery(() => db.select({ count: count() }).from(invoices).where(gte(invoices.createdAt, startOfMonth)), "thisMonthSales"),
      safeQuery(() => db.select({ total: sum(invoices.total) }).from(invoices).where(gte(invoices.createdAt, startOfMonth)), "thisMonthRevenue"),
      safeQuery(() => db.select({ count: count() }).from(invoices).where(and(gte(invoices.createdAt, startOfLastMonth), lte(invoices.createdAt, endOfLastMonth))), "lastMonthSales"),
      safeQuery(() => db.select({ total: sum(invoices.total) }).from(invoices).where(and(gte(invoices.createdAt, startOfLastMonth), lte(invoices.createdAt, endOfLastMonth))), "lastMonthRevenue"),
      safeQuery(() => db.select({ count: count() }).from(invoices).where(eq(invoices.status, "pending")), "pendingSales"),
      safeQuery(() => db.select({ count: count() }).from(invoices).where(eq(invoices.status, "completed")), "completedSales"),
      safeQuery(() => db.select({ count: count() }).from(invoices).where(eq(invoices.status, "cancelled")), "cancelledSales"),
      safeQuery(() => db.select({ count: count(), total: sum(invoices.balanceAmount) }).from(invoices).where(eq(invoices.paymentStatus, "pending")), "pendingPayments"),
      safeQuery(() => db.select({ count: count(), total: sum(invoices.balanceAmount) }).from(invoices).where(eq(invoices.paymentStatus, "partial")), "partialPayments"),
      safeQuery(() => db.select({ count: count() }).from(invoices).where(eq(invoices.paymentStatus, "paid")), "completedPayments"),
      safeQuery(() => db.select({ count: count(), total: sum(invoices.balanceAmount) }).from(invoices).where(and(or(eq(invoices.paymentStatus, "pending"), eq(invoices.paymentStatus, "partial")), lt(invoices.dueDate, now))), "overduePayments"),
      safeQuery(() => db
        .select({
          productId: invoiceItems.productId,
          productName: invoiceItems.productName,
          totalQuantity: sum(invoiceItems.quantity),
          totalRevenue: sum(invoiceItems.total),
        })
        .from(invoiceItems)
        .where(gte(invoiceItems.createdAt, startOfMonth))
        .groupBy(invoiceItems.productId, invoiceItems.productName)
        .orderBy(desc(sum(invoiceItems.quantity)))
        .limit(10), "topProducts"),
    ]);

    const revenueGrowth = (lastMonthRevenue[0]?.total || 0) > 0
      ? (((thisMonthRevenue[0]?.total || 0) - (lastMonthRevenue[0]?.total || 0)) / (lastMonthRevenue[0]?.total || 1)) * 100
      : (thisMonthRevenue[0]?.total || 0) > 0 ? 100 : 0;

    return NextResponse.json({
      stats: {
        totalSales: totalSales[0]?.count || 0,
        totalRevenue: totalRevenue[0]?.total || 0,
        todaySales: todaySales[0]?.count || 0,
        todayRevenue: todayRevenue[0]?.total || 0,
        thisMonthSales: thisMonthSales[0]?.count || 0,
        thisMonthRevenue: thisMonthRevenue[0]?.total || 0,
        lastMonthSales: lastMonthSales[0]?.count || 0,
        lastMonthRevenue: lastMonthRevenue[0]?.total || 0,
        revenueGrowth: Math.round(revenueGrowth * 100) / 100,
        pendingSales: pendingSales[0]?.count || 0,
        completedSales: completedSales[0]?.count || 0,
        cancelledSales: cancelledSales[0]?.count || 0,
        pendingPayments: pendingPayments[0]?.count || 0,
        pendingPaymentsAmount: pendingPayments[0]?.total || 0,
        partialPayments: partialPayments[0]?.count || 0,
        partialPaymentsAmount: partialPayments[0]?.total || 0,
        completedPayments: completedPayments[0]?.count || 0,
        overduePayments: overduePayments[0]?.count || 0,
        overduePaymentsAmount: overduePayments[0]?.total || 0,
      },
      topProducts: (topProducts || []).map(p => ({
        productId: p.productId,
        productName: p.productName,
        totalQuantity: p.totalQuantity,
        totalRevenue: p.totalRevenue,
      })),
    });
  } catch (error) {
    console.error("Sales stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}