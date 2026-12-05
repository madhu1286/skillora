import React from "react";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { PortalAccessDenied } from "@/components/layouts/PortalAccessDenied";
import { AdminPortalClient } from "@/components/portals/AdminPortalClient";

export const dynamic = "force-dynamic";

export default async function AdminPortalPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/admin");
  if (user.role !== "admin") {
    return <PortalAccessDenied currentRole={user.role} requiredRole="admin" />;
  }
  return <AdminPortalClient user={user} />;
}
