import { z } from "zod";

// Values copied from .env.example must never reach a production server.
const isPlaceholder = (value: string) => /^change-me/i.test(value);

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .min(1, "is required")
    .refine((value) => value.startsWith("file:"), 'must be a SQLite URL starting with "file:"'),
  ADMIN_PASSWORD: z.string().min(8, "must be at least 8 characters"),
  SESSION_SECRET: z.string().min(32, "must be at least 32 characters"),
});

const productionOnly = (source: Record<string, string | undefined>) => {
  const issues: string[] = [];
  if (source.NODE_ENV !== "production") return issues;
  if (isPlaceholder(source.ADMIN_PASSWORD ?? "")) issues.push("ADMIN_PASSWORD: is still the placeholder from .env.example");
  if (isPlaceholder(source.SESSION_SECRET ?? "")) issues.push("SESSION_SECRET: is still the placeholder from .env.example");
  return issues;
};

type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  const extra = result.success ? productionOnly(source) : [];
  if (!result.success || extra.length > 0) {
    const lines = result.success
      ? extra.map((line) => `  - ${line}`)
      : result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(
      `Invalid environment variables:\n${lines.join("\n")}\nCopy .env.example to .env and fix the values.`,
    );
  }
  return result.data;
}

let cached: Env | undefined;

export function getEnv(): Env {
  cached ??= parseEnv(process.env);
  return cached;
}
