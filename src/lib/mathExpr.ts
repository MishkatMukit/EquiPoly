import type { DataPoint } from "@/core/types";

type Token =
  | { type: "number"; value: number }
  | { type: "ident"; value: string }
  | { type: "op"; value: "+" | "-" | "*" | "/" | "^" }
  | { type: "lparen" }
  | { type: "rparen" };

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
};

const FUNCTIONS: Record<string, (v: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log,
  log10: Math.log10,
  sqrt: Math.sqrt,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
  round: Math.round,
};

function tokenize(input: string): Token[] {
  const raw: Token[] = [];
  let i = 0;

  while (i < input.length) {
    const ch = input[i];
    if (!ch) break;

    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }

    if (/[0-9.]/.test(ch)) {
      const rest = input.slice(i);
      const match = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/);
      if (!match) {
        throw new Error(`Invalid number near "${rest.slice(0, 8)}"`);
      }
      const val = Number(match[0]);
      if (!Number.isFinite(val)) {
        throw new Error(`Non-finite numeric literal "${match[0]}"`);
      }
      raw.push({ type: "number", value: val });
      i += match[0].length;
      continue;
    }

    if (/[a-zA-Z_]/.test(ch)) {
      const rest = input.slice(i);
      const match = rest.match(/^[a-zA-Z_][a-zA-Z0-9_]*/);
      if (!match) {
        throw new Error(`Invalid identifier near "${ch}"`);
      }
      raw.push({ type: "ident", value: match[0].toLowerCase() });
      i += match[0].length;
      continue;
    }

    if (ch === "+" || ch === "-" || ch === "*" || ch === "/" || ch === "^") {
      raw.push({ type: "op", value: ch });
      i += 1;
      continue;
    }

    if (ch === "(") {
      raw.push({ type: "lparen" });
      i += 1;
      continue;
    }

    if (ch === ")") {
      raw.push({ type: "rparen" });
      i += 1;
      continue;
    }

    throw new Error(`Unsupported character "${ch}" in expression.`);
  }

  // Insert safe implicit multiplication: e.g. 2x, 2(x+1), (x)(x+1)
  const tokens: Token[] = [];
  for (let idx = 0; idx < raw.length; idx += 1) {
    const curr = raw[idx];
    const prev = tokens[tokens.length - 1];
    if (!curr) continue;
    if (
      prev &&
      (prev.type === "number" ||
        prev.type === "rparen" ||
        (prev.type === "ident" && !(prev.value in FUNCTIONS))) &&
      (curr.type === "ident" || curr.type === "lparen")
    ) {
      tokens.push({ type: "op", value: "*" });
    }
    tokens.push(curr);
  }

  return tokens;
}

type AstNode = (x: number) => number;

class Parser {
  private pos = 0;

  constructor(private readonly tokens: readonly Token[]) {}

  parse(): AstNode {
    if (this.tokens.length === 0) {
      throw new Error("Expression is empty.");
    }
    const expr = this.parseAddSub();
    if (this.pos < this.tokens.length) {
      throw new Error("Unexpected trailing token in expression.");
    }
    return expr;
  }

  private peek(): Token | undefined {
    return this.tokens[this.pos];
  }

  private consume(): Token | undefined {
    const tok = this.tokens[this.pos];
    this.pos += 1;
    return tok;
  }

  private parseAddSub(): AstNode {
    let left = this.parseMulDiv();
    while (true) {
      const tok = this.peek();
      if (tok?.type === "op" && (tok.value === "+" || tok.value === "-")) {
        this.consume();
        const right = this.parseMulDiv();
        const prevLeft = left;
        left =
          tok.value === "+"
            ? (x) => prevLeft(x) + right(x)
            : (x) => prevLeft(x) - right(x);
      } else {
        break;
      }
    }
    return left;
  }

