// Dev-only "which commit is this?" badge. devserver.py answers GET
// /api/version from its git checkout; the static public site (GitHub Pages)
// has no /api, so the fetch fails and nothing is shown. Re-checks every
// 60 s and on tab focus so a long-open tab notices the update timer.
function formatVersionBadge(info) {
  if (!info || info.error || !info.short) return null;
  const files = Array.isArray(info.dirty_files) ? info.dirty_files : [];
  let when = "";
  const d = new Date(info.date);
  if (info.date && !isNaN(d)) {
    const mon = d.toLocaleString("en-US", { month: "short" });
    const pad = (n) => String(n).padStart(2, "0");
    when = ` · ${mon} ${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }
  const text = `dev · ${info.short}${when}${info.dirty ? " · modified" : ""}`;
  const tip = [info.subject || "", info.branch ? `branch: ${info.branch}` : "", info.commit || ""];
  if (info.dirty) tip.push(`Local changes (these block git pull --ff-only):`, ...files.map((f) => "  " + f));
  return { text, title: tip.filter((l) => l !== "").join("\n"), dirty: !!info.dirty };
}

async function refreshVersionBadge() {
  let badge = document.getElementById("versionBadge");
  try {
    const res = await fetch("/api/version", { cache: "no-store" });
    if (!res.ok) return;
    const b = formatVersionBadge(await res.json());
    if (!b) return;
    if (!badge) {
      badge = document.createElement("button");
      badge.id = "versionBadge";
      badge.type = "button";
      // Tap on a phone (no hover) toggles the full info.
      badge.addEventListener("click", () => {
        const open = badge.dataset.open !== "1";
        badge.dataset.open = open ? "1" : "";
        badge.textContent = open ? badge.title : badge.dataset.text;
      });
      document.body.appendChild(badge);
    }
    badge.dataset.text = b.text;
    badge.title = b.title;
    badge.classList.toggle("dirty", b.dirty);
    badge.textContent = badge.dataset.open === "1" ? b.title : b.text;
  } catch (e) { /* no /api (static site) or offline: stay hidden */ }
}

if (typeof document !== "undefined") {
  const start = () => {
    refreshVersionBadge();
    setInterval(refreshVersionBadge, 60000);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) refreshVersionBadge(); });
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
}
