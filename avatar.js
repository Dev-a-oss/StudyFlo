// avatar.js — StudyFlow profile-photo editor (shared by every page)
//
//   import { openAvatarEditor } from "./avatar.js";
//   openAvatarEditor();                 // opens the editor for the signed-in user
//   addEventListener("sf:avatar", e => e.detail.url)   // fired after a change ("" when removed)
//
// The photo is cropped to a square, resized to 512 px, uploaded to Cloudinary (the same
// unsigned preset upload.html uses), then saved to the Firebase Auth profile and to
// users/{uid}.photoURL so every page and every classmate sees it.
import { getApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth, updateProfile } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore, doc, updateDoc } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

// Broken profile photos (expired or rate-limited links) fall back to a person icon
if (!window.__sfAvFallback) {
  window.__sfAvFallback = true;
  const AV = ".av,.bav,.conv-av,.mu-av,.pu-av,.big-av,.ch-av,.av-inner,.sp-av,.ss-av,.feed-av,.mcard-av,.lb-av,.modal-av,.gm-av,.shout-from,.cmt .av,.p-hd .av,#callAv,#icAv,#topAvatar,[data-my-avatar]";
  const ICON = '<svg viewBox="0 0 24 24" width="55%" height="55%" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>';
  document.addEventListener("error", e => {
    const img = e.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.sfFallback) return;
    const box = img.closest(AV); if (!box) return;
    img.dataset.sfFallback = "1";
    const wrap = document.createElement("span");
    wrap.style.cssText = "display:grid;place-items:center;width:100%;height:100%;color:inherit";
    wrap.innerHTML = ICON; img.replaceWith(wrap);
  }, true);
}

const CLD_CLOUD = "dllaxu3id", CLD_PRESET = "vibe_jolt_preset";
const VIEW = 260, OUT = 512;

const css = `
.sfa-ov{position:fixed;inset:0;z-index:600;background:rgba(0,0,0,.65);backdrop-filter:blur(4px);display:flex;align-items:center;justify-content:center;padding:1rem;font-family:'DM Sans',system-ui,sans-serif;color:#f4ecdb;}
.sfa{width:min(380px,100%);border-radius:22px;background:#0d0b08;border:1px solid rgba(212,175,55,.25);box-shadow:0 40px 100px rgba(0,0,0,.7);padding:1.3rem 1.3rem 1.2rem;animation:sfapop .2s ease;}
@keyframes sfapop{from{opacity:0;transform:translateY(8px) scale(.98)}}
.sfa h2{font:600 1.55rem 'Cormorant Garamond',Georgia,serif;margin:0 0 .2rem;}
.sfa p.sub{font-size:.82rem;color:#9a8d70;margin:0 0 1rem;}
.sfa-stage{position:relative;width:${VIEW}px;height:${VIEW}px;max-width:100%;margin:0 auto;border-radius:50%;overflow:hidden;cursor:grab;touch-action:none;
  background:#15110b radial-gradient(circle,rgba(212,175,55,.08),transparent 70%);box-shadow:0 0 0 3px rgba(212,175,55,.5),0 0 0 9px rgba(212,175,55,.08);}
.sfa-stage:active{cursor:grabbing;}
.sfa-stage img{position:absolute;left:0;top:0;transform-origin:0 0;user-select:none;-webkit-user-drag:none;max-width:none;}
.sfa-empty{position:absolute;inset:0;display:grid;place-items:center;text-align:center;color:#9a8d70;font-size:.85rem;padding:2rem;}
.sfa-empty b{display:block;font:600 3rem 'Cormorant Garamond',serif;color:#f5dc8a;}
.sfa-zoom{display:flex;align-items:center;gap:.6rem;margin:1rem 0 .3rem;font-size:.78rem;color:#9a8d70;}
.sfa-zoom input{flex:1;accent-color:#d4af37;}
.sfa-row{display:flex;gap:.5rem;margin-top:.9rem;}
.sfa-btn{flex:1;min-height:44px;border-radius:12px;font:600 .88rem 'DM Sans',sans-serif;cursor:pointer;border:1px solid rgba(212,175,55,.3);background:none;color:#f4ecdb;display:inline-flex;align-items:center;justify-content:center;gap:.4rem;}
.sfa-btn:hover{border-color:#d4af37;color:#f5dc8a;}
.sfa-btn.gold{border:0;color:#120e06;background:linear-gradient(145deg,#f5dc8a,#d4af37 55%,#b8860b);}
.sfa-btn:disabled{opacity:.5;cursor:default;}
.sfa-btn:focus-visible{outline:2px solid #f5dc8a;outline-offset:2px;}
.sfa-link{border:0;background:none;color:#9a8d70;font-size:.8rem;cursor:pointer;padding:.4rem 0;text-decoration:underline;}
.sfa-link:hover{color:#fca5a5;}
.sfa-msg{font-size:.8rem;min-height:1.2em;margin-top:.6rem;color:#9a8d70;text-align:center;}
.sfa-msg.err{color:#fca5a5;}
.sfa-foot{display:flex;justify-content:space-between;align-items:center;margin-top:.4rem;}
`;

