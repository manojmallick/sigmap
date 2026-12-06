// @ts-check
'use strict';

/**
 * Bare calls in the code of an answer (#989).
 *
 * `fake-symbol` read backticked calls in prose only, so a call to a function that
 * exists nowhere passed whenever it sat in a code block, where answers put code.
 *
 * A name is a claim only when EVERY use of it in the answer's code is a plain call,
 * `name(`. Anything else the answer does with it (declares it, imports it, takes it
 * as a parameter, assigns it, reads it as a property or method) suggests the answer
 * brings the name along, and it is left alone. No scopes are resolved, so the rule
 * errs towards silence.
 *
 * Read: fences tagged JavaScript, TypeScript or Python, and raw code handed to
 * `verify_suggestion`. Comments and strings are blanked first.
 *
 * Zero dependencies, deterministic.
 */

const { maskCode } = require('../extractors/scan');
const { maskPy } = require('../graph/call-graph');
const { fenceLanguages } = require('./parsers');

const JS_LANGS = new Set(['js', 'jsx', 'mjs', 'cjs', 'javascript', 'ts', 'tsx', 'mts', 'cts', 'typescript']);
const PY_LANGS = new Set(['py', 'python', 'python3', 'py3']);

const familyOf = (lang) => (JS_LANGS.has(lang) ? 'js' : PY_LANGS.has(lang) ? 'py' : null);

// Words that precede a parenthesis without naming a function.
const KEYWORDS = {
  js: new Set(('if for while switch catch function return typeof await yield throw new delete void in of instanceof '
    + 'else do with case super import require constructor async static public private protected readonly export '
    + 'default extends this var let const class interface type enum namespace declare abstract override as '
    + 'satisfies keyof infer is asserts').split(' ')),
  py: new Set(('and or not in is if elif else for while return assert yield await lambda except with from class def '
    + 'raise del import pass global nonlocal try finally as break continue match case None True False').split(' ')),
};

// Names an illustrative snippet uses for "your code here" — the same policy the
// file and import checks follow for placeholder paths and packages.
const PLACEHOLDER_CALL_RE = /^(?:your|my|some|example|sample|placeholder|dummy)(?=[A-Z_\d]|$)/;
const PLACEHOLDER_CALLS = new Set(['doSomething', 'doSomethingElse', 'do_something', 'doStuff', 'do_stuff', 'foo', 'bar', 'baz', 'qux']);

const NAME_RE = /[\p{ID_Start}$_][\p{ID_Continue}$‌‍]*/gu;
const PART_RE = /[\p{ID_Continue}$]/u;
const DECLARED_BY_RE = /(?:^|[^\p{ID_Continue}$])(?:function\s*\*?|def|class)\s*$/u;
// What can only be followed by an expression, so `name(` there declares nothing.
const IN_EXPRESSION_RE = /(?:[?=(:&|+\-*\/!%^~]|=>|(?:^|[^\p{ID_Continue}$.])(?:return|await|yield|throw|new|typeof))\s*$/u;

/** A declaration's parameter list is short; scanning further would be quadratic in unclosed text. */
const MAX_ARGS = 2000;

/** The index of the `)` closing the `(` at `open`, or -1 when it is not within `MAX_ARGS`. */
function closingParen(code, open) {
  let depth = 0;
  const end = Math.min(code.length, open + MAX_ARGS);
  for (let i = open; i < end; i++) {
    const c = code[i];
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') {
      depth--;
      if (depth === 0) return c === ')' ? i : -1;
    }
  }
  return -1;
}

/** Where type arguments opening at `open` end (the index after `>`), or -1: `create<Map<K, V>>`. */
function afterTypeArguments(code, open) {
  let depth = 0;
  const end = Math.min(code.length, open + 400);
  for (let i = open; i < end; i++) {
    if (code[i] === '<') depth++;
    else if (code[i] === '>' && code[i - 1] !== '=') {
      depth--;
      if (depth === 0) return i + 1;
    }
  }
  return -1;
}

/** Whether the text between a call's parentheses has a `name: Type` at its top level. */
function hasTypedParameter(args) {
  let depth = 0;
  // Angle brackets are not counted: the `>` of `=>` would unbalance every callback.
  for (const c of args) {
    if (c === '(' || c === '[' || c === '{') depth++;
    else if (c === ')' || c === ']' || c === '}') depth--;
    else if (c === '?' && depth === 0) return false; // a ternary's colon
    else if (c === ':' && depth === 0) return true;
  }
  return false;
}

/**
 * What one occurrence of a name is: a plain `call`, or a `mention` (anything else).
 * @param {string} code masked code
 * @param {number} at    offset of the name
 * @param {string} name
 * @param {'js'|'py'} family
 * @returns {'call'|'mention'}
 */
