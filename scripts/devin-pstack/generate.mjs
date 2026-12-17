import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const templates = dirname(fileURLToPath(import.meta.url));
const root = resolve(templates, "../..");
const source = join(root, "pstack");
const read = (path) => readFileSync(path, "utf8");
const git = (...args) => execFileSync("git", args, { cwd: source, encoding: "utf8" }).trim();
const files = git("ls-files", "-z").split("\0").filter(Boolean);
const names = files
  .filter(path => /^skills\/[^/]+\/SKILL\.md$/.test(path))
  .map(path => path.split("/")[1]);
const manual = new Set(["sharpen", "in-your-own-words", "reframe", "poteto-help"]);
const descriptions = {
  "poteto-mode": "pstackを使う依頼で適切な手順、原則、個別スキルを選んで実行する。",
  "setup-pstack": "Devin で使う pstack の設定と役割ごとのモードを確認する。",
  "make-bot-ui": "Devin Bot や Automation の Webhook を呼ぶ操作画面を作る。",
  "arena": "独立した複数の子 Devin セッションで候補を作り、比較、統合、検証する。",
  "interrogate": "複数の子 Devin セッションで設計や変更を独立に検証し、再現した指摘を返す。",
  "architect": "実装前に型、関数、モジュールの設計を二案比較し、状態の所有者を決める。",
  "sharpen": "依頼の範囲を保ち、成否を検証できる依頼文に書き直す。",
  "poteto-help": "Devin 版 pstack の使い方と個別スキルを案内する。",
};
const adapter = "最初に [Devin 用対応表](../../adapter.md) を読み、以下の手順の Cursor 固有操作を置き換える。";
const roleGuide = "子セッションとモデルは [Devin 用対応表](../../adapter.md) に従う。";

function replaceRequired(text, pattern, replacement) {
  if (!pattern.test(text)) throw new Error("Review upstream change: " + pattern);
  return text.replace(pattern, replacement);
}

