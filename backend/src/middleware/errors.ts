import type { ErrorRequestHandler, RequestHandler } from "express";
import { MulterError } from "multer";
import { ZodError } from "zod";

export const notFound: RequestHandler = (_req, res) => res.status(404).json({ error: { code: "NOT_FOUND", message: "The requested resource was not found" } });
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ZodError) return res.status(400).json({ error: { code: "VALIDATION_ERROR", message: "Please check the submitted information", details: error.issues } });
  if (error instanceof MulterError) return res.status(400).json({ error: { code: error.code, message: error.code === "LIMIT_FILE_SIZE" ? "Each photo must be 5 MB or smaller" : "Upload up to 10 photos at a time" } });
  const status = Number(error?.status) || 500;
  if (status >= 500) console.error(error);
  return res.status(status).json({ error: { code: error?.code || "INTERNAL_ERROR", message: status >= 500 ? "Something went wrong" : error.message } });
};
