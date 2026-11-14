#!/usr/bin/env node
// build-dist.mjs — copy exactly what ship.list names into dist/. Nothing else.
//
//   node build-dist.mjs            build ./dist from the folder this script lives in
//
// Fails loudly (non-zero exit, nothing half-built left claiming success) when:
//   - an entry has no "# why"
//   - an exact file is missing, or a glob matches nothing (unless the entry is ?in-flight)
//   - anything matched is a symlink, or isn't a regular file
//   - anything matched resolves (realpath) outside the repo, e.g. through a symlinked parent
//   - an entry tries to leave the repo (.., absolute path)
// No defaults, no fallbacks. Tollgate, 2026-11-13.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const LIST = path.join(ROOT, "ship.list");
const DIST = path.join(ROOT, "dist");

const errors = [];
const inFlightMissing = [];
const shipped = new Map(); // rel path -> entry

function fail(msg) { errors.push(msg); }

function lstatOrNull(abs) {
  try { return fs.lstatSync(abs); } catch (e) { if (e.code === "ENOENT") return null; throw e; }
}

function addFile(rel, entry) {
  const abs = path.join(ROOT, rel);
  const st = lstatOrNull(abs);
  if (!st) return false;
  if (st.isSymbolicLink()) { fail(`${entry.line}: ${rel} is a symlink; refused`); return true; }
  if (!st.isFile()) { fail(`${entry.line}: ${rel} is not a regular file`); return true; }
  shipped.set(rel, entry);
  return true;
}

function walk(relDir, entry) {
  let count = 0;
  for (const d of fs.readdirSync(path.join(ROOT, relDir), { withFileTypes: true })) {
    if (d.name.startsWith(".")) continue; // dotfiles never ship (stated rule, ship.list header)
    const rel = path.posix.join(relDir, d.name);
    if (d.isSymbolicLink()) { fail(`${entry.line}: ${rel} is a symlink; refused`); continue; }
    if (d.isDirectory()) { count += walk(rel, entry); continue; }
    if (d.isFile()) { shipped.set(rel, entry); count++; continue; }
    fail(`${entry.line}: ${rel} is not a regular file`);
  }
  return count;
}

function globToRegex(base) {
  return new RegExp("^" + base.split("*").map(s => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*") + "$");
}

// --- parse ---------------------------------------------------------------------------
const entries = [];
fs.readFileSync(LIST, "utf8").split("\n").forEach((raw, i) => {
  const line = `ship.list:${i + 1}`;
  const t = raw.trim();
  if (!t || t.startsWith("#")) return;
  const hash = t.indexOf("#");
  if (hash === -1 || !t.slice(hash + 1).trim()) { fail(`${line}: entry has no "# why": ${t}`); return; }
  let pat = t.slice(0, hash).trim();
  const inFlight = pat.startsWith("?");
  if (inFlight) pat = pat.slice(1);
  if (!pat || pat.startsWith("/") || pat.split("/").some(s => s.startsWith("."))) { fail(`${line}: bad path (absolute, "..", or a dot-named part): ${pat}`); return; }
  entries.push({ line, pat, inFlight });
});

// --- resolve -------------------------------------------------------------------------
for (const e of entries) {
  let found;
  if (e.pat.endsWith("/")) {
    const dir = e.pat.slice(0, -1);
    const st = lstatOrNull(path.join(ROOT, dir));
    if (st && st.isSymbolicLink()) { fail(`${e.line}: ${dir} is a symlink; refused`); continue; }
    found = st && st.isDirectory() ? walk(dir, e) > 0 : false;
  } else if (e.pat.includes("*")) {
    const dir = path.posix.dirname(e.pat);
    const base = path.posix.basename(e.pat);
    if (dir.includes("*")) { fail(`${e.line}: "*" is allowed in the file name only: ${e.pat}`); continue; }
    const st = lstatOrNull(path.join(ROOT, dir));
    found = false;
    if (st && st.isDirectory() && !st.isSymbolicLink()) {
      const re = globToRegex(base);
      for (const name of fs.readdirSync(path.join(ROOT, dir))) {
        if (!name.startsWith(".") && re.test(name)) { addFile(path.posix.join(dir, name), e); found = true; }
      }
    }
  } else {
    found = addFile(e.pat, e);
  }
  if (!found) {
    if (e.inFlight) inFlightMissing.push(`${e.line}: ${e.pat}`);
    else fail(`${e.line}: listed but not found: ${e.pat}`);
  }
}

// --- containment: every matched file must really live inside the repo -----------------
// lstat above checks only the last path part; a symlinked PARENT (e.g. library/assets -> drive)
// would otherwise let an exact entry reach outside. realpath resolves every part.
const ROOT_REAL = fs.realpathSync(ROOT);
for (const [rel, entry] of shipped) {
  let real;
  try { real = fs.realpathSync(path.join(ROOT, rel)); }
  catch (e) { fail(`${entry.line}: ${rel} could not be resolved (${e.code})`); continue; }
  if (!real.startsWith(ROOT_REAL + path.sep)) {
    fail(`${entry.line}: ${rel} resolves outside the repo (${real}); refused`);
  }
}

if (errors.length) {
  console.error("build-dist: FAILED. dist/ was not touched.\n  " + errors.join("\n  "));
  process.exit(1);
}

// --- copy ----------------------------------------------------------------------------
fs.rmSync(DIST, { recursive: true, force: true });
for (const rel of [...shipped.keys()].sort()) {
  const out = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.copyFileSync(path.join(ROOT, rel), out);
}

console.log(`build-dist: ${shipped.size} files from ${entries.length} entries -> dist/`);
if (inFlightMissing.length) {
  console.log("build-dist: IN-FLIGHT entries NOT present (not shipped):\n  " + inFlightMissing.join("\n  "));
}
