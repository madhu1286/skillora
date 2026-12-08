import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { verifySignupOtpCode } from "@/lib/auth/signup-otp";

const schema = z.object({
  email: z.string().email("Valid email is required"),
  otp: z.string().trim().regex(/^\d{6}$/, "Enter the 6-digit OTP code"),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`verify-cw-otp:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid OTP input" },
        { status: 400 }
      );
    }

    const res = await verifySignupOtpCode({
      email: parsed.data.email,
      otp: parsed.data.otp,
      scope: "college_workshop",
    });

    if (!res.ok) {
      return NextResponse.json(
        { verified: false, error: res.error || "Invalid OTP" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      verified: true,
      message: "Gmail verified! Complete your college workshop registration to join the WhatsApp group.",
    });
  } catch (err) {
    console.error("Verify college workshop OTP error:", err);
    return NextResponse.json(
      { error: "Failed to verify OTP." },
      { status: 500 }
    );
  }
}
