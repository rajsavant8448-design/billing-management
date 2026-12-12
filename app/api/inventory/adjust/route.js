import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { products, stockMovements } from "@/db/schema.js";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function POST(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    // Support both newQuantity and newStock for backward compatibility
    const { productId, newQuantity, newStock, reason } = body;
    const quantity = newQuantity ?? newStock;

    if (!productId || quantity === undefined || quantity < 0) {
      return NextResponse.json({ error: "Product ID and non-negative quantity are required" }, { status: 400 });
    }

    if (!reason || !reason.trim()) {
      return NextResponse.json({ error: "Reason is required for manual adjustment" }, { status: 400 });
    }

    const [product] = await db
      .select()
      .from(products)
      .where(and(eq(products.id, productId), eq(products.isActive, true)))
      .limit(1);

    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const previousStock = product.stock;
    const newStockValue = quantity;

    if (previousStock === newStockValue) {
      return NextResponse.json({ error: "New quantity is the same as current stock" }, { status: 400 });
    }

    const type = newStockValue > previousStock ? "in" : "out";
    const qty = Math.abs(newStockValue - previousStock);

    await db.transaction(async (tx) => {
      await tx
        .update(products)
        .set({ stock: newStockValue, updatedAt: new Date() })
        .where(eq(products.id, productId));

      await tx.insert(stockMovements).values({
        productId,
        type: "adjust",
        quantity: qty,
        previousStock,
        newStock: newStockValue,
        reason: `Manual adjustment: ${reason.trim()}`,
        referenceType: "manual",
        userId: user.id,
      });
    });

    return NextResponse.json({
      success: true,
      message: "Stock adjusted successfully",
      product: { id: product.id, name: product.name, previousStock, newStock: newStockValue },
    });
  } catch (error) {
    console.error("Stock adjust error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}