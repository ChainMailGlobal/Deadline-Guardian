#!/usr/bin/env node
// capture-app-screens.mjs — capture the CURRENT web app's screens for the
// split-screen demo re-cut (demo/build-splitscreen.sh consumes them).
//
// Serves the project root over a throwaway local port, drives headless
// Chrome through the real pipeline states (the app runs on MockTransport
// in the browser by default — the honest offline demo mode, zero spend),
// and writes 944x1080 PNGs (one video half-frame each) to the output dir.
//
// States captured:
//   app-home.png          the app before any notice is chosen
//   app-letter.png        notice 01's text in the box — the letter has
//                         landed, not yet read (set by hand, no run)
//   app-card01-top.png    notice 01 action card, top (what it is, dates)
//   app-card01-deadline.png  notice 01 scrolled to the computed deadline
//   app-card01-panel.png  notice 01 scrolled to the specialist panel
//   app-card19-top.png    notice 19 action card, top
//   app-card19-panel.png  notice 19 scrolled to the panel correction
//                         (Numbers specialist fixes the QIO phone)
//   app-card19-core.png   notice 19 scrolled to the Core checks (the
//                         State check flags the number against the Core)
//   app-card01-words.png  notice 01 scrolled to "In plain words"
//   app-card01-sources.png notice 01 scrolled to the Sources section
//                         (code-attached citations, Dec 2 rebuild)
//   app-calm01.png        notice 01's caregiver calm card
//   app-usage.png         page top after a run — the meter line with
//                         the notice's Ember checks / tokens / cost
//   app-card01-steps.png  notice 01 scrolled to "Next three steps"
//   app-card17-top.png    notice 17 (denial letter) action card, top
//   app-card17-panel.png  notice 17 scrolled to the specialist panel
//                         (the corrections the panel actually made)
//
// Usage:
//   NODE_PATH=<dir-with-puppeteer-core> node demo/capture-app-screens.mjs [outDir]
// Env: CHROME_PATH — headless Chrome binary (default: puppeteer cache).

import http from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const ROOT = process.env.DG_ROOT ?? fileURLToPath(new URL("..", import.meta.url));
const OUT = process.argv[2] ?? fileURLToPath(new URL("./split-assets/", import.meta.url));
const PORT = 8371;
const CHROME =
  process.env.CHROME_PATH ??
  "/home/hatch/.cache/puppeteer/chrome/linux-158.0.8127.88/chrome-linux64/chrome";

const MIME = { ".html": "text/html", ".js": "text/javascript", ".json": "application/json", ".txt": "text/plain" };
const server = http.createServer(async (req, res) => {
  try {
    let path = normalize(join(ROOT, decodeURIComponent(new URL(req.url, "http://x").pathname)));
    if (!path.startsWith(ROOT)) throw new Error("outside root");
    if ((await stat(path)).isDirectory()) path = join(path, "index.html");
    const body = await readFile(path);
    res.writeHead(200, { "content-type": MIME[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404); res.end("not found");
  }
});
await new Promise((r) => server.listen(PORT, r));

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--force-color-profile=srgb"],
});
const page = await browser.newPage();
await page.setViewport({ width: 944, height: 1080 });
const base = `http://127.0.0.1:${PORT}/app/`;
const shot = (name) => page.screenshot({ path: join(OUT, name) });

async function scrollTextIntoView(needle, offset = 70) {
  await page.evaluate(
    (needle, offset) => {
      const els = [...document.querySelectorAll("#output p, #output h2, #output h3")];
      const el = els.find((e) => e.textContent.includes(needle));
      if (!el) throw new Error(`anchor not found: ${needle}`);
      const y = el.getBoundingClientRect().top + window.scrollY - offset;
      window.scrollTo(0, Math.max(0, y));
    },
    needle,
    offset
  );
  await new Promise((r) => setTimeout(r, 250));
}

async function runNotice(id) {
  await page.goto(`${base}?notice=${id}`, { waitUntil: "networkidle0" });
  await page.waitForFunction(
    () => document.querySelector("#meter")?.textContent.includes("This notice took"),
    { timeout: 15000 }
  );
  await new Promise((r) => setTimeout(r, 300));
}

// 1 — home, nothing chosen yet
await page.goto(base, { waitUntil: "networkidle0" });
await shot("app-home.png");

// 2 — the letter lands: notice 01's text in the box, not yet read
await page.evaluate(async () => {
  const text = await (await fetch("../test-notices/01-clean-nomnc.txt")).text();
  document.querySelector("#notice-text").value = text;
  document.querySelector("#notice-select").value = "01";
});
await shot("app-letter.png");

// 3–5, 9–10 — notice 01 through the pipeline
await runNotice("01");
await page.evaluate(() => window.scrollTo(0, 0));
await new Promise((r) => setTimeout(r, 250));
await shot("app-usage.png");
await page.evaluate(() => {
  const card = document.querySelector("#output .card");
  window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 12);
});
await new Promise((r) => setTimeout(r, 250));
await shot("app-card01-top.png");
await scrollTextIntoView("Appeal deadline:");
await shot("app-card01-deadline.png");
await scrollTextIntoView("Specialist panel:");
await shot("app-card01-panel.png");
await scrollTextIntoView("Next three steps, in order:");
await shot("app-card01-steps.png");
await scrollTextIntoView("In plain words:");
await shot("app-card01-words.png");
await scrollTextIntoView("Sources:", 60);
await shot("app-card01-sources.png");
await page.evaluate(() => {
  const calm = document.querySelector("#output .card.calm");
  window.scrollTo(0, calm.getBoundingClientRect().top + window.scrollY - 12);
});
await new Promise((r) => setTimeout(r, 250));
await shot("app-calm01.png");

// 6–8 — notice 19: the panel and the Core catch what the first read missed
await runNotice("19");
await page.evaluate(() => {
  const card = document.querySelector("#output .card");
  window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 12);
});
await new Promise((r) => setTimeout(r, 250));
await shot("app-card19-top.png");
await scrollTextIntoView("Specialist panel:", 60);
await shot("app-card19-panel.png");
await scrollTextIntoView("Core checks", 190);
await shot("app-card19-core.png");

// 11–12 — notice 17: the denial letter whose issuer + last covered
// day the specialist panel recovered (Rule 4 beat)
await runNotice("17");
await page.evaluate(() => {
  const card = document.querySelector("#output .card");
  window.scrollTo(0, card.getBoundingClientRect().top + window.scrollY - 12);
});
await new Promise((r) => setTimeout(r, 250));
await shot("app-card17-top.png");
await scrollTextIntoView("Specialist panel:", 60);
await shot("app-card17-panel.png");

await browser.close();
server.close();
console.log("captures written to", OUT);
