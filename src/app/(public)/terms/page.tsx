import React from "react";
import { Badge, Card } from "@/components/ui/card";

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-6">
      <Badge variant="purple">Grindit Up Governance</Badge>
      <h1 className="text-3xl font-extrabold">Terms & Conditions</h1>
      <Card className="p-6 sm:p-8 space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <p><strong>1. Enrollment & Access:</strong> Course access is activated exclusively after backend payment verification or authorized institutional onboarding. Accounts are strictly individual and non-transferable.</p>
        <p><strong>2. Academic Integrity & 75% Mastery:</strong> Every main module examination requires a minimum 75% score. Fraudulent assessment behavior or credential tampering may result in certificate revocation and account suspension.</p>
        <p><strong>3. Mentorship & Internships:</strong> Preferred mentor selection is subject to mentor capacity and Admin assignment. Internship seats and project submissions are governed by program timelines.</p>
      </Card>
    </div>
  );
}
