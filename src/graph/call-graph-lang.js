'use strict';

const path = require('path');
const { graphKey } = require('./path-key');
const { maskCode } = require('../extractors/scan');

const JS_EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs']);

const PY_EXTS = new Set(['.py', '.pyw']);

const JAVA_EXTS = new Set(['.java']);

const GO_EXTS = new Set(['.go']);

const RS_EXTS = new Set(['.rs']);

const KT_EXTS = new Set(['.kt', '.kts']);

const SCALA_EXTS = new Set(['.scala', '.sc']);

// The languages the method-level call graph reads, by family, and their union
// (#979): narrower than the import graph (no Ruby, Elixir or R), so the two
// are reported separately.
const CALL_GRAPH_FAMILIES = [
  ['JavaScript/TypeScript', JS_EXTS],
  ['Python', PY_EXTS],
  ['Java', JAVA_EXTS],
  ['Go', GO_EXTS],
  ['Rust', RS_EXTS],
  ['Kotlin', KT_EXTS],
  ['Scala', SCALA_EXTS],
];

const CALL_GRAPH_EXTS = new Set(CALL_GRAPH_FAMILIES.flatMap(([, exts]) => [...exts]));

// Tokens that look like `name(` calls or definition headers but are language
// keywords, not user symbols — never treated as a call or a definition.
const NON_CALL = new Set([
  'if', 'for', 'while', 'switch', 'catch', 'return', 'function', 'typeof',
  'await', 'new', 'super', 'else', 'do', 'with', 'yield', 'void', 'delete',
  'in', 'of', 'case', 'throw', 'print', 'and', 'or', 'not', 'assert',
  'lambda', 'class', 'def', 'elif', 'except', 'finally', 'raise', 'import',
  'from', 'global', 'nonlocal', 'del', 'pass', 'async', 'require', 'constructor',
  'synchronized',
]);


function toRel(cwd, f) { return path.relative(cwd, f).replace(/\\/g, '/'); }

function symId(cwd, absFile, name) { return `${toRel(cwd, absFile)}#${name}`; }

// ── Length- and newline-preserving maskers ──────────────────────────────────
// Replace comment / string bodies with spaces so their braces, parens, and
// call-looking tokens never confuse structure detection. Offsets stay aligned.

function maskJs(src, opts) {
  return maskCode(src, opts);
}

// Rust: `//`, `/* */`, and `"..."` mask like JS, but a bare `'` is usually a
// lifetime (`'a`), not a string — masking to the "closing" quote would corrupt
// offsets. Only char literals (`'x'`, `'\n'`) are masked; lifetimes pass through.
function maskRust(src) {
  const out = src.split('');
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  let i = 0; const n = src.length;
  while (i < n) {
    const c = src[i], d = src[i + 1];
    if (c === '/' && d === '/') { let j = i + 2; while (j < n && src[j] !== '\n') j++; blank(i, j); i = j; continue; }
    if (c === '/' && d === '*') { let j = i + 2; while (j < n && !(src[j] === '*' && src[j + 1] === '/')) j++; j = Math.min(n, j + 2); blank(i, j); i = j; continue; }
    if (c === '"') {
      let j = i + 1;
      while (j < n) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === '"') break; j++; }
      j = Math.min(n, j + 1); blank(i, j); i = j; continue;
    }
    if (c === "'") {
      if (d === '\\' && src[i + 3] === "'") { blank(i, i + 4); i += 4; continue; } // '\n'
      if (d !== undefined && src[i + 2] === "'") { blank(i, i + 3); i += 3; continue; } // 'x'
      i++; continue; // lifetime `'a` — leave untouched
    }
    i++;
  }
  return out.join('');
}

function maskPy(src) {
  const out = src.split('');
  const blank = (a, b) => { for (let k = a; k < b; k++) if (out[k] !== '\n') out[k] = ' '; };
  let i = 0; const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '#') { let j = i + 1; while (j < n && src[j] !== '\n') j++; blank(i, j); i = j; continue; }
    if (c === '"' || c === "'") {
      if (src.substr(i, 3) === c + c + c) {
        let j = i + 3; while (j < n && src.substr(j, 3) !== c + c + c) j++; j = Math.min(n, j + 3); blank(i, j); i = j; continue;
      }
      let j = i + 1; while (j < n) { if (src[j] === '\\') { j += 2; continue; } if (src[j] === c || src[j] === '\n') break; j++; }
      j = Math.min(n, j + 1); blank(i, j); i = j; continue;
    }
    i++;
  }
  return out.join('');
}

