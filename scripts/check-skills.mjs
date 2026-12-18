#!/usr/bin/env node
// Checks every skill under plugins/*/skills: frontmatter, unique names and trigger
// phrases, that the files a skill refers to exist, and that the onboarding skill names
// every other skill. Run from the repository root:
//   node scripts/check-skills.mjs
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const SKILL_SUBDIRS = ["references", "scripts", "templates", "examples", "troubleshooting"];
const MAX_SKILL_LINES = 500;

// Reads the top-level keys of a SKILL.md frontmatter block. Handles quoted, plain and
// folded (`>`) values, which is all the skills use.
export function parseFrontmatter(text) {
  const match = /^---\n([\s\S]*?)\n---\n/.exec(text);
  if (!match) return null;
  const fields = {};
  let key = null;
  for (const line of match[1].split("\n")) {
    const top = /^([A-Za-z][\w-]*):\s*(.*)$/.exec(line);
    if (top) {
      key = top[1];
      const value = top[2].trim();
      fields[key] = /^[>|][+-]?$/.test(value) ? "" : unquote(value);
    } else if (key !== null && /^\s+\S/.test(line)) {
      fields[key] = `${fields[key]} ${line.trim()}`.trim();
    }
  }
  return fields;
}

function unquote(value) {
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) {
    return value.slice(1, -1).replace(/\\(["\\])/g, "$1");
  }
  return value;
}

// The trigger phrases are the comma-separated list that ends the description.
export function parseTriggers(description) {
  const index = description.lastIndexOf("Triggers:");
  if (index === -1) return [];
  return description
    .slice(index + "Triggers:".length)
    .split(",")
    .map((phrase) => phrase.trim().replace(/\.$/, "").toLowerCase())
    .filter((phrase) => phrase !== "");
}

// Paths such as `references/athena.md` or `scripts/setup.py` named in a Markdown file.
// A path can start with `./` or `../`, which is then resolved from the file that names it.
// Placeholders (`<warehouse>`, `{{ name }}`, `*`) are not paths, so they are skipped.
export function referencedPaths(markdown) {
  const pattern = new RegExp(`(?<![\\w./-])(?:\\.\\.?/)*(?:${SKILL_SUBDIRS.join("|")})/[\\w./-]*\\w`, "g");
  const withoutPlaceholders = markdown.replace(
    new RegExp(`(?:${SKILL_SUBDIRS.join("|")})/[\\w./-]*[<{*][^\\s\`)]*`, "g"),
    "",
  );
  return [...new Set(withoutPlaceholders.match(pattern) ?? [])];
}

function markdownFiles(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return markdownFiles(path);
    return entry.name.endsWith(".md") ? [path] : [];
  });
}

export function checkSkill(skillDir) {
  const name = skillDir.split("/").pop();
  const skillFile = join(skillDir, "SKILL.md");
  if (!existsSync(skillFile)) return { name, triggers: [], errors: ["SKILL.md is missing"] };

  const text = readFileSync(skillFile, "utf8");
  const fields = parseFrontmatter(text);
  if (fields === null) return { name, triggers: [], errors: ["SKILL.md has no frontmatter"] };

  const errors = [];
  const description = fields.description ?? "";
  if (fields.name !== name) errors.push(`name is "${fields.name}", expected the folder name "${name}"`);
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name)) errors.push("name is not kebab-case");
  if (description === "") errors.push("description is missing");
  if (description.length > 1024) errors.push(`description has ${description.length} characters, the limit is 1024`);
  const triggers = parseTriggers(description);
  if (triggers.length === 0) errors.push('description does not end with a "Triggers:" list');
  const lines = text.split("\n").length;
  if (lines > MAX_SKILL_LINES) errors.push(`SKILL.md has ${lines} lines, the limit is ${MAX_SKILL_LINES}`);

  for (const file of markdownFiles(skillDir)) {
    for (const path of referencedPaths(readFileSync(file, "utf8"))) {
      const fromFile = join(file, "..", path);
      const found = path.startsWith(".") ? existsSync(fromFile) : existsSync(join(skillDir, path)) || existsSync(fromFile);
      if (!found) {
        errors.push(`${relative(skillDir, file)} refers to ${path}, which does not exist`);
      }
    }
  }
  return { name, triggers, errors };
}

export function checkAll(root) {
  const pluginsDir = join(root, "plugins");
  const skillDirs = readdirSync(pluginsDir)
    .map((plugin) => join(pluginsDir, plugin, "skills"))
    .filter((dir) => existsSync(dir))
    .flatMap((dir) => readdirSync(dir).map((skill) => join(dir, skill)))
    .filter((dir) => statSync(dir).isDirectory());

  const results = skillDirs.map(checkSkill);
  const errors = results.flatMap((result) => result.errors.map((error) => `${result.name}: ${error}`));

  const owners = {};
  for (const { name, triggers } of results) {
    for (const trigger of new Set(triggers)) (owners[trigger] ??= []).push(name);
  }
  for (const [trigger, names] of Object.entries(owners)) {
    if (names.length > 1) errors.push(`trigger "${trigger}" is used by ${names.join(" and ")}`);
  }

  const names = results.map((result) => result.name);
  const knownNames = new Set(names);
  for (const name of names.filter((value, index) => names.indexOf(value) !== index)) {
    errors.push(`skill name "${name}" is used more than once`);
  }
  const readme = readFileSync(join(root, "README.md"), "utf8");
  for (const name of knownNames) {
    if (!readme.includes(`skills/${name}/SKILL.md`)) errors.push(`${name}: not in the README skills table`);
  }
  const onboardingFile = knownNames.has("onboarding") ? join(skillDirs[names.indexOf("onboarding")], "SKILL.md") : null;
  if (onboardingFile !== null && existsSync(onboardingFile)) {
    const onboarding = readFileSync(onboardingFile, "utf8");
    for (const name of knownNames) {
      if (name !== "onboarding" && !onboarding.includes(`\`${name}\``)) {
        errors.push(`onboarding: does not name the ${name} skill`);
      }
    }
  }
  return { skills: results.length, errors };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { skills, errors } = checkAll(process.cwd());
  for (const error of errors) console.error(`::error::${error}`);
  console.log(`${skills} skills checked, ${errors.length} problem(s)`);
  process.exit(errors.length === 0 ? 0 : 1);
}