  private parseMulDiv(): AstNode {
    let left = this.parseUnary();
    while (true) {
      const tok = this.peek();
      if (tok?.type === "op" && (tok.value === "*" || tok.value === "/")) {
        this.consume();
        const right = this.parseUnary();
        const prevLeft = left;
        left =
          tok.value === "*"
            ? (x) => prevLeft(x) * right(x)
            : (x) => prevLeft(x) / right(x);
      } else {
        break;
      }
    }
    return left;
  }

  private parseUnary(): AstNode {
    const tok = this.peek();
    if (tok?.type === "op" && (tok.value === "+" || tok.value === "-")) {
      this.consume();
      const inner = this.parseUnary();
      return tok.value === "-" ? (x) => -inner(x) : inner;
    }
    return this.parsePower();
  }

  private parsePower(): AstNode {
    const base = this.parsePrimary();
    const tok = this.peek();
    if (tok?.type === "op" && tok.value === "^") {
      this.consume();
      const exponent = this.parseUnary();
      return (x) => Math.pow(base(x), exponent(x));
    }
    return base;
  }

  private parsePrimary(): AstNode {
    const tok = this.consume();
    if (!tok) {
      throw new Error("Unexpected end of expression.");
    }

    if (tok.type === "number") {
      const val = tok.value;
      return () => val;
    }

    if (tok.type === "lparen") {
      const inner = this.parseAddSub();
      const close = this.consume();
      if (close?.type !== "rparen") {
        throw new Error('Missing closing parenthesis ")".');
      }
      return inner;
    }

    if (tok.type === "ident") {
      if (tok.value === "x") {
        return (x) => x;
      }
      const cVal = CONSTANTS[tok.value];
      if (cVal !== undefined) {
        return () => cVal;
      }
      const fn = FUNCTIONS[tok.value];
      if (fn) {
        const open = this.consume();
        if (open?.type !== "lparen") {
          throw new Error(`Expected "(" after function "${tok.value}".`);
        }
        const arg = this.parseAddSub();
        const close = this.consume();
        if (close?.type !== "rparen") {
          throw new Error(`Missing ")" after "${tok.value}(...)".`);
        }
        return (x) => fn(arg(x));
      }
      throw new Error(`Unknown variable or function "${tok.value}".`);
    }

    throw new Error("Unexpected syntax in expression.");
  }
}

export type CompileExpressionResult =
  | { readonly ok: true; readonly evaluate: (x: number) => number }
  | { readonly ok: false; readonly error: string };

/**
 * Safely parses a 1D mathematical expression f(x) using a recursive-descent parser.
 */
export function compileMathExpression(
  expression: string
): CompileExpressionResult {
  try {
    const tokens = tokenize(expression);
    const parser = new Parser(tokens);
    const evaluate = parser.parse();
    return { ok: true, evaluate };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Invalid expression.",
    };
  }
}

export type SampleExpressionResult =
  | { readonly ok: true; readonly points: DataPoint[] }
  | { readonly ok: false; readonly error: string };

/**
 * Samples N equally spaced points from expression f(x) over [startX, endX].
 */
export function sampleMathExpression(
  expression: string,
  startX: number,
  endX: number,
  nodeCount: number
): SampleExpressionResult {
  if (!Number.isFinite(startX) || !Number.isFinite(endX)) {
    return { ok: false, error: "Interval endpoints must be finite numbers." };
  }
  if (!Number.isInteger(nodeCount) || nodeCount < 2 || nodeCount > 200) {
    return {
      ok: false,
      error: "Node count must be an integer between 2 and 200.",
    };
  }
  if (endX <= startX) {
    return { ok: false, error: "Interval end must be greater than start." };
  }

  const compiled = compileMathExpression(expression);
  if (!compiled.ok) return compiled;

  const points: DataPoint[] = [];
  const step = (endX - startX) / (nodeCount - 1);
  for (let i = 0; i < nodeCount; i += 1) {
    const x = i === nodeCount - 1 ? endX : startX + i * step;
    const y = compiled.evaluate(x);
    if (!Number.isFinite(y)) {
      return {
        ok: false,
        error: `f(${x}) evaluated to a non-finite value (${y}).`,
      };
    }
    points.push({ x, y });
  }

  return { ok: true, points };
}
