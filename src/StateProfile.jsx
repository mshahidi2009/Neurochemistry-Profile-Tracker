import { useEffect, useMemo, useRef, useState } from "react";
import { STATE, BIASES, buildProfile, usualState } from "./profileModel.js";
import { cardFonts, drawCard } from "./profileCard.js";
import { embedInPng } from "./profileFile.js";

const sans = "'DM Sans', sans-serif";

const fileName = (profile, ext) => {
  const slug = profile.name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "") || "profile";
  return `neuro-profile-${slug}.${ext}`;
};

function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// The check-in, a live preview of the card, and the two downloads.
export default function StateProfile({ name, setName, state, setState, onBack }) {
  const canvas = useRef(null);
  const [message, setMessage] = useState(null);
  const profile = useMemo(() => buildProfile({ name, state }), [name, state]);

  useEffect(() => {
    let live = true;
    setMessage(null);
    drawCard(canvas.current, profile);
    cardFonts().then(() => live && drawCard(canvas.current, profile));
    return () => { live = false; };
  }, [profile]);

  const saveImage = async () => {
    try {
      const blob = await new Promise((done) => canvas.current.toBlob(done, "image/png"));
      const bytes = embedInPng(new Uint8Array(await blob.arrayBuffer()), profile);
      download(new Blob([bytes], { type: "image/png" }), fileName(profile, "png"));
      setMessage({ ok: true, text: `Saved as ${fileName(profile, "png")}` });
    } catch {
      setMessage({ ok: false, text: "The image could not be made. Try the data file instead." });
    }
  };
  const saveData = () => {
    download(new Blob([JSON.stringify(profile, null, 2)], { type: "application/json" }), fileName(profile, "json"));
    setMessage({ ok: true, text: `Saved as ${fileName(profile, "json")}` });
  };

  const tilts = BIASES.filter((b) => Math.abs(profile.biases[b.key]) > 9)
    .map((b) => `${b.label}: ${profile.biases[b.key] > 0 ? b.hi : b.lo}`).join(". ");

  return (
    <div className="fade-in" style={{ paddingTop: 40, fontFamily: sans }}>
      <style>{`
        .profile-grid { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 32px; align-items: start; }
        .profile-grid input[type=range] { width: 100%; height: 28px; cursor: pointer; }
        .profile-name { width: 100%; background: rgba(13,31,45,0.8); border: 1px solid #2d5a6a; border-radius: 12px; color: #e2e8f0; font: 400 16px ${sans}; padding: 12px 16px; }
        .profile-name::placeholder { color: #7c8da3; }
        .profile-grid :focus-visible { outline: 2px solid #34d399; outline-offset: 2px; }
        @media (max-width: 700px) { .profile-grid { grid-template-columns: minmax(0, 1fr); } }
      `}</style>
      <h2 style={{ fontFamily: "'Playfair Display', serif", fontSize: 26, fontWeight: 400, color: "#f0fdf4", marginBottom: 8 }}>My profile right now</h2>
      <p style={{ fontSize: 14, color: "#94a3b8", lineHeight: 1.6, marginBottom: 28, maxWidth: 600 }}>
        Set each slider to how you feel at this moment. The middle is your usual. Save one profile per moment, such as a stressful Monday and a good Friday, to compare them later.
      </p>

      <div className="profile-grid">
        <div>
          <label htmlFor="profile-name" style={{ display: "block", fontSize: 14, color: "#e2e8f0", marginBottom: 8 }}>Name this moment</label>
          <input id="profile-name" className="profile-name" maxLength={40} value={name} placeholder="e.g. Monday morning" onChange={(e) => setName(e.target.value)} />

          <div style={{ marginTop: 24, display: "flex", flexDirection: "column", gap: 16 }}>
            {STATE.map((s) => (
              <div key={s.key}>
                <label htmlFor={`state-${s.key}`} style={{ display: "flex", justifyContent: "space-between", fontSize: 14, color: "#e2e8f0" }}>
                  <span>{s.label} <span style={{ color: "#94a3b8", fontSize: 12 }}>{s.science}</span></span>
                  <span>{state[s.key]}</span>
                </label>
                <input id={`state-${s.key}`} type="range" min="0" max="100" value={state[s.key]} style={{ accentColor: s.color }}
                  onChange={(e) => { const v = Number(e.target.value); setState((old) => ({ ...old, [s.key]: v })); }} />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#94a3b8" }}>
                  <span>{s.lo}</span><span>{s.hi}</span>
                </div>
              </div>
            ))}
          </div>
          <button className="pill" style={{ marginTop: 20 }} onClick={() => setState(usualState())}>Reset sliders</button>
        </div>

        <div>
          <canvas ref={canvas} role="img" aria-label={`Profile card. ${profile.name}. ${profile.pattern.label}: ${profile.pattern.text} ${tilts}`}
            style={{ width: "100%", height: "auto", display: "block", borderRadius: 16, border: "1px solid #1e3a4a" }} />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 18 }}>
            <button className="btn-primary" onClick={saveImage}>Save profile card</button>
            <button className="pill" onClick={saveData} style={{ padding: "12px 20px" }}>Save data file</button>
          </div>
          <div role="status" style={{ fontSize: 13, minHeight: 20, marginTop: 10, color: message?.ok === false ? "#f87171" : "#34d399" }}>{message?.text}</div>
          <p style={{ fontSize: 13, color: "#94a3b8", lineHeight: 1.6, marginTop: 6 }}>
            The card is an image with your profile stored inside it. If you send it through a chat app that compresses images, use the data file instead. Neither one includes what you typed about your situation.
          </p>
        </div>
      </div>

      <div style={{ textAlign: "center", marginTop: 32 }}>
        <button className="pill" onClick={onBack} style={{ padding: "12px 24px" }}>← Back</button>
      </div>
    </div>
  );
}
