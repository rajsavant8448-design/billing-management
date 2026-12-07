import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { stockMovements, products } from "@/db/schema.js";
import { eq, count, desc, and, gte, lte, sql, or, ilike } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const page = parseInt(searchParams.get("page") || "1");
    const limit = parseInt(searchParams.get("limit") || "20");
    const search = searchParams.get("search") || "";
    const type = searchParams.get("type") || "";
    const productId = searchParams.get("productId") ? parseInt(searchParams.get("productId")) : null;
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const offset = (page - 1) * limit;

    const whereConditions = [];

    if (search) {
      whereConditions.push(
        or(
          ilike(products.name, `%${search}%`),
          ilike(products.sku, `%${search}%`),
          ilike(stockMovements.reason, `%${search}%`)
        )
      );
    }

    if (type) {
      whereConditions.push(eq(stockMovements.type, type));
    }

    if (productId) {
      whereConditions.push(eq(stockMovements.productId, productId));
    }

    if (startDate) {
      whereConditions.push(gte(stockMovements.createdAt, new Date(startDate)));
    }

    if (endDate) {
      whereConditions.push(lte(stockMovements.createdAt, new Date(endDate + "T23:59:59")));
    }

    const [movementsList, totalResult] = await Promise.all([
      db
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
          productUnit: products.unit,
        })
        .from(stockMovements)
        .leftJoin(products, eq(stockMovements.productId, products.id))
        .where(and(...whereConditions))
        .orderBy(desc(stockMovements.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(stockMovements).where(and(...whereConditions)),
    ]);

    return NextResponse.json({
      movements: movementsList,
      pagination: {
        page,
        limit,
        total: totalResult[0]?.count || 0,
        totalPages: Math.ceil((totalResult[0]?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Stock movements fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}