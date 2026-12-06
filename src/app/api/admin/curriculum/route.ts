import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireRole, AuthError } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { revalidatePublicPages } from "@/lib/cache";
import {
  curriculumPayloadSchema,
  getCourseCurriculum,
  saveCourseCurriculum,
} from "@/lib/courses/curriculum";

const putCurriculumSchema = curriculumPayloadSchema.extend({
  courseId: z.string().uuid("Valid courseId is required"),
});

export async function GET(req: NextRequest) {
  try {
    await requireRole(["admin", "faculty"]);
    const courseId = req.nextUrl.searchParams.get("courseId");
    if (!courseId) {
      return NextResponse.json({ error: "courseId query parameter is required" }, { status: 400 });
    }
    const curriculum = await getCourseCurriculum(courseId);
    if (!curriculum) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 });
    }
    return NextResponse.json({ curriculum });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    return NextResponse.json({ error: "Failed to load curriculum" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const actor = await requireRole(["admin", "faculty"]);
    const body = await req.json();
    const parsed = putCurriculumSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid curriculum payload" },
        { status: 400 }
      );
    }

    const { courseId, ...curriculum } = parsed.data;
    await saveCourseCurriculum(courseId, curriculum, actor.id, true);

    await logAudit({
      actorId: actor.id,
      actorRole: actor.role,
      action: "COURSE_CURRICULUM_UPDATED",
      entityType: "course",
      entityId: courseId,
      details: {
        moduleCount: Math.max(curriculum.moduleCount ?? 0, curriculum.modules.length),
      },
    });

    revalidatePublicPages();

    const updated = await getCourseCurriculum(courseId);
    return NextResponse.json({ message: "Course modules saved", curriculum: updated });
  } catch (err) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    console.error("[admin/curriculum] error:", err);
    return NextResponse.json({ error: "Failed to update curriculum" }, { status: 500 });
  }
}
