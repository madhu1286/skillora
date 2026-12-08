import { NextRequest } from "next/server";
import { handleVerifyWorkshopOtp } from "@/lib/auth/workshop-otp-handlers";

export async function POST(req: NextRequest) {
  return handleVerifyWorkshopOtp(
    req,
    "workshop",
    "Gmail verified! You can now confirm your workshop registration."
  );
}
