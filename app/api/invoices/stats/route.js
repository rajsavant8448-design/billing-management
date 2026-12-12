import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, products, customers, payments } from "@/db/schema.js";
import { eq, count, desc, gte, lte, sql, and, or, sum } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate + "T23:59:59") : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const dateConditions = and(
      gte(invoices.createdAt, start),
      lte(invoices.createdAt, end)
    );

    const [
      totalInvoices,
      totalRevenue,
      pendingInvoices,
      completedInvoices,
      cancelledInvoices,
      pendingPayments,
      partialPayments,
      paidInvoices,
      totalOutstanding,
      thisMonthInvoices,
      thisMonthRevenue,
      lastMonthInvoices,
      lastMonthRevenue,
      topProducts,
      recentInvoices,
      invoiceStatusBreakdown,
    ] = await Promise.all([
      db.select({ count: count() }).from(invoices).where(dateConditions),
      db.select({ total: sum(invoices.total) }).from(invoices).where(and(dateConditions, eq(invoices.status, "completed"))),
      db.select({ count: count() }).from(invoices).where(and(dateConditions, eq(invoices.status, "pending"))),
      db.select({ count: count() }).from(invoices).where(and(dateConditions, eq(invoices.status, "completed"))),
      db.select({ count: count() }).from(invoices).where(and(dateConditions, eq(invoices.status, "cancelled"))),
      db.select({ count: count() }).from(invoices).where(and(dateConditions, eq(invoices.paymentStatus, "pending"))),
      db.select({ count: count() }).from(invoices).where(and(dateConditions, eq(invoices.paymentStatus, "partial"))),
      db.select({ count: count() }).from(invoices).where(and(dateConditions, eq(invoices.paymentStatus, "paid"))),
      db.select({ total: sum(invoices.balanceAmount) }).from(invoices).where(and(dateConditions, or(eq(invoices.paymentStatus, "pending"), eq(invoices.paymentStatus, "partial")))),
      db.select({ count: count() }).from(invoices).where(and(eq(invoices.status, "completed"), gte(invoices.createdAt, new Date(now.getFullYear(), now.getMonth(), 1)))),
      db.select({ total: sum(invoices.total) }).from(invoices).where(and(eq(invoices.status, "completed"), gte(invoices.createdAt, new Date(now.getFullYear(), now.getMonth(), 1)))),
      db.select({ count: count() }).from(invoices).where(and(eq(invoices.status, "completed"), gte(invoices.createdAt, new Date(now.getFullYear(), now.getMonth() - 1, 1)), lte(invoices.createdAt, new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)))),
      db.select({ total: sum(invoices.total) }).from(invoices).where(and(eq(invoices.status, "completed"), gte(invoices.createdAt, new Date(now.getFullYear(), now.getMonth() - 1, 1)), lte(invoices.createdAt, new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)))),
      db
        .select({
          productId: invoiceItems.productId,
          productName: invoiceItems.productName,
          totalQuantity: sum(invoiceItems.quantity),
          totalRevenue: sum(invoiceItems.total),
        })
        .from(invoiceItems)
        .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
        .where(and(eq(invoices.status, "completed"), gte(invoices.createdAt, new Date(now.getFullYear(), now.getMonth(), 1))))
        .groupBy(invoiceItems.productId, invoiceItems.productName)
        .orderBy(desc(sum(invoiceItems.quantity)))
        .limit(10),
      db
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          saleNumber: invoices.saleNumber,
          customerName: invoices.customerName,
          total: invoices.total,
          paymentStatus: invoices.paymentStatus,
          status: invoices.status,
          createdAt: invoices.createdAt,
        })
        .from(invoices)
        .where(dateConditions)
        .orderBy(desc(invoices.createdAt))
        .limit(10),
      db
        .select({
          status: invoices.status,
          count: count(),
        })
        .from(invoices)
        .where(dateConditions)
        .groupBy(invoices.status),
    ]);

    const growth = lastMonthRevenue[0]?.total > 0
      ? ((parseFloat(thisMonthRevenue[0]?.total || 0) - parseFloat(lastMonthRevenue[0]?.total || 0)) / parseFloat(lastMonthRevenue[0]?.total || 1)) * 100
      : thisMonthRevenue[0]?.total > 0 ? 100 : 0;

    return NextResponse.json({
      summary: {
        totalInvoices: totalInvoices[0]?.count || 0,
        totalRevenue: parseFloat(totalRevenue[0]?.total || 0),
        pendingInvoices: pendingInvoices[0]?.count || 0,
        completedInvoices: completedInvoices[0]?.count || 0,
        cancelledInvoices: cancelledInvoices[0]?.count || 0,
        pendingPayments: pendingPayments[0]?.count || 0,
        partialPayments: partialPayments[0]?.count || 0,
        paidInvoices: paidInvoices[0]?.count || 0,
        totalOutstanding: parseFloat(totalOutstanding[0]?.total || 0),
        thisMonthInvoices: thisMonthInvoices[0]?.count || 0,
        thisMonthRevenue: parseFloat(thisMonthRevenue[0]?.total || 0),
        lastMonthInvoices: lastMonthInvoices[0]?.count || 0,
        lastMonthRevenue: parseFloat(lastMonthRevenue[0]?.total || 0),
        growth: Math.round(growth * 100) / 100,
      },
      topProducts: topProducts.map(p => ({
        productId: p.productId,
        productName: p.productName,
        totalQuantity: p.totalQuantity,
        totalRevenue: parseFloat(p.totalRevenue || 0),
      })),
      recentInvoices: recentInvoices.map(i => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        saleNumber: i.saleNumber,
        customerName: i.customerName,
        total: parseFloat(i.total),
        paymentStatus: i.paymentStatus,
        status: i.status,
        createdAt: i.createdAt,
      })),
      invoiceStatusBreakdown: invoiceStatusBreakdown.map(s => ({
        status: s.status,
        count: s.count,
      })),
    });
  } catch (error) {
    console.error("Invoice stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}