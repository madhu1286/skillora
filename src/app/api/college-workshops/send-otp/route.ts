import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  hasRealMailServer,
  isDisposableEmailDomain,
  issueSignupOtp,
} from "@/lib/auth/signup-otp";

const schema = z.object({
  email: z.string().email("Enter a valid Gmail / email address"),
  fullName: z.string().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`send-cw-otp:${ip}`, 12, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many OTP requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Valid email is required" },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();

    if (isDisposableEmailDomain(email)) {
      return NextResponse.json(
        {
          error:
            "Temporary or fake email domains are not allowed. Please use your real Gmail address so your certificate can be sent.",
        },
        { status: 400 }
      );
    }

    const mxValid = await hasRealMailServer(email);
    if (!mxValid) {
      return NextResponse.json(
        {
          error:
            "This email domain cannot receive emails. Please check the spelling or use a valid Gmail address.",
        },
        { status: 400 }
      );
    }

    const result = await issueSignupOtp({
      email,
      fullName: parsed.data.fullName,
      scope: "college_workshop",
    });

    if (!result.sent) {
      const status = result.provider === "rate_limit" ? 429 : 503;
      return NextResponse.json(
        { error: result.error || "Could not send verification OTP." },
        { status }
      );
    }

    return NextResponse.json({
      sent: true,
      message: result.devOtpPreview
        ? "Local dev preview OTP ready. On live deployment this code is emailed to your inbox."
        : `6-digit verification OTP sent to ${email}. Check Inbox or Spam.`,
      devOtpPreview: result.devOtpPreview,
    });
  } catch (err) {
    console.error("Send college workshop OTP error:", err);
    return NextResponse.json(
      { error: "Failed to send verification OTP." },
      { status: 500 }
    );
  }
}
