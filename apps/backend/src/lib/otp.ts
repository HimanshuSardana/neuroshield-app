import { db } from "../db";
import { otps } from "../db/schema";
import { eq, and, gt } from "drizzle-orm";

const OTP_TTL_MS = 5 * 60 * 1000; // 5 minutes
const HARDCODED_OTP = "0000";

export async function sendOtp(phone: string): Promise<void> {
  // Invalidate any existing unused OTPs for this phone
  await db
    .update(otps)
    .set({ used: true })
    .where(and(eq(otps.phone, phone), eq(otps.used, false)));

  // Create new OTP (hardcoded 0000)
  await db.insert(otps).values({
    phone,
    code: HARDCODED_OTP,
    expiresAt: new Date(Date.now() + OTP_TTL_MS),
  });

  // TODO: Integrate real SMS provider (Twilio, etc.)
  console.log(`[OTP] Sent to ${phone}: ${HARDCODED_OTP}`);
}

export async function verifyOtp(
  phone: string,
  code: string
): Promise<{ valid: boolean; reason?: string }> {
  const now = new Date();

  const record = await db.query.otps.findFirst({
    where: and(
      eq(otps.phone, phone),
      eq(otps.used, false),
      gt(otps.expiresAt, now)
    ),
    orderBy: (otps, { desc }) => [desc(otps.createdAt)],
  });

  if (!record) {
    return { valid: false, reason: "No valid OTP found" };
  }

  if (record.code !== code) {
    return { valid: false, reason: "Invalid OTP code" };
  }

  // Mark OTP as used
  await db.update(otps).set({ used: true }).where(eq(otps.id, record.id));

  return { valid: true };
}