let open = false;
export function openAvatarEditor() {
  if (open) return;
  const auth = getAuth(getApp()), db = getFirestore(getApp()), user = auth.currentUser;
  if (!user) return;
  open = true;
  if (!document.getElementById("sfa-style")) { const s = document.createElement("style"); s.id = "sfa-style"; s.textContent = css; document.head.appendChild(s); }

  const name = user.displayName || (user.email || "").split("@")[0] || "?";
  const ov = document.createElement("div");
  ov.className = "sfa-ov";
  ov.innerHTML = `<div class="sfa" role="dialog" aria-modal="true" aria-labelledby="sfaT">
    <h2 id="sfaT">Profile photo</h2>
    <p class="sub">Drag to position, zoom to frame. Classmates see this next to your name.</p>
    <div class="sfa-stage" id="sfaStage"><div class="sfa-empty" id="sfaEmpty"></div></div>
    <label class="sfa-zoom" id="sfaZoomRow" hidden>Zoom <input type="range" id="sfaZoom" min="1" max="3" step="0.01" value="1" aria-label="Zoom"></label>
    <div class="sfa-row">
      <label class="sfa-btn" tabindex="0">Choose photo<input type="file" id="sfaFile" accept="image/*" hidden></label>
      <button class="sfa-btn gold" id="sfaSave" disabled>Save</button>
    </div>
    <div class="sfa-msg" id="sfaMsg" role="status"></div>
    <div class="sfa-foot">
      ${user.photoURL ? `<button class="sfa-link" id="sfaRemove">Remove photo</button>` : "<span></span>"}
      <button class="sfa-link" id="sfaCancel" style="text-decoration:none">Cancel</button>
    </div></div>`;
  document.body.appendChild(ov);
  const $ = id => ov.querySelector("#" + id);
  const stage = $("sfaStage"), msg = (t, err) => { $("sfaMsg").textContent = t; $("sfaMsg").classList.toggle("err", !!err); };
  const empty = $("sfaEmpty");
  if (user.photoURL) {
    const im = new Image(); im.alt = ""; im.referrerPolicy = "no-referrer";
    im.style.cssText = "width:100%;height:100%;object-fit:cover;position:static";
    im.onerror = () => { im.remove(); empty.hidden = false; };
    im.src = user.photoURL; empty.hidden = true; stage.appendChild(im);
  }
  empty.innerHTML = `<div><b>${name[0].toUpperCase().replace(/[<>&"]/g, "")}</b>Choose a photo to get started</div>`;

  let img = null, scale = 1, base = 1, x = 0, y = 0, objUrl = null;
  const clamp = () => {
    const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
    x = Math.min(0, Math.max(VIEW - w, x)); y = Math.min(0, Math.max(VIEW - h, y));
  };
  const draw = () => { clamp(); img.style.transform = `translate(${x}px,${y}px) scale(${scale})`; };

  ov.querySelector("label.sfa-btn").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("sfaFile").click(); } });
  $("sfaFile").addEventListener("change", e => {
    const f = e.target.files[0]; if (!f) return;
    if (!f.type.startsWith("image/")) return msg("Please choose an image file.", true);
    if (f.size > 15e6) return msg("That image is over 15 MB. Try a smaller one.", true);
    if (objUrl) URL.revokeObjectURL(objUrl);
    objUrl = URL.createObjectURL(f);
    const im = new Image();
    im.onload = () => {
      stage.querySelectorAll("img").forEach(n => n.remove()); empty.hidden = true;
      img = im; img.alt = ""; img.draggable = false; stage.appendChild(img);
      base = VIEW / Math.min(im.naturalWidth, im.naturalHeight);
      scale = base; $("sfaZoom").value = 1;
      x = (VIEW - im.naturalWidth * scale) / 2; y = (VIEW - im.naturalHeight * scale) / 2;
      draw(); $("sfaZoomRow").hidden = false; $("sfaSave").disabled = false; msg("");
    };
    im.onerror = () => msg("Couldn't read that image. Try a JPG or PNG.", true);
    im.src = objUrl;
  });
  $("sfaZoom").addEventListener("input", e => {
    if (!img) return;
    const old = scale, cx = VIEW / 2, cy = VIEW / 2;
    scale = base * +e.target.value;
    x = cx - (cx - x) * (scale / old); y = cy - (cy - y) * (scale / old);   // zoom around the centre
    draw();
  });
  let drag = null;
  stage.addEventListener("pointerdown", e => { if (!img) return; drag = { sx: e.clientX, sy: e.clientY, x, y }; stage.setPointerCapture(e.pointerId); });
  stage.addEventListener("pointermove", e => { if (!drag) return; const k = VIEW / stage.clientWidth; x = drag.x + (e.clientX - drag.sx) * k; y = drag.y + (e.clientY - drag.sy) * k; draw(); });
  stage.addEventListener("pointerup", () => drag = null);
  stage.addEventListener("wheel", e => { if (!img) return; e.preventDefault(); const z = $("sfaZoom"); z.value = Math.min(3, Math.max(1, +z.value - e.deltaY * 0.002)); z.dispatchEvent(new Event("input")); }, { passive: false });

  const close = () => { if (objUrl) URL.revokeObjectURL(objUrl); ov.remove(); open = false; removeEventListener("keydown", onKey); };
  const onKey = e => { if (e.key === "Escape") close(); };
  addEventListener("keydown", onKey);
  ov.addEventListener("click", e => { if (e.target === ov) close(); });
  $("sfaCancel").onclick = close;

  async function apply(url) {
    await updateProfile(user, { photoURL: url || null });
    await updateDoc(doc(db, "users", user.uid), { photoURL: url || "" }).catch(err => console.warn("users doc:", err));
    dispatchEvent(new CustomEvent("sf:avatar", { detail: { url: url || "" } }));
  }
  $("sfaSave").onclick = async () => {
    if (!img) return;
    $("sfaSave").disabled = true; msg("Uploading…");
    try {
      const c = document.createElement("canvas"); c.width = c.height = OUT;
      const k = OUT / VIEW, ctx = c.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, x * k, y * k, img.naturalWidth * scale * k, img.naturalHeight * scale * k);
      const blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.88));
      const fd = new FormData();
      fd.append("file", blob, "avatar.jpg"); fd.append("upload_preset", CLD_PRESET); fd.append("folder", "studyflow/avatars");
      const res = await fetch(`https://api.cloudinary.com/v1_1/${CLD_CLOUD}/image/upload`, { method: "POST", body: fd });
      const j = await res.json().catch(() => ({}));
      if (!res.ok || !j.secure_url) throw new Error(j.error?.message || "Upload failed");
      await apply(j.secure_url);
      close();
    } catch (err) {
      console.error(err); msg("Couldn't save your photo. Check your connection and try again.", true); $("sfaSave").disabled = false;
    }
  };
  $("sfaRemove")?.addEventListener("click", async () => {
    try { await apply(""); close(); } catch (err) { console.error(err); msg("Couldn't remove the photo. Try again.", true); }
  });
  setTimeout(() => ov.querySelector(".sfa-btn")?.focus(), 30);
}

// Draw a user's avatar into an element: photo if it loads, otherwise their initial.
export function paintAvatar(el, name, url) {
  const initial = ((name || "?").trim()[0] || "?").toUpperCase();
  el.textContent = initial;
  if (!/^https:\/\//i.test(url || "")) return;
  const im = new Image(); im.alt = ""; im.referrerPolicy = "no-referrer";
  im.onload = () => { el.textContent = ""; el.appendChild(im); };
  im.src = url;
}
