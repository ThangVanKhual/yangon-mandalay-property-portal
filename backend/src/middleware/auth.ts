import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { prisma } from "../lib/prisma.js";

export type SessionUser = { id: string; role: "GUEST" | "OWNER" | "ADMIN" };
declare global { namespace Express { interface Request { user?: SessionUser } } }

export async function requireAuth(req: Request, res: Response, next: NextFunction) {
  const bearer = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) return res.status(401).json({ error: { code: "UNAUTHORIZED", message: "Sign in to continue" } });
  try {
    const payload = jwt.verify(bearer, env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
    if (!payload.sub || !payload.role) throw new Error("Invalid token");
    const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true, isActive: true } });
    if (!user?.isActive) return res.status(401).json({ error: { code: "INACTIVE_ACCOUNT", message: "This account is unavailable" } });
    req.user = { id: user.id, role: user.role };
    return next();
  } catch {
    return res.status(401).json({ error: { code: "INVALID_TOKEN", message: "Your session has expired" } });
  }
}

export async function optionalAuth(req: Request, _res: Response, next: NextFunction) {
  const token = req.headers.authorization?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (token) {
    try {
      const payload = jwt.verify(token, env.JWT_ACCESS_SECRET) as jwt.JwtPayload;
      if (payload.sub && payload.role) {
        const user = await prisma.user.findUnique({ where: { id: payload.sub }, select: { id: true, role: true, isActive: true } });
        if (user?.isActive) req.user = { id: user.id, role: user.role };
      }
    } catch { /* Public routes ignore stale optional credentials. */ }
  }
  next();
}

export function allowRoles(...roles: SessionUser["role"][]) {
  return (req: Request, res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) return res.status(403).json({ error: { code: "FORBIDDEN", message: "You do not have access to this resource" } });
    next();
  };
}

export async function currentUser(req: Request) {
  return req.user ? prisma.user.findUnique({ where: { id: req.user.id } }) : null;
}
