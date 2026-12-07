import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { payments, invoices, invoices as invoicesTable } from "@/db/schema.js";
import { eq, count, desc, gte, lte, sql, and, or, sum, lt } from "drizzle-orm";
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
      gte(payments.paymentDate, start),
      lte(payments.paymentDate, end)
    );

    if (type === "summary") {
      const totalPayments = await db.select({ count: count(), total: sum(payments.amount) }).from(payments).where(dateConditions);
      const totalAmount = await db.select({ total: sum(payments.amount) }).from(payments).where(dateConditions);
      const paymentsByDate = await db
        .select({
          date: sql`DATE(${payments.paymentDate})`,
          count: count(),
          total: sum(payments.amount),
        })
        .from(payments)
        .where(dateConditions)
        .groupBy(sql`DATE(${payments.paymentDate})`)
        .orderBy(sql`DATE(${payments.paymentDate})`);
      const paymentsByMethod = await db
        .select({
          method: payments.paymentMethod,
          count: count(),
          total: sum(payments.amount),
        })
        .from(payments)
        .where(dateConditions)
        .groupBy(payments.paymentMethod);
      const paymentsByStatus = await db
        .select({
          status: payments.status,
          count: count(),
          total: sum(payments.amount),
        })
        .from(payments)
        .where(dateConditions)
        .groupBy(payments.status);

      return NextResponse.json({
        summary: {
          totalPayments: totalPayments[0]?.count || 0,
          totalAmount: totalAmount[0]?.total || 0,
        },
        paymentsByDate: paymentsByDate.map(p => ({
          date: p.date,
          count: p.count,
          total: p.total,
        })),
        paymentsByMethod: paymentsByMethod.map(m => ({
          method: m.method,
          count: m.count,
          total: m.total,
        })),
        paymentsByStatus: paymentsByStatus.map(s => ({
          status: s.status,
          count: s.count,
          total: s.total,
        })),
      });
    }

    if (type === "by-date") {
      const paymentsByDate = await db
        .select({
          date: sql`DATE(${payments.paymentDate})`,
          count: count(),
          total: sum(payments.amount),
        })
        .from(payments)
        .where(dateConditions)
        .groupBy(sql`DATE(${payments.paymentDate})`)
        .orderBy(sql`DATE(${payments.paymentDate})`);

      return NextResponse.json({
        paymentsByDate: paymentsByDate.map(p => ({
          date: p.date,
          count: p.count,
          total: p.total,
        })),
      });
    }

    if (type === "by-method") {
      const paymentsByMethod = await db
        .select({
          method: payments.paymentMethod,
          count: count(),
          total: sum(payments.amount),
        })
        .from(payments)
        .where(dateConditions)
        .groupBy(payments.paymentMethod)
        .orderBy(desc(sum(payments.amount)));

      return NextResponse.json({
        paymentsByMethod: paymentsByMethod.map(m => ({
          method: m.method,
          count: m.count,
          total: m.total,
        })),
      });
    }

    if (type === "by-status") {
      const paymentsByStatus = await db
        .select({
          status: payments.status,
          count: count(),
          total: sum(payments.amount),
        })
        .from(payments)
        .where(dateConditions)
        .groupBy(payments.status)
        .orderBy(desc(sum(payments.amount)));

      return NextResponse.json({
        paymentsByStatus: paymentsByStatus.map(s => ({
          status: s.status,
          count: s.count,
          total: s.total,
        })),
      });
    }

    return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  } catch (error) {
    console.error("Payments report error:", error);
    return NextResponse.json({ error: "Internal server error", details: error.message }, { status: 500 });
  }
}