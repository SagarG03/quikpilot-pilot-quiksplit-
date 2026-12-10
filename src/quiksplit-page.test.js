import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, "..", "public", "index.html"), "utf8");

const nextButtons = [...html.matchAll(/<button\b[^>]*>\s*Next\s*<\/button>/gi)];

function isPink(color) {
  const c = color.trim().toLowerCase();
  if (/\b(pink|hotpink|lightpink|deeppink)\b/.test(c)) return true;
  const hex = c.match(/^#([0-9a-f]{6})$/);
  if (!hex) return false;
  const r = parseInt(hex[1].slice(0, 2), 16);
  const g = parseInt(hex[1].slice(2, 4), 16);
  const b = parseInt(hex[1].slice(4, 6), 16);
  return r >= g + 40 && b >= g && r >= b;
}

describe("QuikSplit Next button", () => {
  it("[QP-TEST4-18-1] Adds exactly one button labelled Next to the page", () => {
    expect(nextButtons.length).toBe(1);
  });

  it("[QP-TEST4-18-2] Gives the Next button a pink background", () => {
    expect(nextButtons.length).toBe(1);
    const tag = nextButtons[0][0];
    const openTag = tag.match(/^<button\b[^>]*>/i)[0];
    const id = (openTag.match(/\bid\s*=\s*"([^"]+)"/i) || [])[1];
    const classes = ((openTag.match(/\bclass\s*=\s*"([^"]+)"/i) || [])[1] || "")
      .split(/\s+/)
      .filter(Boolean);
    const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join("\n");
    const selectorMatches = (sel) =>
      sel.split(",").some((s) => {
        const t = s.trim();
        return (id && t === `#${id}`) || classes.some((c) => t === `.${c}`);
      });
    let background = null;
    for (const m of styles.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      if (!selectorMatches(m[1])) continue;
      const bg = m[2].match(/background(?:-color)?\s*:\s*([^;]+)/i);
      if (bg) background = bg[1];
    }
    const inline = (openTag.match(/style\s*=\s*"([^"]*)"/i) || [])[1] || "";
    const inlineBg = inline.match(/background(?:-color)?\s*:\s*([^;]+)/i);
    if (inlineBg) background = inlineBg[1];
    expect(background).not.toBeNull();
    expect(isPink(background)).toBe(true);
  });

  it("[QP-TEST4-19-1] Reloads the browser page when Next is clicked", () => {
    expect(html).toMatch(/location\.reload\s*\(\s*\)/);
  });

  it("[QP-TEST4-19-2] Discards the current view and form state on Next", () => {
    expect(html).toMatch(/location\.reload\s*\(\s*\)/);
    expect(html).not.toMatch(/localStorage|sessionStorage/);
  });

  it("[QP-TEST4-19-3] the button text should be next", () => {
    expect(nextButtons.length).toBe(1);
  });
});

describe("QuikSplit group refresh", () => {
  it("[QP-TESTI-13-1] Refresh button is shown on the same row as the group title", () => {
    const header = html.match(/<header class="head">([\s\S]*?)<\/header>/i);
    expect(header).not.toBeNull();
    expect(header[1]).toMatch(/<h1 id="title">/);
    expect(header[1]).toMatch(/<button\b[^>]*\bid\s*=\s*"refresh"[^>]*>/i);
  });

  it("[QP-TESTI-13-2] Pressing refresh reloads balances and settle-up payments", () => {
    expect(html).toMatch(/refresh[\s\S]{0,300}location\.reload\s*\(\s*\)/);
    expect(html).toMatch(/fetch\(`\/api\/groups\/\$\{id\}`\)/);
  });

  it("[QP-TESTI-13-3] Refresh button shows busy state and ignores repeat presses", () => {
    expect(html).toMatch(/refresh[\s\S]{0,800}\.disabled\s*=\s*true/);
    expect(html).toMatch(/refresh[\s\S]{0,800}if \((refreshing|busy)\)\s*return/);
  });

  it("[QP-TESTI-13-4] Failed refresh keeps existing figures and shows an error", () => {
    expect(html).toMatch(/refresh[\s\S]{0,800}catch[\s\S]{0,300}showError\(/);
    expect(html).toMatch(/did not complete/);
  });
});

describe("QuikSplit Open button", () => {
  it("[QP-TESTI-15-1] Home page shows an Open button", () => {
    const openButtons = [...html.matchAll(/<button\b[^>]*>\s*Open\s*<\/button>/gi)];
    expect(openButtons.length).toBe(1);
    expect(openButtons[0][0]).not.toMatch(/display\s*:\s*none/i);
  });

  it("[QP-TESTI-15-2] Open moves to the next page of the list in the same view", () => {
    expect(html).toMatch(/page\s*(\+\+|\+=\s*1|=\s*page\s*\+\s*1)[\s\S]{0,200}loadHistory\(false\)/);
    expect(html).toMatch(/<button\b[^>]*>\s*Open\s*<\/button>/i);
    expect(html).not.toMatch(/location\.(href\s*=|assign\(|replace\()/);
  });
});

describe("QuikSplit TESTI Refresh control", () => {
  it("[QP-TESTI-12-1] Reloads the entire page when Refresh is clicked", () => {
    expect(html).toMatch(/refresh[\s\S]{0,800}location\.reload\(\s*\)/);
  });

  it("[QP-TESTI-12-2] Refresh never navigates to a URL from input or an external origin", () => {
    expect(html).not.toMatch(/location\.(href\s*=|assign\(|replace\()/);
  });

  it("[QP-TESTI-12-3] Refresh is keyboard operable with an accessible name", () => {
    expect(html).toMatch(/<button\b[^>]*\bid\s*=\s*"refresh"[^>]*>\s*Refresh\s*<\/button>/i);
    const tag = html.match(/<button\b[^>]*\bid\s*=\s*"refresh"[^>]*>/i)[0];
    expect(tag).not.toMatch(/tabindex\s*=\s*"-1"/i);
    expect(tag).not.toMatch(/display\s*:\s*none/i);
  });
});

describe("QuikSplit amount field", () => {
  it("[QP-NAME-4-3] Shows a message next to the amount field when letters are entered", () => {
    expect(html).toMatch(/id="amount"[\s\S]{0,300}The amount must be a number/);
  });
});

describe("QuikSplit New Button", () => {
  const newButtons = [...html.matchAll(/<button\b[^>]*>\s*New Button\s*<\/button>/gi)];
  const newOpenTag = newButtons.length === 1 ? newButtons[0][0].match(/^<button\b[^>]*>/i)[0] : "";
  const newId = (newOpenTag.match(/\bid\s*=\s*"([^"]+)"/i) || [])[1] || null;

  function clickCode() {
    const inline = (newOpenTag.match(/\bonclick\s*=\s*"([^"]*)"/i) || [])[1] || "";
    const scripted = newId
      ? (html.match(new RegExp(`getElementById\\(\\s*["']${newId}["']\\s*\\)[\\s\\S]{0,600}`)) || [""])[0]
      : "";
    return `${inline}\n${scripted}`;
  }

  it("[QP-TESTI-23-1] Shows one button labelled New Button on the primary entry screen", () => {
    expect(newButtons.length).toBe(1);
    expect(newOpenTag).not.toMatch(/display\s*:\s*none/i);
  });

  it("[QP-TESTI-23-2] Shows a visible acknowledgement when the button is clicked", () => {
    expect(newButtons.length).toBe(1);
    const code = clickCode();
    expect(code.trim()).not.toBe("");
    expect(code).toMatch(/textContent|innerText|innerHTML|style\.display|classList|hidden|appendChild|insertAdjacent/);
  });

  it("[QP-TESTI-23-3] Clicking the button does not navigate or send a request", () => {
    expect(newButtons.length).toBe(1);
    const code = clickCode();
    expect(code.trim()).not.toBe("");
    expect(code).not.toMatch(/location|fetch\s*\(|XMLHttpRequest|sendBeacon|\.submit\s*\(|window\.open|href|formaction/);
    expect(newOpenTag).not.toMatch(/href|formaction/i);
  });

  it("[QP-TESTI-23-4] Button can be operated by keyboard and named for screen readers", () => {
    expect(newButtons.length).toBe(1);
    expect(newOpenTag).not.toMatch(/tabindex\s*=\s*"-1"/i);
    expect(newOpenTag).not.toMatch(/display\s*:\s*none/i);
    expect(newOpenTag).not.toMatch(/\bhidden\b/i);
    expect(newOpenTag).not.toMatch(/aria-hidden\s*=\s*"true"/i);
    const label = (newOpenTag.match(/aria-label\s*=\s*"([^"]*)"/i) || [])[1];
    expect(label === undefined || label === "New Button").toBe(true);
  });
});
