import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PortalAccessDenied } from "@/components/layouts/PortalAccessDenied";
import { StaffPortalClient } from "@/components/portals/StaffPortalClient";

export const dynamic = "force-dynamic";

export default async function StaffPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/staff");
  if (!["staff", "admin"].includes(user.role)) {
    return <PortalAccessDenied currentRole={user.role} requiredRole="staff" />;
  }
  return <StaffPortalClient user={user} />;
}