function useOf(code, at, name, family) {
  let before = at - 1;
  while (before >= 0 && (code[before] === ' ' || code[before] === '\t' || code[before] === '\n')) before--;
  if (before >= 0) {
    // `obj.name`, `obj?.name`, `this.#name` — but `...name()` is a spread of a bare call.
    if (code[before] === '.' && code.slice(before - 2, before + 1) !== '...') return 'mention';
    if (code[before] === '#') return 'mention';
    if (DECLARED_BY_RE.test(code.slice(Math.max(0, at - 24), at))) return 'mention';
  }

  let open = at + name.length;
  if (family === 'js' && code[open] === '<') {
    const past = afterTypeArguments(code, open);
    if (past !== -1 && code[past] === '(') open = past;
  }
  if (code[open] !== '(') return 'mention'; // `if (x)`, prose in JSX: `Total (USD)`
  if (family === 'py') return 'call';

  const close = closingParen(code, open);
  if (close === -1) return 'call';
  const args = code.slice(open + 1, close);
  let after = close + 1;
  while (after < code.length && /\s/.test(code[after])) after++;
  const next = code[after] || '';
  // `render() {`, `save(x: string): void` — a method or signature being declared.
  const expression = IN_EXPRESSION_RE.test(code.slice(Math.max(0, at - 24), at));
  if (!expression && (next === '{' || next === ':' || hasTypedParameter(args))) return 'mention';
  // JSX text: `Delete item(s) now`.
  if ((args === 's' || args === 'es') && /[A-Za-z<]/.test(next)) return 'mention';
  return 'call';
}

/** The code of an answer, one entry per fenced block: `{ lang, content, line }`. */
function fencedBlocks(text) {
  const lines = text.split('\n');
  const fences = fenceLanguages(lines);
  const blocks = [];
  let current = null;
  for (let i = 0; i < lines.length; i++) {
    if (!fences[i]) { current = null; continue; }
    if (!current) { current = { lang: fences[i], lines: [], line: i + 1 }; blocks.push(current); }
    current.lines.push(lines[i]);
  }
  return blocks.map((b) => ({ lang: b.lang, content: b.lines.join('\n'), line: b.line }));
}

/**
 * The language of a snippet that arrives with no fence, or null when it does not
 * read as code. Most of its lines have to look like statements.
 *
 * @param {string} text
 * @returns {'js'|'py'|null}
 */
function rawLanguage(text) {
  if (/^\s*```/m.test(text)) return null;
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return null;
  const statement = /[;{}()\[\],:]$|^(?:const|let|var|import|export|from|def|class|function|return|if|for|while|await|async|try|else|elif|except|with|@)\b|^[\w$.]+\s*(?:=|\()|^(?:\/\/|#|\/\*|\*)/;
  const looksCode = lines.filter((l) => statement.test(l) && !/[.!?]$/.test(l)).length;
  if (looksCode < Math.ceil(lines.length * 0.7)) return null;
  const python = lines.some((l) => /^(?:def |elif |except\b|from [\w.]+ import |(?:if|for|while|class|with)\b.*:$)/.test(l));
  const braces = lines.some((l) => /[;{}]$/.test(l));
  return python && !braces ? 'py' : 'js';
}

/**
 * The bare calls an answer's code makes to names it does not otherwise use.
 *
 * @param {string} text the answer
 * @param {object} [opts]
 * @param {'js'|'py'|null} [opts.rawCode] read the whole text as code of this language
 * @returns {{ calls: { name: string, line: number, family: 'js'|'py' }[], wildcard: boolean }}
 *   `wildcard` is true when a Python `from x import *` made Python names unknowable
 */
function extractCodeCalls(text, opts = {}) {
  const blocks = opts.rawCode ? [{ lang: opts.rawCode === 'py' ? 'python' : 'js', content: text, line: 1 }] : fencedBlocks(text);
  const uses = new Map(); // name → { line, family, mentioned }
  let wildcard = false;

  for (const block of blocks) {
    const family = familyOf(block.lang);
    const code = family === 'js' ? maskCode(block.content, { js: true }) : family === 'py' ? maskPy(block.content) : block.content;
    if (family === 'py' && /^[ \t]*from[ \t]+[.\w]+[ \t]+import[ \t]+\*/m.test(code)) wildcard = true;
    let line = block.line;
    let counted = 0;
    NAME_RE.lastIndex = 0;
    let m;
    while ((m = NAME_RE.exec(code)) !== null) {
      const name = m[0];
      const at = m.index;
      if (at > 0 && PART_RE.test(code[at - 1])) continue; // the tail of `0x1F`
      for (; counted < at; counted++) if (code.charCodeAt(counted) === 10) line++;
      let use;
      // A block in a language not read here can still declare a name; its calls prove nothing.
      if (!family) {
        if (code[at + name.length] === '(' && !DECLARED_BY_RE.test(code.slice(Math.max(0, at - 24), at))) continue;
        use = 'mention';
      } else {
        use = useOf(code, at, name, family);
      }
      let entry = uses.get(name);
      if (!entry) { entry = { line: 0, family: null, mentioned: false }; uses.set(name, entry); }
      if (use === 'mention') entry.mentioned = true;
      else if (!entry.family) { entry.line = line; entry.family = family; }
    }
  }

  const calls = [];
  for (const [name, e] of uses) {
    if (e.mentioned || !e.family) continue;
    if (e.family === 'py' && wildcard) continue;
    if (name.length < 3 || KEYWORDS[e.family].has(name)) continue;
    if (PLACEHOLDER_CALL_RE.test(name) || PLACEHOLDER_CALLS.has(name)) continue;
    calls.push({ name, line: e.line, family: e.family });
  }
  calls.sort((a, b) => a.line - b.line);
  return { calls, wildcard };
}

module.exports = { extractCodeCalls, rawLanguage, fencedBlocks };
