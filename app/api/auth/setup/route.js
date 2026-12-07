import { NextResponse } from "next/server";
import { db } from "@/db/index.js";
import { users } from "@/db/schema.js";
import { eq, count } from "drizzle-orm";
import { hashPassword, validateEmail, validatePassword, validateUsername } from "@/lib/auth";

export async function GET() {
  try {
    const [userCount] = await db.select({ count: count() }).from(users);
    const isSetupComplete = userCount.count > 0;

    return NextResponse.json({ isSetupComplete });
  } catch (error) {
    console.error("Setup check error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request) {
  try {
    const [userCount] = await db.select({ count: count() }).from(users);
    if (userCount.count > 0) {
      return NextResponse.json(
        { error: "Initial setup already completed" },
        { status: 400 }
      );
    }

    const body = await request.json();
    const { email, password, username, fullName } = body;

    if (!email || !password || !username || !fullName) {
      return NextResponse.json(
        { error: "All fields are required" },
        { status: 400 }
      );
    }

    if (!validateEmail(email)) {
      return NextResponse.json(
        { error: "Invalid email format" },
        { status: 400 }
      );
    }

    if (!validatePassword(password)) {
      return NextResponse.json(
        { error: "Password must be at least 8 characters" },
        { status: 400 }
      );
    }

    if (!validateUsername(username)) {
      return NextResponse.json(
        { error: "Username must be 3-50 characters" },
        { status: 400 }
      );
    }

    const existingEmail = await db
      .select()
      .from(users)
      .where(eq(users.email, email.toLowerCase()))
      .limit(1);
    if (existingEmail.length > 0) {
      return NextResponse.json(
        { error: "Email already exists" },
        { status: 400 }
      );
    }

    const existingUsername = await db
      .select()
      .from(users)
      .where(eq(users.username, username))
      .limit(1);
    if (existingUsername.length > 0) {
      return NextResponse.json(
        { error: "Username already exists" },
        { status: 400 }
      );
    }

    const passwordHash = await hashPassword(password);

    const [user] = await db
      .insert(users)
      .values({
        username,
        email: email.toLowerCase(),
        passwordHash,
        fullName,
        role: "admin",
        isActive: true,
      })
      .returning();

    return NextResponse.json({
      success: true,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Setup error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}