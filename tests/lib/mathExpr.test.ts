import { describe, expect, it } from "vitest";
import { compileMathExpression, sampleMathExpression } from "@/lib/mathExpr";

describe("mathExpr safe parser", () => {
  it("evaluates algebraic, trig, exponential, and implicit multiplication expressions", () => {
    const c1 = compileMathExpression("1 / (1 + 25x^2)");
    expect(c1.ok).toBe(true);
    if (c1.ok) {
      expect(c1.evaluate(0)).toBe(1);
      expect(c1.evaluate(0.2)).toBeCloseTo(0.5, 12);
    }

    const c2 = compileMathExpression("x^3 - 2*x + 1");
    expect(c2.ok).toBe(true);
    if (c2.ok) {
      expect(c2.evaluate(-2)).toBe(-3);
      expect(c2.evaluate(2)).toBe(5);
    }

    const c3 = compileMathExpression("sin(pi/2) + exp(0)");
    expect(c3.ok).toBe(true);
    if (c3.ok) {
      expect(c3.evaluate(0)).toBeCloseTo(2, 12);
    }
  });

  it("samples equally spaced points and rejects invalid/unsafe expressions", () => {
    const sampled = sampleMathExpression("2*x + 1", 0, 3, 4);
    expect(sampled.ok).toBe(true);
    if (sampled.ok) {
      expect(sampled.points).toEqual([
        { x: 0, y: 1 },
        { x: 1, y: 3 },
        { x: 2, y: 5 },
        { x: 3, y: 7 },
      ]);
    }

    const unsafe = compileMathExpression("window.alert(1)");
    expect(unsafe.ok).toBe(false);

    const badDiv = sampleMathExpression("1/x", 0, 1, 3);
    expect(badDiv.ok).toBe(false);
  });
});
