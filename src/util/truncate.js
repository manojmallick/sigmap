'use strict';

/**
 * Visible truncation for extractor caps (v8.11).
 *
 * Extractors cap per-file signatures and per-class members to protect the token
 * budget. Historically that truncation was SILENT — the tail of a large file
 * simply vanished with no trace, so "5 of 40 methods extracted" looked identical
 * to "fully extracted". These helpers keep the cap but append a visible marker
 * so the loss is always disclosed.
 *
 * Zero-dependency, bundle-safe.
 */

/**
 * The `limit` signature lines a file keeps when it has more: every declaration first,
 * then member lines in file order with the room left. A member line is one indented
 * under another; keeping the first N instead let the fields of early interfaces push
 * every later class and function out of the index (#1101). A truncation notice
 * (`  … +N more`) counts as a declaration, so the disclosure stays with its class.
 * The kept lines stay in file order, and a member is never kept without the room
 * having first gone to the declaration above it.
 *
 * @param {string[]} lines
 * @param {number} limit
 * @returns {string[]}
 */
function keepDeclarations(lines, limit) {
  if (!Array.isArray(lines) || lines.length <= limit) return lines;
  const member = lines.map((line) => /^\s/.test(line) && !/^\s*…/.test(line));
  const keep = new Array(lines.length).fill(false);
  let room = Math.max(0, limit);
  for (const wanted of [false, true]) {
    for (let i = 0; i < lines.length && room > 0; i++) {
      if (member[i] === wanted) { keep[i] = true; room--; }
    }
  }
  return lines.filter((_, i) => keep[i]);
}

/**
 * Cap a string array, appending a `… +N more <label>` marker when items drop. A list of
 * `signatures` keeps declarations ahead of members (`keepDeclarations`); other lists
 * keep their first `limit` items.
 * @param {string[]} items
 * @param {number} limit
 * @param {string} label e.g. 'signatures'
 * @returns {string[]}
 */
function capWithNotice(items, limit, label) {
  if (!Array.isArray(items) || items.length <= limit) return items;
  const dropped = items.length - limit;
  const kept = label === 'signatures' ? keepDeclarations(items, limit) : items.slice(0, limit);
  return kept.concat(`… +${dropped} more ${label}`);
}

/**
 * Cap an array of member objects ({ text, ... }), appending a marker member
 * when items drop so the class block discloses the omission.
 * @param {Array<{text:string}>} members
 * @param {number} limit
 * @param {string} [label='methods']
 * @returns {Array<{text:string}>}
 */
function capMembersWithNotice(members, limit, label = 'methods') {
  if (!Array.isArray(members) || members.length <= limit) return members;
  const dropped = members.length - limit;
  return members.slice(0, limit).concat({ text: `… +${dropped} more ${label}`, start: 0, end: 0 });
}

module.exports = { capWithNotice, capMembersWithNotice, keepDeclarations };
