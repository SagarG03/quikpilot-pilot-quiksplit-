import { describe, it, expect } from "vitest";
import { validateDescription, validateExpense, ValidationError } from "./validation.js";

function memberIds() {
  return ["u1", "u2", "u3"];
}

describe("validateDescription", () => {
  function captureError(fn) {
    try {
      fn();
    } catch (e) {
      return e;
    }
    return undefined;
  }

  it("[QP-NAME-3-1] Accepts a single word of letters A to Z", () => {
    expect(validateDescription("Dinner")).toBe("Dinner");
  });

  it("[QP-NAME-3-2] Rejects a description containing a digit", () => {
    const error = captureError(() => validateDescription("Dinner2"));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe("description");
  });

  it("[QP-NAME-3-3] Rejects a description containing a symbol", () => {
    const error = captureError(() => validateDescription("Dinner!"));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe("description");
  });

  it("[QP-NAME-3-4] Rejects a description containing a space between words", () => {
    const error = captureError(() => validateDescription("Dinner at Gunpowder"));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe("description");
  });

  it("[QP-NAME-3-5] Accepts a description of exactly 50 letters", () => {
    const fifty = "ABCDEFGHIJ".repeat(5);
    expect(validateDescription(fifty)).toBe(fifty);
  });

  it("[QP-NAME-3-6] Rejects a description of 51 letters", () => {
    const fiftyOne = "ABCDEFGHIJ".repeat(5) + "A";
    const error = captureError(() => validateDescription(fiftyOne));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe("description");
  });

  it("[QP-NAME-3-7] Names the 50-character limit when a description is too long", () => {
    const fiftyOne = "ABCDEFGHIJ".repeat(5) + "A";
    const error = captureError(() => validateDescription(fiftyOne));
    expect(error.message).toBe("Description must be 50 characters or fewer.");
  });
});

describe("validateExpense amount digits", () => {
  function captureError(fn) {
    try {
      fn();
    } catch (e) {
      return e;
    }
    return undefined;
  }

  const base = { description: "Test", amount: "100.00", paidBy: "u1", participants: ["u1", "u2"] };

  it("[QP-NAME-4-1] Accepts a whole-number amount entered in the expense entry section", () => {
    const result = validateExpense({ ...base, amount: "1250" }, memberIds());
    expect(result.amountMinor).toBe(125000);
  });

  it("[QP-NAME-4-2] Rejects an amount containing letters and does not add the expense", () => {
    const error = captureError(() => validateExpense({ ...base, amount: "12ab" }, memberIds()));
    expect(error).toBeInstanceOf(ValidationError);
  });

  it("[QP-NAME-4-4] Rejects non-numeric symbols in the amount field", () => {
    const error = captureError(() => validateExpense({ ...base, amount: "$50" }, memberIds()));
    expect(error).toBeInstanceOf(ValidationError);
  });

  it("[QP-NAME-4-5] Server rejects an alphabetic amount submitted outside the form", () => {
    const error = captureError(() => validateExpense({ ...base, amount: "12ab" }, memberIds()));
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe("amount");
  });
});

describe("validateExpense participant validation", () => {
  it("[QP-QUIKSPL-31-1] Rejects expense with two identical participant IDs", () => {
    const members = memberIds();
    const input = { description: "Test", amount: 100, paidBy: "u1", participants: ["u1", "u1", "u2"] };
    expect(() => validateExpense(input, members)).toThrow(ValidationError);
    expect(() => validateExpense(input, members)).toThrow("Duplicate participants are not allowed");
  });

  it("[QP-QUIKSPL-31-2] Rejects expense with multiple identical participant IDs", () => {
    const members = memberIds();
    const input = { description: "Test", amount: 100, paidBy: "u1", participants: ["u1", "u2", "u1", "u3"] };
    expect(() => validateExpense(input, members)).toThrow(ValidationError);
    expect(() => validateExpense(input, members)).toThrow("Duplicate participants are not allowed");
  });

  it("[QP-QUIKSPL-31-3] Accepts expense with all distinct participant IDs", () => {
    const members = memberIds();
    const input = { description: "Test", amount: 100, paidBy: "u1", participants: ["u1", "u2", "u3"] };
    expect(() => validateExpense(input, members)).not.toThrow();
  });

  it("[QP-QUIKSPL-31-4] Accepts expense with a single participant", () => {
    const members = memberIds();
    const input = { description: "Test", amount: 100, paidBy: "u1", participants: ["u1"] };
    expect(() => validateExpense(input, members)).not.toThrow();
  });
});

describe("validateExpense category", () => {
  const base = { description: "Test", amount: 100, paidBy: "u1", participants: ["u1", "u2"] };

  it("defaults to other", () => {
    expect(validateExpense(base, memberIds()).category).toBe("other");
  });

  it("accepts a known category in any case", () => {
    expect(validateExpense({ ...base, category: " Food " }, memberIds()).category).toBe("food");
  });

  it("rejects an unknown category and names the choices", () => {
    expect(() => validateExpense({ ...base, category: "yachts" }, memberIds())).toThrow(
      "Category must be one of: food, travel, stay, entertainment, other.",
    );
  });
});

