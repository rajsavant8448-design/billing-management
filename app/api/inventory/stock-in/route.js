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
    const { productId, quantity, reason, referenceType, referenceId } = body;

    if (!productId || !quantity || quantity <= 0) {
      return NextResponse.json({ error: "Product ID and positive quantity are required" }, { status: 400 });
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
    const newStock = previousStock + quantity;

    await db.transaction(async (tx) => {
      await tx
        .update(products)
        .set({ stock: newStock, updatedAt: new Date() })
        .where(eq(products.id, productId));

      await tx.insert(stockMovements).values({
        productId,
        type: "in",
        quantity,
        previousStock,
        newStock,
        reason: reason || "Stock in",
        referenceType,
        referenceId,
        userId: user.id,
      });
    });

    return NextResponse.json({
      success: true,
      message: "Stock added successfully",
      product: { id: product.id, name: product.name, previousStock, newStock },
    });
  } catch (error) {
    console.error("Stock in error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}