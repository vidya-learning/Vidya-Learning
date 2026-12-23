import bcrypt from "bcrypt";

export const PASSWORD_POLICY_MESSAGE =
  "Password must be 10-72 characters and include uppercase, lowercase, number, and symbol.";
export function validPassword(value: string): boolean {
  return value.length >= 10 && value.length <= 72 &&
    Buffer.byteLength(value, "utf8") <= 72 &&
    /[A-Z]/.test(value) && /[a-z]/.test(value) &&
    /\d/.test(value) && /[^A-Za-z0-9]/.test(value);
}
export async function isPasswordReused(password: string, hashes: string[]): Promise<boolean> {
  return (await Promise.all(hashes.map(hash => bcrypt.compare(password, hash)))).some(Boolean);
}
