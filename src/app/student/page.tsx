import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PortalAccessDenied } from "@/components/layouts/PortalAccessDenied";
import { StudentPortalClient } from "@/components/portals/StudentPortalClient";

export const dynamic = "force-dynamic";

export default async function StudentPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/student");
  if (!["student", "admin"].includes(user.role)) {
    return <PortalAccessDenied currentRole={user.role} requiredRole="student" />;
  }
  return <StudentPortalClient user={user} />;
}
