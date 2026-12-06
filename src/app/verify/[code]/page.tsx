import React from "react";
import Link from "next/link";
import { AlertOctagon, Award, CheckCircle2, ShieldAlert } from "lucide-react";
import { query, queryOne } from "@/lib/db";
import { PublicNavbar } from "@/components/navbar/PublicNavbar";
import { Footer } from "@/components/layouts/Footer";
import { Badge, Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";

export const dynamic = "force-dynamic";

export default async function VerifyCertificatePage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  const normalized = decodeURIComponent(code).trim().toUpperCase();

  const cert = await queryOne<{
    id: string;
    certificate_code: string;
    recipient_name: string;
    program_title: string;
    duration_text: string;
    completion_date: string;
    issue_date: string;
    status: "pending_approval" | "valid" | "revoked";
    revoke_reason: string | null;
  }>(
    `SELECT id, certificate_code, recipient_name, program_title, duration_text,
            completion_date::text, issue_date::text, status, revoke_reason
     FROM certificates
     WHERE UPPER(certificate_code) = $1`,
    [normalized]
  );

  await query(
    `INSERT INTO certificate_verification_logs (certificate_id, certificate_code, result)
     VALUES ($1, $2, $3)`,
    [
      cert?.id ?? null,
      normalized,
      !cert ? "not_found" : cert.status === "valid" ? "valid" : "revoked",
    ]
  );

  return (
    <div className="min-h-screen flex flex-col">
      <PublicNavbar />
      <main className="flex-1 mx-auto max-w-2xl w-full px-4 py-16">
        <Card className="p-8 space-y-6">
          {!cert ? (
            <div className="text-center space-y-4">
              <AlertOctagon className="h-14 w-14 text-rose-500 mx-auto" />
              <Badge variant="danger">INVALID CERTIFICATE</Badge>
              <h1 className="text-2xl font-extrabold">
                Certificate Not Found
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                No verified Grindit Up certificate matches{" "}
                <code className="font-mono font-bold">{normalized}</code>.
              </p>
              <Link href="/verify">
                <Button variant="outline">Search Another ID</Button>
              </Link>
            </div>
          ) : cert.status === "revoked" ? (
            <div className="text-center space-y-4">
              <ShieldAlert className="h-14 w-14 text-rose-600 mx-auto" />
              <Badge variant="danger">REVOKED</Badge>
              <h1 className="text-2xl font-extrabold">
                This Certificate Has Been Revoked
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-400">
                Certificate <code className="font-mono font-bold">{cert.certificate_code}</code>{" "}
                is no longer valid.
              </p>
              {cert.revoke_reason && (
                <p className="text-xs rounded-xl bg-rose-50 dark:bg-rose-950/40 p-3 text-rose-700 dark:text-rose-300">
                  Reason: {cert.revoke_reason}
                </p>
              )}
            </div>
          ) : (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-5">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="h-10 w-10 text-emerald-500 shrink-0" />
                  <div>
                    <Badge variant={cert.status === "valid" ? "success" : "warning"}>
                      {cert.status === "valid"
                        ? "VERIFIED & VALID"
                        : "PENDING APPROVAL"}
                    </Badge>
                    <h1 className="text-2xl font-extrabold mt-1">
                      Authentic Grindit Up Credential
                    </h1>
                  </div>
                </div>
                <Award className="h-8 w-8 text-violet-600 hidden sm:block" />
              </div>

              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                  <dt className="text-xs text-slate-500">Certificate ID</dt>
                  <dd className="font-mono font-bold mt-1">{cert.certificate_code}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                  <dt className="text-xs text-slate-500">Issuing Organization</dt>
                  <dd className="font-bold mt-1">Grindit Up EdTech Pvt. Ltd.</dd>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                  <dt className="text-xs text-slate-500">Student Name</dt>
                  <dd className="font-bold mt-1">{cert.recipient_name}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                  <dt className="text-xs text-slate-500">Course / Program</dt>
                  <dd className="font-bold mt-1">{cert.program_title}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                  <dt className="text-xs text-slate-500">Completion Date</dt>
                  <dd className="font-bold mt-1">{cert.completion_date}</dd>
                </div>
                <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 p-4">
                  <dt className="text-xs text-slate-500">Issue Date</dt>
                  <dd className="font-bold mt-1">{cert.issue_date}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-3 justify-between pt-2">
                <Link href="/verify">
                  <Button variant="outline">Verify Another Certificate</Button>
                </Link>
                {cert.status === "valid" && (
                  <a href={`/api/certificates/${cert.certificate_code}/pdf`}>
                    <Button variant="primary">Download Verified PDF</Button>
                  </a>
                )}
              </div>
            </div>
          )}
        </Card>
      </main>
      <Footer />
    </div>
  );
}
