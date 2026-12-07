import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { categories, products } from "@/db/schema.js";
import { eq, count, desc, and, or, ilike } from "drizzle-orm";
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
    const offset = (page - 1) * limit;

    const whereConditions = [eq(categories.isActive, true)];

    if (search) {
      whereConditions.push(
        or(
          ilike(categories.name, `%${search}%`),
          ilike(categories.description, `%${search}%`)
        )
      );
    }

    const [categoryList, totalResult] = await Promise.all([
      db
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
        .where(and(...whereConditions))
        .groupBy(categories.id)
        .orderBy(desc(categories.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(categories).where(and(...whereConditions)),
    ]);

    return NextResponse.json({
      categories: categoryList,
      pagination: {
        page,
        limit,
        total: totalResult[0]?.count || 0,
        totalPages: Math.ceil((totalResult[0]?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Categories fetch error:", error);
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
    const { name, description, isActive } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Category name is required" }, { status: 400 });
    }

    const existingName = await db
      .select()
      .from(categories)
      .where(and(eq(categories.name, name.trim()), eq(categories.isActive, true)))
      .limit(1);
    if (existingName.length > 0) {
      return NextResponse.json({ error: "A category with this name already exists" }, { status: 400 });
    }

    const [newCategory] = await db
      .insert(categories)
      .values({
        name: name.trim(),
        description: description?.trim() || null,
        isActive: isActive !== false,
      })
      .returning();

    return NextResponse.json({
      success: true,
      category: newCategory,
      message: "Category created successfully",
    });
  } catch (error) {
    console.error("Category creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}