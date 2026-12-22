/**
 * Official Administrator Configuration
 * ----------------------------------------------------------------------
 * Access to /admin and all Firestore write operations is restricted to
 * verified Google accounts matching this primary administrator email
 * (or UIDs explicitly registered in the Firestore `admins` collection).
 *
 * IMPORTANT:
 * To change the primary administrator before public launch, update the
 * email BOTH here AND in `firestore.rules` (function `isPrimaryAdminEmail`),
 * then redeploy `firestore.rules`.
 */
export const PRIMARY_ADMIN_EMAIL = 'nourelsayed01011943391@gmail.com';

export function isAuthorizedAdminEmail(email?: string | null, emailVerified?: boolean | null): boolean {
  if (!email || !emailVerified) return false;
  return email.trim().toLowerCase() === PRIMARY_ADMIN_EMAIL.trim().toLowerCase();
}
