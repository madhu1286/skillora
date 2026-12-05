import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PortalAccessDenied } from "@/components/layouts/PortalAccessDenied";
import { CourseLmsClient } from "@/components/lms/CourseLmsClient";

export const dynamic = "force-dynamic";

export default async function StudentCourseLmsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!["student", "admin"].includes(user.role)) {
    return <PortalAccessDenied currentRole={user.role} requiredRole="student" />;
  }
  const { slug } = await params;
  return <CourseLmsClient slug={slug} />;
}
