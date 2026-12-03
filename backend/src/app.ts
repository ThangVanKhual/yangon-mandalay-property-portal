import express from "express";
import cors from "cors";
import helmet from "helmet";
import path from "node:path";
import { env } from "./config/env.js";
import { api } from "./routes.js";
import { errorHandler, notFound } from "./middleware/errors.js";

export const app = express();
app.disable("x-powered-by");
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()), credentials: false }));
app.use(express.json({ limit: "1mb" }));
app.use("/uploads", express.static(path.resolve(env.UPLOAD_DIR)));
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.use("/api/v1", api);
app.use(notFound);
app.use(errorHandler);
