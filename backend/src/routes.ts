import { Router } from "express";
import rateLimit from "express-rate-limit";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";
import { prisma } from "./lib/prisma.js";
import { env } from "./config/env.js";
import { allowRoles, optionalAuth, requireAuth } from "./middleware/auth.js";
import { assertListingAccess, getManageableListing } from "./modules/listings/service.js";

export const api = Router();
const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 30, standardHeaders: true, legacyHeaders: false });
const uploadRoot = path.resolve(env.UPLOAD_DIR);
fs.mkdirSync(uploadRoot, { recursive: true });
const upload = multer({
  storage: multer.diskStorage({ destination: uploadRoot, filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${path.extname(file.originalname).toLowerCase()}`) }),
  limits: { fileSize: 5 * 1024 * 1024, files: 10 },
  fileFilter: (_req, file, cb) => {
    const allowed = new Map([["image/jpeg", [".jpg", ".jpeg"]], ["image/png", [".png"]], ["image/webp", [".webp"]]]);
    if (!allowed.get(file.mimetype)?.includes(path.extname(file.originalname).toLowerCase())) return cb(Object.assign(new Error("Upload a JPEG, PNG, or WebP image"), { status: 400, code: "INVALID_PHOTO_TYPE" }));
    cb(null, true);
  },
});
const asyncRoute = (fn: (req: any, res: any) => Promise<any>) => (req: any, res: any, next: any) => Promise.resolve(fn(req, res)).catch(next);
const fail = (status: number, code: string, message: string) => Object.assign(new Error(message), { status, code });
const publicUser = (user: any) => ({ id: user.id, email: user.email, name: user.name, phone: user.phone, viber: user.viber, telegram: user.telegram, role: user.role, createdAt: user.createdAt });
const hashToken = (token: string) => crypto.createHash("sha256").update(token).digest("hex");
function signAccess(user: { id: string; role: string }) { return jwt.sign({ role: user.role }, env.JWT_ACCESS_SECRET, { subject: user.id, expiresIn: env.ACCESS_TOKEN_TTL as jwt.SignOptions["expiresIn"] }); }
function signRefresh(user: { id: string; role: string }) { return jwt.sign({ role: user.role, kind: "refresh" }, env.JWT_REFRESH_SECRET, { subject: user.id, jwtid: crypto.randomUUID(), expiresIn: env.REFRESH_TOKEN_TTL as jwt.SignOptions["expiresIn"] }); }
async function issueSession(user: any) {
  const refreshToken = signRefresh(user);
  const expiresAt = new Date(Date.now() + (30 * 24 * 60 * 60 * 1000));
  await prisma.refreshToken.create({ data: { tokenHash: hashToken(refreshToken), userId: user.id, expiresAt } });
  return { accessToken: signAccess(user), refreshToken, user: publicUser(user) };
}

api.post("/auth/register", authLimiter, asyncRoute(async (req, res) => {
  const data = z.object({ email: z.string().email(), password: z.string().min(8).max(100), name: z.string().trim().min(2).max(80), phone: z.string().trim().max(30).optional() }).parse(req.body);
  const email = data.email.toLowerCase();
  if (await prisma.user.findUnique({ where: { email } })) throw fail(409, "EMAIL_EXISTS", "An account with this email already exists");
  const user = await prisma.user.create({ data: { email, name: data.name, phone: data.phone, passwordHash: await bcrypt.hash(data.password, 12) } });
  res.status(201).json(await issueSession(user));
}));

api.post("/auth/login", authLimiter, asyncRoute(async (req, res) => {
  const data = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(req.body);
  const user = await prisma.user.findUnique({ where: { email: data.email.toLowerCase() } });
  if (!user || !user.isActive || !(await bcrypt.compare(data.password, user.passwordHash))) throw fail(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  res.json(await issueSession(user));
}));

api.post("/auth/refresh", authLimiter, asyncRoute(async (req, res) => {
  const { refreshToken } = z.object({ refreshToken: z.string() }).parse(req.body);
  let payload: jwt.JwtPayload;
  try { payload = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as jwt.JwtPayload; } catch { throw fail(401, "INVALID_REFRESH_TOKEN", "Please sign in again"); }
  if (payload.kind !== "refresh" || !payload.sub) throw fail(401, "INVALID_REFRESH_TOKEN", "Please sign in again");
  const record = await prisma.refreshToken.findUnique({ where: { tokenHash: hashToken(refreshToken) } });
  if (!record || record.expiresAt < new Date()) throw fail(401, "INVALID_REFRESH_TOKEN", "Please sign in again");
  await prisma.refreshToken.delete({ where: { id: record.id } });
  const user = await prisma.user.findUnique({ where: { id: payload.sub } });
  if (!user?.isActive) throw fail(401, "INVALID_REFRESH_TOKEN", "Please sign in again");
  res.json(await issueSession(user));
}));
api.post("/auth/logout", requireAuth, asyncRoute(async (req, res) => {
  if (typeof req.body?.refreshToken === "string") await prisma.refreshToken.deleteMany({ where: { tokenHash: hashToken(req.body.refreshToken), userId: req.user!.id } });
  res.status(204).end();
}));
api.get("/auth/me", requireAuth, asyncRoute(async (req, res) => { const user = await prisma.user.findUnique({ where: { id: req.user!.id } }); res.json({ user: publicUser(user) }); }));
api.patch("/auth/me", requireAuth, asyncRoute(async (req, res) => {
  const data = z.object({ name: z.string().trim().min(2).max(80).optional(), phone: z.string().trim().max(30).nullable().optional(), viber: z.string().trim().max(50).nullable().optional(), telegram: z.string().trim().max(50).nullable().optional() }).parse(req.body);
  const user = await prisma.user.update({ where: { id: req.user!.id }, data }); res.json({ user: publicUser(user) });
}));
api.post("/auth/become-owner", requireAuth, allowRoles("GUEST"), asyncRoute(async (req, res) => {
  await prisma.refreshToken.deleteMany({ where: { userId: req.user!.id } });
  const user = await prisma.user.update({ where: { id: req.user!.id }, data: { role: "OWNER" } }); res.json(await issueSession(user));
}));

api.get("/cities", asyncRoute(async (_req, res) => res.json(await prisma.city.findMany({ include: { townships: { orderBy: { name: "asc" } } }, orderBy: { name: "asc" } }))));
api.get("/meta/enums", (_req, res) => res.json({ purposes: ["SALE", "RENT"], propertyTypes: ["HOUSE", "CONDO", "APARTMENT", "LAND", "COMMERCIAL", "WAREHOUSE", "ROOM"], currencies: ["MMK", "USD"], rentPeriods: ["MONTHLY", "YEARLY"], furnishings: ["FURNISHED", "SEMI_FURNISHED", "UNFURNISHED"], ownershipTypes: ["FREEHOLD", "GRANT", "FOREIGNER_ALLOWED", "OTHER"], amenities: ["parking", "generator", "lift", "pool", "security", "garden", "air-conditioning", "balcony"] }));

const listingInclude = { photos: { orderBy: { position: "asc" as const } }, township: { include: { city: true } }, owner: { select: { id: true, name: true, phone: true, viber: true, telegram: true, role: true } } };
api.get("/listings", optionalAuth, asyncRoute(async (req, res) => {
  const q = req.query;
  const page = Math.max(1, Number(q.page) || 1); const limit = Math.min(48, Math.max(1, Number(q.limit) || 12));
  const where: any = { status: "PUBLISHED" };
  if (q.purpose) where.purpose = String(q.purpose).toUpperCase();
  if (q.type) where.type = String(q.type).toUpperCase();
  if (q.currency) where.currency = String(q.currency).toUpperCase();
  if (q.township) where.township = { slug: String(q.township) };
  if (q.city) where.township = { ...(where.township ?? {}), city: { slug: String(q.city).toLowerCase() } };
  if (q.featured === "true") where.isFeatured = true;
  const price: any = {}; if (q.minPrice) price.gte = Number(q.minPrice); if (q.maxPrice) price.lte = Number(q.maxPrice); if (Object.keys(price).length) where.price = price;
  const area: any = {}; if (q.minArea) area.gte = Number(q.minArea); if (q.maxArea) area.lte = Number(q.maxArea); if (Object.keys(area).length) where.areaSqft = area;
  if (q.beds) where.bedrooms = { gte: Number(q.beds) };
  if (q.baths) where.bathrooms = { gte: Number(q.baths) };
  if (q.q) where.OR = [{ title: { contains: String(q.q) } }, { description: { contains: String(q.q) } }, { address: { contains: String(q.q) } }];
  const orderBy: any = q.sort === "price-asc" ? { price: "asc" } : q.sort === "price-desc" ? { price: "desc" } : q.sort === "area" ? { areaSqft: "desc" } : { publishedAt: "desc" };
  const [total, rows] = await Promise.all([prisma.listing.count({ where }), prisma.listing.findMany({ where, include: listingInclude, orderBy, skip: (page - 1) * limit, take: limit })]);
  const favorites = req.user ? await prisma.favorite.findMany({ where: { userId: req.user.id, listingId: { in: rows.map((row) => row.id) } }, select: { listingId: true } }) : [];
  const favoriteIds = new Set(favorites.map((favorite) => favorite.listingId));
  const visibleRows = rows.map((row) => ({ ...row, isFavorite: favoriteIds.has(row.id), owner: req.user ? row.owner : { id: row.owner.id, name: row.owner.name, role: row.owner.role } }));
  res.json({ data: visibleRows, meta: { page, limit, total, totalPages: Math.ceil(total / limit) } });
}));
api.get("/listings/:id", optionalAuth, asyncRoute(async (req, res) => {
  const listing = await prisma.listing.findUnique({ where: { id: req.params.id }, include: listingInclude });
  if (!listing || (listing.status !== "PUBLISHED" && listing.ownerId !== req.user?.id && req.user?.role !== "ADMIN")) throw fail(404, "NOT_FOUND", "Listing not found");
  if (listing.status === "PUBLISHED") await prisma.listing.update({ where: { id: listing.id }, data: { viewCount: { increment: 1 } } });
  const visibleListing = req.user ? listing : { ...listing, owner: { id: listing.owner.id, name: listing.owner.name, role: listing.owner.role } };
  res.json({ ...visibleListing, isFavorite: req.user ? Boolean(await prisma.favorite.findUnique({ where: { userId_listingId: { userId: req.user.id, listingId: listing.id } } })) : false });
}));

const listingSchema = z.object({ title: z.string().trim().min(8).max(120), description: z.string().trim().min(20).max(10000), purpose: z.enum(["SALE", "RENT"]), type: z.enum(["HOUSE", "CONDO", "APARTMENT", "LAND", "COMMERCIAL", "WAREHOUSE", "ROOM"]), price: z.coerce.number().int().positive(), currency: z.enum(["MMK", "USD"]).default("MMK"), rentPeriod: z.enum(["MONTHLY", "YEARLY"]).nullable().optional(), bedrooms: z.coerce.number().int().min(0).nullable().optional(), bathrooms: z.coerce.number().int().min(0).nullable().optional(), areaSqft: z.coerce.number().int().positive().nullable().optional(), floorLevel: z.coerce.number().int().nullable().optional(), furnishing: z.enum(["FURNISHED", "SEMI_FURNISHED", "UNFURNISHED"]).nullable().optional(), ownershipType: z.enum(["FREEHOLD", "GRANT", "FOREIGNER_ALLOWED", "OTHER"]).nullable().optional(), amenities: z.array(z.string()).optional(), address: z.string().max(240).nullable().optional(), townshipId: z.coerce.number().int().positive(), status: z.enum(["DRAFT", "PENDING"]).optional() });
api.post("/listings", requireAuth, allowRoles("OWNER", "ADMIN"), asyncRoute(async (req, res) => {
  const data = listingSchema.parse(req.body); const row = await prisma.listing.create({ data: { ...data, amenities: data.amenities?.join(",") ?? "", ownerId: req.user!.id }, include: listingInclude }); res.status(201).json(row);
}));
api.patch("/listings/:id", requireAuth, asyncRoute(async (req, res) => {
  const existing = await getManageableListing(req.params.id, req.user!);
  const data = listingSchema.partial().parse(req.body); const row = await prisma.listing.update({ where: { id: existing.id }, data: { ...data, amenities: data.amenities?.join(",") }, include: listingInclude }); res.json(row);
}));
api.delete("/listings/:id", requireAuth, asyncRoute(async (req, res) => {
  const item = await getManageableListing(req.params.id, req.user!);
  await prisma.listing.delete({ where: { id: item.id } }); res.status(204).end();
}));
api.post("/listings/:id/submit", requireAuth, asyncRoute(async (req, res) => {
  const item = await getManageableListing(req.params.id, req.user!);
  if (!["DRAFT", "REJECTED"].includes(item.status)) throw fail(409, "INVALID_STATUS", "Only drafts and rejected listings can be submitted");
  res.json(await prisma.listing.update({ where: { id: item.id }, data: { status: "PENDING", rejectReason: null } }));
}));
api.post("/listings/:id/close", requireAuth, asyncRoute(async (req, res) => {
  const item = await getManageableListing(req.params.id, req.user!);
  res.json(await prisma.listing.update({ where: { id: item.id }, data: { status: "CLOSED" } }));
}));
const verifyListingOwner = async (req: any, res: any, next: any) => {
  try {
    const listing = await getManageableListing(req.params.id, req.user);
    next();
  } catch (error) { next(error); }
};
api.post("/listings/:id/photos", requireAuth, allowRoles("OWNER", "ADMIN"), verifyListingOwner, upload.array("photos", 10), asyncRoute(async (req, res) => {
  const item = await prisma.listing.findUnique({ where: { id: req.params.id }, include: { photos: true } }); if (!item || (item.ownerId !== req.user!.id && req.user!.role !== "ADMIN")) throw fail(404, "NOT_FOUND", "Listing not found");
  const files = (req.files ?? []) as Express.Multer.File[]; if (item.photos.length + files.length > 10) { for (const f of files) fs.unlinkSync(f.path); throw fail(400, "PHOTO_LIMIT", "A listing can have at most 10 photos"); }
  const rows = await prisma.listingPhoto.createMany({ data: files.map((file, index) => ({ listingId: item.id, url: `/uploads/${path.basename(file.path)}`, position: item.photos.length + index, isCover: item.photos.length === 0 && index === 0 })) });
  res.status(201).json({ added: rows.count, photos: await prisma.listingPhoto.findMany({ where: { listingId: item.id }, orderBy: { position: "asc" } }) });
}));
api.delete("/listings/:id/photos/:photoId", requireAuth, asyncRoute(async (req, res) => {
  const photo = await prisma.listingPhoto.findUnique({ where: { id: req.params.photoId }, include: { listing: true } }); if (!photo) throw fail(404, "NOT_FOUND", "Photo not found"); assertListingAccess(photo.listing, req.user!);
  await prisma.listingPhoto.delete({ where: { id: photo.id } });
  const remaining = await prisma.listingPhoto.findMany({ where: { listingId: photo.listingId }, orderBy: { position: "asc" } });
  if (remaining.length && photo.isCover) await prisma.listingPhoto.update({ where: { id: remaining[0]!.id }, data: { isCover: true } });
  for (const [position, row] of remaining.entries()) await prisma.listingPhoto.update({ where: { id: row.id }, data: { position } });
  if (photo.url.startsWith("/uploads/")) { const file = path.resolve(uploadRoot, path.basename(photo.url)); if (fs.existsSync(file)) fs.unlinkSync(file); }
  res.status(204).end();
}));
api.patch("/listings/:id/photos/order", requireAuth, asyncRoute(async (req, res) => {
  const ids = z.object({ photoIds: z.array(z.string()).min(1).max(10) }).parse(req.body).photoIds;
  const listing = await prisma.listing.findUnique({ where: { id: req.params.id }, include: { photos: true } });
  if (!listing) throw fail(404, "NOT_FOUND", "Listing not found"); assertListingAccess(listing, req.user!);
  if (ids.length !== listing.photos.length || ids.some((id) => !listing.photos.some((photo) => photo.id === id))) throw fail(400, "INVALID_PHOTO_ORDER", "Include every photo exactly once");
  for (const [position, id] of ids.entries()) await prisma.listingPhoto.update({ where: { id }, data: { position, isCover: position === 0 } });
  res.json(await prisma.listingPhoto.findMany({ where: { listingId: listing.id }, orderBy: { position: "asc" } }));
}));
api.patch("/listings/:id/photos/:photoId/cover", requireAuth, asyncRoute(async (req, res) => {
  const photo = await prisma.listingPhoto.findUnique({ where: { id: req.params.photoId }, include: { listing: { include: { photos: true } } } });
  if (!photo) throw fail(404, "NOT_FOUND", "Photo not found"); assertListingAccess(photo.listing, req.user!);
  for (const row of photo.listing.photos) await prisma.listingPhoto.update({ where: { id: row.id }, data: { isCover: row.id === photo.id } });
  res.json(await prisma.listingPhoto.findMany({ where: { listingId: photo.listingId }, orderBy: { position: "asc" } }));
}));
api.post("/listings/:id/archive", requireAuth, asyncRoute(async (req, res) => {
  const item = await getManageableListing(req.params.id, req.user!);
  res.json(await prisma.listing.update({ where: { id: item.id }, data: { status: "ARCHIVED", isFeatured: false } }));
}));
api.get("/me/listings", requireAuth, allowRoles("OWNER", "ADMIN"), asyncRoute(async (req, res) => res.json(await prisma.listing.findMany({ where: req.user!.role === "ADMIN" && req.query.ownerId ? { ownerId: String(req.query.ownerId) } : { ownerId: req.user!.id }, include: listingInclude, orderBy: { updatedAt: "desc" } }))));

api.get("/me/favorites", requireAuth, asyncRoute(async (req, res) => res.json(await prisma.favorite.findMany({ where: { userId: req.user!.id }, include: { listing: { include: listingInclude } }, orderBy: { createdAt: "desc" } }))));
api.put("/listings/:id/favorite", requireAuth, asyncRoute(async (req, res) => { const item = await prisma.listing.findUnique({ where: { id: req.params.id }, select: { id: true, status: true } }); if (!item || item.status !== "PUBLISHED") throw fail(404, "NOT_FOUND", "Listing not found"); await prisma.favorite.upsert({ where: { userId_listingId: { userId: req.user!.id, listingId: req.params.id } }, create: { userId: req.user!.id, listingId: req.params.id }, update: {} }); res.status(204).end(); }));
api.delete("/listings/:id/favorite", requireAuth, asyncRoute(async (req, res) => { await prisma.favorite.deleteMany({ where: { userId: req.user!.id, listingId: req.params.id } }); res.status(204).end(); }));
api.post("/listings/:id/inquiries", requireAuth, asyncRoute(async (req, res) => {
  const listing = await prisma.listing.findUnique({ where: { id: req.params.id } }); if (!listing || listing.status !== "PUBLISHED") throw fail(404, "NOT_FOUND", "Listing not found");
  const body = z.object({ message: z.string().trim().min(10).max(2000), name: z.string().trim().min(2).max(80).optional(), phone: z.string().trim().max(30).optional() }).parse(req.body);
  const sender = await prisma.user.findUnique({ where: { id: req.user!.id } }); if (listing.ownerId === req.user!.id) throw fail(400, "SELF_INQUIRY", "You cannot inquire about your own listing");
  res.status(201).json(await prisma.inquiry.create({ data: { ...body, name: body.name ?? sender!.name, phone: body.phone ?? sender!.phone, listingId: listing.id, senderId: req.user!.id } }));
}));
api.get("/me/inquiries/sent", requireAuth, asyncRoute(async (req, res) => res.json(await prisma.inquiry.findMany({ where: { senderId: req.user!.id }, include: { listing: { include: { photos: true, township: { include: { city: true } } } } }, orderBy: { createdAt: "desc" } }))));
api.get("/me/inquiries/received", requireAuth, allowRoles("OWNER", "ADMIN"), asyncRoute(async (req, res) => res.json(await prisma.inquiry.findMany({ where: { listing: { ownerId: req.user!.id } }, include: { listing: true }, orderBy: { createdAt: "desc" } }))));
api.patch("/inquiries/:id/read", requireAuth, asyncRoute(async (req, res) => {
  const inquiry = await prisma.inquiry.findUnique({ where: { id: req.params.id }, include: { listing: true } }); if (!inquiry) throw fail(404, "NOT_FOUND", "Inquiry not found"); assertListingAccess(inquiry.listing, req.user!);
  res.json(await prisma.inquiry.update({ where: { id: inquiry.id }, data: { isRead: z.object({ isRead: z.boolean().optional() }).parse(req.body).isRead ?? true } }));
}));

api.get("/admin/stats", requireAuth, allowRoles("ADMIN"), asyncRoute(async (_req, res) => {
  const [users, listings, byStatus, byCity, inquiries] = await Promise.all([prisma.user.count(), prisma.listing.count(), prisma.listing.groupBy({ by: ["status"], _count: { _all: true } }), prisma.listing.groupBy({ by: ["townshipId"], _count: { _all: true } }), prisma.inquiry.count({ where: { isRead: false } })]);
  const cities = await prisma.city.findMany({ include: { townships: { select: { id: true, listings: { select: { id: true } } } } } });
  res.json({ users, listings, inquiriesUnread: inquiries, byStatus, byCity: cities.map((city) => ({ city: city.name, count: city.townships.reduce((sum, township) => sum + township.listings.length, 0) })), townshipListingGroups: byCity });
}));
api.get("/admin/listings", requireAuth, allowRoles("ADMIN"), asyncRoute(async (req, res) => {
  const status = req.query.status ? String(req.query.status).toUpperCase() : undefined;
  res.json(await prisma.listing.findMany({ where: status ? { status: status as any } : {}, include: listingInclude, orderBy: { updatedAt: "desc" } }));
}));
api.post("/admin/listings/:id/approve", requireAuth, allowRoles("ADMIN"), asyncRoute(async (req, res) => res.json(await prisma.listing.update({ where: { id: req.params.id }, data: { status: "PUBLISHED", publishedAt: new Date(), rejectReason: null } }))));
api.post("/admin/listings/:id/reject", requireAuth, allowRoles("ADMIN"), asyncRoute(async (req, res) => { const { reason } = z.object({ reason: z.string().trim().min(3).max(500) }).parse(req.body); res.json(await prisma.listing.update({ where: { id: req.params.id }, data: { status: "REJECTED", rejectReason: reason } })); }));
api.patch("/admin/listings/:id/feature", requireAuth, allowRoles("ADMIN"), asyncRoute(async (req, res) => { const { isFeatured } = z.object({ isFeatured: z.boolean() }).parse(req.body); res.json(await prisma.listing.update({ where: { id: req.params.id }, data: { isFeatured } })); }));
api.get("/admin/users", requireAuth, allowRoles("ADMIN"), asyncRoute(async (req, res) => { const search = String(req.query.q ?? ""); res.json(await prisma.user.findMany({ where: search ? { OR: [{ name: { contains: search } }, { email: { contains: search } }] } : {}, select: { id: true, email: true, name: true, phone: true, role: true, isActive: true, createdAt: true }, orderBy: { createdAt: "desc" } })); }));
api.patch("/admin/users/:id", requireAuth, allowRoles("ADMIN"), asyncRoute(async (req, res) => { const data = z.object({ role: z.enum(["GUEST", "OWNER", "ADMIN"]).optional(), isActive: z.boolean().optional() }).parse(req.body); if (!Object.keys(data).length) throw fail(400, "EMPTY_UPDATE", "Provide a role or active status"); if (req.params.id === req.user!.id) throw fail(400, "SELF_UPDATE", "You cannot change your own role or active status"); const user = await prisma.user.update({ where: { id: req.params.id }, data, select: { id: true, email: true, name: true, role: true, isActive: true } }); if (data.isActive === false) await prisma.refreshToken.deleteMany({ where: { userId: user.id } }); res.json(user); }));
