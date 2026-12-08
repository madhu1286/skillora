import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureWorkshopCommunityColumns, query, queryOne } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import {
  consumeVerifiedSignupOtp,
  isDisposableEmailDomain,
} from "@/lib/auth/signup-otp";
import { sendEmail } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/security/rate-limit";

const registerWorkshopSchema = z.object({
  workshopId: z.string().uuid("Invalid workshop selected"),
  fullName: z.string().trim().min(2, "Please enter your exact full name (min 2 characters)"),
  email: z.string().trim().email("Please enter a valid email / Gmail address"),
  phone: z.string().trim().optional().nullable(),
  collegeName: z.string().trim().optional().nullable(),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "guest";
    const rl = checkRateLimit(`ws-reg:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many workshop registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    await ensureWorkshopCommunityColumns();
    const body = await req.json();
    const parsed = registerWorkshopSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    const { workshopId, fullName, email, phone, collegeName } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    if (isDisposableEmailDomain(normalizedEmail)) {
      return NextResponse.json(
        { error: "Disposable temporary email domains are not allowed. Use your real Gmail or institutional email." },
        { status: 400 }
      );
    }

    const workshop = await queryOne<{
      id: string;
      title: string;
      workshop_date: string;
      mode: string;
      seat_limit: number;
      meeting_link: string | null;
      whatsapp_group_link: string | null;
      status: string;
    }>(
      `SELECT id, title, workshop_date::text, mode, seat_limit, meeting_link, whatsapp_group_link, status
       FROM workshops WHERE id = $1`,
      [workshopId]
    );

    if (!workshop || !["upcoming", "live"].includes(workshop.status)) {
      return NextResponse.json({ error: "Workshop is not available for registration" }, { status: 404 });
    }

    const otpVerified = await consumeVerifiedSignupOtp(normalizedEmail, "workshop");
    if (!otpVerified) {
      return NextResponse.json(
        {
          error:
            "Please verify your Gmail with the 6-digit OTP first before confirming workshop registration.",
        },
        { status: 400 }
      );
    }

    const sessionUser = await getSessionUser();
    let linkedUserId = sessionUser?.id ?? null;
    if (!linkedUserId) {
      const existingUser = await queryOne<{ id: string }>(
        `SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1`,
        [normalizedEmail]
      );
      linkedUserId = existingUser?.id ?? null;
    }

    // Check if already registered by email or linked user
    const existingReg = await queryOne<{ id: string }>(
      `SELECT id FROM workshop_registrations
       WHERE workshop_id = $1
         AND (LOWER(participant_email) = $2 OR ($3::uuid IS NOT NULL AND user_id = $3))
       LIMIT 1`,
      [workshop.id, normalizedEmail, linkedUserId]
    );

    if (existingReg) {
      await query(
        `UPDATE workshop_registrations
         SET participant_name = $1,
             participant_email = $2,
             participant_phone = COALESCE(NULLIF($3, ''), participant_phone),
             college_name = COALESCE(NULLIF($4, ''), college_name),
             user_id = COALESCE(user_id, $5)
         WHERE id = $6`,
        [fullName, normalizedEmail, phone || "", collegeName || "", linkedUserId, existingReg.id]
      );
    } else {
      const countRow = await queryOne<{ cnt: string }>(
        `SELECT COUNT(*)::text AS cnt FROM workshop_registrations WHERE workshop_id = $1`,
        [workshop.id]
      );
      const registeredCount = parseInt(countRow?.cnt || "0", 10);
      if (workshop.seat_limit > 0 && registeredCount >= workshop.seat_limit) {
        return NextResponse.json(
          { error: "Sorry, all seats for this workshop are currently full." },
          { status: 409 }
        );
      }

      await query(
        `INSERT INTO workshop_registrations (
           workshop_id, user_id, participant_name, participant_email, participant_phone, college_name, attendance_status
         ) VALUES ($1, $2, $3, $4, $5, $6, 'registered')`,
        [workshop.id, linkedUserId, fullName, normalizedEmail, phone || null, collegeName || null]
      );
    }

    await sendEmail({
      to: normalizedEmail,
      subject: `Workshop Registration Confirmed: ${workshop.title}`,
      templateName: "workshop_registration_confirmed",
      text: `Hi ${fullName}, you are registered for "${workshop.title}". Your certificate will be sent to this email once approved by the Admin after the workshop.${
        workshop.whatsapp_group_link ? ` Join WhatsApp Group: ${workshop.whatsapp_group_link}` : ""
      }`,
      html: `
        <h2>Workshop Registration Confirmed!</h2>
        <p>Hi <strong>${fullName}</strong>,</p>
        <p>You are registered for the workshop <strong>${workshop.title}</strong> (${workshop.mode.toUpperCase()}).</p>
        <p>Your participation / appreciation certificate (with your exact name: <strong>${fullName}</strong>) will be sent to <strong>${normalizedEmail}</strong> once approved by the Admin after completion.</p>
        ${
          workshop.whatsapp_group_link
            ? `<p><a href="${workshop.whatsapp_group_link}" style="display:inline-block;padding:10px 18px;background:#16a34a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">Join Workshop WhatsApp Group →</a></p>`
            : ""
        }
      `,
      payload: { workshopId: workshop.id, participantEmail: normalizedEmail },
    });

    return NextResponse.json({
      registered: true,
      workshopTitle: workshop.title,
      participantName: fullName,
      participantEmail: normalizedEmail,
      whatsappGroupLink: workshop.whatsapp_group_link || null,
      meetingLink: workshop.meeting_link || null,
    });
  } catch (err) {
    console.error("[workshops/register] POST error:", err);
    return NextResponse.json({ error: "Failed to register for workshop" }, { status: 500 });
  }
}
