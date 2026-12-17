import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { checkAll, checkSkill, parseFrontmatter, parseTriggers, referencedPaths } from "./check-skills.mjs";

function repo(files) {
  const root = mkdtempSync(join(tmpdir(), "check-skills-"));
  for (const [path, content] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), content);
  }
  return root;
}

function skill({ name, description }) {
  return `---\nname: ${name}\ndescription: "${description}"\n---\n\n# ${name}\n`;
}

const readme = "[a](plugins/p/skills/alpha/SKILL.md) [b](plugins/p/skills/beta/SKILL.md)\n";

test("parseFrontmatter reads quoted and folded values", () => {
  const quoted = parseFrontmatter('---\nname: alpha\ndescription: "Say \\"hi\\". Triggers: one, two."\n---\nbody\n');
  assert.deepEqual(quoted, { name: "alpha", description: 'Say "hi". Triggers: one, two.' });
  const folded = parseFrontmatter("---\nname: alpha\ndescription: >\n  First line\n  Triggers: one.\n---\nbody\n");
  assert.equal(folded.description, "First line Triggers: one.");
  assert.equal(parseFrontmatter("# no frontmatter\n"), null);
});

test("parseTriggers lowercases, trims and drops the final full stop", () => {
  assert.deepEqual(parseTriggers("Use it. Triggers: Failed Events, bad rows ,debug."), ["failed events", "bad rows", "debug"]);
  assert.deepEqual(parseTriggers("No list here."), []);
});

test("referencedPaths finds skill paths and skips placeholders, URLs and other folders", () => {
  const paths = referencedPaths(
    "Read `references/a.md` and scripts/run.py. Not `references/<warehouse>.md`, " +
      "not https://example.com/docs/references/x.md, not preferences/y.md, not templates/{{ name }}.md.",
  );
  assert.deepEqual(paths, ["references/a.md", "scripts/run.py"]);
});

test("referencedPaths keeps a relative prefix", () => {
  assert.deepEqual(referencedPaths("Run `../../scripts/run.py` and ./references/a.md."), [
    "../../scripts/run.py",
    "./references/a.md",
  ]);
});

test("a relative reference is resolved from the file that names it", () => {
  const files = {
    "README.md": readme,
    "plugins/p/skills/alpha/SKILL.md": skill({ name: "alpha", description: "A. Triggers: one, two." }),
    "plugins/p/skills/beta/SKILL.md": skill({ name: "beta", description: "B. Triggers: three." }),
    "plugins/p/skills/alpha/examples/demo/README.md": "Run `../../scripts/run.py`.\n",
  };
  const missing = checkAll(repo(files));
  assert.deepEqual(missing.errors, ["alpha: examples/demo/README.md refers to ../../scripts/run.py, which does not exist"]);
  const present = checkAll(repo({ ...files, "plugins/p/skills/alpha/scripts/run.py": "" }));
  assert.deepEqual(present.errors, []);
});

test("a valid pair of skills passes", () => {
  const root = repo({
    "README.md": readme,
    "plugins/p/skills/alpha/SKILL.md": skill({ name: "alpha", description: "A. Triggers: one, two." }) + "See `references/a.md`.\n",
    "plugins/p/skills/alpha/references/a.md": "See `references/a.md` again.\n",
    "plugins/p/skills/beta/SKILL.md": skill({ name: "beta", description: "B. Triggers: three." }),
  });
  assert.deepEqual(checkAll(root), { skills: 2, errors: [] });
});

test("a trigger phrase shared by two skills is reported", () => {
  const root = repo({
    "README.md": readme,
    "plugins/p/skills/alpha/SKILL.md": skill({ name: "alpha", description: "A. Triggers: one, Failed Events." }),
    "plugins/p/skills/beta/SKILL.md": skill({ name: "beta", description: "B. Triggers: failed events." }),
  });
  assert.deepEqual(checkAll(root).errors, ['trigger "failed events" is used by alpha and beta']);
});

test("a skill missing from the README is reported", () => {
  const root = repo({
    "README.md": "[a](plugins/p/skills/alpha/SKILL.md)\n",
    "plugins/p/skills/alpha/SKILL.md": skill({ name: "alpha", description: "A. Triggers: one." }),
    "plugins/p/skills/beta/SKILL.md": skill({ name: "beta", description: "B. Triggers: two." }),
  });
  assert.deepEqual(checkAll(root).errors, ["beta: not in the README skills table"]);
});

test("a skill the onboarding skill does not name is reported", () => {
  const files = {
    "README.md": `${readme}[o](plugins/p/skills/onboarding/SKILL.md)\n`,
    "plugins/p/skills/alpha/SKILL.md": skill({ name: "alpha", description: "A. Triggers: one." }),
    "plugins/p/skills/beta/SKILL.md": skill({ name: "beta", description: "B. Triggers: two." }),
  };
  const onboarding = skill({ name: "onboarding", description: "O. Triggers: start." });
  const missing = checkAll(repo({ ...files, "plugins/p/skills/onboarding/SKILL.md": `${onboarding}Use \`alpha\`, then beta.\n` }));
  assert.deepEqual(missing.errors, ["onboarding: does not name the beta skill"]);
  const named = checkAll(repo({ ...files, "plugins/p/skills/onboarding/SKILL.md": `${onboarding}Use \`alpha\` and \`beta\`.\n` }));
  assert.deepEqual(named.errors, []);
});

test("an onboarding folder without SKILL.md is reported, not thrown", () => {
  const root = repo({
    "README.md": `${readme}[o](plugins/p/skills/onboarding/SKILL.md)\n`,
    "plugins/p/skills/alpha/SKILL.md": skill({ name: "alpha", description: "A. Triggers: one." }),
    "plugins/p/skills/beta/SKILL.md": skill({ name: "beta", description: "B. Triggers: two." }),
    "plugins/p/skills/onboarding/references/a.md": "notes\n",
  });
  assert.deepEqual(checkAll(root).errors, ["onboarding: SKILL.md is missing"]);
});

test("checkSkill reports each frontmatter and path problem", () => {
  const root = repo({
    "skills/alpha/SKILL.md": skill({ name: "other", description: "No trigger list" }) + "Run scripts/missing.py.\n",
    "skills/Bad_Name/SKILL.md": skill({ name: "Bad_Name", description: `${"x".repeat(1100)} Triggers: one.` }),
    "skills/empty/notes.md": "nothing\n",
    "skills/long/SKILL.md": skill({ name: "long", description: "L. Triggers: one." }) + "line\n".repeat(500),
  });
  assert.deepEqual(checkSkill(join(root, "skills/alpha")).errors, [
    'name is "other", expected the folder name "alpha"',
    'description does not end with a "Triggers:" list',
    "SKILL.md refers to scripts/missing.py, which does not exist",
  ]);
  assert.deepEqual(checkSkill(join(root, "skills/Bad_Name")).errors, [
    "name is not kebab-case",
    "description has 1115 characters, the limit is 1024",
  ]);
  assert.deepEqual(checkSkill(join(root, "skills/empty")).errors, ["SKILL.md is missing"]);
  assert.deepEqual(checkSkill(join(root, "skills/long")).errors, ["SKILL.md has 507 lines, the limit is 500"]);
});
