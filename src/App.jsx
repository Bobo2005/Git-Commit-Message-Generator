import { useState, useMemo } from "react";

// ── Commit Types ──────────────────────────────────────────────────────────────
const TYPES = [
  { id: "feat",     emoji: "✨", label: "feat",     desc: "A new feature",                        color: "#22c55e" },
  { id: "fix",      emoji: "🐛", label: "fix",      desc: "A bug fix",                            color: "#ef4444" },
  { id: "docs",     emoji: "📝", label: "docs",      desc: "Documentation changes",                color: "#60a5fa" },
  { id: "style",    emoji: "💄", label: "style",    desc: "Formatting, no logic change",          color: "#f472b6" },
  { id: "refactor", emoji: "♻️", label: "refactor", desc: "Code change, no fix or feature",       color: "#fb923c" },
  { id: "perf",     emoji: "⚡", label: "perf",     desc: "Performance improvement",              color: "#fbbf24" },
  { id: "test",     emoji: "✅", label: "test",     desc: "Adding or fixing tests",               color: "#34d399" },
  { id: "build",    emoji: "🏗️", label: "build",    desc: "Build system or dependencies",         color: "#a78bfa" },
  { id: "ci",       emoji: "🤖", label: "ci",       desc: "CI/CD configuration changes",          color: "#38bdf8" },
  { id: "chore",    emoji: "🔧", label: "chore",    desc: "Other changes, no src/test files",     color: "#94a3b8" },
  { id: "revert",   emoji: "⏪", label: "revert",   desc: "Reverts a previous commit",            color: "#f87171" },
  { id: "wip",      emoji: "🚧", label: "wip",      desc: "Work in progress",                     color: "#fcd34d" },
];

const SCOPES = [
  "api", "auth", "ui", "db", "core", "config", "deps", "tests",
  "docs", "build", "ci", "utils", "styles", "components", "hooks",
  "pages", "store", "router", "types", "scripts",
];

// ── Message Generator Engine ──────────────────────────────────────────────────
function generateCommit({ type, scope, description, body, breaking, issues, emoji: useEmoji, format }) {
  if (!type || !description.trim()) return { short: "", full: "", command: "" };

  const t        = TYPES.find(t => t.id === type) || TYPES[0];
  const scopePart = scope ? `(${scope})` : "";
  const breakMark = breaking ? "!" : "";
  const emojiPart = useEmoji ? `${t.emoji} ` : "";

  // Short subject line (50 char guideline)
  const subject = `${emojiPart}${type}${scopePart}${breakMark}: ${description.trim()}`;

  // Body paragraphs
  const parts = [subject];

  if (body.trim()) {
    parts.push(""); // blank line
    // Word-wrap body at 72 chars
    const wrapped = body.trim().split("\n").map(line => {
      if (line.length <= 72) return line;
      const words = line.split(" ");
      const lines = [];
      let cur = "";
      words.forEach(w => {
        if ((cur + w).length > 72) { lines.push(cur.trim()); cur = ""; }
        cur += w + " ";
      });
      if (cur.trim()) lines.push(cur.trim());
      return lines.join("\n");
    }).join("\n");
    parts.push(wrapped);
  }

  if (breaking && breaking.trim()) {
    parts.push("");
    parts.push(`BREAKING CHANGE: ${breaking.trim()}`);
  }

  if (issues.trim()) {
    parts.push("");
    const issueList = issues.split(",").map(i => {
      const n = i.trim().replace(/^#/, "");
      return isNaN(n) ? i.trim() : `Closes #${n}`;
    });
    parts.push(issueList.join("\n"));
  }

  const full    = parts.join("\n");
  const command = `git commit -m "${subject.replace(/"/g, '\\"')}"${body.trim() || breaking.trim() || issues.trim() ? ` \\\n  -m "${(body.trim() || breaking.trim() || issues.trim()).replace(/"/g, '\\"').replace(/\n/g, " ")}"` : ""}`;

  return { short: subject, full, command };
}

