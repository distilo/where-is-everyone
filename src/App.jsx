import { useState, useCallback, useEffect } from "react";
import { supabase } from "./supabase";

const SITE_URL = "www.whereiseveryone.org";
const FIXED_Q = "Where is everyone?";

const SLIDES = [
  {
    id: 0, label: "QUESTION", locked: true,
    instruction: "This slide is fixed. It always opens with the same question.",
    maxLines: 0, minLines: 0,
    fontSize: "clamp(0.9rem, 2.5vw, 1rem)", exportPx: 72, lh: 1.3, alpha: 0.8,
    blocks: [],
  },
  {
    id: 1, label: "FACTS", locked: false,
    instruction: "Select 3 to 5 facts",
    maxLines: 5, minLines: 3,
    fontSize: "clamp(1.1rem, 3vw, 1.35rem)", exportPx: 88, lh: 1.25, alpha: 0.9,
    blocks: [
      "Gaza leveled.", "Lebanon bombed.", "Iran attacked.", "Rafah invaded.",
      "International law dismantled.", "Hospitals bombed.", "Schools turned to rubble.",
      "Journalists killed for reporting.", "Aid workers targeted.", "UN resolutions ignored.",
      "Ceasefire vetoed.", "Refugee camps struck.", "Children buried under concrete.",
      "Entire families erased from civil records.", "Famine engineered.",
      "Water infrastructure destroyed.", "Universities demolished.",
      "Cultural heritage reduced to dust.", "Displacement made permanent.",
      "200+ days of bombardment.",
    ],
  },
  {
    id: 2, label: "WEIGHT", locked: false,
    instruction: "Choose 1 or 2 lines of accusation",
    maxLines: 2, minLines: 1,
    fontSize: "clamp(1.4rem, 4vw, 1.9rem)", exportPx: 128, lh: 1.15, alpha: 0.95,
    blocks: [
      "A war waged by those who believe destruction makes them immortal.",
      "And we stand here. Still. Silent.",
      "Complicity has a sound. It sounds like nothing.",
      "The world is watching. The world is still.",
      "Neutrality protects the aggressor.",
      "History will ask where you were.",
      "This is not complicated. This is murder.",
      "Silence is not peace. Silence is permission.",
      "They count on your fatigue.",
      "Every day of silence is a day of consent.",
    ],
  },
  {
    id: 3, label: "STAND", locked: false,
    instruction: "Choose your closing declaration",
    maxLines: 1, minLines: 1,
    fontSize: "clamp(1.8rem, 6vw, 2.6rem)", exportPx: 180, lh: 1.05, alpha: 1,
    blocks: [
      "I am here.", "If you're out there, speak up.", "Not in my name.",
      "Still. Silent. Guilty.", "I refuse to look away.", "Count me in.",
      "This ends with us.", "Speak or be spoken for.",
    ],
  },
];

const isMobile = () => typeof window !== "undefined" && window.innerWidth < 768;
const canShareFiles = () => {
  try { return !!navigator.share && !!navigator.canShare; } catch { return false; }
};

