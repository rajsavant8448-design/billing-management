import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { products, stockMovements } from "@/db/schema.js";
import { eq, count, desc, gte, sql, and, lt, sum } from "drizzle-orm";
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
      totalStockUnits,
      lowStockProducts,
      outOfStockProducts,
      stockInThisMonth,
      stockOutThisMonth,
      recentMovements,
      topMovingProducts,
    ] = await Promise.all([
      db.select({ count: count() }).from(products).where(eq(products.isActive, true)),
      db.select({ total: sql`sum(${products.stock})` }).from(products).where(eq(products.isActive, true)),
      db.select({ count: count() }).from(products).where(and(eq(products.isActive, true), lt(products.stock, products.minStock), sql`${products.stock} > 0`)),
      db.select({ count: count() }).from(products).where(and(eq(products.isActive, true), eq(products.stock, 0))),
      db
        .select({ total: sum(stockMovements.quantity) })
        .from(stockMovements)
        .where(and(eq(stockMovements.type, "in"), gte(stockMovements.createdAt, startOfMonth))),
      db
        .select({ total: sum(stockMovements.quantity) })
        .from(stockMovements)
        .where(and(eq(stockMovements.type, "out"), gte(stockMovements.createdAt, startOfMonth))),
      db
        .select({
          id: stockMovements.id,
          productId: stockMovements.productId,
          type: stockMovements.type,
          quantity: stockMovements.quantity,
          reason: stockMovements.reason,
          createdAt: stockMovements.createdAt,
          productName: products.name,
          productSku: products.sku,
        })
        .from(stockMovements)
        .leftJoin(products, eq(stockMovements.productId, products.id))
        .orderBy(desc(stockMovements.createdAt))
        .limit(10),
      db
        .select({
          productId: stockMovements.productId,
          productName: products.name,
          productSku: products.sku,
          totalMovements: count(stockMovements.id),
          totalIn: sql`sum(case when ${stockMovements.type} = 'in' then ${stockMovements.quantity} else 0 end)`,
          totalOut: sql`sum(case when ${stockMovements.type} = 'out' then ${stockMovements.quantity} else 0 end)`,
        })
        .from(stockMovements)
        .leftJoin(products, eq(stockMovements.productId, products.id))
        .where(gte(stockMovements.createdAt, startOfMonth))
        .groupBy(stockMovements.productId, products.name, products.sku)
        .orderBy(desc(count(stockMovements.id)))
        .limit(5),
    ]);

    return NextResponse.json({
      stats: {
        totalProducts: totalProducts[0]?.count || 0,
        totalStockUnits: parseInt(totalStockUnits[0]?.total || "0"),
        lowStockProducts: lowStockProducts[0]?.count || 0,
        outOfStockProducts: outOfStockProducts[0]?.count || 0,
        stockInThisMonth: stockInThisMonth[0]?.total || 0,
        stockOutThisMonth: stockOutThisMonth[0]?.total || 0,
      },
      recentMovements: recentMovements.map(m => ({
        id: m.id,
        productId: m.productId,
        productName: m.productName,
        productSku: m.productSku,
        type: m.type,
        quantity: m.quantity,
        reason: m.reason,
        createdAt: m.createdAt,
      })),
      topMovingProducts: topMovingProducts.map(p => ({
        productId: p.productId,
        productName: p.productName,
        productSku: p.productSku,
        totalMovements: p.totalMovements,
        totalIn: Number(p.totalIn || 0),
        totalOut: Number(p.totalOut || 0),
      })),
    });
  } catch (error) {
    console.error("Inventory stats error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}