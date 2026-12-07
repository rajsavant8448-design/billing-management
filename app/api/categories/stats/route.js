import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { categories, products } from "@/db/schema.js";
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
      totalCategories,
      activeCategories,
      newThisMonth,
      newLastMonth,
      topCategories,
    ] = await Promise.all([
      db.select({ count: count() }).from(categories),
      db.select({ count: count() }).from(categories).where(eq(categories.isActive, true)),
      db.select({ count: count() }).from(categories).where(and(eq(categories.isActive, true), gte(categories.createdAt, startOfMonth))),
      db.select({ count: count() }).from(categories).where(and(eq(categories.isActive, true), gte(categories.createdAt, startOfLastMonth), sql`${categories.createdAt} <= ${endOfLastMonth}`)),
      db
        .select({
          id: categories.id,
          name: categories.name,
          productCount: count(products.id),
        })
        .from(categories)
        .leftJoin(products, and(eq(products.categoryId, categories.id), eq(products.isActive, true)))
        .where(eq(categories.isActive, true))
        .groupBy(categories.id)
        .orderBy(desc(count(products.id)))
        .limit(5),
    ]);

    const growth = newLastMonth[0]?.count > 0
      ? ((newThisMonth[0]?.count - newLastMonth[0]?.count) / newLastMonth[0]?.count) * 100
      : newThisMonth[0]?.count > 0 ? 100 : 0;

    return NextResponse.json({
      stats: {
        total: totalCategories[0]?.count || 0,
        active: activeCategories[0]?.count || 0,
        newThisMonth: newThisMonth[0]?.count || 0,
        newLastMonth: newLastMonth[0]?.count || 0,
        growth: Math.round(growth * 100) / 100,
      },
      topCategories: topCategories.map(c => ({
        id: c.id,
        name: c.name,
        productCount: c.productCount,
      })),
    });
  } catch (error) {
    console.error("Category stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}