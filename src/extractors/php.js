'use strict';

const { lineAt, withAnchor } = require('./line-anchor');
const { capWithNotice, capMembersWithNotice } = require('../util/truncate');
const { readBalanced } = require('./scan');

// Ceilings sit above the default `maxSigsPerFile` so the configured budget
// governs output rather than a literal buried here, and omissions are disclosed
// — an undisclosed cap looks like a class that simply has eight methods (#576).
// Class bodies are scanned to this many characters. Real classes routinely
// run past the old 4KB scan window — truncating there silently hid every
// member after ~4000 chars AND anchored class end-lines short (#576). The
// ceiling only guards against pathological input (Java parity, #551).
const MAX_CLASS_BODY_CHARS = 200000;
const MEMBER_LIMIT = 120;
const PER_FILE_LIMIT = 200;

// Chars scanned past the params before giving up on a return type.
const RET_SCAN_CHARS = 400;

/**
 * Extract signatures from PHP source code.
 * Signatures carry `:start-end` line anchors (Surgical Context); the comment
 * strips below are newline-preserving so anchor lines match the original file.
 * @param {string} src - Raw file content
 * @returns {string[]} Array of signature strings
 */
function extract(src) {
  if (!src || typeof src !== 'string') return [];
  const sigs = [];

  // Both are length- and newline-preserving, so an offset found in one reads the same
  // place in the other: declarations and braces are found in `masked` (no strings, no
  // comments), signature text is read from `stripped` (strings kept).
  const { code: stripped, masked } = maskPhp(src);

  // Anchor range: scan past same-line trivia to a body `{` (range) else single line.
  const rangeFor = (declIdx, afterIdx) => {
    let k = afterIdx;
    while (k < masked.length && /[ \tA-Za-z0-9_:?\\]/.test(masked[k])) k++;
    if (masked[k] === '{' || (masked[k] === '\n' && masked[k + 1] === '{')) {
      const open = masked[k] === '{' ? k : k + 1;
      const end = open + 1 + extractBlock(masked, open + 1).length;
      return [lineAt(stripped, declIdx), lineAt(stripped, end)];
    }
    const line = lineAt(stripped, declIdx);
    return [line, line];
  };

  // Classes, interfaces, traits and enums. A modifier (`abstract`, `final`, `readonly`, in any order and any number)
  // may lead the declaration; a parent or an interface may be namespaced (`\Foo\Bar`), an interface may extend
  // several, a class implement several across lines, and an enum carry a backing type (`enum Suit: string`).
  // The previous pattern took `abstract` alone and `\w+` for a parent, so `final class X extends \Foo\Y` and every
  // `readonly` class or `enum` listed nothing, and a file made of them was not in the index at all.
  const typeRe = /^(?:(?:abstract|final|readonly)\s+)*(class|interface|trait|enum)\s+(\w+)(?:\s*:\s*\w+)?(?:\s+extends\s+[\w\\]+(?:\s*,\s*[\w\\]+)*)?(?:\s+implements\s+[\w\\,\s]+?)?\s*\{/gm;
  for (const m of masked.matchAll(typeRe)) {
    const kind = m[1];
    const bodyStart = m.index + m[0].length;
    const length = extractBlock(masked, bodyStart).length;
    sigs.push(withAnchor(`${kind} ${m[2]}`, lineAt(stripped, m.index), lineAt(stripped, bodyStart + length)));
    for (const meth of extractMembers(stripped.slice(bodyStart, bodyStart + length), masked.slice(bodyStart, bodyStart + length))) {
      // The disclosure marker carries no offsets; anchor it at the class body.
      sigs.push(withAnchor(`  ${meth.text}`, lineAt(stripped, bodyStart + (meth.declIdx || 0)), lineAt(stripped, bodyStart + (meth.endIdx || 0))));
    }
  }

  // Top-level functions
  // `(?:<\?php\s+)?` lets a declaration share its line with the opening tag —
  // `<?php function f($a) {…}` previously yielded NOTHING at all (#696).
  for (const m of masked.matchAll(/^(?:<\?php\s+|<\?=\s+)?function\s+&?\s*(\w+)\s*\(/gm)) {
    const pr = readParams(stripped, masked, m.index + m[0].length - 1);
    if (!pr) continue;
    const rm = /^\s*:\s*([^\n{]+)/.exec(pr.after);
    const ret = normalizeType(rm ? rm[1] : '');
    const retStr = ret ? ` → ${ret}` : '';
    const declIdx = m.index + (m[0].startsWith('<?') ? m[0].length - m[0].replace(/^<\?(?:php|=)\s+/, '').length : 0);
    const [s, e] = rangeFor(declIdx, pr.end);
    sigs.push(withAnchor(`function ${m[1]}(${normalizeParams(pr.params)})${retStr}`, s, e));
  }

  return capWithNotice(sigs, PER_FILE_LIMIT, 'signatures');
}

/**
 * PHP quoted strings span lines, it has heredocs, and a template mixes HTML with code,
 * so the shared C-style masker (which ends a string at the newline) cannot be used.
 * Without this, `function` written inside a string was listed as a method, and a brace
 * inside one moved a class's end line (#1100).
 *
 * @param {string} src
 * @returns {{ code: string, masked: string }} same length and newlines. `code` has
 *   comments and inline HTML blanked; `masked` has string contents blanked as well.
 */
function maskPhp(src) {
  const hidden = []; // comments and inline HTML: blanked in both
  const quoted = []; // string contents: blanked in `masked` only
  const both = (a, b) => { if (b > a) { hidden.push([a, b]); quoted.push([a, b]); } };
  // `<?php`, `<?=`, and the short tag `<?` (not `<?xml`, which a template prints as text). A file
  // opened with the short tag and then using `<?=` read as HTML up to the first tag it knew.
  const openTag = /<\?(?:php(?!\w)|=|(?!xml\b))/gi;
  const heredoc = /<<<[ \t]*(["']?)([A-Za-z_]\w*)\1\r?\n/y;
  // a file with an opening tag starts as HTML; a fragment without one is read as PHP
  let inPhp = !openTag.test(src);
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (!inPhp) {
      openTag.lastIndex = i;
      const tag = openTag.exec(src);
      both(i, tag ? tag.index : src.length);
      if (!tag) break;
      i = tag.index + tag[0].length;
      inPhp = true;
      continue;
    }
    if (c === '?' && src[i + 1] === '>') { inPhp = false; i += 2; continue; }
    if ((c === '/' && src[i + 1] === '/') || (c === '#' && src[i + 1] !== '[')) {
      let j = i;
      while (j < src.length && src[j] !== '\n' && !(src[j] === '?' && src[j + 1] === '>')) j++;
      both(i, j);
      i = j;
      continue;
    }
    if (c === '/' && src[i + 1] === '*') {
      const close = src.indexOf('*/', i + 2);
      const j = close < 0 ? src.length : close + 2;
      both(i, j);
      i = j;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) j += src[j] === '\\' ? 2 : 1;
      // an unmatched quote is left alone: blanking to the end would drop real code
      if (j >= src.length) { i++; continue; }
      quoted.push([i, j + 1]);
      i = j + 1;
      continue;
    }
    if (c === '<') {
      heredoc.lastIndex = i;
      const start = heredoc.exec(src);
      if (start) {
        const close = new RegExp(`^[ \\t]*${start[2]}(?!\\w)`, 'gm');
        close.lastIndex = heredoc.lastIndex;
        const end = close.exec(src);
        if (end) { quoted.push([heredoc.lastIndex, end.index]); i = end.index + end[0].length; continue; }
      }
    }
    i++;
  }
  return { code: blankRanges(src, hidden), masked: blankRanges(src, quoted) };
}

/** `src` with every `[start, end)` range turned to spaces, newlines kept. Ranges are in order. */
function blankRanges(src, ranges) {
  let out = '';
  let at = 0;
  for (const [a, b] of ranges) {
    out += src.slice(at, a) + src.slice(a, b).replace(/[^\n]/g, ' ');
    at = b;
  }
  return out + src.slice(at);
}

/**
 * Resolve a declaration's parameter list with a BALANCED read (#695).
 *
 * `\(([^)]*)\)` stopped at the first `)`, so `function f($a = g(1, 2), $b)`
 * truncated to `function f($a = g(1, 2)` and a `)` inside a string default cut
 * the scan mid-literal.
 */
function readParams(stripped, masked, openIdx) {
  const close = readBalanced(masked, openIdx);
  if (close < 0) return null;
  let i = close + 1;
  const stop = Math.min(masked.length, i + RET_SCAN_CHARS);
  while (i < stop) {
    const ch = masked[i];
    if (ch === '{' || ch === ';' || ch === '\n') break;
    i++;
  }
  return { params: stripped.slice(openIdx + 1, close), after: stripped.slice(close + 1, i), end: i, close };
}

function extractBlock(src, startIndex) {
  let depth = 1, i = startIndex;
  const end = Math.min(src.length, startIndex + MAX_CLASS_BODY_CHARS);
  while (i < end && depth > 0) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') depth--;
    i++;
  }
  return src.slice(startIndex, i - 1);
}

function extractMembers(block, maskedBlock) {
  const members = [];
  // Modifiers come in any order, and a method with none is public (#1100).
  const methodRe = /^[ \t]*((?:(?:public|protected|private|static|final|abstract)\s+)*)function\s+&?\s*(\w+)\s*\(/gm;
  let depth = 0;
  let seen = 0;
  for (const m of maskedBlock.matchAll(methodRe)) {
    for (; seen < m.index; seen++) {
      if (maskedBlock[seen] === '{') depth++;
      else if (maskedBlock[seen] === '}') depth--;
    }
    const modifiers = m[1].split(/\s+/).filter(Boolean);
    const name = m[2];
    if (modifiers.includes('private') || name.startsWith('_')) continue;
    // Deeper than the class body, only a method that says its visibility counts: that is
    // an anonymous class's method, while a bare `function` there is a nested function.
    if (depth !== 0 && !modifiers.some((w) => w === 'public' || w === 'protected')) continue;
    const pr = readParams(block, maskedBlock, m.index + m[0].length - 1);
    if (!pr) continue;
    const isStatic = modifiers.includes('static') ? 'static ' : '';
    const rm = /^\s*:\s*([^\n{]+)/.exec(pr.after);
    const ret = normalizeType(rm ? rm[1] : '');
    const retStr = ret ? ` → ${ret}` : '';
    members.push({
      text: `${isStatic}function ${name}(${normalizeParams(pr.params)})${retStr}`,
      declIdx: m.index + (m[0].length - m[0].trimStart().length),
      endIdx: pr.close + 1,
    });
  }
  return capMembersWithNotice(members, MEMBER_LIMIT);
}

function normalizeParams(params) {
  if (!params) return '';
  return params.trim().replace(/\s+/g, ' ');
}

function normalizeType(type) {
  if (!type) return '';
  return type.trim().replace(/[;\s]+$/g, '').replace(/\s+/g, ' ').slice(0, 25);
}

module.exports = { extract };
