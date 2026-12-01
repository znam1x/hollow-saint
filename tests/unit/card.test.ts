import { describe, expect, it } from "vitest";
import { formatCardNumber, formatCvc, formatExpiry, isCardValid, luhnValid, validateCard, type CardFields } from "@/features/checkout/card";

const NOW = new Date("2026-06-15T12:00:00Z");
const good: CardFields = { holder: "Test User", number: "4242 4242 4242 4242", expiry: "12/30", cvc: "123" };

describe("card formatting", () => {
  it("groups the number by four and drops non-digits", () => {
    expect(formatCardNumber("4242424242424242")).toBe("4242 4242 4242 4242");
    expect(formatCardNumber("42a42-42")).toBe("4242 42");
    expect(formatCardNumber("1".repeat(30))).toBe("1111 1111 1111 1111 111");
  });

  it("formats the expiry as MM/YY", () => {
    expect(formatExpiry("1230")).toBe("12/30");
    expect(formatExpiry("12")).toBe("12");
    expect(formatExpiry("4")).toBe("04");
    expect(formatExpiry("123045")).toBe("12/30");
  });

  it("keeps up to four digits of the security code", () => {
    expect(formatCvc("12a345")).toBe("1234");
  });
});

describe("card validation", () => {
  it("accepts the published test card", () => {
    expect(luhnValid("4242424242424242")).toBe(true);
    expect(isCardValid(good, NOW)).toBe(true);
  });

  it("rejects a mistyped number", () => {
    expect(validateCard({ ...good, number: "4242 4242 4242 4243" }, NOW).number).toBe("number");
    expect(validateCard({ ...good, number: "4242" }, NOW).number).toBe("number");
    expect(validateCard({ ...good, number: "" }, NOW).number).toBe("number");
  });

  it("checks the expiry: format, month, and the month it expires in is still valid", () => {
    expect(validateCard({ ...good, expiry: "1" }, NOW).expiry).toBe("expiry");
    expect(validateCard({ ...good, expiry: "13/30" }, NOW).expiry).toBe("expiry");
    expect(validateCard({ ...good, expiry: "00/30" }, NOW).expiry).toBe("expiry");
    expect(validateCard({ ...good, expiry: "05/26" }, NOW).expiry).toBe("expired");
    expect(validateCard({ ...good, expiry: "01/25" }, NOW).expiry).toBe("expired");
    expect(validateCard({ ...good, expiry: "06/26" }, NOW).expiry).toBeUndefined();
  });

  it("checks the security code and the name", () => {
    expect(validateCard({ ...good, cvc: "12" }, NOW).cvc).toBe("cvc");
    expect(validateCard({ ...good, cvc: "1234" }, NOW).cvc).toBeUndefined();
    expect(validateCard({ ...good, holder: "" }, NOW).holder).toBe("holder");
    expect(validateCard({ ...good, holder: "Анна Петрова" }, NOW).holder).toBeUndefined();
  });
});
