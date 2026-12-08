import { NextRequest } from "next/server";
import { handleSendWorkshopOtp } from "@/lib/auth/workshop-otp-handlers";

export async function POST(req: NextRequest) {
  return handleSendWorkshopOtp(req, "workshop");
}
