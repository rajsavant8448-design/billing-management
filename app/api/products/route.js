import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { products, categories } from "@/db/schema.js";
import { eq, count, desc, and, or, ilike, sql, lt } from "drizzle-orm";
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
    const lowStock = searchParams.get("lowStock") === "true";
    const categoryId = searchParams.get("categoryId") ? parseInt(searchParams.get("categoryId")) : null;
    const status = searchParams.get("status");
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

    if (lowStock) {
      whereConditions.push(lt(products.stock, products.minStock));
    }

    if (categoryId) {
      whereConditions.push(eq(products.categoryId, categoryId));
    }

    if (status === "active") {
      whereConditions.push(eq(products.isActive, true));
    } else if (status === "inactive") {
      whereConditions.push(eq(products.isActive, false));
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
    console.error("Products fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const {
      name,
      sku,
      description,
      categoryId,
      price,
      costPrice,
      stock,
      minStock,
      unit,
      gstRate,
      isActive,
    } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Product name is required" }, { status: 400 });
    }

    if (sku && sku.trim()) {
      const existingSku = await db
        .select()
        .from(products)
        .where(and(eq(products.sku, sku.trim().toUpperCase()), eq(products.isActive, true)))
        .limit(1);
      if (existingSku.length > 0) {
        return NextResponse.json({ error: "A product with this SKU already exists" }, { status: 400 });
      }
    }

    const sellingPrice = parseFloat(price);
    const purchasePrice = costPrice ? parseFloat(costPrice) : null;
    const stockQty = parseInt(stock) || 0;
    const minStockQty = parseInt(minStock) || 0;
    const gst = parseFloat(gstRate) || 18;
    const validGstRates = [0, 5, 12, 18, 28];
    if (!validGstRates.includes(gst)) {
      return NextResponse.json({ error: "Invalid GST rate. Must be 0, 5, 12, 18, or 28" }, { status: 400 });
    }

    if (sellingPrice < 0) {
      return NextResponse.json({ error: "Selling price cannot be negative" }, { status: 400 });
    }
    if (purchasePrice !== null && purchasePrice < 0) {
      return NextResponse.json({ error: "Purchase price cannot be negative" }, { status: 400 });
    }
    if (stockQty < 0) {
      return NextResponse.json({ error: "Stock cannot be negative" }, { status: 400 });
    }
    if (minStockQty < 0) {
      return NextResponse.json({ error: "Minimum stock cannot be negative" }, { status: 400 });
    }

    const [newProduct] = await db
      .insert(products)
      .values({
        name: name.trim(),
        sku: sku?.trim().toUpperCase() || null,
        description: description?.trim() || null,
        categoryId: categoryId ? parseInt(categoryId) : null,
        price: sellingPrice.toFixed(2),
        costPrice: purchasePrice?.toFixed(2) || null,
        stock: stockQty,
        minStock: minStockQty,
        unit: unit?.trim() || "pcs",
        gstRate: gst.toFixed(2),
        isActive: isActive !== false,
      })
      .returning();

    const [productWithCategory] = await db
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
      .where(eq(products.id, newProduct.id))
      .limit(1);

    return NextResponse.json({
      success: true,
      product: productWithCategory,
      message: "Product created successfully",
    });
  } catch (error) {
    console.error("Product creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}