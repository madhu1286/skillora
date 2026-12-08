import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ensureCollegeWorkshopColumns, query, queryOne } from "@/lib/db";
import {
  consumeVerifiedSignupOtp,
  isDisposableEmailDomain,
} from "@/lib/auth/signup-otp";
import { sendEmail } from "@/lib/notifications";
import { checkRateLimit } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  workshopId: z.string().uuid("Please select a valid published workshop"),
  studentName: z.string().trim().min(2, "Student name is required (min 2 characters)"),
  email: z.string().trim().email("Valid Gmail / email address is required"),
  collegeName: z.string().trim().min(2, "College name is required"),
  branch: z.string().trim().min(2, "Branch / department is required"),
});

export async function POST(req: NextRequest) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "guest";
    const rl = checkRateLimit(`cw-reg:${ip}`, 25, 60_000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many workshop registration attempts. Please try again shortly." },
        { status: 429 }
      );
    }

    await ensureCollegeWorkshopColumns();
    const body = await req.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration details" },
        { status: 400 }
      );
    }

    const { workshopId, studentName, email, collegeName, branch } = parsed.data;
    const normalizedEmail = email.toLowerCase();

    if (isDisposableEmailDomain(normalizedEmail)) {
      return NextResponse.json(
        { error: "Disposable temporary email domains are not allowed. Use your real Gmail address." },
        { status: 400 }
      );
    }

    const workshop = await queryOne<{
      id: string;
      title: string;
      workshop_date: string;
      days_count: number;
      days_label: string | null;
      schedule_details: string | null;
      members_going: string | null;
      venue_college: string | null;
      whatsapp_group_link: string | null;
      is_published: boolean;
      status: string;
    }>(
      `SELECT id, title, workshop_date::text, days_count, days_label, schedule_details,
              members_going, venue_college, whatsapp_group_link, is_published, status
       FROM college_workshops WHERE id = $1`,
      [workshopId]
    );

    if (!workshop || !workshop.is_published || !["upcoming", "live"].includes(workshop.status)) {
      return NextResponse.json(
        { error: "Selected college workshop is not currently open for registration." },
        { status: 404 }
      );
    }

    const otpVerified = await consumeVerifiedSignupOtp(normalizedEmail, "college_workshop");
    if (!otpVerified) {
      return NextResponse.json(
        {
          error:
            "Please verify your Gmail with the 6-digit OTP first so we can send your certificate after workshop completion.",
        },
        { status: 400 }
      );
    }

    const existingReg = await queryOne<{ id: string }>(
      `SELECT id FROM college_workshop_registrations
       WHERE workshop_id = $1 AND LOWER(student_email) = $2
       LIMIT 1`,
      [workshop.id, normalizedEmail]
    );

    if (existingReg) {
      await query(
        `UPDATE college_workshop_registrations
         SET student_name = $1,
             college_name = $2,
             branch = $3,
             otp_verified = TRUE
         WHERE id = $4`,
        [studentName, collegeName, branch, existingReg.id]
      );
    } else {
      await query(
        `INSERT INTO college_workshop_registrations (
           workshop_id, student_name, student_email, college_name, branch, otp_verified
         ) VALUES ($1, $2, $3, $4, $5, TRUE)`,
        [workshop.id, studentName, normalizedEmail, collegeName, branch]
      );
    }

    const daysText =
      workshop.days_label?.trim() ||
      `${workshop.days_count || 1} ${Number(workshop.days_count || 1) === 1 ? "Day" : "Days"}`;

    await sendEmail({
      to: normalizedEmail,
      subject: `College Workshop Registered: ${workshop.title}`,
      templateName: "college_workshop_registered",
      text: `Hi ${studentName}, you are registered for ${workshop.title} (${daysText}, ${workshop.workshop_date}) from ${collegeName} (${branch}). Your verified workshop certificate will be sent to ${normalizedEmail} after completion.${
        workshop.whatsapp_group_link
          ? ` Join WhatsApp Group: ${workshop.whatsapp_group_link}`
          : ""
      }`,
      html: `
        <h2>College Workshop Registration Confirmed!</h2>
        <p>Hi <strong>${studentName}</strong>,</p>
        <p>You are registered for <strong>${workshop.title}</strong> (${daysText} &bull; ${String(workshop.workshop_date).slice(0, 10)}).</p>
        <p><strong>College:</strong> ${collegeName} &bull; <strong>Branch:</strong> ${branch}</p>
        <p>Your verified workshop certificate will be emailed to <strong>${normalizedEmail}</strong> once the workshop is completed.</p>
        ${
          workshop.whatsapp_group_link
            ? `<p><a href="${workshop.whatsapp_group_link}" style="display:inline-block;padding:10px 18px;background:#16a34a;color:#ffffff;text-decoration:none;border-radius:8px;font-weight:bold;">Join Workshop WhatsApp Group →</a></p>`
            : ""
        }
      `,
      payload: {
        workshopId: workshop.id,
        studentEmail: normalizedEmail,
        collegeName,
        branch,
      },
    });

    return NextResponse.json({
      registered: true,
      workshopId: workshop.id,
      workshopTitle: workshop.title,
      workshopDate: workshop.workshop_date,
      daysText,
      studentName,
      studentEmail: normalizedEmail,
      collegeName,
      branch,
      whatsappGroupLink: workshop.whatsapp_group_link || null,
    });
  } catch (err) {
    console.error("[college-workshops/register] POST error:", err);
    return NextResponse.json(
      { error: "Failed to complete college workshop registration" },
      { status: 500 }
    );
  }
}
