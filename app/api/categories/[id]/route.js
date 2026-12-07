import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { categories, products } from "@/db/schema.js";
import { eq, and, count } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const categoryId = parseInt(id);

    if (isNaN(categoryId)) {
      return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
    }

    const [category] = await db
      .select({
        id: categories.id,
        name: categories.name,
        description: categories.description,
        isActive: categories.isActive,
        createdAt: categories.createdAt,
        updatedAt: categories.updatedAt,
        productCount: count(products.id),
      })
      .from(categories)
      .leftJoin(products, and(eq(products.categoryId, categories.id), eq(products.isActive, true)))
      .where(and(eq(categories.id, categoryId), eq(categories.isActive, true)))
      .groupBy(categories.id)
      .limit(1);

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    return NextResponse.json({ category });
  } catch (error) {
    console.error("Category fetch error:", error);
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
    const categoryId = parseInt(id);

    if (isNaN(categoryId)) {
      return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
    }

    const [existingCategory] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.isActive, true)))
      .limit(1);

    if (!existingCategory) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const body = await request.json();
    const { name, description, isActive } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    if (name.trim() !== existingCategory.name) {
      const existingName = await db
        .select()
        .from(categories)
        .where(and(eq(categories.name, name.trim()), eq(categories.isActive, true)))
        .limit(1);
      if (existingName.length > 0) {
        return NextResponse.json({ error: "A category with this name already exists" }, { status: 400 });
      }
    }

    const [updatedCategory] = await db
      .update(categories)
      .set({
        name: name.trim(),
        description: description?.trim() || null,
        isActive: isActive !== false,
        updatedAt: new Date(),
      })
      .where(eq(categories.id, categoryId))
      .returning();

    return NextResponse.json({
      success: true,
      category: updatedCategory,
      message: "Category updated successfully",
    });
  } catch (error) {
    console.error("Category update error:", error);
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
    const categoryId = parseInt(id);

    if (isNaN(categoryId)) {
      return NextResponse.json({ error: "Invalid category ID" }, { status: 400 });
    }

    const [existingCategory] = await db
      .select()
      .from(categories)
      .where(and(eq(categories.id, categoryId), eq(categories.isActive, true)))
      .limit(1);

    if (!existingCategory) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const [productCountResult] = await db
      .select({ count: count() })
      .from(products)
      .where(and(eq(products.categoryId, categoryId), eq(products.isActive, true)));

    if (productCountResult[0]?.count > 0) {
      return NextResponse.json({
        error: "Cannot delete category with active products. Please reassign or delete the products first.",
        productCount: productCountResult[0].count,
      }, { status: 400 });
    }

    await db
      .update(categories)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(categories.id, categoryId));

    return NextResponse.json({
      success: true,
      message: "Category deleted successfully",
    });
  } catch (error) {
    console.error("Category deletion error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}