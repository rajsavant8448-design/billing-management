import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, payments, products, customers, stockMovements } from "@/db/schema.js";
import { eq, count, desc, gte, lte, sql, and, or, sum, ne, lt } from "drizzle-orm";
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

    const paymentDateConditions = and(
      gte(payments.paymentDate, start),
      lte(payments.paymentDate, end)
    );

    // Test simple queries first
    const totalSales = await db.select({ count: count() }).from(invoices).where(eq(invoices.status, "completed"));
    const totalRevenue = await db.select({ total: sum(invoices.total) }).from(invoices).where(eq(invoices.status, "completed"));
    const totalCustomers = await db.select({ count: count() }).from(customers);
    const activeCustomers = await db.select({ count: count() }).from(customers).where(eq(customers.isActive, true));

    return NextResponse.json({
      kpis: {
        totalSales: totalSales[0]?.count || 0,
        totalRevenue: totalRevenue[0]?.total || 0,
        totalCustomers: totalCustomers[0]?.count || 0,
        activeCustomers: activeCustomers[0]?.count || 0,
      },
    });
  } catch (error) {
    console.error("Dashboard analytics error:", error);
    return NextResponse.json({ error: "Internal server error", details: error.message }, { status: 500 });
  }
}