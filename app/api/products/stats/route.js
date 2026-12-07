import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { products, categories } from "@/db/schema.js";
import { eq, count, desc, gte, sql, and, lt } from "drizzle-orm";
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
      totalProducts,
      activeProducts,
      lowStockProducts,
      outOfStockProducts,
      newThisMonth,
      newLastMonth,
      totalValue,
      recentProducts,
      categoryStats,
    ] = await Promise.all([
      db.select({ count: count() }).from(products),
      db.select({ count: count() }).from(products).where(eq(products.isActive, true)),
      db.select({ count: count() }).from(products).where(and(eq(products.isActive, true), lt(products.stock, products.minStock))),
      db.select({ count: count() }).from(products).where(and(eq(products.isActive, true), eq(products.stock, 0))),
      db.select({ count: count() }).from(products).where(and(eq(products.isActive, true), gte(products.createdAt, startOfMonth))),
      db.select({ count: count() }).from(products).where(and(eq(products.isActive, true), gte(products.createdAt, startOfLastMonth), sql`${products.createdAt} <= ${endOfLastMonth}`)),
      db.select({ total: sql`sum(${products.price} * ${products.stock})` }).from(products).where(eq(products.isActive, true)),
      db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          stock: products.stock,
          price: products.price,
          categoryName: categories.name,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(eq(products.isActive, true))
        .orderBy(desc(products.createdAt))
        .limit(5),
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
        .limit(10),
    ]);

    const growth = newLastMonth[0]?.count > 0
      ? ((newThisMonth[0]?.count - newLastMonth[0]?.count) / newLastMonth[0]?.count) * 100
      : newThisMonth[0]?.count > 0 ? 100 : 0;

    return NextResponse.json({
      stats: {
        total: totalProducts[0]?.count || 0,
        active: activeProducts[0]?.count || 0,
        lowStock: lowStockProducts[0]?.count || 0,
        outOfStock: outOfStockProducts[0]?.count || 0,
        newThisMonth: newThisMonth[0]?.count || 0,
        newLastMonth: newLastMonth[0]?.count || 0,
        growth: Math.round(growth * 100) / 100,
        totalValue: parseFloat(totalValue[0]?.total || "0"),
      },
      recentProducts: recentProducts.map(p => ({
        id: p.id,
        name: p.name,
        sku: p.sku,
        stock: p.stock,
        price: parseFloat(p.price),
        categoryName: p.categoryName,
      })),
      categoryStats: categoryStats.map(c => ({
        id: c.id,
        name: c.name,
        productCount: c.productCount,
      })),
    });
  } catch (error) {
    console.error("Product stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}