export default function App() {
  const [active, setActive] = useState(0);
  const [data, setData] = useState(SLIDES.map(() => []));
  const [sig, setSig] = useState({ name: "", city: "", country: "" });
  const [showSigModal, setShowSigModal] = useState(false);
  const [showWall, setShowWall] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [signatures, setSignatures] = useState([]);
  const [sigSaved, setSigSaved] = useState(false);
  const [downloads, setDownloads] = useState(0);
  const [mobile, setMobile] = useState(false);

  useEffect(() => {
    const check = () => setMobile(isMobile());
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  /* load from supabase */
  useEffect(() => {
    if (!supabase) return;
    (async () => {
      const { data: sigs } = await supabase
        .from("signatures").select("*").order("num", { ascending: true });
      if (sigs) setSignatures(sigs);

      const { data: stats } = await supabase
        .from("stats").select("value").eq("key", "downloads").single();
      if (stats) setDownloads(parseInt(stats.value, 10));
    })();
  }, []);

  const saveSig = useCallback(async (entry) => {
    const num = signatures.length + 1;
    const row = { ...entry, num };
    if (supabase) {
      const { data: inserted } = await supabase
        .from("signatures").insert([row]).select().single();
      if (inserted) {
        setSignatures(prev => [...prev, inserted]);
        return inserted.num;
      }
    }
    setSignatures(prev => [...prev, { ...row, id: Date.now() }]);
    return num;
  }, [signatures]);

  const incrementDownloads = useCallback(async () => {
    const newDl = downloads + 1;
    setDownloads(newDl);
    if (supabase) {
      await supabase.rpc("increment_downloads");
    }
  }, [downloads]);

  const cfg = SLIDES[active];
  const lines = active === 0 ? [FIXED_Q] : data[active];
  const complete = (i) => i === 0 ? true : data[i].length >= (SLIDES[i].minLines || 1);
  const allDone = SLIDES.every((_, i) => complete(i));
  const filled = SLIDES.filter((_, i) => complete(i)).length;

  const addLine = useCallback((t) => {
    setData(p => {
      const u = [...p]; const c = [...u[active]];
      if (c.length >= SLIDES[active].maxLines || c.includes(t)) return p;
      c.push(t); u[active] = c; return u;
    });
  }, [active]);

  const rmLine = useCallback((i) => {
    setData(p => {
      const u = [...p]; const c = [...u[active]];
      c.splice(i, 1); u[active] = c; return u;
    });
  }, [active]);

  const toggle = useCallback((t) => {
    const c = data[active];
    c.includes(t) ? rmLine(c.indexOf(t)) : addLine(t);
  }, [data, active, addLine, rmLine]);

  /* canvas render */
  const render = useCallback(async (si, sigName) => {
    const s = SLIDES[si];
    const cv = document.createElement("canvas");
    cv.width = 1080; cv.height = 1920;
    const cx = cv.getContext("2d");

    cx.fillStyle = "#B71C1C"; cx.fillRect(0, 0, 1080, 1920);
    const g = cx.createRadialGradient(540, 960, 200, 540, 960, 1200);
    g.addColorStop(0, "rgba(0,0,0,0)"); g.addColorStop(1, "rgba(0,0,0,0.15)");
    cx.fillStyle = g; cx.fillRect(0, 0, 1080, 1920);

    const px = s.exportPx;
    let ff = "Impact";
    try { await document.fonts.load(`${px}px Anton`); ff = "Anton"; } catch {}

    cx.font = `${px}px ${ff}, sans-serif`;
    cx.fillStyle = `rgba(255,255,255,${s.alpha})`;
    cx.textBaseline = "top";

    const mw = 880; const lh = px * s.lh;
    const sl = si === 0 ? [FIXED_Q] : data[si];

    const wrap = [];
    sl.forEach((l, li) => {
      const up = l.toUpperCase(); const ws = up.split(" "); let row = "";
      ws.forEach(w => {
        const t = row ? row + " " + w : w;
        if (cx.measureText(t).width > mw && row) { wrap.push(row); row = w; }
        else row = t;
      });
      if (row) wrap.push(row);
      if (li < sl.length - 1) wrap.push("");
    });

    const th = wrap.length * lh;
    let y = (1920 - th) / 2;
    if (si === 3 && (sigName || true)) y = Math.min(y, (1920 - th - 300) / 2);

    wrap.forEach(r => { if (r !== "") cx.fillText(r, 100, y); y += lh; });

    /* slide 4 extras: signature + URL grouped right under text */
    if (si === 3) {
      let sigBlockY = y + 60;
      if (sigName) {
        cx.font = `80px ${ff}, sans-serif`;
        cx.fillStyle = "rgba(255,255,255,0.85)";
        const sigStr = `— ${sigName.toUpperCase()}`;
        const sigW = cx.measureText(sigStr).width;
        cx.fillText(sigStr, (1080 - sigW) / 2, sigBlockY);
        sigBlockY += 110;
      }
      cx.font = `40px ${ff}, sans-serif`;
      cx.fillStyle = "rgba(255,255,255,0.5)";
      const urlW = cx.measureText(SITE_URL).width;
      cx.fillText(SITE_URL, (1080 - urlW) / 2, sigBlockY);
    }

    return cv;
  }, [data]);

  /* share / download */
  const shareOrDownload = useCallback(async (canvases) => {
    if (canShareFiles()) {
      try {
        const files = await Promise.all(canvases.map((cv, i) =>
          new Promise(res => cv.toBlob(b =>
            res(new File([b], `where-is-everyone-${i + 1}.png`, { type: "image/png" }))
          , "image/png"))
        ));
        if (navigator.canShare({ files })) {
          await navigator.share({ files, title: "Where Is Everyone" });
          return;
        }
      } catch { /* fallback */ }
    }
    for (let i = 0; i < canvases.length; i++) {
      const a = document.createElement("a");
      a.download = `where-is-everyone-${i + 1}.png`;
      a.href = canvases[i].toDataURL("image/png");
      a.click();
      await new Promise(r => setTimeout(r, 400));
    }
  }, []);

  const doExport = useCallback(async () => {
    setExporting(true);
    const cs = [];
    for (let i = 0; i < 4; i++) cs.push(await render(i, sig.name));
    await shareOrDownload(cs);
    setExporting(false);

    await incrementDownloads();

    if (sig.city && sig.country && !sigSaved) {
      await saveSig({ name: sig.name || "Anonymous", city: sig.city, country: sig.country });
      setSigSaved(true);
    }
    setShowSigModal(false);
    setShowWall(true);
  }, [render, sig, shareOrDownload, sigSaved, saveSig, incrementDownloads]);

  /* ─── WALL ─── */
  if (showWall) {
    return (
      <div style={{ minHeight: "100vh", background: "#0a0a0a", color: "#fff", fontFamily: "'Space Mono', monospace" }}>
        <link href="https://fonts.googleapis.com/css2?family=Anton&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
        <div style={{ padding: mobile ? "24px 16px" : "40px", maxWidth: "700px", margin: "0 auto" }}>
          <button onClick={() => setShowWall(false)} style={{
            background: "none", border: "none", color: "#B71C1C", fontFamily: "Anton, sans-serif",
            fontSize: "0.8rem", letterSpacing: "2px", cursor: "pointer", padding: 0, marginBottom: "32px",
          }}>← BACK TO COMPOSER</button>

          <h2 style={{
            fontFamily: "Anton, sans-serif", fontSize: mobile ? "1.8rem" : "2.4rem",
            color: "#B71C1C", letterSpacing: "3px", textTransform: "uppercase", margin: "0 0 16px",
          }}>WHO IS HERE</h2>

          <div style={{
            display: "flex", gap: mobile ? "16px" : "32px", marginBottom: "40px", alignItems: "baseline",
          }}>
            <div>
              <span style={{
                fontFamily: "Anton, sans-serif", fontSize: mobile ? "2rem" : "2.8rem",
                color: "#fff", letterSpacing: "1px",
              }}>{downloads}</span>
              <span style={{
                fontSize: "0.55rem", color: "#444", letterSpacing: "1px",
                textTransform: "uppercase", marginLeft: "8px",
              }}>downloads</span>
            </div>
            <div>
              <span style={{
                fontFamily: "Anton, sans-serif", fontSize: mobile ? "2rem" : "2.8rem",
                color: "#B71C1C", letterSpacing: "1px",
              }}>{signatures.length}</span>
              <span style={{
                fontSize: "0.55rem", color: "#444", letterSpacing: "1px",
                textTransform: "uppercase", marginLeft: "8px",
              }}>signed</span>
            </div>
          </div>

          {signatures.length === 0 ? (
            <p style={{ color: "#333", fontSize: "0.7rem", letterSpacing: "1px", textTransform: "uppercase" }}>
              No signatures yet. Be the first.
            </p>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
              {[...signatures].reverse().map((s, i) => (
                <div key={s.id || i} style={{
                  display: "flex", alignItems: "baseline", gap: "12px",
                  padding: "12px 0", borderBottom: "1px solid #141414",
                }}>
                  <span style={{
                    fontFamily: "Anton, sans-serif", fontSize: "0.75rem",
                    color: "#B71C1C", minWidth: "48px",
                  }}>#{String(s.num).padStart(3, "0")}</span>
                  <span style={{ color: "#666", fontSize: "0.7rem", flex: 1 }}>
                    {s.name && s.name !== "Anonymous" ? s.name + " · " : ""}{s.city}, {s.country}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: "48px", padding: "16px 0", borderTop: "1px solid #1a1a1a" }}>
            <p style={{ fontSize: "0.45rem", color: "#222", letterSpacing: "1px", textTransform: "uppercase" }}>
              "Where is everyone?" — Enrico Fermi, 1950
            </p>
          </div>
        </div>
      </div>
    );
  }

  /* ─── SIGNATURE MODAL ─── */
  const sigModal = showSigModal && (
    <div style={{
      position: "fixed", inset: 0, background: "rgba(0,0,0,0.9)", zIndex: 999,
      display: "flex", alignItems: "center", justifyContent: "center", padding: "16px",
    }}>
      <div style={{
        background: "#111", border: "1px solid #222", padding: mobile ? "28px 20px" : "40px",
        maxWidth: "420px", width: "100%", display: "flex", flexDirection: "column", gap: "16px",
      }}>
        <h2 style={{
          fontFamily: "Anton, sans-serif", fontSize: "1.3rem", letterSpacing: "3px",
          textTransform: "uppercase", color: "#B71C1C", margin: 0,
        }}>SIGN YOUR STAND</h2>
        <p style={{
          fontSize: "0.6rem", color: "#555", letterSpacing: "1px",
          textTransform: "uppercase", lineHeight: 1.6,
        }}>Your signature joins the wall. Name is optional. Location is not.</p>

        <input type="text" value={sig.name} placeholder="Name (optional)"
          onChange={e => setSig(p => ({ ...p, name: e.target.value }))} maxLength={40}
          style={inputStyle} onFocus={e => e.target.style.borderColor = "#B71C1C"}
          onBlur={e => e.target.style.borderColor = "#333"} />
        <input type="text" value={sig.city} placeholder="City *"
          onChange={e => setSig(p => ({ ...p, city: e.target.value }))} maxLength={40}
          style={inputStyle} onFocus={e => e.target.style.borderColor = "#B71C1C"}
          onBlur={e => e.target.style.borderColor = "#333"} />
        <input type="text" value={sig.country} placeholder="Country *"
          onChange={e => setSig(p => ({ ...p, country: e.target.value }))} maxLength={40}
          style={inputStyle} onFocus={e => e.target.style.borderColor = "#B71C1C"}
          onBlur={e => e.target.style.borderColor = "#333"} />

        <div style={{ display: "flex", gap: "10px", marginTop: "4px" }}>
          <button onClick={doExport}
            disabled={!sig.city || !sig.country || exporting}
            style={{
              flex: 1, background: sig.city && sig.country ? "#B71C1C" : "#222",
              color: sig.city && sig.country ? "#fff" : "#555",
              border: "none", padding: "14px", fontFamily: "Anton, sans-serif",
              fontSize: "0.8rem", letterSpacing: "2px", textTransform: "uppercase",
              cursor: sig.city && sig.country ? "pointer" : "not-allowed",
            }}>
            {exporting ? "EXPORTING..." : mobile ? "SAVE & SHARE" : "DOWNLOAD ALL 4"}
          </button>
          <button onClick={() => setShowSigModal(false)} style={{
            background: "none", border: "1px solid #333", color: "#444",
            padding: "14px 16px", fontFamily: "'Space Mono', monospace",
            fontSize: "0.6rem", cursor: "pointer",
          }}>CANCEL</button>
        </div>

        <button onClick={() => { setSig(p => ({ ...p, city: "—", country: "—" })); }}
          style={{
            background: "none", border: "none", color: "#333", fontSize: "0.5rem",
            letterSpacing: "1px", textTransform: "uppercase", cursor: "pointer",
            padding: "4px 0", textAlign: "center",
          }}>Skip signature, download anonymous</button>
      </div>
    </div>
  );

  /* ─── MAIN ─── */
  return (
    <div style={{
      minHeight: "100vh", background: "#0a0a0a", color: "#fff",
      fontFamily: "'Space Mono', 'Courier New', monospace",
      display: "flex", flexDirection: "column", position: "relative",
    }}>
      <link href="https://fonts.googleapis.com/css2?family=Anton&family=Space+Mono:wght@400;700&display=swap" rel="stylesheet" />
      {sigModal}

      {/* Header */}
      <header style={{
        padding: mobile ? "12px 16px" : "16px 24px",
        borderBottom: "1px solid #1a1a1a",
        display: "flex", justifyContent: "space-between", alignItems: "center", gap: "8px",
      }}>
        <div>
          <h1 style={{
            fontFamily: "Anton, sans-serif", fontSize: mobile ? "1rem" : "1.2rem",
            letterSpacing: "4px", textTransform: "uppercase", color: "#B71C1C", margin: 0,
          }}>WHERE IS EVERYONE</h1>
          {!mobile && <p style={{
            fontSize: "0.55rem", letterSpacing: "2px",
            textTransform: "uppercase", color: "#444", marginTop: "4px",
          }}>4 slides. Your voice. Sign it.</p>}
        </div>
        <div style={{ display: "flex", gap: "8px", alignItems: "center" }}>
          <button onClick={() => setShowWall(true)} style={{
            background: "none", border: "1px solid #222", color: "#444",
            padding: mobile ? "6px 10px" : "8px 16px",
            fontFamily: "Anton, sans-serif", fontSize: "0.6rem",
            letterSpacing: "2px", cursor: "pointer", textTransform: "uppercase",
          }}>WALL{downloads > 0 ? ` (${downloads})` : ""}</button>
          <button onClick={() => allDone ? setShowSigModal(true) : null}
            disabled={!allDone}
            style={{
              background: allDone ? "#B71C1C" : "#222",
              color: allDone ? "#fff" : "#555", border: "none",
              padding: mobile ? "6px 10px" : "8px 20px",
              fontFamily: "Anton, sans-serif", fontSize: "0.65rem",
              letterSpacing: "2px", textTransform: "uppercase",
              cursor: allDone ? "pointer" : "not-allowed",
            }}>
            {allDone ? (mobile ? "DONE" : "DOWNLOAD") : `${filled}/4`}
          </button>
        </div>
      </header>

      {/* Progress */}
      <div style={{ display: "flex", height: "3px" }}>
        {SLIDES.map((_, i) => (
          <div key={i} style={{
            flex: 1, background: complete(i) ? "#B71C1C" : "#1a1a1a",
            transition: "background 0.3s",
          }} />
        ))}
      </div>

      {/* ─── MOBILE ─── */}
      {mobile ? (
        <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
          <div style={{ display: "flex" }}>
            {SLIDES.map((s, i) => (
              <button key={s.id} onClick={() => setActive(i)} style={{
                flex: 1, background: i === active ? "#B71C1C" : complete(i) ? "#2a1010" : "#111",
                color: i === active ? "#fff" : complete(i) ? "#B71C1C" : "#333",
                border: "none", borderRight: i < 3 ? "1px solid #0a0a0a" : "none",
                padding: "10px 2px 6px", cursor: "pointer",
                fontFamily: "Anton, sans-serif", fontSize: `${0.45 + i * 0.08}rem`,
                letterSpacing: "1px",
              }}>
                {s.locked ? "?" : s.label}
              </button>
            ))}
          </div>

          <div style={{ display: "flex", justifyContent: "center", padding: "16px" }}>
            <div style={{
              width: "180px", height: "320px", background: "#B71C1C",
              display: "flex", flexDirection: "column", justifyContent: "center",
              padding: "18px", position: "relative",
              boxShadow: `0 ${6 + active * 5}px ${20 + active * 10}px rgba(183,28,28,${0.15 + active * 0.08})`,
            }}>
              {lines.length === 0 ? (
                <p style={{
                  fontFamily: "Anton, sans-serif", fontSize: "0.6rem",
                  color: "rgba(255,255,255,0.25)", textTransform: "uppercase",
                  letterSpacing: "1px", textAlign: "center", lineHeight: 1.5,
                }}>{cfg.instruction}</p>
              ) : lines.map((l, i) => (
                <div key={i} onClick={() => { if (!cfg.locked) rmLine(i); }}
                  style={{
                    fontFamily: "Anton, sans-serif",
                    fontSize: `calc(${cfg.fontSize} * 0.7)`,
                    lineHeight: cfg.lh, textTransform: "uppercase",
                    color: `rgba(255,255,255,${cfg.alpha})`,
                    cursor: cfg.locked ? "default" : "pointer",
                    marginBottom: "2px", wordBreak: "break-word",
                  }}>{l}</div>
              ))}
              {active === 3 && sig.name && (
                <div style={{
                  fontFamily: "Anton, sans-serif", fontSize: "0.75rem",
                  color: "rgba(255,255,255,0.85)", textTransform: "uppercase",
                  letterSpacing: "1px", marginTop: "10px", textAlign: "center", width: "100%",
                }}>— {sig.name}</div>
              )}
              {active === 3 && (
                <div style={{
                  fontFamily: "Anton, sans-serif", fontSize: "0.38rem",
                  color: "rgba(255,255,255,0.45)", textTransform: "none",
                  letterSpacing: "1px", marginTop: sig.name ? "6px" : "10px",
                  textAlign: "center", width: "100%",
                }}>{SITE_URL}</div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", justifyContent: "center", gap: "10px", padding: "0 16px 8px" }}>
            {active === 0 && <button onClick={() => setActive(1)} style={ctaBtn}>BEGIN →</button>}
            {active > 0 && active < 3 && complete(active) && (
              <button onClick={() => setActive(active + 1)} style={ctaBtn}>NEXT →</button>
            )}
            {active === 3 && complete(3) && (
              <button onClick={() => setShowSigModal(true)} style={ctaBtn}>
                {canShareFiles() ? "SHARE" : "DOWNLOAD"}
              </button>
            )}
          </div>

          <div style={{ flex: 1, overflowY: "auto", padding: "8px 12px", borderTop: "1px solid #1a1a1a" }}>
            {cfg.locked ? (
              <div style={{ textAlign: "center", padding: "24px 16px" }}>
                <p style={{
                  fontFamily: "Anton, sans-serif", fontSize: "1.4rem",
                  color: "rgba(255,255,255,0.12)", textTransform: "uppercase", letterSpacing: "2px",
                }}>WHERE IS EVERYONE?</p>
                <p style={{
                  fontSize: "0.5rem", color: "#444", letterSpacing: "1px",
                  textTransform: "uppercase", marginTop: "16px", lineHeight: 1.8,
                }}>Build 4 slides. Choose your facts.<br />Choose your accusation. Take your stand.<br />Download. Post. Sign if you want.</p>
                <p style={{
                  fontSize: "0.45rem", color: "#2a2a2a", letterSpacing: "1px",
                  textTransform: "uppercase", marginTop: "12px", lineHeight: 1.7,
                }}>No account. No data. No strings.</p>
              </div>
            ) : (
              <BlockList blocks={cfg.blocks} selected={data[active]} max={cfg.maxLines} onToggle={toggle} />
            )}
          </div>
        </div>
      ) : (
        /* ─── DESKTOP ─── */
        <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
          <div style={{
            flex: "1 1 50%", display: "flex", flexDirection: "column",
            alignItems: "center", padding: "24px", gap: "20px",
          }}>
            <div style={{ display: "flex", gap: 0, width: "100%", maxWidth: "400px" }}>
              {SLIDES.map((s, i) => (
                <button key={s.id} onClick={() => setActive(i)} style={{
                  flex: 1, background: i === active ? "#B71C1C" : complete(i) ? "#2a1010" : "#111",
                  color: i === active ? "#fff" : complete(i) ? "#B71C1C" : "#333",
                  border: "none", borderRight: i < 3 ? "1px solid #0a0a0a" : "none",
                  padding: "12px 4px 8px", cursor: "pointer",
                  display: "flex", flexDirection: "column", alignItems: "center", gap: "2px",
                }}>
                  <span style={{
                    fontFamily: "Anton, sans-serif", fontSize: `${0.5 + i * 0.13}rem`, letterSpacing: "1px",
                  }}>{s.locked ? "FIXED" : s.label}</span>
                  <span style={{ fontSize: "0.42rem", letterSpacing: "1px", opacity: 0.5 }}>
                    {s.locked ? "✓" : complete(i) ? "✓" : `${data[i].length}/${s.maxLines}`}
                  </span>
                </button>
              ))}
            </div>

            <div style={{
              width: "270px", height: "480px", background: "#B71C1C",
              display: "flex", flexDirection: "column", justifyContent: "center",
              padding: "28px", position: "relative",
              boxShadow: `0 ${10 + active * 8}px ${30 + active * 15}px rgba(183,28,28,${0.15 + active * 0.08})`,
            }}>
              {lines.length === 0 ? (
                <p style={{
                  fontFamily: "Anton, sans-serif", fontSize: "0.8rem",
                  color: "rgba(255,255,255,0.25)", textTransform: "uppercase",
                  letterSpacing: "2px", textAlign: "center", lineHeight: 1.6,
                }}>{cfg.instruction}</p>
              ) : (
                <>
                  {lines.map((l, i) => (
                    <div key={i}
                      onClick={() => { if (!cfg.locked) rmLine(i); }}
                      title={cfg.locked ? "" : "Click to remove"}
                      style={{
                        fontFamily: "Anton, sans-serif", fontSize: cfg.fontSize,
                        lineHeight: cfg.lh, textTransform: "uppercase",
                        color: `rgba(255,255,255,${cfg.alpha})`,
                        cursor: cfg.locked ? "default" : "pointer",
                        marginBottom: active < 2 ? "4px" : "8px",
                        transition: "opacity 0.15s", wordBreak: "break-word",
                      }}
                      onMouseEnter={e => { if (!cfg.locked) e.currentTarget.style.opacity = "0.5"; }}
                      onMouseLeave={e => e.currentTarget.style.opacity = "1"}>
                      {l}
                    </div>
                  ))}
                  {active === 3 && sig.name && (
                    <div style={{
                      fontFamily: "Anton, sans-serif", fontSize: "1.1rem",
                      color: "rgba(255,255,255,0.85)", textTransform: "uppercase",
                      letterSpacing: "2px", marginTop: "16px", textAlign: "center", width: "100%",
                    }}>— {sig.name}</div>
                  )}
                  {active === 3 && (
                    <div style={{
                      fontFamily: "Anton, sans-serif", fontSize: "0.5rem",
                      color: "rgba(255,255,255,0.45)", textTransform: "none",
                      letterSpacing: "1px", marginTop: sig.name ? "8px" : "16px",
                      textAlign: "center", width: "100%",
                    }}>{SITE_URL}</div>
                  )}
                </>
              )}
            </div>

            <div style={{ display: "flex", gap: "12px", alignItems: "center" }}>
              {active === 0 && <button onClick={() => setActive(1)} style={ctaBtn}>START COMPOSING →</button>}
              {active > 0 && active < 3 && complete(active) && (
                <button onClick={() => setActive(active + 1)} style={ctaBtn}>NEXT →</button>
              )}
              {active === 3 && complete(3) && (
                <button onClick={() => setShowSigModal(true)} style={ctaBtn}>DOWNLOAD</button>
              )}
            </div>

            <div style={{ display: "flex", alignItems: "flex-end", gap: "6px" }}>
              {[0, 1, 2, 3].map(i => (
                <div key={i} style={{
                  width: "16px", height: `${10 + i * 10}px`,
                  background: i === active ? "#B71C1C" : i < active ? "#3a1515" : "#1a1a1a",
                  transition: "all 0.3s",
                }} />
              ))}
            </div>
          </div>

          {/* Right panel */}
          <div style={{
            flex: "1 1 50%", borderLeft: "1px solid #1a1a1a",
            display: "flex", flexDirection: "column", maxHeight: "calc(100vh - 72px)",
          }}>
            <div style={{ padding: "16px 20px 12px", borderBottom: "1px solid #1a1a1a" }}>
              <div style={{
                fontFamily: "Anton, sans-serif", fontSize: `${0.85 + active * 0.15}rem`,
                letterSpacing: "3px", color: "#B71C1C", textTransform: "uppercase",
              }}>{cfg.locked ? "THE QUESTION" : cfg.label}</div>
              <div style={{
                fontSize: "0.55rem", color: "#444", letterSpacing: "1px",
                textTransform: "uppercase", marginTop: "4px",
              }}>
                {cfg.locked
                  ? "This slide is fixed. It always opens with the same question."
                  : `${cfg.instruction}${cfg.minLines > 1 ? ` (min ${cfg.minLines})` : ""} · ${data[active].length}/${cfg.maxLines} selected`}
              </div>
            </div>

            <div style={{ flex: 1, overflowY: "auto", padding: "8px 12px" }}>
              {cfg.locked ? (
                <div style={{
                  display: "flex", flexDirection: "column", alignItems: "center",
                  justifyContent: "center", height: "100%", gap: "24px", padding: "40px",
                }}>
                  <div style={{
                    fontFamily: "Anton, sans-serif", fontSize: "2rem",
                    color: "rgba(255,255,255,0.12)", textTransform: "uppercase",
                    textAlign: "center", lineHeight: 1.2, letterSpacing: "2px",
                  }}>WHERE IS<br />EVERYONE?</div>
                  <p style={{
                    fontSize: "0.6rem", color: "#444", letterSpacing: "1px",
                    textTransform: "uppercase", textAlign: "center", lineHeight: 2, maxWidth: "300px",
                  }}>
                    Build 4 slides. Choose your facts. Choose your accusation. Take your stand. Download. Post. Sign if you want.
                  </p>
                  <p style={{
                    fontSize: "0.5rem", color: "#2a2a2a", letterSpacing: "1px",
                    textTransform: "uppercase", textAlign: "center",
                  }}>No account. No data. No strings.</p>
                  <button onClick={() => setActive(1)} style={{ ...ctaBtn, marginTop: "8px", padding: "12px 28px" }}>
                    BEGIN →
                  </button>
                </div>
              ) : (
                <BlockList blocks={cfg.blocks} selected={data[active]} max={cfg.maxLines} onToggle={toggle} desktop />
              )}
            </div>

            <div style={{
              padding: "14px 20px", borderTop: "1px solid #1a1a1a",
              display: "flex", justifyContent: "space-between", alignItems: "center",
            }}>
              <p style={{ fontSize: "0.45rem", color: "#1a1a1a", letterSpacing: "1px", textTransform: "uppercase" }}>
                "Where is everyone?" — Enrico Fermi, 1950
              </p>
              <p style={{ fontSize: "0.45rem", color: "#1a1a1a", letterSpacing: "1px", textTransform: "uppercase" }}>
                {SITE_URL}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─── Block list component ─── */
function BlockList({ blocks, selected, max, onToggle, desktop }) {
  return blocks.map((t, i) => {
    const sel = selected.includes(t);
    const full = selected.length >= max;
    return (
      <button key={i} onClick={() => onToggle(t)} disabled={!sel && full}
        style={{
          display: "flex", alignItems: "center", gap: desktop ? "12px" : "10px",
          width: "100%", background: sel ? "#B71C1C" : "#0f0f0f",
          border: sel ? "1px solid #d32f2f" : "1px solid #1a1a1a",
          color: sel ? "#fff" : full ? "#333" : "#999",
          padding: desktop ? "14px 16px" : "12px 14px", marginBottom: "3px",
          fontFamily: "Anton, sans-serif", fontSize: desktop ? "0.78rem" : "0.72rem",
          letterSpacing: "1px", textTransform: "uppercase", textAlign: "left",
          cursor: !sel && full ? "not-allowed" : "pointer",
          opacity: !sel && full ? 0.3 : 1, transition: "all 0.12s",
        }}
        onMouseEnter={desktop ? (e => {
          if (sel) e.currentTarget.style.background = "#8b1515";
          else if (!full) { e.currentTarget.style.background = "#1a0a0a"; e.currentTarget.style.borderColor = "#B71C1C"; }
        }) : undefined}
        onMouseLeave={desktop ? (e => {
          e.currentTarget.style.background = sel ? "#B71C1C" : "#0f0f0f";
          e.currentTarget.style.borderColor = sel ? "#d32f2f" : "#1a1a1a";
        }) : undefined}>
        <span style={{
          width: desktop ? "14px" : "12px", height: desktop ? "14px" : "12px", flexShrink: 0,
          border: sel ? "none" : "1px solid #333",
          background: sel ? "#fff" : "transparent",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: "0.55rem", color: "#B71C1C", fontWeight: "bold",
        }}>{sel ? "✓" : ""}</span>
        {t}
      </button>
    );
  });
}

const inputStyle = {
  background: "#0a0a0a", border: "1px solid #333", color: "#fff",
  padding: "14px 16px", fontFamily: "Anton, Impact, sans-serif",
  fontSize: "0.9rem", letterSpacing: "2px", textTransform: "uppercase",
  outline: "none", width: "100%", boxSizing: "border-box",
};

const ctaBtn = {
  background: "#B71C1C", border: "none", color: "#fff",
  padding: "8px 20px", fontFamily: "Anton, Impact, sans-serif",
  fontSize: "0.75rem", letterSpacing: "2px", textTransform: "uppercase",
  cursor: "pointer",
};
