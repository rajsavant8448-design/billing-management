import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices, invoiceItems, products, categories, customers } from "@/db/schema.js";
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
    const groupBy = searchParams.get("groupBy") || "day";
    const type = searchParams.get("type") || "summary";

    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate + "T23:59:59") : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const dateConditions = and(
      gte(invoices.createdAt, start),
      lte(invoices.createdAt, end),
      eq(invoices.status, "completed"),
      ne(invoices.paymentStatus, "cancelled")
    );

    if (type === "summary") {
      const totalSales = await db.select({ count: count() }).from(invoices).where(dateConditions);
      const totalRevenue = await db.select({ total: sum(invoices.total) }).from(invoices).where(dateConditions);
      const salesByDate = await db
        .select({
          date: sql`DATE(${invoices.createdAt})`,
          count: count(),
          total: sum(invoices.total),
        })
        .from(invoices)
        .where(dateConditions)
        .groupBy(sql`DATE(${invoices.createdAt})`)
        .orderBy(sql`DATE(${invoices.createdAt})`);
      const salesByProduct = await db
        .select({
          productId: invoiceItems.productId,
          productName: invoiceItems.productName,
          quantity: sum(invoiceItems.quantity),
          revenue: sum(invoiceItems.total),
        })
        .from(invoiceItems)
        .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
        .where(dateConditions)
        .groupBy(invoiceItems.productId, invoiceItems.productName)
        .orderBy(desc(sum(invoiceItems.total)))
        .limit(20);
      const salesByCategory = await db
        .select({
          categoryId: categories.id,
          categoryName: categories.name,
          quantity: sum(invoiceItems.quantity),
          revenue: sum(invoiceItems.total),
        })
        .from(invoiceItems)
        .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
        .innerJoin(products, eq(invoiceItems.productId, products.id))
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(dateConditions)
        .groupBy(categories.id, categories.name)
        .orderBy(desc(sum(invoiceItems.total)));
      const salesByCustomer = await db
        .select({
          customerId: invoices.customerId,
          customerName: invoices.customerName,
          customerPhone: invoices.customerPhone,
          salesCount: count(),
          totalRevenue: sum(invoices.total),
          paidAmount: sum(invoices.paidAmount),
          balanceAmount: sum(invoices.balanceAmount),
        })
        .from(invoices)
        .where(dateConditions)
        .groupBy(invoices.customerId, invoices.customerName, invoices.customerPhone)
        .orderBy(desc(sum(invoices.total)))
        .limit(20);

      return NextResponse.json({
        summary: {
          totalSales: totalSales[0]?.count || 0,
          totalRevenue: totalRevenue[0]?.total || 0,
        },
        salesByDate: salesByDate.map(d => ({
          date: d.date,
          count: d.count,
          total: d.total,
        })),
        topProducts: salesByProduct.map(p => ({
          productId: p.productId,
          productName: p.productName,
          quantity: p.quantity,
          revenue: p.revenue,
        })),
        salesByCategory: salesByCategory.map(c => ({
          categoryId: c.categoryId,
          categoryName: c.categoryName,
          quantity: c.quantity,
          revenue: c.revenue,
        })),
        topCustomers: salesByCustomer.map(c => ({
          customerId: c.customerId,
          customerName: c.customerName,
          customerPhone: c.customerPhone,
          salesCount: c.salesCount,
          totalRevenue: c.totalRevenue,
          paidAmount: c.paidAmount,
          balanceAmount: c.balanceAmount,
        })),
      });
    }

    if (type === "by-date") {
      const salesByDate = await db
        .select({
          date: sql`DATE(${invoices.createdAt})`,
          count: count(),
          total: sum(invoices.total),
        })
        .from(invoices)
        .where(dateConditions)
        .groupBy(sql`DATE(${invoices.createdAt})`)
        .orderBy(sql`DATE(${invoices.createdAt})`);

      return NextResponse.json({
        salesByDate: salesByDate.map(d => ({
          date: d.date,
          count: d.count,
          total: d.total,
        })),
      });
    }

    if (type === "by-product") {
      const salesByProduct = await db
        .select({
          productId: invoiceItems.productId,
          productName: invoiceItems.productName,
          sku: products.sku,
          categoryName: categories.name,
          quantity: sum(invoiceItems.quantity),
          revenue: sum(invoiceItems.total),
        })
        .from(invoiceItems)
        .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
        .innerJoin(products, eq(invoiceItems.productId, products.id))
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(dateConditions)
        .groupBy(invoiceItems.productId, invoiceItems.productName, products.sku, categories.name)
        .orderBy(desc(sum(invoiceItems.total)));

      return NextResponse.json({
        salesByProduct: salesByProduct.map(p => ({
          productId: p.productId,
          productName: p.productName,
          sku: p.sku,
          categoryName: p.categoryName,
          quantity: p.quantity,
          revenue: p.revenue,
        })),
      });
    }

    if (type === "by-category") {
      const salesByCategory = await db
        .select({
          categoryId: categories.id,
          categoryName: categories.name,
          quantity: sum(invoiceItems.quantity),
          revenue: sum(invoiceItems.total),
        })
        .from(invoiceItems)
        .innerJoin(invoices, eq(invoiceItems.invoiceId, invoices.id))
        .innerJoin(products, eq(invoiceItems.productId, products.id))
        .innerJoin(categories, eq(products.categoryId, categories.id))
        .where(dateConditions)
        .groupBy(categories.id, categories.name)
        .orderBy(desc(sum(invoiceItems.total)));

      return NextResponse.json({
        salesByCategory: salesByCategory.map(c => ({
          categoryId: c.categoryId,
          categoryName: c.categoryName,
          quantity: c.quantity,
          revenue: c.revenue,
        })),
      });
    }

    if (type === "by-customer") {
      const salesByCustomer = await db
        .select({
          customerId: invoices.customerId,
          customerName: invoices.customerName,
          customerPhone: invoices.customerPhone,
          customerEmail: customers.email,
          salesCount: count(),
          totalRevenue: sum(invoices.total),
          paidAmount: sum(invoices.paidAmount),
          balanceAmount: sum(invoices.balanceAmount),
        })
        .from(invoices)
        .leftJoin(customers, eq(invoices.customerId, customers.id))
        .where(dateConditions)
        .groupBy(invoices.customerId, invoices.customerName, invoices.customerPhone, customers.email)
        .orderBy(desc(sum(invoices.total)));

      return NextResponse.json({
        salesByCustomer: salesByCustomer.map(c => ({
          customerId: c.customerId,
          customerName: c.customerName,
          customerPhone: c.customerPhone,
          customerEmail: c.customerEmail,
          salesCount: c.salesCount,
          totalRevenue: c.totalRevenue,
          paidAmount: c.paidAmount,
          balanceAmount: c.balanceAmount,
        })),
      });
    }

    return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  } catch (error) {
    console.error("Sales report error:", error);
    return NextResponse.json({ error: "Internal server error", details: error.message }, { status: 500 });
  }
}