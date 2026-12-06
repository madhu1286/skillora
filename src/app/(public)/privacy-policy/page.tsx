import React from "react";
import { Badge, Card } from "@/components/ui/card";

export default function PrivacyPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 space-y-6">
      <Badge variant="purple">Grindit Up Governance</Badge>
      <h1 className="text-3xl font-extrabold">Privacy Policy & Camera Assessment Retention</h1>
      <Card className="p-6 sm:p-8 space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
        <p><strong>1. Data Collection:</strong> Grindit Up collects account details, academic enrollment details, learning progress, examination attempts, and verification records solely to deliver educational services and verified credentials.</p>
        <p><strong>2. Camera-Based Assessment Policy:</strong> Camera verification is strictly opt-in with explicit student consent before an exam begins. Grindit Up never secretly records students or stores continuous video streams. Only an initial verification snapshot (if camera mode is chosen) and integrity interruption timestamps are retained for admin review. An alternative proctor-code verification option is always available.</p>
        <p><strong>3. Public Certificate Verification:</strong> Scanning a certificate QR code displays only certificate validity, student name, course name, certificate ID, completion date, and issue date. Private phone numbers, addresses, and emails are never exposed.</p>
        <p><strong>4. Payment Security:</strong> All payments are processed through Razorpay checkout with backend signature verification. Grindit Up never stores card numbers or CVV details.</p>
      </Card>
    </div>
  );
}
