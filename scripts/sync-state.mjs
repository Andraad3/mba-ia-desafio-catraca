#!/usr/bin/env node
// Reconstrói status e relatório de docs/state.json a partir do relatório mais recente de cada feature.
// Também resolve conflito de merge no arquivo: a fonte é a pasta evals/, não o texto em disputa.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";

process.chdir(new URL("..", import.meta.url).pathname);
const path = "docs/state.json";
const current = readFileSync(path, "utf8");
const source = current.includes("<<<<<<<")
  ? execFileSync("git", ["show", `HEAD:${path}`], { encoding: "utf8" })
  : current;
const state = JSON.parse(source);

const lines = Object.entries(state.features).map(([id, feature]) => {
  const dir = `${feature.dir}/evals`;
  const latest = existsSync(dir)
    ? readdirSync(dir)
        .filter((file) => file.endsWith(".md"))
        .sort()
        .at(-1)
    : undefined;
  const report = latest ? `${dir}/${latest}` : null;
  const approved = report && /^- \*\*Veredito:\*\* APROVADO$/m.test(readFileSync(report, "utf8"));
  const status = report ? (approved ? "done" : "rejected") : "pending";
  const fields = Object.entries({ ...feature, status, report }).map(
    ([k, v]) => `"${k}": ${JSON.stringify(v)}`,
  );
  return `    "${id}": { ${fields.join(", ")} }`;
});
writeFileSync(path, `{\n  "prd": "${state.prd}",\n  "features": {\n${lines.join(",\n")}\n  }\n}\n`);
