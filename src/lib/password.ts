/** SPEC §6.12: at least 8 characters and at least 1 number. */
export const PASSWORD_MIN_LENGTH = 8;

export function validatePassword(password: string): { ok: boolean; error?: string } {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return { ok: false, error: `Password must be at least ${PASSWORD_MIN_LENGTH} characters.` };
  }
  if (!/\d/.test(password)) {
    return { ok: false, error: "Password must contain at least 1 number." };
  }
  return { ok: true };
}