describe("validateExpense currency", () => {
  const base = { description: "Test", amount: "100.00", paidBy: "u1", participants: ["u1", "u2"] };

  it("keeps base-currency amounts as entered", () => {
    const result = validateExpense(base, memberIds());
    expect(result.amountMinor).toBe(10000);
    expect(result.original).toEqual({ amountMinor: 10000, currency: "INR" });
  });

  it("converts an amount entered in another currency and keeps what was entered", () => {
    const result = validateExpense({ ...base, currency: "USD" }, memberIds());
    expect(result.amountMinor).toBe(832000);
    expect(result.original).toEqual({ amountMinor: 10000, currency: "USD" });
  });

  it("rejects a currency code that is not three letters", () => {
    expect(() => validateExpense({ ...base, currency: "US" }, memberIds())).toThrow(
      "Currency must be a 3-letter code.",
    );
  });

  it("[QP-QUIKS-2-7] Converts a lowercase currency code at that currency's rate and stores it in uppercase", () => {
    const lower = validateExpense({ ...base, currency: "usd" }, memberIds());
    const upper = validateExpense({ ...base, currency: "USD" }, memberIds());
    expect(lower.amountMinor).toBe(upper.amountMinor);
    expect(lower.original.currency).toBe("USD");
  });

  it("[QP-QUIKS-2-8] Rejects an unsupported three-letter currency code before the expense is saved", () => {
    let error;
    try {
      validateExpense({ ...base, currency: "XYZ" }, memberIds());
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(ValidationError);
    expect(error.field).toBe("currency");
  });

  it("[QP-QUIKS-2-9] Names the supported codes in the rejection for an unsupported currency", () => {
    let error;
    try {
      validateExpense({ ...base, currency: "XYZ" }, memberIds());
    } catch (e) {
      error = e;
    }
    expect(error.message).toBe("Currency must be one of: INR, USD, EUR, GBP, AED.");
  });

  it("[QP-QUIKS-2-10] Keeps the three-letter message for a code that is not three letters", () => {
    expect(() => validateExpense({ ...base, currency: "US" }, memberIds())).toThrow(
      "Currency must be a 3-letter code.",
    );
  });
});

describe("validateExpense split", () => {
  const base = { description: "Test", amount: "100.00", paidBy: "u1", participants: ["u1", "u2"] };

  it("is an equal split unless told otherwise", () => {
    const result = validateExpense(base, memberIds());
    expect(result.splitType).toBe("equal");
    expect(result.splitDetails).toBeUndefined();
  });

  it("rejects an unknown split type", () => {
    expect(() => validateExpense({ ...base, splitType: "lottery" }, memberIds())).toThrow(
      "Split type must be one of: equal, exact, percent, shares.",
    );
  });

  it("needs details for anything but an equal split", () => {
    expect(() => validateExpense({ ...base, splitType: "percent" }, memberIds())).toThrow(
      "Split details are required for this split type.",
    );
    expect(() => validateExpense({ ...base, splitType: "percent", splitDetails: { u1: 100 } }, memberIds())).toThrow(
      "A value is required for u2.",
    );
  });

  it("accepts exact amounts that add up to the total", () => {
    const result = validateExpense(
      { ...base, splitType: "exact", splitDetails: { u1: "60.00", u2: "40.00" } },
      memberIds(),
    );
    expect(result.splitDetails).toEqual({ u1: 6000, u2: 4000 });
  });

  it("rejects exact amounts that do not add up to the total", () => {
    expect(() =>
      validateExpense({ ...base, splitType: "exact", splitDetails: { u1: "60.00", u2: "30.00" } }, memberIds()),
    ).toThrow("Exact amounts must add up to the total.");
  });

  it("accepts percentages that add up to 100, including two decimals", () => {
    const result = validateExpense(
      { ...base, participants: ["u1", "u2", "u3"], splitType: "percent", splitDetails: { u1: 33.33, u2: 33.33, u3: 33.34 } },
      memberIds(),
    );
    expect(result.splitDetails).toEqual({ u1: 33.33, u2: 33.33, u3: 33.34 });
  });

  it("rejects percentages that do not add up to 100", () => {
    expect(() =>
      validateExpense({ ...base, splitType: "percent", splitDetails: { u1: 60, u2: 30 } }, memberIds()),
    ).toThrow("Percentages must add up to 100.");
  });

  it("accepts whole-number shares and rejects anything else", () => {
    const ok = validateExpense({ ...base, splitType: "shares", splitDetails: { u1: 2, u2: 1 } }, memberIds());
    expect(ok.splitDetails).toEqual({ u1: 2, u2: 1 });
    expect(() =>
      validateExpense({ ...base, splitType: "shares", splitDetails: { u1: 1.5, u2: 1 } }, memberIds()),
    ).toThrow("Shares must be whole numbers greater than zero.");
  });
});
