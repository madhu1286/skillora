import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PortalAccessDenied } from "@/components/layouts/PortalAccessDenied";
import { MentorPortalClient } from "@/components/portals/MentorPortalClient";

export const dynamic = "force-dynamic";

export default async function MentorPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/mentor");
  if (!["mentor", "faculty", "staff", "admin"].includes(user.role)) {
    return <PortalAccessDenied currentRole={user.role} requiredRole="mentor" />;
  }
  return <MentorPortalClient user={user} />;
}
