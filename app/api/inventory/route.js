import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { products, categories, stockMovements } from "@/db/schema.js";
import { eq, count, desc, and, or, ilike, sql, gte, lte } from "drizzle-orm";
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
    const status = searchParams.get("status") || "";
    const categoryId = searchParams.get("categoryId") ? parseInt(searchParams.get("categoryId")) : null;
    const offset = (page - 1) * limit;

    const whereConditions = [eq(products.isActive, true)];

    if (search) {
      whereConditions.push(
        or(
          ilike(products.name, `%${search}%`),
          ilike(products.sku, `%${search}%`),
          ilike(products.description, `%${search}%`)
        )
      );
    }

    if (categoryId) {
      whereConditions.push(eq(products.categoryId, categoryId));
    }

    if (status === "low") {
      whereConditions.push(sql`${products.stock} <= ${products.minStock} AND ${products.stock} > 0`);
    } else if (status === "out") {
      whereConditions.push(eq(products.stock, 0));
    } else if (status === "ok") {
      whereConditions.push(sql`${products.stock} > ${products.minStock}`);
    }

    const [productList, totalResult] = await Promise.all([
      db
        .select({
          id: products.id,
          name: products.name,
          description: products.description,
          sku: products.sku,
          categoryId: products.categoryId,
          price: products.price,
          costPrice: products.costPrice,
          stock: products.stock,
          minStock: products.minStock,
          unit: products.unit,
          gstRate: products.gstRate,
          isActive: products.isActive,
          createdAt: products.createdAt,
          updatedAt: products.updatedAt,
          categoryName: categories.name,
        })
        .from(products)
        .leftJoin(categories, eq(products.categoryId, categories.id))
        .where(and(...whereConditions))
        .orderBy(desc(products.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(products).where(and(...whereConditions)),
    ]);

    return NextResponse.json({
      products: productList,
      pagination: {
        page,
        limit,
        total: totalResult[0]?.count || 0,
        totalPages: Math.ceil((totalResult[0]?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Inventory fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}