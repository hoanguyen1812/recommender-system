const SIMPLE_ESCAPES = new Map([
  ["\\", "\\"],
  ["'", "'"],
  ['"', '"'],
  ["n", "\n"],
  ["t", "\t"],
  ["r", "\r"],
  ["a", "\u0007"],
  ["b", "\b"],
  ["f", "\f"],
  ["v", "\v"],
  ["0", "\0"],
]);

const HEX_ESCAPE_LENGTHS = new Map([
  ["x", 2],
  ["u", 4],
  ["U", 8],
]);

const WHITESPACE = /\s/;
const HEX_DIGITS = /^[0-9a-fA-F]+$/;

class LiteralReader {
  private position = 0;
  private readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  fail(problem: string): never {
    throw new Error(`${problem} at character ${this.position + 1}`);
  }

  skipWhitespace(): void {
    while (this.position < this.text.length && WHITESPACE.test(this.text[this.position])) {
      this.position += 1;
    }
  }

  peek(): string | undefined {
    return this.text[this.position];
  }

  expect(character: string): void {
    if (this.text[this.position] !== character) {
      this.fail(`expected "${character}"`);
    }
    this.position += 1;
  }

  atEnd(): boolean {
    return this.position >= this.text.length;
  }

  readEscape(): string {
    const marker = this.text[this.position];
    this.position += 1;
    const simple = SIMPLE_ESCAPES.get(marker);
    if (simple !== undefined) {
      return simple;
    }
    const hexLength = HEX_ESCAPE_LENGTHS.get(marker);
    if (hexLength !== undefined) {
      const digits = this.text.slice(this.position, this.position + hexLength);
      if (digits.length !== hexLength || !HEX_DIGITS.test(digits)) {
        this.fail(`bad \\${marker} escape`);
      }
      this.position += hexLength;
      return String.fromCodePoint(Number.parseInt(digits, 16));
    }
    return `\\${marker}`;
  }

  readString(): string {
    const quote = this.text[this.position];
    if (quote !== "'" && quote !== '"') {
      this.fail("expected a quoted string");
    }
    this.position += 1;
    let value = "";
    while (!this.atEnd()) {
      const character = this.text[this.position];
      this.position += 1;
      if (character === quote) {
        return value;
      }
      if (character === "\\") {
        value += this.readEscape();
      } else {
        value += character;
      }
    }
    return this.fail("unterminated string");
  }
}

export function parsePythonStringList(serialized: string): string[] {
  const reader = new LiteralReader(serialized);
  const items: string[] = [];
  reader.skipWhitespace();
  reader.expect("[");
  reader.skipWhitespace();
  while (reader.peek() !== "]") {
    items.push(reader.readString());
    reader.skipWhitespace();
    if (reader.peek() === ",") {
      reader.expect(",");
      reader.skipWhitespace();
    } else if (reader.peek() !== "]") {
      reader.fail('expected "," or "]"');
    }
  }
  reader.expect("]");
  reader.skipWhitespace();
  if (!reader.atEnd()) {
    reader.fail("unexpected text after the list");
  }
  return items;
}
