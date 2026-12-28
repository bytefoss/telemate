const MAX_LENGTH = 200; // also bounds the recursion
const FUNCTIONS = { sqrt: Math.sqrt, abs: Math.abs, round: Math.round, floor: Math.floor, ceil: Math.ceil, sin: Math.sin, cos: Math.cos, tan: Math.tan, ln: Math.log, log: Math.log10 };
const CONSTANTS = { pi: Math.PI, e: Math.E };
const TOKEN = /\s*(?:(\d{1,3}(?:,\d{3})+(?:\.\d+)?|\d+(?:\.\d+)?|\.\d+)|([a-z]+)|([-+*/^%()×÷−]))/y;
const SAME = { '×': '*', '÷': '/', '−': '-' };

function tokenize(input) {
  const tokens = [];
  TOKEN.lastIndex = 0;
  const text = input.toLowerCase().trimEnd();
  while (TOKEN.lastIndex < text.length) {
    const match = TOKEN.exec(text);
    if (!match) throw new SyntaxError('unexpected character');
    const [, number, word, symbol] = match;
    tokens.push(number ? Number(number.replaceAll(',', '')) : word ?? SAME[symbol] ?? symbol);
  }
  return tokens;
}

/** A recursive-descent parser: numbers, + - * / ^ mod, postfix %, brackets and a few functions. */
export function calculate(input) {
  if (!input.trim() || input.length > MAX_LENGTH) return null;
  let position = 0;
  let tokens;
  const take = (...options) => (options.includes(tokens[position]) ? tokens[position++] : null);

  function sum() {
    let value = product();
    for (let op; (op = take('+', '-'));) value = op === '+' ? value + product() : value - product();
    return value;
  }
  function product() {
    let value = signed();
    for (let op; (op = take('*', '/', 'mod'));) {
      const right = signed();
      value = op === '*' ? value * right : op === '/' ? value / right : value % right;
    }
    return value;
  }
  function signed() {
    if (take('-')) return -signed();
    return take('+') ? signed() : power();
  }
  function power() {
    let base = atom();
    while (take('%')) base /= 100;
    return take('^') ? base ** signed() : base;
  }
  function atom() {
    const token = tokens[position++];
    if (typeof token === 'number') return token;
    if (token === '(') return closing(sum());
    if (Object.hasOwn(CONSTANTS, token ?? '')) return CONSTANTS[token];
    if (Object.hasOwn(FUNCTIONS, token ?? '') && take('(')) return FUNCTIONS[token](closing(sum()));
    throw new SyntaxError('unexpected token');
  }
  function closing(value) {
    if (!take(')')) throw new SyntaxError('missing bracket');
    return value;
  }

  try {
    tokens = tokenize(input);
    const value = sum();
    return position === tokens.length && Number.isFinite(value) ? Number(value.toPrecision(12)) : null;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}
