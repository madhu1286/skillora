import React from "react";
import { Badge, Card } from "@/components/ui/card";

export default function RefundPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-6">
      <Badge variant="purple">Grindit Up Governance</Badge>
      <h1 className="text-3xl font-extrabold">Refund Policy</h1>
      <Card className="p-6 sm:p-8 space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <p><strong>1. 7-Day Eligibility Window:</strong> Course fee refund requests may be submitted within 7 calendar days of verified enrollment provided less than 20% of course modules have been completed and no certificate has been issued.</p>
        <p><strong>2. Failed or Duplicate Payments:</strong> Any duplicate or failed debit transactions are reconciled and refunded to the original Razorpay payment instrument within 5–7 business days.</p>
        <p><strong>3. Admin Audit & Processing:</strong> Approved refunds are processed via the Grindit Up Admin Payment Management console and recorded in audit logs with transaction references.</p>
      </Card>
    </div>
  );
}
