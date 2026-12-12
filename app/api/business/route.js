import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { businessSettings } from "@/db/schema.js";
import { eq } from "drizzle-orm";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const [business] = await db.select().from(businessSettings).limit(1);

    if (!business) {
      return NextResponse.json({ businessSettings: null });
    }

    return NextResponse.json({ businessSettings: business });
  } catch (error) {
    console.error("Business settings fetch error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const body = await request.json();
    const {
      businessName,
      businessAddress,
      businessPhone,
      businessEmail,
      businessGstin,
      businessState,
      businessCity,
      businessPincode,
      logoUrl,
      invoicePrefix,
    } = body;

    if (!businessName) {
      return NextResponse.json({ error: "Business name is required" }, { status: 400 });
    }

    const [existing] = await db.select().from(businessSettings).limit(1);

    let result;
    if (existing) {
      [result] = await db
        .update(businessSettings)
        .set({
          businessName,
          businessAddress,
          businessPhone,
          businessEmail,
          businessGstin,
          businessState,
          businessCity,
          businessPincode,
          logoUrl,
          invoicePrefix: invoicePrefix || "INV",
          updatedAt: new Date(),
        })
        .where(eq(businessSettings.id, existing.id))
        .returning();
    } else {
      [result] = await db
        .insert(businessSettings)
        .values({
          businessName,
          businessAddress,
          businessPhone,
          businessEmail,
          businessGstin,
          businessState,
          businessCity,
          businessPincode,
          logoUrl,
          invoicePrefix: invoicePrefix || "INV",
          invoiceSequence: 1,
        })
        .returning();
    }

    return NextResponse.json({
      success: true,
      business: result,
      message: "Business settings saved successfully",
    });
  } catch (error) {
    console.error("Business settings update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}