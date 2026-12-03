import { prisma } from "../../lib/prisma.js";
import type { SessionUser } from "../../middleware/auth.js";

function accessError(status: number, code: string, message: string) {
  return Object.assign(new Error(message), { status, code });
}

export function assertListingAccess(listing: { ownerId: string }, actor: SessionUser) {
  if (actor.role === "ADMIN" || listing.ownerId === actor.id) return;
  throw accessError(403, "FORBIDDEN", "You can only manage your own listing");
}

export async function getManageableListing(id: string, actor: SessionUser) {
  const listing = await prisma.listing.findUnique({ where: { id } });
  if (!listing) throw accessError(404, "NOT_FOUND", "Listing not found");
  assertListingAccess(listing, actor);
  return listing;
}
