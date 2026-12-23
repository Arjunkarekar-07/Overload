// Builds site/index.html (the hosted version) from overload.html (the app).
// Run after changing overload.html:  node build-site.mjs
import { readFileSync, writeFileSync } from "node:fs";
const app = readFileSync(new URL("overload.html", import.meta.url), "utf8");
const cut = app.indexOf("</style>") + "</style>".length;
const head = app.slice(0, cut).replace(/<meta name="claude:[^>]*>\n?/, "");
const body = app.slice(cut);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta name="description" content="Track your lifts and beat last week's numbers.">
<link rel="manifest" href="manifest.json">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Overload">
<meta name="theme-color" content="#EEF0F5" media="(prefers-color-scheme: light)">
<meta name="theme-color" content="#090B11" media="(prefers-color-scheme: dark)">
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Ccircle cx='16' cy='16' r='14' fill='%232B4CF0'/%3E%3Ccircle cx='16' cy='16' r='5' fill='white'/%3E%3C/svg%3E">
<style>
:root { color-scheme: light; padding-top: env(safe-area-inset-top, 0px); padding-bottom: env(safe-area-inset-bottom, 0px); }
body { margin: 0; font: 14px system-ui, sans-serif; }
img { max-width: 100%; }
[hidden] { display: none !important; }
</style>
${head}
<style>
html.gated { overflow: hidden; }
.gate { position: fixed; inset: 0; z-index: 1000; overflow: auto; display: grid; place-items: center; padding: 32px max(20px, env(safe-area-inset-right, 0px)) 32px max(20px, env(safe-area-inset-left, 0px)); background: var(--bg); color: var(--ink); }
.gate-in { width: 100%; max-width: 380px; display: grid; gap: 14px; }
.gate h1 { margin: 0; font: 800 38px/1.05 var(--f-display); letter-spacing: -.02em; }
.gate p { margin: 0; font: 500 16px/1.5 var(--f-body); color: var(--ink-2); }
.gate .gate-brand { font: 800 18px/1 var(--f-display); color: var(--accent); }
.gate .gate-small { font-size: 13.5px; color: var(--muted); }
.gate .gate-msg { padding: 12px 14px; border-radius: 12px; background: var(--surface); color: var(--down); font-size: 14.5px; overflow-wrap: anywhere; }
.gate-btn { min-height: 54px; margin-top: 8px; border: 0; border-radius: 14px; background: var(--accent); color: var(--accent-ink); font: 700 17px/1 var(--f-body); cursor: pointer; }
.gate-btn:disabled { opacity: .6; }
.sync-notice { position: fixed; inset: auto 12px calc(90px + env(safe-area-inset-bottom, 0px)); z-index: 900; margin: 0 auto; max-width: 460px; padding: 12px 14px; border-radius: 12px; background: var(--ink); color: var(--bg); font: 600 14px/1.4 var(--f-body); }
</style>
<script>
/* the app starts straight away and waits here until auth.js has someone signed in */
window.OVERLOAD_PUBLIC = true;
(function () {
  var ready = new Promise(function (r) { window.__overloadReady = r; });
  window.claude = { use: function (name) { return ready.then(function (ns) { return ns[name] || null; }); } };
  document.documentElement.classList.add("gated");
  /* auth.js never arrived (offline, or Google's servers are blocked) */
  window.__authFailed = function () {
    document.getElementById("gate-wait").hidden = true;
    var m = document.getElementById("gate-msg");
    m.textContent = "Couldn't load the login. Check your internet and reload the page."; m.hidden = false;
  };
})();
</script>
<script type="module" src="auth.js" onerror="__authFailed()"></script>
</head>
<body>
<div class="gate" id="gate" role="dialog" aria-modal="true" aria-labelledby="gate-title">
  <div class="gate-in">
    <span class="gate-brand">Overload</span>
    <h1 id="gate-title">Lift more every week.</h1>
    <p>See what you lifted last time, get this week's target, beat it.</p>
    <p id="gate-wait" class="gate-small" role="status">Loading…</p>
    <button class="gate-btn" id="gate-google" type="button" hidden>Continue with Google</button>
    <p class="gate-msg" id="gate-msg" role="alert" hidden></p>
    <p class="gate-small">Your log is saved to your own account and syncs across your devices. Other people using this site can't see it.</p>
  </div>
</div>
<div class="sync-notice" id="sync-notice" role="alert" hidden></div>
${body.trim()}
</body>
</html>
`;
writeFileSync(new URL("site/index.html", import.meta.url), html);
console.log("site/index.html", html.length);

// artifact.html: the claude.ai version of the same app, as a complete document
const at = app.indexOf("</title>") + "</title>".length;
const search = `\n<meta name="claude:search" content="Overload, a gym workout tracker for progressive overload. Log weight and reps for each set, see last time next to today's target, run a rest timer, and follow history, records and weekly volume. Phone-style app with four tabs and large number controls. Also known as a lift log, strength tracker or workout diary.">`;
writeFileSync(new URL("artifact.html", import.meta.url), `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<style>:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0;font:14px system-ui,sans-serif}img{max-width:100%}[hidden]{display:none!important}</style>
${app.slice(0, at)}${search}${app.slice(at, cut)}
</head><body>
${body.trim()}
</body></html>
`);
