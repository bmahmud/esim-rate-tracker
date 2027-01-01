/** The one owner address from ADMIN_EMAIL, normalised. Null when not configured (admin stays closed). */
export function configuredAdminEmail(value: string | undefined = process.env.ADMIN_EMAIL): string | null {
  const v = value?.trim().toLowerCase();
  return v && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? v : null;
}

/** Exact match only (case-insensitive). No wildcards, no domains, no lists. */
export function isAllowedAdmin(email: string | null | undefined, configured: string | null = configuredAdminEmail()): boolean {
  if (!email || !configured) return false;
  return email.trim().toLowerCase() === configured;
}