// ── Character limit helpers ───────────────────────────────────────────────────
const subjectLen = (type, scope, desc, breaking, emoji) => {
  const t        = TYPES.find(t => t.id === type);
  const emojiPart = emoji ? `${t?.emoji || ""} ` : "";
  return `${emojiPart}${type}${scope ? `(${scope})` : ""}${breaking ? "!" : ""}: ${desc}`.length;
};

const lenColor = (n, max) => n > max ? "#ef4444" : n > max * 0.85 ? "#fbbf24" : "#22c55e";

// ── Recent commits history ────────────────────────────────────────────────────
const EXAMPLES = [
  { type: "feat",     scope: "auth",   description: "add OAuth2 login with Google",         body: "Users can now sign in using their Google account.\nImplements the authorization code flow with PKCE.",  breaking: "", issues: "42, 38" },
  { type: "fix",      scope: "api",    description: "handle null response in user endpoint", body: "The /api/users endpoint was crashing when the\ndatabase returned null for inactive accounts.",        breaking: "", issues: "57" },
  { type: "refactor", scope: "core",   description: "extract validation logic into utils",   body: "Moved repeated validation functions to /utils/validate.js\nto reduce duplication across 5 components.", breaking: "", issues: "" },
  { type: "perf",     scope: "db",     description: "add index on orders.user_id column",    body: "Query time reduced from 800ms to 12ms on the\norders listing page after adding composite index.",    breaking: "", issues: "61" },
  { type: "docs",     scope: "",       description: "update README with setup instructions", body: "",                                                                                                      breaking: "", issues: "" },
  { type: "feat",     scope: "ui",     description: "implement dark mode toggle",            body: "Adds a theme toggle to the nav bar.\nPreference is persisted to localStorage.",                        breaking: "", issues: "29" },
];

