import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { customers, invoices, payments } from "@/db/schema.js";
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
    const type = searchParams.get("type") || "summary";

    const now = new Date();
    const start = startDate ? new Date(startDate) : new Date(now.getFullYear(), now.getMonth(), 1);
    const end = endDate ? new Date(endDate + "T23:59:59") : new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59);

    const dateConditions = and(
      gte(invoices.createdAt, start),
      lte(invoices.createdAt, end)
    );

    if (type === "summary") {
      const [
        totalCustomers,
        activeCustomers,
        newCustomersThisMonth,
        newCustomersLastMonth,
        customersWithPurchases,
        topCustomers,
        recentCustomers,
        outstandingCustomers,
      ] = await Promise.all([
        db.select({ count: count() }).from(customers),
        db.select({ count: count() }).from(customers).where(eq(customers.isActive, true)),
        db
          .select({ count: count() })
          .from(customers)
          .where(and(eq(customers.isActive, true), gte(customers.createdAt, new Date(now.getFullYear(), now.getMonth(), 1)))),
        db
          .select({ count: count() })
          .from(customers)
          .where(and(eq(customers.isActive, true), gte(customers.createdAt, new Date(now.getFullYear(), now.getMonth() - 1, 1)), lte(customers.createdAt, new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59)))),
        db
          .select({ count: count() })
          .from(customers)
          .where(
            and(
              eq(customers.isActive, true),
              sql`EXISTS (SELECT 1 FROM ${invoices} WHERE ${invoices}.customer_id = ${customers}.id AND ${invoices}.status = 'completed')`
            )
          ),
        db
          .select({
            id: customers.id,
            name: customers.name,
            phone: customers.phone,
            email: customers.email,
            city: customers.city,
            state: customers.state,
            totalPurchases: count(invoices.id),
            totalSpent: sum(invoices.total),
            paidAmount: sum(invoices.paidAmount),
            balanceAmount: sum(invoices.balanceAmount),
          })
          .from(customers)
          .leftJoin(invoices, and(eq(invoices.customerId, customers.id), eq(invoices.status, "completed")))
          .where(eq(customers.isActive, true))
          .groupBy(customers.id, customers.name, customers.phone, customers.email, customers.city, customers.state)
          .orderBy(desc(sum(invoices.total)))
          .limit(20),
        db
          .select({
            id: customers.id,
            name: customers.name,
            phone: customers.phone,
            email: customers.email,
            city: customers.city,
            state: customers.state,
            createdAt: customers.createdAt,
          })
          .from(customers)
          .where(eq(customers.isActive, true))
          .orderBy(desc(customers.createdAt))
          .limit(10),
        db
          .select({
            id: customers.id,
            name: customers.name,
            phone: customers.phone,
            email: customers.email,
            city: customers.city,
            state: customers.state,
            totalBalance: sum(invoices.balanceAmount),
            invoiceCount: count(invoices.id),
          })
          .from(customers)
          .innerJoin(invoices, eq(invoices.customerId, customers.id))
          .where(
            and(
              eq(customers.isActive, true),
              or(eq(invoices.paymentStatus, "pending"), eq(invoices.paymentStatus, "partial"))
            )
          )
          .groupBy(customers.id, customers.name, customers.phone, customers.email, customers.city, customers.state)
          .having(sql`sum(${invoices.balanceAmount}) > 0`)
          .orderBy(desc(sum(invoices.balanceAmount)))
          .limit(20),
      ]);

      const growth = newCustomersLastMonth[0]?.count > 0
        ? ((newCustomersThisMonth[0]?.count - newCustomersLastMonth[0]?.count) / newCustomersLastMonth[0]?.count) * 100
        : newCustomersThisMonth[0]?.count > 0 ? 100 : 0;

      return NextResponse.json({
        summary: {
          totalCustomers: totalCustomers[0]?.count || 0,
          activeCustomers: activeCustomers[0]?.count || 0,
          newCustomersThisMonth: newCustomersThisMonth[0]?.count || 0,
          newCustomersLastMonth: newCustomersLastMonth[0]?.count || 0,
          growth: Math.round(growth * 100) / 100,
          customersWithPurchases: customersWithPurchases[0]?.count || 0,
        },
        topCustomers: topCustomers.map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          city: c.city,
          state: c.state,
          totalPurchases: c.totalPurchases,
          totalSpent: c.totalSpent,
          paidAmount: c.paidAmount,
          balanceAmount: c.balanceAmount,
        })),
        recentCustomers: recentCustomers.map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          city: c.city,
          state: c.state,
          createdAt: c.createdAt,
        })),
        outstandingCustomers: outstandingCustomers.map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          city: c.city,
          state: c.state,
          totalBalance: c.totalBalance,
          invoiceCount: c.invoiceCount,
        })),
      });
    }

    if (type === "top-customers") {
      const topCustomers = await db
        .select({
          id: customers.id,
          name: customers.name,
          phone: customers.phone,
          email: customers.email,
          city: customers.city,
          state: customers.state,
          totalPurchases: count(invoices.id),
          totalSpent: sum(invoices.total),
          paidAmount: sum(invoices.paidAmount),
          balanceAmount: sum(invoices.balanceAmount),
        })
        .from(customers)
        .leftJoin(invoices, and(eq(invoices.customerId, customers.id), eq(invoices.status, "completed")))
        .where(eq(customers.isActive, true))
        .groupBy(customers.id, customers.name, customers.phone, customers.email, customers.city, customers.state)
        .orderBy(desc(sum(invoices.total)))
        .limit(50);

      return NextResponse.json({
        topCustomers: topCustomers.map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          city: c.city,
          state: c.state,
          totalPurchases: c.totalPurchases,
          totalSpent: c.totalSpent,
          paidAmount: c.paidAmount,
          balanceAmount: c.balanceAmount,
        })),
      });
    }

    if (type === "outstanding") {
      const outstandingCustomers = await db
        .select({
          id: customers.id,
          name: customers.name,
          phone: customers.phone,
          email: customers.email,
          city: customers.city,
          state: customers.state,
          totalBalance: sum(invoices.balanceAmount),
          invoiceCount: count(invoices.id),
        })
        .from(customers)
        .innerJoin(invoices, eq(invoices.customerId, customers.id))
        .where(
          and(
            eq(customers.isActive, true),
            or(eq(invoices.paymentStatus, "pending"), eq(invoices.paymentStatus, "partial"))
          )
        )
        .groupBy(customers.id, customers.name, customers.phone, customers.email, customers.city, customers.state)
        .having(sql`sum(${invoices.balanceAmount}) > 0`)
        .orderBy(desc(sum(invoices.balanceAmount)));

      return NextResponse.json({
        outstandingCustomers: outstandingCustomers.map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          city: c.city,
          state: c.state,
          totalBalance: c.totalBalance,
          invoiceCount: c.invoiceCount,
        })),
      });
    }

    if (type === "recent") {
      const recentCustomers = await db
        .select({
          id: customers.id,
          name: customers.name,
          phone: customers.phone,
          email: customers.email,
          city: customers.city,
          state: customers.state,
          createdAt: customers.createdAt,
        })
        .from(customers)
        .where(eq(customers.isActive, true))
        .orderBy(desc(customers.createdAt))
        .limit(20);

      return NextResponse.json({
        recentCustomers: recentCustomers.map(c => ({
          id: c.id,
          name: c.name,
          phone: c.phone,
          email: c.email,
          city: c.city,
          state: c.state,
          createdAt: c.createdAt,
        })),
      });
    }

    return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  } catch (error) {
    console.error("Customer report error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}