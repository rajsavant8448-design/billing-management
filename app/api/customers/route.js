import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { customers } from "@/db/schema.js";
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

    const whereConditions = [eq(customers.isActive, true)];

    if (search) {
      whereConditions.push(
        or(
          ilike(customers.name, `%${search}%`),
          ilike(customers.email, `%${search}%`),
          ilike(customers.phone, `%${search}%`),
          ilike(customers.gstin, `%${search}%`)
        )
      );
    }

    const [customerList, totalResult] = await Promise.all([
      db
        .select()
        .from(customers)
        .where(and(...whereConditions))
        .orderBy(desc(customers.createdAt))
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(customers).where(and(...whereConditions)),
    ]);

    return NextResponse.json({
      customers: customerList,
      pagination: {
        page,
        limit,
        total: totalResult[0]?.count || 0,
        totalPages: Math.ceil((totalResult[0]?.count || 0) / limit),
      },
    });
  } catch (error) {
    console.error("Customers fetch error:", error);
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
    const { name, phone, email, address, gstin, state, city, pincode } = body;

    if (!name || !name.trim()) {
      return NextResponse.json({ error: "Customer name is required" }, { status: 400 });
    }

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
    }

    if (phone && !/^[\d\s\-\(\)\+]{10,20}$/.test(phone.replace(/\s/g, ""))) {
      return NextResponse.json({ error: "Invalid phone number" }, { status: 400 });
    }

    if (email) {
      const existingEmail = await db
        .select()
        .from(customers)
        .where(and(eq(customers.email, email.toLowerCase()), eq(customers.isActive, true)))
        .limit(1);
      if (existingEmail.length > 0) {
        return NextResponse.json({ error: "A customer with this email already exists" }, { status: 400 });
      }
    }

    if (phone) {
      const existingPhone = await db
        .select()
        .from(customers)
        .where(and(eq(customers.phone, phone), eq(customers.isActive, true)))
        .limit(1);
      if (existingPhone.length > 0) {
        return NextResponse.json({ error: "A customer with this phone number already exists" }, { status: 400 });
      }
    }

    if (gstin) {
      const existingGstin = await db
        .select()
        .from(customers)
        .where(and(eq(customers.gstin, gstin.toUpperCase()), eq(customers.isActive, true)))
        .limit(1);
      if (existingGstin.length > 0) {
        return NextResponse.json({ error: "A customer with this GSTIN already exists" }, { status: 400 });
      }
    }

    const [newCustomer] = await db
      .insert(customers)
      .values({
        name: name.trim(),
        phone: phone?.trim() || null,
        email: email?.toLowerCase().trim() || null,
        address: address?.trim() || null,
        gstin: gstin?.toUpperCase().trim() || null,
        state: state?.trim() || null,
        city: city?.trim() || null,
        pincode: pincode?.trim() || null,
        isActive: true,
      })
      .returning();

    return NextResponse.json({
      success: true,
      customer: newCustomer,
      message: "Customer created successfully",
    });
  } catch (error) {
    console.error("Customer creation error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}