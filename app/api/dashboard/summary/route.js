import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { customers, products, invoices, payments, invoiceItems } from "@/db/schema.js";
import { eq, count, sum, lt, and, gte, sql, desc } from "drizzle-orm";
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
    const endOfLastMonth = new Date(now.getFullYear(), now.getMonth(), 0);

    const [
      totalCustomers,
      totalProducts,
      totalInvoices,
      totalSalesResult,
      pendingPaymentsResult,
      lowStockProducts,
      recentInvoices,
      recentPayments,
      salesThisMonth,
      salesLastMonth,
    ] = await Promise.all([
      db.select({ count: count() }).from(customers).where(eq(customers.isActive, true)),
      db.select({ count: count() }).from(products).where(eq(products.isActive, true)),
      db.select({ count: count() }).from(invoices),
      db.select({ total: sum(invoices.total) }).from(invoices),
      db
        .select({ count: count() })
        .from(invoices)
        .where(eq(invoices.status, "pending")),
      db
        .select()
        .from(products)
        .where(and(eq(products.isActive, true), lt(products.stock, products.minStock)))
        .limit(10),
      db
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          customerName: invoices.customerName,
          total: invoices.total,
          status: invoices.status,
          createdAt: invoices.createdAt,
        })
        .from(invoices)
        .orderBy(desc(invoices.createdAt))
        .limit(5),
      db
        .select({
          id: payments.id,
          amount: payments.amount,
          paymentMethod: payments.paymentMethod,
          paymentDate: payments.paymentDate,
          invoiceId: payments.invoiceId,
        })
        .from(payments)
        .orderBy(desc(payments.paymentDate))
        .limit(5),
      db
        .select({ total: sum(invoices.total) })
        .from(invoices)
        .where(gte(invoices.createdAt, startOfMonth)),
      db
        .select({ total: sum(invoices.total) })
        .from(invoices)
        .where(and(gte(invoices.createdAt, startOfLastMonth), lt(invoices.createdAt, endOfLastMonth))),
    ]);

    const totalSales = Number(totalSalesResult[0]?.total || 0);
    const salesThisMonthValue = Number(salesThisMonth[0]?.total || 0);
    const salesLastMonthValue = Number(salesLastMonth[0]?.total || 0);
    const salesGrowth = salesLastMonthValue > 0
      ? ((salesThisMonthValue - salesLastMonthValue) / salesLastMonthValue) * 100
      : salesThisMonthValue > 0 ? 100 : 0;

    return NextResponse.json({
      summary: {
        totalCustomers: totalCustomers[0]?.count || 0,
        totalProducts: totalProducts[0]?.count || 0,
        totalInvoices: totalInvoices[0]?.count || 0,
        totalSales,
        pendingPayments: pendingPaymentsResult[0]?.count || 0,
        lowStockCount: lowStockProducts.length,
        salesGrowth: Math.round(salesGrowth * 100) / 100,
      },
      lowStockProducts: lowStockProducts.map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        stock: p.stock,
        minStock: p.minStock,
        unit: p.unit,
      })),
      recentInvoices: recentInvoices.map(i => ({
        id: i.id,
        invoiceNumber: i.invoiceNumber,
        customerName: i.customerName,
        total: Number(i.total),
        status: i.status,
        createdAt: i.createdAt,
      })),
      recentPayments: recentPayments.map(p => ({
        id: p.id,
        amount: Number(p.amount),
        paymentMethod: p.paymentMethod,
        paymentDate: p.paymentDate,
        invoiceId: p.invoiceId,
      })),
    });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}