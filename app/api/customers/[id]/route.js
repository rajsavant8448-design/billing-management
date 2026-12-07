import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { customers } from "@/db/schema.js";
import { eq, and } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request, { params }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { id } = await params;
    const customerId = parseInt(id);

    if (isNaN(customerId)) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const [customer] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.isActive, true)))
      .limit(1);

    if (!customer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    return NextResponse.json({ customer });
  } catch (error) {
    console.error("Customer fetch error:", error);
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
    const customerId = parseInt(id);

    if (isNaN(customerId)) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const [existingCustomer] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.isActive, true)))
      .limit(1);

    if (!existingCustomer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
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

    if (email && email.toLowerCase() !== existingCustomer.email) {
      const existingEmail = await db
        .select()
        .from(customers)
        .where(and(eq(customers.email, email.toLowerCase()), eq(customers.isActive, true)))
        .limit(1);
      if (existingEmail.length > 0) {
        return NextResponse.json({ error: "A customer with this email already exists" }, { status: 400 });
      }
    }

    if (phone && phone !== existingCustomer.phone) {
      const existingPhone = await db
        .select()
        .from(customers)
        .where(and(eq(customers.phone, phone), eq(customers.isActive, true)))
        .limit(1);
      if (existingPhone.length > 0) {
        return NextResponse.json({ error: "A customer with this phone number already exists" }, { status: 400 });
      }
    }

    if (gstin && gstin.toUpperCase() !== existingCustomer.gstin) {
      const existingGstin = await db
        .select()
        .from(customers)
        .where(and(eq(customers.gstin, gstin.toUpperCase()), eq(customers.isActive, true)))
        .limit(1);
      if (existingGstin.length > 0) {
        return NextResponse.json({ error: "A customer with this GSTIN already exists" }, { status: 400 });
      }
    }

    const [updatedCustomer] = await db
      .update(customers)
      .set({
        name: name.trim(),
        phone: phone?.trim() || null,
        email: email?.toLowerCase().trim() || null,
        address: address?.trim() || null,
        gstin: gstin?.toUpperCase().trim() || null,
        state: state?.trim() || null,
        city: city?.trim() || null,
        pincode: pincode?.trim() || null,
        updatedAt: new Date(),
      })
      .where(eq(customers.id, customerId))
      .returning();

    return NextResponse.json({
      success: true,
      customer: updatedCustomer,
      message: "Customer updated successfully",
    });
  } catch (error) {
    console.error("Customer update error:", error);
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
    const customerId = parseInt(id);

    if (isNaN(customerId)) {
      return NextResponse.json({ error: "Invalid customer ID" }, { status: 400 });
    }

    const [existingCustomer] = await db
      .select()
      .from(customers)
      .where(and(eq(customers.id, customerId), eq(customers.isActive, true)))
      .limit(1);

    if (!existingCustomer) {
      return NextResponse.json({ error: "Customer not found" }, { status: 404 });
    }

    await db
      .update(customers)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(customers.id, customerId));

    return NextResponse.json({
      success: true,
      message: "Customer deleted successfully",
    });
  } catch (error) {
    console.error("Customer deletion error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}