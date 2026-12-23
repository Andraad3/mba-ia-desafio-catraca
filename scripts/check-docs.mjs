#!/usr/bin/env node
// Confere PRD, contratos, relatórios e estado. Com --final, exige todas as features concluídas.
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";

process.chdir(new URL("..", import.meta.url).pathname);
const final = process.argv.includes("--final");
const errors = [];
const expect = (ok, message) => ok || errors.push(message);
const read = (path) => readFileSync(path, "utf8");
const matches = (text, pattern) => [...text.matchAll(pattern)].map((m) => m.slice(1));

const prd = read("docs/PRD.md");
const { features } = JSON.parse(read("docs/state.json"));
const criteria = matches(prd, /^- \*\*((?:AC|XF)-[\w-]+)\*\* (.*)$/gm);
const graph = matches(prd, /^\| (F\d\d) \| ((?:F\d\d(?:, )?)+|—) \|$/gm);

for (let n = 1; n <= 13; n++) {
  const rule = `R${String(n).padStart(2, "0")}`;
  expect(
    criteria.some(([, text]) => text.includes(rule)),
    `${rule} não é citada em nenhum critério do PRD`,
  );
}
for (const [consumer, list] of graph) {
  for (const provider of list.match(/F\d\d/g) ?? []) {
    expect(
      criteria.some(([id]) => id.startsWith(`XF-${consumer}-${provider}-`)),
      `dependência ${consumer} → ${provider} sem critério cross-feature`,
    );
  }
}

const covered = new Set();
for (const [id, feature] of Object.entries(features)) {
  expect(
    graph.some(([f]) => f === id),
    `${id} não está no grafo`,
  );
  const contractPath = `${feature.dir}/contract.md`;
  if (!existsSync(contractPath)) {
    expect(!final && feature.status === "pending", `${id} sem contrato`);
    continue;
  }
  for (const doc of ["spec.md", "plan.md"]) expect(existsSync(`${feature.dir}/${doc}`), `${id} sem ${doc}`);
  const items = matches(read(contractPath), /^\| (C\d\d) \| ([^|]+) \|/gm);
  const own = new Set(items.flatMap(([, ids]) => ids.split(",").map((s) => s.trim())));
  for (const criterion of own) {
    covered.add(criterion);
    expect(
      criteria.some(([c]) => c === criterion),
      `${id}: ${criterion} não existe no PRD`,
    );
  }
  for (const [criterion] of criteria) {
    if (criterion.startsWith(`AC-${id}-`))
      expect(own.has(criterion), `${criterion} fora do contrato de ${id}`);
  }

  const dir = `${feature.dir}/evals`;
  const reports = existsSync(dir)
    ? readdirSync(dir)
        .filter((f) => f.endsWith(".md"))
        .sort()
        .map((f) => `${dir}/${f}`)
    : [];
  for (const report of reports) {
    const commits = execFileSync("git", ["log", "--no-merges", "--format=%h", "--", report], {
      encoding: "utf8",
    });
    expect(commits.trim().split("\n").length === 1, `${report} foi alterado depois de commitado`);
  }
  if (feature.status === "done") {
    expect(feature.report === reports.at(-1), `${id}: o estado não aponta para o relatório mais recente`);
    const text = feature.report && existsSync(feature.report) ? read(feature.report) : "";
    expect(/^- \*\*Veredito:\*\* APROVADO$/m.test(text), `${id}: relatório mais recente não aprovado`);
    for (const [item] of items) {
      expect(
        new RegExp(`^### ${item} — APROVADO$`, "m").test(text),
        `${id}: ${item} não aprovado no relatório`,
      );
    }
  }
  if (final) expect(feature.status === "done", `${id} não está concluída`);
}
if (final) {
  for (const [id] of criteria) expect(covered.has(id), `${id} não está em nenhum contrato`);
}

for (const message of errors) console.error(`✗ ${message}`);
console.log(`${criteria.length} critérios, ${covered.size} em contratos, ${errors.length} problemas`);
process.exit(errors.length ? 1 : 0);
