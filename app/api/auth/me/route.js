import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { jwtVerify } from "jose";
import { db } from "@/db/index.js";
import { users } from "@/db/schema.js";
import { eq } from "drizzle-orm";

const SESSION_SECRET = new TextEncoder().encode(process.env.SESSION_SECRET);
const COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "billpro_session";

export async function GET(request) {
  try {
    // Try using request headers directly
    const cookieHeader = request.headers.get('cookie');
    console.log('Cookie header from request:', cookieHeader);
    
    // Also try cookies()
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get(COOKIE_NAME);
    console.log('Session cookie from cookies():', sessionCookie);

    let token = null;
    if (sessionCookie?.value) {
      token = sessionCookie.value;
    } else if (cookieHeader) {
      // Parse cookie header manually
      const cookies = cookieHeader.split(';').map(c => c.trim());
      for (const cookie of cookies) {
        const [name, value] = cookie.split('=');
        if (name === COOKIE_NAME) {
          token = value;
          break;
        }
      }
    }
    
    console.log('Final token:', token ? 'FOUND' : 'NOT FOUND');

    if (!token) {
      return NextResponse.json(
        { error: "Not authenticated - no token" },
        { status: 401 }
      );
    }

    let payload;
    try {
      const result = await jwtVerify(token, SESSION_SECRET);
      payload = result.payload;
    } catch (err) {
      console.error('JWT verify error:', err.message);
      return NextResponse.json(
        { error: "Invalid token" },
        { status: 401 }
      );
    }

    if (!payload?.userId) {
      return NextResponse.json(
        { error: "Invalid token payload" },
        { status: 401 }
      );
    }

    const [user] = await db
      .select()
      .from(users)
      .where(eq(users.id, payload.userId))
      .limit(1);

    if (!user) {
      return NextResponse.json(
        { error: "User not found" },
        { status: 401 }
      );
    }

    return NextResponse.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
      },
    });
  } catch (error) {
    console.error("Get user error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}