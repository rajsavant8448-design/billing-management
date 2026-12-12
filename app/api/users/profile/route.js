import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { users } from "@/db/schema.js";
import { eq, and, sql } from "drizzle-orm";
import { getCurrentUser, validateEmail, validateUsername } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const [currentUser] = await db
      .select({
        id: users.id,
        username: users.username,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        isActive: users.isActive,
        lastLoginAt: users.lastLoginAt,
        createdAt: users.createdAt,
        updatedAt: users.updatedAt,
      })
      .from(users)
      .where(eq(users.id, user.id))
      .limit(1);

    if (!currentUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ user: currentUser });
  } catch (error) {
    console.error("Profile fetch error:", error);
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
    const { fullName, email, username } = body;

    if (!fullName || !email || !username) {
      return NextResponse.json({ error: "All fields are required" }, { status: 400 });
    }

    if (!validateEmail(email)) {
      return NextResponse.json({ error: "Invalid email format" }, { status: 400 });
    }

    if (!validateUsername(username)) {
      return NextResponse.json({ error: "Username must be 3-50 characters" }, { status: 400 });
    }

    const existingEmail = await db
      .select()
      .from(users)
      .where(and(eq(users.email, email.toLowerCase()), sql`${users.id} != ${user.id}`))
      .limit(1);
    if (existingEmail.length > 0) {
      return NextResponse.json({ error: "Email already in use" }, { status: 400 });
    }

    const existingUsername = await db
      .select()
      .from(users)
      .where(and(eq(users.username, username), sql`${users.id} != ${user.id}`))
      .limit(1);
    if (existingUsername.length > 0) {
      return NextResponse.json({ error: "Username already in use" }, { status: 400 });
    }

    const [updatedUser] = await db
      .update(users)
      .set({
        fullName,
        email: email.toLowerCase(),
        username,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return NextResponse.json({
      success: true,
      user: {
        id: updatedUser.id,
        username: updatedUser.username,
        email: updatedUser.email,
        fullName: updatedUser.fullName,
        role: updatedUser.role,
      },
    });
  } catch (error) {
    console.error("Profile update error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}