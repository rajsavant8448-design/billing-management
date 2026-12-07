import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { products, categories, stockMovements } from "@/db/schema.js";
import { eq, count, desc, gte, lte, sql, and, or, lt, sum } from "drizzle-orm";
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
      gte(stockMovements.createdAt, start),
      lte(stockMovements.createdAt, end)
    );

    if (type === "summary") {
      const totalProducts = await db.select({ count: count() }).from(products);
      const activeProducts = await db.select({ count: count() }).from(products).where(eq(products.isActive, true));
      const totalStockUnits = await db.select({ total: sum(products.stock) }).from(products).where(eq(products.isActive, true));
      const totalStockValue = await db.select({ total: sql`sum(${products.stock} * ${products.price})` }).from(products).where(eq(products.isActive, true));
      const lowStockProducts = await db.select({ count: count() }).from(products).where(and(eq(products.isActive, true), lt(products.stock, products.minStock), sql`${products.stock} > 0`));
      const outOfStockProducts = await db.select({ count: count() }).from(products).where(and(eq(products.isActive, true), eq(products.stock, 0)));
      const stockMovementsCount = await db.select({ count: count() }).from(stockMovements).where(dateConditions);
      const stockIn = await db.select({ total: sum(stockMovements.quantity) }).from(stockMovements).where(and(dateConditions, eq(stockMovements.type, "in")));
      const stockOut = await db.select({ total: sum(stockMovements.quantity) }).from(stockMovements).where(and(dateConditions, eq(stockMovements.type, "out")));
      const stockAdjustments = await db.select({ total: sum(stockMovements.quantity) }).from(stockMovements).where(and(dateConditions, eq(stockMovements.type, "adjust")));

      return NextResponse.json({
        summary: {
          totalProducts: totalProducts[0]?.count || 0,
          activeProducts: activeProducts[0]?.count || 0,
          totalStockUnits: totalStockUnits[0]?.total || 0,
          totalStockValue: totalStockValue[0]?.total || 0,
          lowStockCount: lowStockProducts[0]?.count || 0,
          outOfStockCount: outOfStockProducts[0]?.count || 0,
        },
        movements: {
          totalMovements: stockMovementsCount[0]?.count || 0,
          stockIn: stockIn[0]?.total || 0,
          stockOut: stockOut[0]?.total || 0,
          adjustments: stockAdjustments[0]?.total || 0,
        },
      });
    }

    if (type === "movements") {
      const { searchParams: sp } = new URL(request.url);
      const page = parseInt(sp.get("page") || "1");
      const limit = parseInt(sp.get("limit") || "50");
      const movementType = sp.get("type");
      const productId = sp.get("productId") ? parseInt(sp.get("productId")) : null;
      const offset = (page - 1) * limit;

      const whereConditions = [dateConditions];
      if (movementType) whereConditions.push(eq(stockMovements.type, movementType));
      if (productId) whereConditions.push(eq(stockMovements.productId, productId));

      const movements = await db
        .select({
          id: stockMovements.id,
          productId: stockMovements.productId,
          type: stockMovements.type,
          quantity: stockMovements.quantity,
          previousStock: stockMovements.previousStock,
          newStock: stockMovements.newStock,
          reason: stockMovements.reason,
          referenceType: stockMovements.referenceType,
          referenceId: stockMovements.referenceId,
          userId: stockMovements.userId,
          createdAt: stockMovements.createdAt,
          productName: products.name,
          productSku: products.sku,
        })
        .from(stockMovements)
        .leftJoin(products, eq(stockMovements.productId, products.id))
        .where(and(...whereConditions))
        .orderBy(desc(stockMovements.createdAt))
        .limit(limit)
        .offset(offset);

      const totalResult = await db.select({ count: count() }).from(stockMovements).where(and(...whereConditions));

      return NextResponse.json({
        movements: movements.map(m => ({
          id: m.id,
          productId: m.productId,
          productName: m.productName,
          productSku: m.productSku,
          type: m.type,
          quantity: m.quantity,
          previousStock: m.previousStock,
          newStock: m.newStock,
          reason: m.reason,
          referenceType: m.referenceType,
          referenceId: m.referenceId,
          userId: m.userId,
          createdAt: m.createdAt,
        })),
        pagination: {
          page,
          limit,
          total: totalResult[0]?.count || 0,
          totalPages: Math.ceil((totalResult[0]?.count || 0) / limit),
        },
      });
    }

    if (type === "low-stock") {
      const lowStock = await db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          stock: products.stock,
          minStock: products.minStock,
          unit: products.unit,
          price: products.price,
          categoryName: categories.name,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(and(eq(products.isActive, true), lt(products.stock, products.minStock), sql`${products.stock} > 0`))
        .orderBy(products.stock);

      return NextResponse.json({
        lowStockProducts: lowStock.map(p => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          stock: p.stock,
          minStock: p.minStock,
          unit: p.unit,
          price: p.price,
          categoryName: p.categoryName,
          shortage: p.minStock - p.stock,
        })),
      });
    }

    if (type === "out-of-stock") {
      const outOfStock = await db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          unit: products.unit,
          price: products.price,
          categoryName: categories.name,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(and(eq(products.isActive, true), eq(products.stock, 0)))
        .orderBy(products.name);

      return NextResponse.json({
        outOfStockProducts: outOfStock.map(p => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          unit: p.unit,
          price: p.price,
          categoryName: p.categoryName,
        })),
      });
    }

    if (type === "valuation") {
      const valuation = await db
        .select({
          id: products.id,
          name: products.name,
          sku: products.sku,
          stock: products.stock,
          unit: products.unit,
          price: products.price,
          costPrice: products.costPrice,
          categoryName: categories.name,
          stockValue: sql`${products.stock} * ${products.price}`,
          stockCostValue: sql`${products.stock} * ${products.costPrice}`,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(eq(products.isActive, true))
        .orderBy(desc(sql`${products.stock} * ${products.price}`));

      return NextResponse.json({
        valuation: valuation.map(p => ({
          id: p.id,
          name: p.name,
          sku: p.sku,
          stock: p.stock,
          unit: p.unit,
          price: p.price,
          costPrice: p.costPrice,
          categoryName: p.categoryName,
          stockValue: Number(p.stockValue || 0),
          stockCostValue: Number(p.stockCostValue || 0),
        })),
      });
    }

    if (type === "by-category") {
      const categoryBreakdown = await db
        .select({
          categoryId: categories.id,
          categoryName: categories.name,
          productCount: count(products.id),
          totalStock: sum(products.stock),
          totalValue: sql`sum(${products.stock} * ${products.price})`,
        })
        .from(categories)
        .leftJoin(products, and(eq(products.categoryId, categories.id), eq(products.isActive, true)))
        .where(eq(categories.isActive, true))
        .groupBy(categories.id, categories.name)
        .orderBy(desc(sql`sum(${products.stock} * ${products.price})`));

      return NextResponse.json({
        categoryBreakdown: categoryBreakdown.map(c => ({
          categoryId: c.categoryId,
          categoryName: c.categoryName,
          productCount: c.productCount,
          totalStock: c.totalStock,
          totalValue: c.totalValue,
        })),
      });
    }

    return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  } catch (error) {
    console.error("Inventory report error:", error);
    return NextResponse.json({ error: "Internal server error", details: error.message }, { status: 500 });
  }
}