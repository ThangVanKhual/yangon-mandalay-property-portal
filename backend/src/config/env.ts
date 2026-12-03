import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().default("file:./dev.db"),
  JWT_ACCESS_SECRET: z.string().min(16).default("local-access-secret-change-this"),
  JWT_REFRESH_SECRET: z.string().min(16).default("local-refresh-secret-change-this"),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL: z.string().default("30d"),
  CORS_ORIGIN: z.string().default("http://localhost:5173,http://localhost:5174,http://localhost:5175"),
  UPLOAD_DIR: z.string().default("./uploads"),
}).superRefine((value, context) => {
  if (value.NODE_ENV === "production") {
    if (value.JWT_ACCESS_SECRET === "local-access-secret-change-this") context.addIssue({ code: "custom", path: ["JWT_ACCESS_SECRET"], message: "Set a production access-token secret" });
    if (value.JWT_REFRESH_SECRET === "local-refresh-secret-change-this") context.addIssue({ code: "custom", path: ["JWT_REFRESH_SECRET"], message: "Set a production refresh-token secret" });
  }
});

export const env = envSchema.parse(process.env);
