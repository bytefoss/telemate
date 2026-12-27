// The runtime cannot interrupt a slow regex, and strangers choose the text it runs on.
// So rules may only use patterns whose worst case is small on the text we test.
export const REGEX_INPUT = 300;
const MAX_STEPS = 5e7;

/** Why a rule's regex is refused, or null when it is safe to run. */
export function regexProblem(source) {
  if (typeof source !== 'string' || !source || source.length > 200) return 'must be 1-200 characters';
  try {
    new RegExp(source, 'i');
  } catch {
    return 'is not a valid regular expression';
  }

  let steps = 1; // upper bound of ways to match from one starting point
  let depth = 0;
  let anchored = source[0] === '^';
  let last = 'start'; // what a quantifier would apply to
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '\\') {
      i++;
      if (/[1-9k]/.test(source[i])) return 'cannot use back-references';
      last = 'atom';
    } else if (c === '[') {
      for (i++; source[i] !== ']'; i++) if (source[i] === '\\') i++;
      last = 'atom';
    } else if (c === '(') {
      if (source[i + 1] === '?') {
        if (source[i + 2] !== ':') return 'cannot use lookaround or named groups';
        i += 2;
      }
      depth++;
    } else if (c === ')') {
      depth--;
      last = 'group';
    } else if (c === '|') {
      if (depth) steps *= 2;
      else anchored = false;
    } else if (c === '?') {
      if (last !== 'quantifier') steps *= 2; // after a quantifier it only means "lazy"
      last = 'quantifier';
    } else {
      const range = c === '{' && /^\{(\d+)(?:(,)(\d*))?\}/.exec(source.slice(i));
      if (c !== '*' && c !== '+' && !range) {
        last = 'atom';
        continue;
      }
      if (last === 'group') return 'cannot repeat a group';
      let choices = REGEX_INPUT;
      if (range) {
        const min = Number(range[1]);
        const max = !range[2] ? min : range[3] ? Number(range[3]) : Infinity;
        choices = Math.max(1, Math.min(max, REGEX_INPUT) - min + 1);
        i += range[0].length - 1;
      }
      steps *= choices;
      last = 'quantifier';
    }
  }
  return steps * (anchored ? 1 : REGEX_INPUT) > MAX_STEPS ? 'is too complex' : null;
}
