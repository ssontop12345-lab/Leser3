export const PRIMARY_ADMIN_EMAIL = 'u8t5u7i9@gmail.com';

export interface AdminCandidateUser {
  email?: string | null;
  emailVerified?: boolean | null;
}

export function isPrimaryAdminUser(user: AdminCandidateUser | null | undefined): boolean {
  if (!user || user.emailVerified !== true || typeof user.email !== 'string') {
    return false;
  }
  return user.email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL;
}
