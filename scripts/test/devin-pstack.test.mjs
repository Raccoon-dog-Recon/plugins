import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { after, test } from "node:test";
import { generate } from "../devin-pstack/generate.mjs";

const scratch = mkdtempSync(join(tmpdir(), "pstack-devin-"));
after(() => rmSync(scratch, { recursive: true, force: true }));
const plugin = join(scratch, "plugin");
const names = generate(plugin);
const read = path => readFileSync(join(plugin, path), "utf8");
const skill = name => read("skills/ps-" + name + "/SKILL.md");
const playbooks = "skills/ps-poteto-mode/playbooks/";

test("build the reviewed inventory, including direct-only skills and an account rule", () => {
  assert.equal(JSON.parse(read("plugin.json")).name, "pstack-devin");
  assert.equal(names.length, 60);
  assert.equal(names.filter(name => name.startsWith("principle-")).length, 24);
  assert.equal(readdirSync(join(plugin, playbooks)).length, 22);
  assert.deepEqual(readdirSync(join(plugin, "skills")).sort(), names.map(name => "ps-" + name).sort());
  assert.match(read("rules/pstack-usage.md"), /^---\ntrigger: always_on\n---/);
  const manual = [];
  for (const name of names) {
    const [header, body] = skill(name).slice(4).split("\n---\n");
    assert.ok(header.startsWith("name: ps-" + name + "\ndescription: "));
    assert.ok(!header.includes("disable-model-invocation"));
    assert.ok(body.includes("(../../adapter.md)"));
    if (header.includes('triggers: ["user"]')) manual.push(name);
  }
  assert.deepEqual(manual, ["in-your-own-words", "poteto-help", "reframe", "sharpen"]);
  assert.match(skill("sharpen"), /rewrite my prompt/);
  assert.throws(() => generate(plugin), { code: "EEXIST" });
});

test("route feature design and partial reviews to the same namespaced skills", () => {
  assert.match(skill("poteto-mode"), /ps-architect/);
  assert.match(read(playbooks + "feature.md"), /ps-architect/);
  assert.match(read(playbooks + "feature.md"), /ps-interrogate/);
  assert.match(skill("architect"), /ps-arena/);
  assert.match(skill("interrogate"), /Phase A steps 3 and 4 and Phase B of the \*\*ps-arena\*\*/);
  assert.match(skill("interrogate"), /Skip arena Phases C, D, and E/);
  assert.match(skill("arena"), /2件以上の子セッション/);
  assert.match(read("adapter.md"), /notify_on_response=true/);
  assert.match(read("adapter.md"), /2件未満なら比較未完了/);
  assert.match(skill("make-bot-ui"), /managing-automations/);
  assert.doesNotMatch(skill("make-bot-ui"), /api2\.cursor\.sh/);
  assert.match(read("roles/poteto-agent.md"), /ps-poteto-mode/);
  assert.doesNotMatch(read("roles/poteto-agent.md"), /\.cursor|skills\/poteto-mode/);
  assert.match(skill("arena"), /ps-principle-prove-it-works/);
  assert.match(skill("arena"), /ps-principle-separate-before-serializing-shared-state/);
  assert.ok(read("roles/comment-sicko.md"));
  assert.ok(statSync(join(plugin, "skills/ps-statechart/scripts/statechart")).mode & 0o111);
});

test("resolve local references and flag newly introduced Cursor runtime assumptions", () => {
  for (const file of readdirSync(plugin, { recursive: true })) {
    if (!file.endsWith(".md")) continue;
    const body = read(file);
    if (file.startsWith("skills/")) {
      assert.doesNotMatch(body, /claude-\w+-\d|subagent_type:|agent-transcripts\/|pstack-models\.mdc|ps-ps-/, file);
      for (const [, name] of body.matchAll(/\b(ps-[\w-]+)\b(?!-)/g)) {
        assert.ok(existsSync(join(plugin, "skills", name, "SKILL.md")), file + " -> " + name);
      }
    }
    for (const [, url] of body.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^[a-z]+:/i.test(url)) continue;
      const path = resolve(plugin, dirname(file), url.split("#")[0]);
      assert.ok(path.startsWith(plugin + "/") && existsSync(path), file + " -> " + url);
    }
  }
});
