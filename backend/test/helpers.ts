import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { AddressInfo } from "node:net";
import type { Server } from "node:http";
import { fileURLToPath } from "node:url";

// Each test file runs in its own process, so it gets its own throwaway SQLite
// database and upload folder. These must be set before the app modules load,
// which is why the app is imported dynamically in startTestServer().
const backendRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "property-portal-test-"));
process.env.NODE_ENV = "test";
process.env.DATABASE_URL = `file:${path.join(tempRoot, "test.db")}`;
process.env.UPLOAD_DIR = path.join(tempRoot, "uploads");
process.env.JWT_ACCESS_SECRET = "test-access-secret-0123456789";
process.env.JWT_REFRESH_SECRET = "test-refresh-secret-0123456789";

execFileSync(process.execPath, [path.join(backendRoot, "node_modules", "prisma", "build", "index.js"), "migrate", "deploy"], {
  cwd: backendRoot,
  env: process.env,
  stdio: "pipe",
});

const { app } = await import("../src/app.ts");
const { prisma } = await import("../src/lib/prisma.ts");
export { prisma };

export type Role = "GUEST" | "OWNER" | "ADMIN";
export type TestUser = { id: string; email: string; password: string; role: Role; accessToken: string };
export type ApiResponse<T = unknown> = { status: number; body: T };

let server: Server | undefined;
let baseUrl = "";

export async function startTestServer() {
  server = await new Promise<Server>((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
}

export async function stopTestServer() {
  await new Promise<void>((resolve, reject) => server?.close((error) => (error ? reject(error) : resolve())) ?? resolve());
  await prisma.$disconnect();
  fs.rmSync(tempRoot, { recursive: true, force: true });
}

export async function request<T = any>(method: string, route: string, options: { token?: string; body?: unknown } = {}): Promise<ApiResponse<T>> {
  const headers: Record<string, string> = {};
  if (options.token) headers.authorization = `Bearer ${options.token}`;
  if (options.body !== undefined) headers["content-type"] = "application/json";
  const response = await fetch(`${baseUrl}${route}`, { method, headers, body: options.body === undefined ? undefined : JSON.stringify(options.body) });
  const text = await response.text();
  return { status: response.status, body: (text ? JSON.parse(text) : undefined) as T };
}

/** Removes all rows so every test starts from the same reference data. */
export async function resetDatabase() {
  await prisma.inquiry.deleteMany();
  await prisma.favorite.deleteMany();
  await prisma.listingPhoto.deleteMany();
  await prisma.listing.deleteMany();
  await prisma.refreshToken.deleteMany();
  await prisma.user.deleteMany();
  await prisma.township.deleteMany();
  await prisma.city.deleteMany();
  const city = await prisma.city.create({ data: { name: "Yangon", slug: "yangon", townships: { create: [{ name: "Bahan", slug: "bahan" }] } }, include: { townships: true } });
  const township = city.townships[0];
  if (!township) throw new Error("Test township was not created");
  return { townshipId: township.id };
}

let userCounter = 0;

/**
 * Creates a user directly in the database and signs an access token for them.
 * This skips the register/login routes on purpose: those are rate limited, so
 * only the auth tests go through them.
 */
export async function createUser(role: Role, name = `${role.toLowerCase()} user`): Promise<TestUser> {
  userCounter += 1;
  const email = `${role.toLowerCase()}${userCounter}@example.test`;
  const password = "Password@123";
  const user = await prisma.user.create({ data: { email, name, role, phone: "+95 9 0000 0000", passwordHash: await bcrypt.hash(password, 4) } });
  const accessToken = jwt.sign({ role }, process.env.JWT_ACCESS_SECRET ?? "", { subject: user.id, expiresIn: "15m" });
  return { id: user.id, email, password, role, accessToken };
}

export function listingInput(townshipId: number, overrides: Record<string, unknown> = {}) {
  return {
    title: "Bright two-bedroom condo",
    description: "A quiet condo near Inya Lake with good light and parking.",
    purpose: "RENT",
    type: "CONDO",
    price: 1500000,
    currency: "MMK",
    rentPeriod: "MONTHLY",
    bedrooms: 2,
    bathrooms: 2,
    areaSqft: 1100,
    amenities: ["parking", "lift"],
    townshipId,
    ...overrides,
  };
}

/** Creates a listing as the owner and takes it through submit and admin approval. */
export async function createPublishedListing(owner: TestUser, admin: TestUser, townshipId: number, overrides: Record<string, unknown> = {}) {
  const created = await request<{ id: string }>("POST", "/listings", { token: owner.accessToken, body: listingInput(townshipId, overrides) });
  await request("POST", `/listings/${created.body.id}/submit`, { token: owner.accessToken });
  await request("POST", `/admin/listings/${created.body.id}/approve`, { token: admin.accessToken });
  return created.body.id;
}
