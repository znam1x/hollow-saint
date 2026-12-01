import { describe, expect, it } from "vitest";
import { parseEnv } from "../../src/lib/env";

const good = {
  DATABASE_URL: "file:./dev.db",
  ADMIN_PASSWORD: "longenough",
  SESSION_SECRET: "x".repeat(32),
};

describe("parseEnv", () => {
  it("accepts valid variables", () => {
    expect(parseEnv(good).DATABASE_URL).toBe("file:./dev.db");
  });

  it("explains every problem at once", () => {
    expect(() => parseEnv({ DATABASE_URL: "postgres://x", ADMIN_PASSWORD: "short" })).toThrow(
      /DATABASE_URL[\s\S]*ADMIN_PASSWORD[\s\S]*SESSION_SECRET/,
    );
  });

  it("rejects the .env.example placeholders in production only", () => {
    const placeholders = { ...good, ADMIN_PASSWORD: "change-me-please", SESSION_SECRET: "change-me-".repeat(4) };
    expect(() => parseEnv({ ...placeholders, NODE_ENV: "production" })).toThrow(/placeholder/);
    expect(parseEnv({ ...placeholders, NODE_ENV: "development" }).ADMIN_PASSWORD).toBe("change-me-please");
  });
});
