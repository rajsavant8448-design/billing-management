import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { customers, invoices } from "@/db/schema.js";
import { eq, count, desc, gte, sql, and } from "drizzle-orm";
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

    const [
      totalCustomers,
      newThisMonth,
      newLastMonth,
      customersWithInvoices,
      recentCustomers,
    ] = await Promise.all([
      db.select({ count: count() }).from(customers).where(eq(customers.isActive, true)),
      db.select({ count: count() }).from(customers).where(and(eq(customers.isActive, true), gte(customers.createdAt, startOfMonth))),
      db.select({ count: count() }).from(customers).where(and(eq(customers.isActive, true), gte(customers.createdAt, startOfLastMonth), sql`${customers.createdAt} <= ${endOfLastMonth}`)),
      db.select({ count: count() }).from(customers).where(and(eq(customers.isActive, true), sql`EXISTS (SELECT 1 FROM ${invoices} WHERE ${invoices}.customer_id = ${customers}.id)`)),
      db
        .select()
        .from(customers)
        .where(eq(customers.isActive, true))
        .orderBy(desc(customers.createdAt))
        .limit(5),
    ]);

    const growth = newLastMonth[0]?.count > 0
      ? ((newThisMonth[0]?.count - newLastMonth[0]?.count) / newLastMonth[0]?.count) * 100
      : newThisMonth[0]?.count > 0 ? 100 : 0;

    return NextResponse.json({
      stats: {
        total: totalCustomers[0]?.count || 0,
        newThisMonth: newThisMonth[0]?.count || 0,
        newLastMonth: newLastMonth[0]?.count || 0,
        growth: Math.round(growth * 100) / 100,
        withInvoices: customersWithInvoices[0]?.count || 0,
      },
      recentCustomers: recentCustomers.map(c => ({
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        city: c.city,
        createdAt: c.createdAt,
      })),
    });
  } catch (error) {
    console.error("Customer stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}