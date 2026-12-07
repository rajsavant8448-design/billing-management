import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { products, categories } from "@/db/schema.js";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const productId = parseInt(id);

    if (isNaN(productId)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const [product] = await db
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
      .where(and(eq(products.id, productId), eq(products.isActive, true)))
      .limit(1);

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    return NextResponse.json({ product });
  } catch (error) {
    console.error("Product fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const productId = parseInt(id);

    if (isNaN(productId)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const [existingProduct] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.isActive, true)))
      .limit(1);

    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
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

    if (sku && sku.trim() && sku.trim().toUpperCase() !== existingProduct.sku) {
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

    const [updatedProduct] = await db
      .update(products)
      .set({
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
        updatedAt: new Date(),
      })
      .where(eq(products.id, productId))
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
      .where(eq(products.id, productId))
      .limit(1);

    return NextResponse.json({
      success: true,
      product: productWithCategory,
      message: "Product updated successfully",
    });
  } catch (error) {
    console.error("Product update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const productId = parseInt(id);

    if (isNaN(productId)) {
      return NextResponse.json({ error: "Invalid product ID" }, { status: 400 });
    }

    const [existingProduct] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.isActive, true)))
      .limit(1);

    if (!existingProduct) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    await db
      .update(products)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(products.id, productId));

    return NextResponse.json({
      success: true,
      message: "Product deleted successfully",
    });
  } catch (error) {
    console.error("Product deletion error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}