const DEFAULT_SUPERUSERS = ["burakdeneme@gmail.com"];

function parseEmails(value: string | undefined) {
  if (!value) {
    return [];
  }
  return value
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean);
}

const envSuperusers = parseEmails(process.env.SUPERUSER_EMAILS);

const adminEmail = process.env.ADMIN_EMAIL?.toLowerCase() ?? "";

const SUPERUSER_EMAILS = new Set(
  [...DEFAULT_SUPERUSERS, ...envSuperusers, adminEmail].filter(Boolean)
);

export function isSuperuser(email?: string | null) {
  if (!email) {
    return false;
  }
  return SUPERUSER_EMAILS.has(email.toLowerCase());
}

export const SUPERUSER_PLAN_TYPE =
  process.env.SUPERUSER_PLAN_TYPE ?? "office";


