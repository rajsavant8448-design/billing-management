import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { invoices } from "@/db/schema.js";
import { eq, sum, gte, lte, desc, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const now = new Date();
    const months = 12;
    const labels = [];
    const data = [];

    for (let i = months - 1; i >= 0; i--) {
      const startOfMonth = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const endOfMonth = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59);
      const monthLabel = startOfMonth.toLocaleString("default", { month: "short", year: "2-digit" });
      labels.push(monthLabel);

      const result = await db
        .select({ total: sum(invoices.total) })
        .from(invoices)
        .where(and(gte(invoices.createdAt, startOfMonth), lte(invoices.createdAt, endOfMonth)));

      data.push(Number(result[0]?.total || 0));
    }

    const last7Days = [];
    const last7DaysData = [];
    for (let i = 6; i >= 0; i--) {
      const day = new Date(now);
      day.setDate(day.getDate() - i);
      const startOfDay = new Date(day.setHours(0, 0, 0, 0));
      const endOfDay = new Date(day.setHours(23, 59, 59, 999));
      const dayLabel = day.toLocaleString("default", { weekday: "short", day: "numeric" });
      last7Days.push(dayLabel);

      const result = await db
        .select({ total: sum(invoices.total) })
        .from(invoices)
        .where(and(gte(invoices.createdAt, startOfDay), lte(invoices.createdAt, endOfDay)));

      last7DaysData.push(Number(result[0]?.total || 0));
    }

    return NextResponse.json({
      monthly: { labels, data },
      weekly: { labels: last7Days, data: last7DaysData },
    });
  } catch (error) {
    console.error("Sales chart error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}