// ── Balanced-delimiter matchers (operate on masked source) ───────────────────
function matchDelim(masked, openIdx, open, close) {
  let depth = 0;
  for (let i = openIdx; i < masked.length; i++) {
    if (masked[i] === open) depth++;
    else if (masked[i] === close) { depth--; if (depth === 0) return i; }
  }
  return masked.length - 1;
}

function lineAt(src, idx) {
  let line = 1;
  const end = Math.min(idx, src.length);
  for (let i = 0; i < end; i++) if (src.charCodeAt(i) === 10) line++;
  return line;
}

// ── Definition extraction ────────────────────────────────────────────────────
// Each def: { name, line, bodyStart, bodyEnd } with char offsets into `masked`.

function jsDefs(masked) {
  const defs = [];
  const seen = new Set();
  const push = (name, headerIdx, bodyStart, bodyEnd) => {
    const key = name + ':' + bodyStart;
    if (NON_CALL.has(name) || seen.has(key)) return;
    seen.add(key);
    defs.push({ name, line: lineAt(masked, headerIdx), bodyStart, bodyEnd });
  };

  // Locate the `{` body (or `=>` expression) that follows a param list `)`.
  const bodyAfterParams = (closeParen) => {
    let k = closeParen + 1;
    // skip a `=>`, return-type annotations, and whitespace up to `{` or a statement end
    while (k < masked.length && masked[k] !== '{' && masked[k] !== ';' && masked[k] !== '\n') k++;
    if (masked[k] === '{') { const end = matchDelim(masked, k, '{', '}'); return { bodyStart: k, bodyEnd: end }; }
    return null; // no braced body (interface/abstract/overload signature) — skip
  };

  // 1) function declarations:  (async) function name(...) { ... }
  const reFn = /\b(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/g;
  let m;
  while ((m = reFn.exec(masked)) !== null) {
    const paren = masked.indexOf('(', m.index + m[0].length - 1);
    const close = matchDelim(masked, paren, '(', ')');
    const body = bodyAfterParams(close);
    if (body) push(m[1], m.index, body.bodyStart, body.bodyEnd);
  }

  // 2) arrow / function expressions:  const name = (...) => { }  |  = function(...) { }
  const reArrow = /\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s+)?(?:function\b\s*\*?\s*[A-Za-z_$]*\s*)?\(/g;
  while ((m = reArrow.exec(masked)) !== null) {
    const paren = masked.indexOf('(', m.index + m[0].length - 1);
    const close = matchDelim(masked, paren, '(', ')');
    let k = close + 1;
    while (k < masked.length && /\s/.test(masked[k])) k++;
    if (masked[k] === '{') { push(m[1], m.index, k, matchDelim(masked, k, '{', '}')); continue; }
    if (masked[k] === '=' && masked[k + 1] === '>') {
      let j = k + 2; while (j < masked.length && /\s/.test(masked[j])) j++;
      if (masked[j] === '{') push(m[1], m.index, j, matchDelim(masked, j, '{', '}'));
      else { // single-expression arrow body → to end of statement
        let e = j; let d = 0;
        while (e < masked.length) { const ch = masked[e]; if (ch === '(' || ch === '[') d++; else if (ch === ')' || ch === ']') d--; else if ((ch === ';' || ch === '\n') && d <= 0) break; e++; }
        push(m[1], m.index, j, e);
      }
    }
  }

  // 3) class methods:  class X { name(...) { } }
  const reClass = /\bclass\s+[A-Za-z_$][\w$]*/g;
  while ((m = reClass.exec(masked)) !== null) {
    const brace = masked.indexOf('{', m.index);
    if (brace === -1) continue;
    const classEnd = matchDelim(masked, brace, '{', '}');
    const reMethod = /(?:^|\n)\s*(?:public\s+|private\s+|protected\s+|static\s+|readonly\s+|abstract\s+|async\s+|get\s+|set\s+|\*\s*)*([A-Za-z_$][\w$]*)\s*\(/g;
    reMethod.lastIndex = brace;
    let mm;
    while ((mm = reMethod.exec(masked)) !== null && mm.index < classEnd) {
      const paren = masked.indexOf('(', mm.index + mm[0].length - 1);
      const close = matchDelim(masked, paren, '(', ')');
      const body = bodyAfterParams(close);
      if (body && body.bodyEnd <= classEnd) push(mm[1], mm.index, body.bodyStart, body.bodyEnd);
    }
  }

  return defs;
}

function pyDefs(masked) {
  const defs = [];
  const lines = masked.split('\n');
  // precompute char offset of each line start
  const offsets = [0];
  for (let i = 0; i < lines.length; i++) offsets.push(offsets[i] + lines[i].length + 1);
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(/^([ \t]*)(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/);
    if (!m) continue;
    const indent = m[1].length;
    let j = i + 1;
    for (; j < lines.length; j++) {
      const ln = lines[j];
      if (!ln.trim()) continue;                       // blank
      const ind = ln.match(/^[ \t]*/)[0].length;
      if (ind <= indent) break;                        // dedent → block ends
    }
    defs.push({ name: m[2], line: i + 1, bodyStart: offsets[i], bodyEnd: offsets[j] || masked.length });
  }
  return defs;
}

// Go:  func name(...) { }   |   func (r Recv) name(...) (T, error) { }
// The return list may itself be parenthesized, so scan past it to the body `{`.
function goDefs(masked) {
  const defs = [];
  const re = /(?:^|\n)func\s+(?:\([^)\n]*\)\s*)?([A-Za-z_]\w*)\s*\(/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    const paren = masked.indexOf('(', m.index + m[0].length - 1);
    const close = matchDelim(masked, paren, '(', ')');
    let k = close + 1;
    let depth = 0;
    while (k < masked.length) {
      const ch = masked[k];
      if (ch === '(') depth++;
      else if (ch === ')') depth--;
      else if (ch === '{' && depth === 0) break;
      else if (ch === '\n' && depth === 0) { k = -1; break; } // no body on this header
      k++;
    }
    if (k === -1 || k >= masked.length) continue;
    defs.push({ name: m[1], line: lineAt(masked, m.index + 1), bodyStart: k, bodyEnd: matchDelim(masked, k, '{', '}') });
  }
  return defs;
}

// Java: methods + constructors with braced bodies. Statement-shaped matches
// (calls, control flow) are rejected because their `)` is followed by `;`,
// and keyword headers (`if`, `while`, …) fall to the NON_CALL guard.
// Words that can precede `name(` in a STATEMENT, so their presence means the
// line is not a method declaration.
const STMT_KEYWORDS = new Set([
  'return', 'throw', 'else', 'do', 'try', 'case', 'yield', 'assert', 'new',
  'if', 'while', 'for', 'switch', 'catch', 'synchronized', 'instanceof', 'await',
]);

// Types a Java class declares it implements or extends, with generic arguments
// stripped and any package qualifier dropped: `implements Foo<Bar, Baz>` yields
// ['Foo'], never 'Baz>'. Also records whether the class is a Spring bean and
// whether it is @Primary, which is what disambiguates several implementations.
function javaTypeDecl(masked) {
  const m = /(?:^|\n)[^\n]*?\bclass\s+([A-Za-z_$][\w$]*)([^{]*)\{/.exec(masked);
  if (!m) return null;
  const [, className, tail] = m;
  const supers = [];
  for (const kw of ['implements', 'extends']) {
    const k = new RegExp('\\b' + kw + '\\s+([^{]*?)(?=\\b(?:implements|extends)\\b|$)').exec(tail);
    if (!k) continue;
    let depth = 0;
    let cur = '';
    for (const ch of k[1]) {
      if (ch === '<') { depth++; continue; }
      if (ch === '>') { depth--; continue; }
      if (ch === ',' && depth === 0) { if (cur.trim()) supers.push(cur.trim()); cur = ''; continue; }
      if (depth === 0) cur += ch;
    }
    if (cur.trim()) supers.push(cur.trim());
  }
  const head = masked.slice(0, m.index + m[0].length);
  return {
    className,
    supers: supers.map((t) => t.split('.').pop().trim()).filter(Boolean),
    isBean: /@(Service|Component|Repository|Controller|RestController)\b/.test(head),
    isPrimary: /@Primary\b/.test(head),
  };
}

function javaDefs(masked) {
  const defs = [];
  const seen = new Set();
  const re = /(?:^|\n)[ \t]*((?:(?:public|private|protected|static|final|abstract|synchronized|native|default|strictfp)\s+)*)(?:<[^>\n]{0,80}>\s*)?(?:[\w$][\w$.<>\[\],?\s]*?\s+)?([A-Za-z_$][\w$]*)\s*\(/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    const name = m[2];
    if (NON_CALL.has(name)) continue;
    // `new Foo() { … }` anonymous classes are uses, not definitions.
    const before = masked.slice(Math.max(0, m.index), m.index + m[0].length - name.length - 1);
    if (/\bnew\s*$/.test(before)) continue;
    const paren = masked.indexOf('(', m.index + m[0].length - 1);
    const close = matchDelim(masked, paren, '(', ')');
    // skip `throws A, B` up to the body `{` (same line — multi-line headers are skipped)
    let k = close + 1;
    while (k < masked.length && masked[k] !== '{' && masked[k] !== ';' && masked[k] !== '\n' && masked[k] !== '=') k++;
    // A `;` here is an interface or abstract method DECLARATION. It owns no body,
    // so it emits no calls — but in Spring the declared interface is what callers
    // name, so without it as a node every controller→service edge has no target.
    // Recorded with an empty body range: can receive edges, never produces them.
    // `before` is everything between line start and the method name. A real
    // declaration has modifiers or a return type there (`void chargeCard(`);
    // a call statement has only whitespace (`identity(1);`) or a statement
    // keyword (`return helper(a);`) — neither may be read as a declaration,
    // or the call resolves to a phantom local def instead of the real target.
    const headWord = (before.match(/([A-Za-z_$][\w$]*)\s*$/) || [])[1];
    const isDecl = masked[k] === ';' && /\S/.test(before) && !STMT_KEYWORDS.has(headWord);
    if (masked[k] !== '{' && !isDecl) continue;
    const key = name + ':' + k;
    if (seen.has(key)) continue;
    seen.add(key);
    defs.push(isDecl
      ? { name, line: lineAt(masked, m.index + 1), bodyStart: k, bodyEnd: k }
      : { name, line: lineAt(masked, m.index + 1), bodyStart: k, bodyEnd: matchDelim(masked, k, '{', '}') });
  }
  return defs;
}

// Rust: fn name(...) { }  |  fn name<T>(...) -> T where … { }  — inside or
// outside impl/trait blocks. A `;` before the body brace (trait declaration)
// means no body: skipped.
function rustDefs(masked) {
  const defs = [];
  const re = /\bfn\s+([A-Za-z_]\w*)/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    let k = m.index + m[0].length;
    while (k < masked.length && /\s/.test(masked[k])) k++;
    if (masked[k] === '<') k = matchDelim(masked, k, '<', '>') + 1;
    while (k < masked.length && /\s/.test(masked[k])) k++;
    if (masked[k] !== '(') continue;
    const close = matchDelim(masked, k, '(', ')');
    // return type / where clause may span lines; stop at body `{` or decl `;`
    let b = close + 1;
    while (b < masked.length && masked[b] !== '{' && masked[b] !== ';') b++;
    if (masked[b] !== '{') continue;
    defs.push({ name: m[1], line: lineAt(masked, m.index), bodyStart: b, bodyEnd: matchDelim(masked, b, '{', '}') });
  }
  return defs;
}

// Pick the masker whose comment/string syntax matches the language.
// Java and Go share JS syntax (Go raw strings mask like template literals).
/**
 * Body range for a JVM-family member that may use either a brace body or an
 * expression body (`fun f() = expr` / `def f = expr`), which Java has not.
 * An expression body runs to the end of its line — enough to capture the calls
 * it makes, which is all the graph needs.
 * @returns {{bodyStart:number, bodyEnd:number}|null} null when neither form follows
 */
function jvmBodyRange(masked, from) {
  let k = from;
  while (k < masked.length && masked[k] !== '{' && masked[k] !== '=' && masked[k] !== '\n' && masked[k] !== ';') k++;
  if (masked[k] === '{') return { bodyStart: k, bodyEnd: matchDelim(masked, k, '{', '}') };
  if (masked[k] === '=') {
    // `= {` is still a brace body, just written with an assignment.
    let j = k + 1;
    while (j < masked.length && /\s/.test(masked[j])) j++;
    if (masked[j] === '{') return { bodyStart: j, bodyEnd: matchDelim(masked, j, '{', '}') };
    const eol = masked.indexOf('\n', k);
    return { bodyStart: k, bodyEnd: eol === -1 ? masked.length : eol };
  }
  return null; // abstract member or interface declaration
}

/**
 * Kotlin `fun` definitions, including extension functions (`fun Foo.bar()`,
 * recorded as `bar`) and expression bodies.
 */
function ktDefs(masked) {
  const defs = [];
  const seen = new Set();
  const re = /(?:^|\n)[ \t]*((?:(?:public|private|protected|internal|open|override|abstract|final|suspend|inline|operator|infix|tailrec|external|expect|actual|inner|companion)\s+)*)fun\s+(?:<[^>\n]{0,80}>\s*)?(?:[A-Za-z_][\w.<>]*\.)?([A-Za-z_][\w]*)\s*\(/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    const name = m[2];
    if (NON_CALL.has(name)) continue;
    const paren = masked.indexOf('(', m.index + m[0].length - 1);
    const close = matchDelim(masked, paren, '(', ')');
    if (close < 0) continue;
    const range = jvmBodyRange(masked, close + 1);
    const line = lineAt(masked, m.index + 1);
    const key = name + ':' + (range ? range.bodyStart : line);
    if (seen.has(key)) continue;
    seen.add(key);
    // An abstract/interface member owns no body: it can receive edges but
    // never produces them, the same treatment javaDefs gives declarations.
    defs.push(range ? { name, line, ...range } : { name, line, bodyStart: close, bodyEnd: close });
  }
  return defs;
}

/**
 * Scala `def` definitions. Handles parameterless members (`def foo: Int = 1`),
 * type parameters, and expression bodies.
 */
function scalaDefs(masked) {
  const defs = [];
  const seen = new Set();
  const re = /(?:^|\n)[ \t]*((?:(?:private|protected|override|implicit|final|lazy|sealed|abstract|inline)(?:\s*\[[^\]\n]{0,60}\])?\s+)*)def\s+([A-Za-z_][\w]*)\s*(?=[\[\(:=])/g;
  let m;
  while ((m = re.exec(masked)) !== null) {
    const name = m[2];
    if (NON_CALL.has(name)) continue;
    // Step past an optional type-parameter list, then an optional value list.
    let k = m.index + m[0].length;
    if (masked[k] === '[') { const e = matchDelim(masked, k, '[', ']'); if (e < 0) continue; k = e + 1; }
    while (masked[k] === '(') { const e = matchDelim(masked, k, '(', ')'); if (e < 0) break; k = e + 1; }
    const range = jvmBodyRange(masked, k);
    const line = lineAt(masked, m.index + 1);
    const key = name + ':' + (range ? range.bodyStart : line);
    if (seen.has(key)) continue;
    seen.add(key);
    defs.push(range ? { name, line, ...range } : { name, line, bodyStart: k, bodyEnd: k });
  }
  return defs;
}

function maskFor(filePath, src) {
  const ext = path.extname(filePath).toLowerCase();
  if (PY_EXTS.has(ext)) return maskPy(src);
  if (RS_EXTS.has(ext)) return maskRust(src);
  return maskJs(src, { js: JS_EXTS.has(ext) });
}

function extractDefs(filePath, src) {
  const ext = path.extname(filePath).toLowerCase();
  if (JS_EXTS.has(ext)) return jsDefs(maskJs(src, { js: true }));
  if (PY_EXTS.has(ext)) return pyDefs(maskPy(src));
  if (JAVA_EXTS.has(ext)) return javaDefs(maskJs(src));
  if (GO_EXTS.has(ext)) return goDefs(maskJs(src));
  if (RS_EXTS.has(ext)) return rustDefs(maskRust(src));
  if (KT_EXTS.has(ext)) return ktDefs(maskJs(src));
  if (SCALA_EXTS.has(ext)) return scalaDefs(maskJs(src));
  return null; // unsupported language
}

// `private UserService userService;` / `UserService svc = new UserService();`
// / `for (OmsOrderItem item : list)` → { userService: 'UserService', … }.
// Declarations only: a bare assignment carries no type and is not inferred.
const DECL_RE = /(?:^|[;{}(,\n])\s*(?:(?:public|private|protected|static|final|volatile|transient)\s+)*([A-Z][\w$]*)(?:\s*<[^>;=(){}]*>)?(?:\s*\[\s*\])?\s+([a-z_$][\w$]*)\s*(?=[;=:)])/g;

// Type names that are never a user class, so never a resolvable receiver type.
const JVM_KEYWORDS = new Set([
  'return', 'new', 'if', 'else', 'for', 'while', 'switch', 'case', 'throw', 'catch',
  'String', 'Integer', 'Long', 'Boolean', 'Double', 'Float', 'Object', 'List', 'Map',
  'Set', 'Collection', 'Optional', 'Override', 'Autowired', 'Resource', 'Deprecated',
]);

// ── Public API ───────────────────────────────────────────────────────────────

// Walk depth from each srcDir root (not from cwd). A Maven module reaches
// `src/main/java/<group>/<artifact>/service/impl` nine directories down, so the
// previous ceiling of 8 never saw the classes that own the method bodies.
const DEFAULT_WALK_DEPTH = 12;

module.exports = { CALL_GRAPH_EXTS, CALL_GRAPH_FAMILIES, DECL_RE, DEFAULT_WALK_DEPTH, GO_EXTS, JAVA_EXTS, JVM_KEYWORDS, NON_CALL, extractDefs, javaTypeDecl, maskFor, maskJs, maskPy, maskRust, symId, toRel };
