#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { makeBadge } from "badge-maker";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT = join(ROOT, "assets", "badges");
const ICONS = join(ROOT, "scripts", "badge-icons");
const REPOSITORY = "xdfkenny/Alma-Calculator";

mkdirSync(OUTPUT, { recursive: true });

function logo(name) {
  const svg = readFileSync(join(ICONS, name), "utf8")
    .replace(/<title>[\s\S]*?<\/title>/g, "")
    .replace("<svg ", '<svg fill="#fff" ');
  return `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`;
}

function runTests() {
  let output = "";
  let passed = true;
  try {
    output = execFileSync(process.execPath, ["--test", "tests/model.test.js"], {
      cwd: ROOT,
      encoding: "utf8",
    });
  } catch (error) {
    passed = false;
    output = `${error.stdout || ""}\n${error.stderr || ""}`;
  }
  const count = (pattern) => Number((output.match(pattern) || [])[1] || 0);
  const pass = count(/^# pass (\d+)/m);
  const fail = count(/^# fail (\d+)/m);
  return { pass, fail, ok: passed && fail === 0 };
}

async function readStats() {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "alma-gradebook-badge-builder",
  };
  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  try {
    const response = await fetch(`https://api.github.com/repos/${REPOSITORY}`, { headers });
    if (!response.ok) throw new Error(`GitHub API responded ${response.status}`);
    const data = await response.json();
    return {
      stars: Number(data.stargazers_count) || 0,
      issues: Number(data.open_issues_count) || 0,
    };
  } catch (error) {
    console.warn(`GitHub stats unavailable: ${error.message}`);
    return { stars: 0, issues: 0 };
  }
}

function inlineLogo(svg, name) {
  const source = readFileSync(join(ICONS, name), "utf8")
    .replace(/<title>[\s\S]*?<\/title>/g, "")
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");
  const image = svg.match(/<image[^>]*\/>/);
  if (!image) return svg;
  const box = image[0].match(/x="([\d.]+)" y="([\d.]+)" width="([\d.]+)" height="([\d.]+)"/);
  if (!box) return svg;
  const [, x, y, width, height] = box;
  const scale = `${Number(width) / 24} ${Number(height) / 24}`;
  return svg.replace(
    image[0],
    `<g transform="translate(${x} ${y}) scale(${scale})" fill="#fff">${source}</g>`
  );
}

function writeBadge(file, format, iconName) {
  const svg = makeBadge({ style: "flat-square", ...format });
  writeFileSync(join(OUTPUT, file), inlineLogo(svg, iconName));
}

const manifest = JSON.parse(readFileSync(join(ROOT, "manifest.json"), "utf8"));
const tests = runTests();
const stats = await readStats();

writeBadge("badge-chrome.svg", {
  label: "chrome",
  message: "MV3",
  color: "4285F4",
  logoBase64: logo("chrome.svg"),
}, "chrome.svg");
writeBadge("badge-version.svg", {
  label: "version",
  message: manifest.version,
  color: "1E6F9F",
  logoBase64: logo("git.svg"),
}, "git.svg");
writeBadge("badge-tests.svg", {
  label: "tests",
  message: tests.ok ? `${tests.pass} passing` : `${tests.fail} failing`,
  color: tests.ok ? "14795A" : "C0392B",
  logoBase64: logo("actions.svg"),
}, "actions.svg");
writeBadge("badge-license.svg", {
  label: "license",
  message: "MIT",
  color: "40546A",
  logoBase64: logo("osi.svg"),
}, "osi.svg");
writeBadge("badge-privacy.svg", {
  label: "privacy",
  message: "local-first",
  color: "14795A",
  logoBase64: logo("shield.svg"),
}, "shield.svg");
writeBadge("badge-stars.svg", {
  label: "github stars",
  message: String(stats.stars),
  color: "1E6F9F",
  logoBase64: logo("github.svg"),
}, "github.svg");
writeBadge("badge-issues.svg", {
  label: "github issues",
  message: String(stats.issues),
  color: "B45309",
  logoBase64: logo("github.svg"),
}, "github.svg");

console.log(
  `Badges written: ${tests.pass} passing, version ${manifest.version}, ` +
    `${stats.stars} stars, ${stats.issues} open issues.`
);

if (!tests.ok) process.exitCode = 1;
