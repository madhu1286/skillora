import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PortalAccessDenied } from "@/components/layouts/PortalAccessDenied";
import { FacultyPortalClient } from "@/components/portals/FacultyPortalClient";

export const dynamic = "force-dynamic";

export default async function FacultyPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/faculty");
  if (!["faculty", "admin"].includes(user.role)) {
    return <PortalAccessDenied currentRole={user.role} requiredRole="faculty" />;
  }
  return <FacultyPortalClient user={user} />;
}
