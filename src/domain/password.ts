import { z } from "zod";

// Supabase Auth hashes and verifies the password. Keep the application policy
// aligned with the provider's 12 character minimum and 128 character maximum.
export const passwordSchema = z.string().min(12).max(128);

export function passwordAdvice(value: string) {
  if (!value)
    return "Use at least 12 characters. A unique passphrase works well.";
  if (value.length < 12) return `${12 - value.length} more characters needed.`;
  if (value.length > 128) return "Use at most 128 characters.";
  if (/^(.)\1{11,}$/u.test(value))
    return "Avoid repeating one character. Try a unique passphrase.";
  if (value.length < 16)
    return "Good start. A longer, unique passphrase is stronger.";
  return "Strong length. Make sure you have not used this password elsewhere.";
}