function adapt(name, body) {
  switch (name) {
    case "setup-pstack":
    case "make-bot-ui":
      return read(join(templates, name + ".md"));
    case "poteto-mode":
      body = replaceRequired(body, /^Bundled skills.*$/m, "同梱スキルは ../ps-<name>/SKILL.md で解決する。");
      body = replaceRequired(body, /^- Starting any agent.*$/m, "- " + roleGuide);
      body = replaceRequired(body, /^## Autonomy[\s\S]*?(?=^\*\*No is an acceptable answer)/m,
        "## Autonomy\n\n依頼範囲で可逆的な作業を進め、外部操作は Devin の権限に従う。\n\n");
      return replaceRequired(body, /^## Subagents[\s\S]*?(?=^You own every subagent)/m,
        "## Subagents\n\n" + roleGuide + "\n\n");
    case "arena":
      body = replaceRequired(body, /^3\. Pick the runners.*$/m,
        "3. " + roleGuide + " 同じ課題を独立した2件以上の子セッションに渡す。");
      body = replaceRequired(body, /^Spawn all N subagents.*$/m,
        "各候補に共通の課題と入力、独立した出力先、選択理由と棄却案の報告を指定し、並行に開始する。");
      body = replaceRequired(body, /^If a candidate produces.*$/m, "脱落を記録し、有効候補が2件未満なら比較未完了とする。");
      return replaceRequired(body, /^After all Phase B candidates.*$/m,
        "候補を匿名化して別の読み取り専用の子セッションに渡し、各評価軸の採点と推奨案を得る。親も独立に採点する。");
    case "interrogate":
      return replaceRequired(body, /Read the `interrogate reviewers`.*?`generalPurpose`\./,
        "全審査役に同一の差分と入力を渡し、独立した複数の子セッションで検証する。");
    case "swarm":
      body = replaceRequired(body, /^3\. Pick the worker model.*$/m, "3. " + roleGuide);
      return replaceRequired(body, /^Spawn all N workers[\s\S]*?(?=^Every brief)/m,
        "独立した子セッションを並行に開始し、対象のブランチとコミットを各担当に伝える。\n\n");
    case "how":
      return replaceRequired(body, /Task subagent with .*?`readonly: true`/, "read-only Devin child session");
    case "no-comments":
      return replaceRequired(body, /`Task` with `subagent_type: "comment-sicko"`/,
        "a separate Devin child session using roles/comment-sicko.md");
    case "recall":
      return replaceRequired(body, /^Transcripts live at .*$/m,
        "対象ユーザーとレポに限定し、analyzing-sessions で Devin の履歴とイベントを確認する。");
    case "automate-me":
      return replaceRequired(body, /^Locate the active workspace's transcripts.*$/m,
        "Use analyzing-sessions for the requesting user's in-scope sessions only.");
    case "show-me-your-work":
      return replaceRequired(body, /Read this run's transcript .*?private chats\./,
        "Read only the current Devin session's events.");
    case "poteto-help":
      body = replaceRequired(body, /^Check the state[\s\S]*?(?=^## Pick a skill)/m,
        "## Devin 版の入口\n\n設定は @skills:ps-setup-pstack、一連の作業は @skills:ps-poteto-mode、単独実行は @skills:ps-<name> を案内する。\n\n");
      return body.replace(/^A message that asks.*$/m, "実作業の依頼は ps-poteto-mode に渡す。")
        .replace("Grok Bot", "Devin Bot");
    default:
      return body;
  }
}

function translate(text) {
  const prefix = (match, name) => names.includes(name) ? match.replace(name, "ps-" + name) : match;
  return text
    .replace(/\.\.\/([\w-]+)\//g, prefix)
    .replace(/\*\*([\w-]+)\*\*(?= principle\b)/g, (_, name) => {
      const fullName = name.startsWith("principle-") ? name : "principle-" + name;
      if (!names.includes(fullName)) throw new Error("Missing principle: " + fullName);
      return "**ps-" + fullName + "**";
    })
    .replace(/\*\*([\w-]+)\*\*/g, prefix)
    .replaceAll("**principle-<title>**", "**ps-principle-<title>**")
    .replaceAll(".cursor/skills/", ".devin/skills/")
    .replace(/`([\w-]+)`/g, prefix)
    .replace(/`\/([\w-]+)`/g, (command, name) => names.includes(name) ? "`@skills:ps-" + name + "`" : command);
}

function translateGuide(text) {
  return text.replace(/(\]\((?:\.\.?\/)+)skills\/([\w-]+)\//g, "$1skills/ps-$2/")
    .replace(/(\]\((?:\.\.?\/)+)agents\//g, "$1roles/")
    .replace(/(\]\((?:\.\.?\/)+)automations\//g, "$1reference/automations/");
}

function translatePlaybook(text) {
  return translate(text)
    .replace(/ \(default `claude-[\w-]+`\)/g, "")
    .replace(/runs on `claude-[\w-]+`/g, "uses the configured Devin mode")
    .replace(/A local transcript under .*?a cloud-agent URL/, "Use scoped Devin session events, a session URL")
    .replace(/Read each candidate's local transcript .*?unrelated projects\./,
      "Read only the assigned child sessions' events. Report any unavailable evidence.")
    .replace("on different models per", "in independent Devin child sessions per")
    .replace("from a vendor other than yours", "in a separate child session, preferring another vendor when available");
}

function renderSkill(name, raw) {
  const [, header, body] = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]+)$/) ?? [];
  if (!header || !header.split("\n").includes("name: " + name) || !/^[a-z0-9-]{1,61}$/.test(name)) {
    throw new Error("Invalid skill: " + name);
  }
  const description = descriptions[name] ?? header.match(/^description: (.+)$/m)?.[1];
  if (!description || description === ">-") throw new Error("Missing description: " + name);
  const trigger = manual.has(name) ? 'triggers: ["user"]\n' : "";
  return "---\nname: ps-" + name + "\ndescription: " + description + "\n" + trigger +
    "---\n\n" + adapter + "\n\n" + translate(adapt(name, body)).trim() + "\n";
}

export function generate(destination) {
  const manifest = JSON.parse(read(join(source, "plugin.json")));
  const revision = git("rev-parse", "HEAD:pstack");
  if (git("status", "--porcelain", "--untracked-files=no", "--", ".")) {
    throw new Error("Generate from a clean pstack source revision");
  }
  const plugin = {
    name: "pstack-devin",
    version: manifest.version,
    description: "Devin 版 pstack。個別スキル、Poteto mode、複数子セッションによる比較。",
    license: manifest.license,
  };
  // A fresh output directory prevents stale skills and accidental source overwrites.
  mkdirSync(destination);
  writeFileSync(join(destination, "plugin.json"), JSON.stringify(plugin, null, 2) + "\n");
  writeFileSync(join(destination, "source.json"), JSON.stringify({ tree: revision, skills: names }, null, 2) + "\n");
  mkdirSync(join(destination, "rules"));
  copyFileSync(join(templates, "usage.md"), join(destination, "rules/pstack-usage.md"));
  copyFileSync(join(templates, "adapter.md"), join(destination, "adapter.md"));
  for (const file of files) {
    if (!/^(skills\/|agents\/|docs\/|README\.md$|LICENSE$|automations\/benny\/)/.test(file)) continue;
    if (file.startsWith("skills/statechart/scripts/test/")) continue;
    const [, name] = file.match(/^skills\/([^/]+)\//) ?? [];
    const relative = file.replace(/^skills\//, "skills/ps-").replace(/^agents\//, "roles/")
      .replace(/^automations\//, "reference/automations/")
      .replace(/^(reference\/.*)SKILL\.md$/, "$1instructions.md");
    const target = join(destination, relative);
    const input = join(source, file);
    mkdirSync(dirname(target), { recursive: true });
    if (name && file === "skills/" + name + "/SKILL.md") {
      writeFileSync(target, renderSkill(name, read(input)));
    } else if (file === "agents/poteto-agent.md") {
      writeFileSync(target, read(join(templates, "poteto-agent.md")));
    } else if (file === "skills/poteto-mode/worker.md") {
      const worker = replaceRequired(read(input), /^- If you start an agent.*$/m,
        "- Return your result to the parent. The parent owns all further delegation.");
      writeFileSync(target, worker.replace("Open every PR ready for review, never as a draft.",
        "The parent owns PR creation and integration."));
    } else if (file.startsWith("automations/") && file.endsWith(".md")) {
      writeFileSync(target, read(input).replaceAll("SKILL.md", "instructions.md"));
    } else if (file.startsWith("skills/poteto-mode/playbooks/")) {
      writeFileSync(target, translatePlaybook(read(input)));
    } else if (file === "README.md" || (file.startsWith("docs/") && file.endsWith(".md"))) {
      writeFileSync(target, translateGuide(read(input)));
    } else if (name && file.endsWith(".md")) {
      writeFileSync(target, translate(read(input)));
    } else {
      copyFileSync(input, target);
    }
  }
  return names;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.length !== 3) throw new Error("Usage: node scripts/devin-pstack/generate.mjs <new-directory>");
  const built = generate(resolve(process.argv[2]));
  console.log("Generated " + built.length + " skills in " + process.argv[2]);
}