// ── Main ──────────────────────────────────────────────────────────────────────
export default function GitCommitGenerator() {
  const [type,        setType]        = useState("feat");
  const [scope,       setScope]       = useState("");
  const [customScope, setCustomScope] = useState(false);
  const [description, setDescription] = useState("");
  const [body,        setBody]        = useState("");
  const [breaking,    setBreaking]    = useState("");
  const [issues,      setIssues]      = useState("");
  const [useEmoji,    setUseEmoji]    = useState(true);
  const [view,        setView]        = useState("full"); // full | command
  const [copied,      setCopied]      = useState("");
  const [history,     setHistory]     = useState([]);

  const result = useMemo(() =>
    generateCommit({ type, scope, description, body, breaking, issues, emoji: useEmoji }),
    [type, scope, description, body, breaking, issues, useEmoji]
  );

  const subLen = useMemo(() =>
    subjectLen(type, scope, description, !!breaking, useEmoji),
    [type, scope, description, breaking, useEmoji]
  );

  const activeType = TYPES.find(t => t.id === type);

  const copy = (text, key) => {
    navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(""), 2000);
  };

  const saveToHistory = () => {
    if (!result.short) return;
    setHistory(h => [{ ...result, type, scope, ts: new Date().toLocaleTimeString() }, ...h].slice(0, 8));
  };

  const loadExample = (ex) => {
    setType(ex.type); setScope(ex.scope); setDescription(ex.description);
    setBody(ex.body); setBreaking(ex.breaking); setIssues(ex.issues);
    setCustomScope(false);
  };

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800;900&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        body { margin: 0; background: #0d1117; }
        button, input, textarea, select { font-family: inherit; cursor: pointer; }
        textarea { resize: none; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: #21262d; border-radius: 2px; }
        input::placeholder, textarea::placeholder { color: #21262d; }
        select option { background: #161b22; color: #e6edf3; }
        @keyframes fadeUp { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        @keyframes blink  { 0%,100%{opacity:1} 50%{opacity:0} }
        .fade-up { animation: fadeUp 0.25s ease forwards; }
        .type-btn:hover { transform: translateY(-1px); }
        .type-btn { transition: all 0.15s; }
      `}</style>

      <div style={{ minHeight: "100vh", background: "#0d1117", fontFamily: "'Manrope', sans-serif", color: "#e6edf3", paddingBottom: 60 }}>

        {/* ── Nav ── */}
        <nav style={{ background: "#161b22", borderBottom: "1px solid #21262d", padding: "0 28px", height: 54, display: "flex", alignItems: "center", justifyContent: "space-between", position: "sticky", top: 0, zIndex: 100 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: "linear-gradient(135deg, #6e40c9, #f78166)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 16 }}>⎇</div>
            <div>
              <div style={{ fontSize: 15, fontWeight: 800, color: "#e6edf3", letterSpacing: "-0.3px", fontFamily: "'Fira Code', monospace" }}>CommitCraft</div>
              <div style={{ fontSize: 9, color: "#f78166", letterSpacing: "2.5px", textTransform: "uppercase", marginTop: -2 }}>Git Commit Generator</div>
            </div>
            <span style={{ fontSize: 10, color: "#f78166", background: "#f7816612", border: "1px solid #f7816625", padding: "2px 8px", borderRadius: 20, fontWeight: 700, letterSpacing: "1px" }}>DAY 21</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <button onClick={() => setUseEmoji(e => !e)} style={{
              padding: "5px 12px", borderRadius: 8, border: `1px solid ${useEmoji ? "#f7816640" : "#21262d"}`,
              background: useEmoji ? "#f7816615" : "transparent",
              color: useEmoji ? "#f78166" : "#484f58",
              fontSize: 11, fontWeight: 700, transition: "all 0.15s",
            }}>✨ Emoji</button>
            <button onClick={() => copy(view === "command" ? result.command : result.full, "main")} disabled={!result.short} style={{
              padding: "6px 16px", borderRadius: 8, border: "none",
              background: copied === "main" ? "#238636" : "#f78166",
              color: "#fff", fontSize: 12, fontWeight: 700,
              cursor: result.short ? "pointer" : "not-allowed", opacity: result.short ? 1 : 0.4,
              transition: "all 0.2s", fontFamily: "'Fira Code', monospace",
            }}>{copied === "main" ? "✓ Copied!" : "↗ Copy"}</button>
          </div>
        </nav>

        <div style={{ maxWidth: 1100, margin: "0 auto", padding: "20px 24px 0" }}>

          {/* ── Examples ── */}
          <div style={{ display: "flex", gap: 7, marginBottom: 18, flexWrap: "wrap", alignItems: "center" }}>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#484f58", letterSpacing: "1.5px", textTransform: "uppercase" }}>Examples:</span>
            {EXAMPLES.map((ex, i) => {
              const t = TYPES.find(t => t.id === ex.type);
              return (
                <button key={i} onClick={() => loadExample(ex)} style={{
                  padding: "4px 11px", borderRadius: 20, fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
                  border: `1px solid ${type === ex.type && description === ex.description ? t.color + "50" : "#21262d"}`,
                  background: type === ex.type && description === ex.description ? t.color + "12" : "#161b22",
                  color: type === ex.type && description === ex.description ? t.color : "#484f58",
                  display: "flex", alignItems: "center", gap: 5,
                }}>
                  <span>{t?.emoji}</span>
                  <span style={{ fontFamily: "'Fira Code', monospace" }}>{ex.type}{ex.scope ? `(${ex.scope})` : ""}</span>
                </button>
              );
            })}
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>

            {/* ── LEFT: Builder ── */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

              {/* Type picker */}
              <div style={{ background: "#161b22", borderRadius: 16, border: "1px solid #21262d", padding: "16px" }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: "#484f58", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 12 }}>Commit Type</div>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 6 }}>
                  {TYPES.map(t => (
                    <button key={t.id} className="type-btn" onClick={() => setType(t.id)} style={{
                      padding: "8px 6px", borderRadius: 10, cursor: "pointer", textAlign: "center",
                      border: `1.5px solid ${type === t.id ? t.color + "60" : "#21262d"}`,
                      background: type === t.id ? t.color + "12" : "transparent",
                      boxShadow: type === t.id ? `0 2px 10px ${t.color}20` : "none",
                    }}>
                      <div style={{ fontSize: 16, marginBottom: 2 }}>{t.emoji}</div>
                      <div style={{ fontSize: 10, fontWeight: 800, color: type === t.id ? t.color : "#484f58", fontFamily: "'Fira Code', monospace" }}>{t.label}</div>
                    </button>
                  ))}
                </div>
                {activeType && (
                  <div style={{ marginTop: 10, fontSize: 11, color: activeType.color, background: activeType.color + "10", padding: "5px 10px", borderRadius: 8, fontWeight: 600 }}>
                    {activeType.emoji} {activeType.desc}
                  </div>
                )}
              </div>

              {/* Scope */}
              <div style={{ background: "#161b22", borderRadius: 16, border: "1px solid #21262d", padding: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: "#484f58", letterSpacing: "2px", textTransform: "uppercase" }}>Scope <span style={{ color: "#21262d" }}>(optional)</span></div>
                  <button onClick={() => setCustomScope(c => !c)} style={{ fontSize: 10, color: "#484f58", background: "transparent", border: "none", cursor: "pointer", fontWeight: 700 }}>{customScope ? "← Pick" : "Custom →"}</button>
                </div>
                {customScope ? (
                  <input value={scope} onChange={e => setScope(e.target.value)} placeholder="e.g. auth, dashboard, checkout..."
                    style={{ width: "100%", padding: "8px 12px", borderRadius: 9, border: "1px solid #21262d", background: "#0d1117", color: "#e6edf3", fontSize: 13, outline: "none", fontFamily: "'Fira Code', monospace" }}
                    onFocus={e => e.target.style.borderColor = "#f7816640"}
                    onBlur={e => e.target.style.borderColor = "#21262d"}
                  />
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 5 }}>
                    <button onClick={() => setScope("")} style={{
                      padding: "4px 10px", borderRadius: 8, fontSize: 11, fontWeight: 700, border: `1px solid ${scope === "" ? "#f7816640" : "#21262d"}`, background: scope === "" ? "#f7816615" : "transparent", color: scope === "" ? "#f78166" : "#484f58", cursor: "pointer", transition: "all 0.12s",
                    }}>none</button>
                    {SCOPES.map(s => (
                      <button key={s} onClick={() => setScope(s)} style={{
                        padding: "4px 10px", borderRadius: 8, fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.12s",
                        border: `1px solid ${scope === s ? "#f7816640" : "#21262d"}`,
                        background: scope === s ? "#f7816615" : "transparent",
                        color: scope === s ? "#f78166" : "#484f58",
                        fontFamily: "'Fira Code', monospace",
                      }}>{s}</button>
                    ))}
                  </div>
                )}
              </div>

              {/* Description */}
              <div style={{ background: "#161b22", borderRadius: 16, border: "1px solid #21262d", padding: "16px" }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: "#484f58", letterSpacing: "2px", textTransform: "uppercase" }}>Description *</div>
                  <span style={{ fontSize: 11, fontWeight: 700, color: lenColor(subLen, 72), fontFamily: "'Fira Code', monospace" }}>{subLen}/72</span>
                </div>
                <input value={description} onChange={e => setDescription(e.target.value)} placeholder="short imperative description (use present tense)"
                  style={{ width: "100%", padding: "9px 12px", borderRadius: 10, border: `1.5px solid ${description ? "#f7816630" : "#21262d"}`, background: "#0d1117", color: "#e6edf3", fontSize: 13, outline: "none", fontFamily: "'Fira Code', monospace" }}
                  onFocus={e => e.target.style.borderColor = "#f7816650"}
                  onBlur={e => e.target.style.borderColor = description ? "#f7816630" : "#21262d"}
                />
                <div style={{ fontSize: 10, color: "#484f58", marginTop: 5 }}>💡 Use imperative mood: "add feature" not "added feature"</div>
              </div>

              {/* Body */}
              <div style={{ background: "#161b22", borderRadius: 16, border: "1px solid #21262d", padding: "16px" }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: "#484f58", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 8 }}>Body <span style={{ color: "#21262d" }}>(optional)</span></div>
                <textarea value={body} onChange={e => setBody(e.target.value)} rows={3} placeholder="Explain the motivation for this change. What problem does it solve? Why this approach?"
                  style={{ width: "100%", padding: "9px 12px", borderRadius: 10, border: "1px solid #21262d", background: "#0d1117", color: "#e6edf3", fontSize: 12, outline: "none", fontFamily: "'Fira Code', monospace", lineHeight: 1.7 }}
                  onFocus={e => e.target.style.borderColor = "#f7816640"}
                  onBlur={e => e.target.style.borderColor = "#21262d"}
                />
              </div>

              {/* Breaking + Issues */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                <div style={{ background: "#161b22", borderRadius: 16, border: `1px solid ${breaking ? "#ef444430" : "#21262d"}`, padding: "14px" }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: breaking ? "#ef4444" : "#484f58", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 7 }}>🚨 Breaking Change</div>
                  <input value={breaking} onChange={e => setBreaking(e.target.value)} placeholder="describe what breaks..."
                    style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: `1px solid ${breaking ? "#ef444430" : "#21262d"}`, background: "#0d1117", color: "#e6edf3", fontSize: 12, outline: "none", fontFamily: "'Fira Code', monospace" }}
                    onFocus={e => e.target.style.borderColor = "#ef444450"}
                    onBlur={e => e.target.style.borderColor = breaking ? "#ef444430" : "#21262d"}
                  />
                </div>
                <div style={{ background: "#161b22", borderRadius: 16, border: "1px solid #21262d", padding: "14px" }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: "#484f58", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 7 }}>🔗 Issues</div>
                  <input value={issues} onChange={e => setIssues(e.target.value)} placeholder="42, 38, 19..."
                    style={{ width: "100%", padding: "7px 10px", borderRadius: 8, border: "1px solid #21262d", background: "#0d1117", color: "#e6edf3", fontSize: 12, outline: "none", fontFamily: "'Fira Code', monospace" }}
                    onFocus={e => e.target.style.borderColor = "#f7816640"}
                    onBlur={e => e.target.style.borderColor = "#21262d"}
                  />
                </div>
              </div>
            </div>

            {/* ── RIGHT: Output ── */}
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>

              {/* Output pane */}
              <div style={{ background: "#161b22", borderRadius: 16, border: "1px solid #21262d", overflow: "hidden", flex: 1 }}>
                {/* Pane header */}
                <div style={{ padding: "10px 16px", borderBottom: "1px solid #21262d", background: "#0d1117", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div style={{ display: "flex", gap: 5 }}>
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#ff5f57" }} />
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#febc2e" }} />
                    <div style={{ width: 10, height: 10, borderRadius: "50%", background: "#28c840" }} />
                    <span style={{ fontSize: 11, color: "#21262d", marginLeft: 8, fontFamily: "'Fira Code', monospace" }}>commit_message.txt</span>
                  </div>
                  <div style={{ display: "flex", gap: 3, background: "#161b22", borderRadius: 7, padding: 3 }}>
                    {[["full","Full"], ["command","git CLI"]].map(([v, label]) => (
                      <button key={v} onClick={() => setView(v)} style={{
                        padding: "4px 10px", borderRadius: 5, border: "none",
                        background: view === v ? "#21262d" : "transparent",
                        color: view === v ? "#f78166" : "#484f58",
                        fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.15s",
                      }}>{label}</button>
                    ))}
                  </div>
                </div>

                {/* Output content */}
                <div style={{ padding: "18px 20px", minHeight: 200 }}>
                  {!result.short ? (
                    <div style={{ color: "#21262d", fontSize: 13, fontFamily: "'Fira Code', monospace", lineHeight: 2 }}>
                      <div># Select a type and fill in the description</div>
                      <div># to generate your commit message</div>
                      <div style={{ marginTop: 12, color: "#161b22" }}>feat(scope): your message here</div>
                    </div>
                  ) : (
                    <pre key={result.short} className="fade-up" style={{ fontSize: 13, fontFamily: "'Fira Code', monospace", lineHeight: 1.9, margin: 0, whiteSpace: "pre-wrap", wordBreak: "break-word", color: "#e6edf3" }}>
                      {view === "command" ? (
                        <span>
                          <span style={{ color: "#f78166" }}>$</span>{" "}
                          <span style={{ color: "#79c0ff" }}>git commit</span>{" "}
                          <span style={{ color: "#d2a8ff" }}>-m</span>{" "}
                          <span style={{ color: "#a5d6ff" }}>"{result.short}"</span>
                          {(body.trim() || breaking.trim() || issues.trim()) && (
                            <>
                              {" \\\n  "}<span style={{ color: "#d2a8ff" }}>-m</span>{" "}
                              <span style={{ color: "#a5d6ff" }}>"{(body.trim() || breaking.trim() || issues.trim()).replace(/\n/g, " ")}"</span>
                            </>
                          )}
                        </span>
                      ) : result.full.split("\n").map((line, i) => {
                        if (i === 0) {
                          // Subject line
                          const match = line.match(/^(.*?)(feat|fix|docs|style|refactor|perf|test|build|ci|chore|revert|wip)(\(.*?\))?(!)?: (.*)$/);
                          if (match) return (
                            <span key={i}>
                              {match[1]}
                              <span style={{ color: activeType?.color || "#f78166", fontWeight: 800 }}>{match[2]}</span>
                              {match[3] && <span style={{ color: "#d2a8ff" }}>{match[3]}</span>}
                              {match[4] && <span style={{ color: "#ef4444" }}>{match[4]}</span>}
                              <span style={{ color: "#484f58" }}>: </span>
                              <span style={{ color: "#e6edf3" }}>{match[5]}</span>
                              {"\n"}
                            </span>
                          );
                        }
                        if (line.startsWith("BREAKING CHANGE:")) return <span key={i} style={{ color: "#ef4444" }}>{line}{"\n"}</span>;
                        if (line.startsWith("Closes #")) return <span key={i} style={{ color: "#79c0ff" }}>{line}{"\n"}</span>;
                        return <span key={i} style={{ color: i === 0 ? "#e6edf3" : "#8b949e" }}>{line}{"\n"}</span>;
                      })}
                    </pre>
                  )}
                </div>

                {/* Footer actions */}
                {result.short && (
                  <div style={{ padding: "12px 18px", borderTop: "1px solid #21262d", display: "flex", gap: 8, background: "#0d1117" }}>
                    <button onClick={() => copy(result.short, "short")} style={{ padding: "5px 12px", borderRadius: 7, border: "1px solid #21262d", background: copied === "short" ? "#238636" : "transparent", color: copied === "short" ? "#fff" : "#484f58", fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.2s", fontFamily: "'Fira Code', monospace" }}>
                      {copied === "short" ? "✓" : "Copy subject"}
                    </button>
                    <button onClick={() => copy(result.full, "full")} style={{ padding: "5px 12px", borderRadius: 7, border: "1px solid #21262d", background: copied === "full" ? "#238636" : "transparent", color: copied === "full" ? "#fff" : "#484f58", fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.2s", fontFamily: "'Fira Code', monospace" }}>
                      {copied === "full" ? "✓" : "Copy full"}
                    </button>
                    <button onClick={saveToHistory} style={{ padding: "5px 12px", borderRadius: 7, border: "1px solid #21262d", background: "transparent", color: "#484f58", fontSize: 11, fontWeight: 700, cursor: "pointer", transition: "all 0.15s", marginLeft: "auto" }}
                      onMouseEnter={e => { e.currentTarget.style.borderColor = "#f7816640"; e.currentTarget.style.color = "#f78166"; }}
                      onMouseLeave={e => { e.currentTarget.style.borderColor = "#21262d"; e.currentTarget.style.color = "#484f58"; }}
                    >+ Save</button>
                  </div>
                )}
              </div>

              {/* Subject length bar */}
              {description && (
                <div style={{ background: "#161b22", borderRadius: 14, border: "1px solid #21262d", padding: "12px 16px" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: 10, color: "#484f58", fontWeight: 700, textTransform: "uppercase", letterSpacing: "1px" }}>Subject line length</span>
                    <span style={{ fontSize: 11, color: lenColor(subLen, 72), fontWeight: 800, fontFamily: "'Fira Code', monospace" }}>{subLen} / 72 chars {subLen > 72 ? "⚠ too long" : subLen > 60 ? "⚠ getting long" : "✓ good"}</span>
                  </div>
                  <div style={{ height: 6, background: "#21262d", borderRadius: 3, overflow: "hidden" }}>
                    <div style={{ height: "100%", width: `${Math.min(100, (subLen / 72) * 100)}%`, background: lenColor(subLen, 72), borderRadius: 3, transition: "width 0.3s, background 0.3s" }} />
                  </div>
                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 4 }}>
                    <span style={{ fontSize: 9, color: "#21262d" }}>0</span>
                    <span style={{ fontSize: 9, color: "#484f58" }}>50 (ideal)</span>
                    <span style={{ fontSize: 9, color: "#21262d" }}>72 (max)</span>
                  </div>
                </div>
              )}

              {/* Conventional commits guide */}
              <div style={{ background: "#161b22", borderRadius: 14, border: "1px solid #21262d", padding: "14px 16px" }}>
                <div style={{ fontSize: 10, fontWeight: 800, color: "#484f58", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 10 }}>Conventional Commits Format</div>
                <div style={{ fontFamily: "'Fira Code', monospace", fontSize: 12, color: "#8b949e", lineHeight: 2 }}>
                  <div><span style={{ color: "#f78166" }}>type</span><span style={{ color: "#d2a8ff" }}>(scope)</span><span style={{ color: "#ef4444" }}>!</span><span style={{ color: "#484f58" }}>: </span><span style={{ color: "#e6edf3" }}>description</span></div>
                  <div style={{ marginTop: 4, fontSize: 11, color: "#484f58" }}>
                    <div>└─ <span style={{ color: "#f78166" }}>type</span>: feat | fix | docs | style...</div>
                    <div>└─ <span style={{ color: "#d2a8ff" }}>scope</span>: optional context (auth, api...)</div>
                    <div>└─ <span style={{ color: "#ef4444" }}>!</span>: marks a breaking change</div>
                  </div>
                </div>
              </div>

              {/* History */}
              {history.length > 0 && (
                <div style={{ background: "#161b22", borderRadius: 14, border: "1px solid #21262d", padding: "14px 16px" }}>
                  <div style={{ fontSize: 10, fontWeight: 800, color: "#484f58", letterSpacing: "2px", textTransform: "uppercase", marginBottom: 10 }}>Saved Commits</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {history.map((h, i) => {
                      const t = TYPES.find(t => t.id === h.type);
                      return (
                        <div key={i} onClick={() => copy(h.short, `h${i}`)} style={{
                          padding: "7px 10px", borderRadius: 8, background: "#0d1117", border: "1px solid #21262d",
                          cursor: "pointer", transition: "all 0.15s",
                        }}
                          onMouseEnter={e => { e.currentTarget.style.borderColor = "#f7816640"; }}
                          onMouseLeave={e => { e.currentTarget.style.borderColor = "#21262d"; }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                            <span style={{ fontSize: 12 }}>{t?.emoji}</span>
                            <code style={{ fontSize: 11, color: "#8b949e", fontFamily: "'Fira Code', monospace", flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{h.short}</code>
                            <span style={{ fontSize: 10, color: "#21262d" }}>{h.ts}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: 50, fontSize: 10, color: "#21262d", letterSpacing: "2px", textTransform: "uppercase", fontFamily: "'Fira Code', monospace" }}>
          CommitCraft · Day 21 of 30 · #VibeCoding
        </div>
      </div>
    </>
  );
}