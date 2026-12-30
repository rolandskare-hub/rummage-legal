// Fridge wheel, the page. It uses the app's own scan service, through the server function creator-wheel, with a guest
// account made for this one scan. The code in the link (after the #, so no server log sees it) opens that function. After the read
// that account and its photos are deleted. Food rules stay on this phone: every dinner is filtered here (core.js).
(() => {
  "use strict";
  const C = window.WheelCore, $ = (i) => document.getElementById(i);
  const URL_ = "https://mdcpmzeagmaktthjsxzx.supabase.co", KEY = "sb_publishable_G_nm9Aura-wtk6yZGvZSWQ_Eu8_vNOJ";
  const SPOTS = [["Fridge", "shelves"], ["Drawers", "drawers"], ["Door", "door"]];
  const COLORS = ["#64b0e4", "#f7de74", "#8ce6b1"];
  const show = (id) => { for (const m of ["nolink", "rules", "add", "play", "done"]) $(m).hidden = m !== id; scrollTo(0, 0); };
  class Say extends Error {} // its text is for the person

  // ---------- what this phone remembers ----------
  // A browser that keeps nothing (private mode) still works for as long as the page is open: mem.
  const box = (area) => {
    const mem = {};
    return {
      get(k) { if (k in mem) return mem[k]; try { return JSON.parse(area().getItem("wheel_" + k)); } catch { return null; } },
      set(k, v) { try { v === null ? area().removeItem("wheel_" + k) : area().setItem("wheel_" + k, JSON.stringify(v)); delete mem[k]; } catch { mem[k] = v; } },
    };
  };
  const store = box(() => localStorage), tab = box(() => sessionStorage);
  /** The food rules as they are saved right now, in this tab or another. null = not asked yet, or unreadable: ask. */
  const rulesNow = () => { const r = store.get("rules"); return Array.isArray(r) && r.every((x) => typeof x === "string" && Object.prototype.hasOwnProperty.call(C.LABELS, x)) ? [...new Set(r)].sort() : null; };
  /** A saved wheel counts only when it is whole, less than a day old and made for exactly the food rules of this moment. */
  function good(f) {
    const r = rulesNow();
    return !!(r && f && Array.isArray(f.rules) && f.rules.join() === r.join() && Date.now() - f.on < 86400000 && Number.isInteger(f.at) && f.at >= 0
      && Array.isArray(f.slices) && f.slices.length >= 3 && f.slices.every((x) => C.NAMES.has(x)) && Array.isArray(f.sets) && f.sets.length
      && f.sets.every((s) => s && Array.isArray(s.pick) && s.pick.length === 3 && s.pick.every((x) => f.slices.includes(x)) && Array.isArray(s.dinners) && s.dinners.length === 3
        && s.dinners.every((d) => d && typeof d.name === "string" && typeof d.hero_image_url === "string" && Number.isFinite(d.minutes)) && C.allowed(s.dinners, r).length === 3));
  }
  let fridge = null;
  function keep(f) { fridge = f && good(f) ? f : null; store.set("fridge", fridge); return !!fridge; }

  // ---------- talking to the server ----------
  // Left during a scan: the guest is being deleted, so nothing more may be sent for it, also not when the browser brings this
  // very page back later (Back). Its token still works for up to an hour: a photo sent then would have no owner.
  let leftPage = false; const live = new Set();
  async function call(path, { token, method = "GET", body, type, ms = 60000, headers = {}, keepalive = false } = {}) {
    if (leftPage && !keepalive) throw new Error("left");
    const stop = new AbortController(), t = setTimeout(() => stop.abort(), ms); live.add(stop);
    try {
      const raw = body instanceof Blob;
      const r = await fetch(URL_ + path, { method, keepalive, signal: stop.signal, body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
        headers: { apikey: KEY, authorization: "Bearer " + (token || KEY), ...(body === undefined ? {} : { "content-type": type || "application/json" }), ...headers } });
      const text = await r.text();
      let data = null; try { data = text ? JSON.parse(text) : null; } catch {}
      if (!r.ok) throw Object.assign(new Error("HTTP " + r.status), { status: r.status, code: data && (data.error_code || data.code), reason: data && data.reason });
      return data;
    } finally { clearTimeout(t); live.delete(stop); }
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const tries = async (n, job) => { for (let i = 0; ; i++) try { return await job(i); } catch (e) { if (i + 1 >= n || leftPage || e instanceof Say || [401, 403, 410, 429].includes(e.status)) throw e; await wait(1500 * (i + 1)); } };

  /** The server function behind this page: "check" (may this link make a wheel now?), "scan", "delete". */
  const door = (what, o = {}) => call("/functions/v1/creator-wheel", { ...o, method: "POST", body: { do: what, ...(what === "delete" ? {} : { code: linkCode() }), ...o.body } });
  const isCode = (c) => typeof c === "string" && /^[\w-]{12,64}$/.test(c);
  /** The code of the link this page was opened with, or else the last one the server said yes to. */
  function linkCode() { const c = location.hash.slice(1); if (isCode(c)) return c; const old = store.get("code"); return isCode(old) ? old : null; }

  const askDoor = async () => { const c = linkCode(); await door("check"); store.set("code", c); };
  const CLOSED = { wheel_code: "This link doesn't work anymore. Ask us for a new one.", wheel_off: "The wheel is off right now. Try again later.", wheel_limit: "That's all the wheels for today. Try again tomorrow." };

  // ---------- guest accounts still to delete ----------
  // Written down the moment the account exists, crossed off only when the server says it is gone. What is left over (page
  // closed, no connection) is tried again on every visit. One younger than five minutes may be a scan in another tab.
  const owed = { all: () => { const l = store.get("owed"); return Array.isArray(l) ? l.filter((x) => x && typeof x.a === "string" && typeof x.id === "string") : []; },
    put(x) { store.set("owed", [...owed.all().filter((y) => y.id !== x.id), x]); }, drop(id) { store.set("owed", owed.all().filter((y) => y.id !== id)); } };
  const erase = (token, keepalive) => door("delete", { token, keepalive });
  /** true = the account and its photos are gone. A certain "gone" is a done delete, a 410 of our own server function (the
   *  token is right, its account does not exist), or a sign-in service that knows no such token or account. Any other 400 is not. */
  const GONE = ["refresh_token_not_found", "session_not_found", "user_not_found"];
  async function remove(x) {
    try { await tries(3, () => erase(x.a)); owed.drop(x.id); return true; } catch (e) { if (e.status === 410) { owed.drop(x.id); return true; } if (e.status !== 401) return false; }
    try { // 401: gone already, or the hour of this token is over
      const s = await call("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: x.r } });
      if (!s || !s.access_token) return false;
      const y = { ...x, a: s.access_token, r: s.refresh_token }; owed.put(y);
      try { await tries(3, () => erase(y.a)); owed.drop(x.id); return true; } catch (e) { if (e.status !== 410) return false; owed.drop(x.id); return true; } // else it is still there: keep it on the list
    } catch (e) { if (GONE.includes(e.code)) { owed.drop(x.id); return true; } return false; }
  }
  const ended = new Set(), due = (x) => ended.has(x.id) || Date.now() - x.on > 300000;
  const showOwed = () => { $("owed").hidden = !owed.all().some(due); };
  async function sweep() { showOwed(); for (const x of owed.all()) if (due(x) && !(scanning && scanning.id === x.id)) await remove(x); showOwed(); setTimeout(sweep, 60000); }
  let scanning = null; // the account of the scan that is running: a page that closes sends its delete on the way out
  sweep();
  addEventListener("pagehide", () => {
    if (!busy) return;
    leftPage = true; for (const s of live) s.abort();
    if (scanning) erase(scanning.a, true).catch(() => {});
  });
  addEventListener("pageshow", (e) => { if (e.persisted && leftPage) location.reload(); });

  // The catalog with its current allergy tags, read fresh for each fridge. If any part of it fails, there are no dinners at all.
  async function loadDinners(token) {
    const q = "/rest/v1/recipes?select=id,name,minutes,cuisine,top_rank,hero_image_url,photo_score,contains_allergens,diet_tags,recipe_ingredients(name,optional)&source=eq.curated&course=eq.dinner&minutes=lte.40&photo_score=gte.85&hero_image_url=not.is.null&order=id";
    const pages = await Promise.all([0, 1, 2, 3, 4].map((p) => tries(3, () => call(`${q}&limit=1000&offset=${p * 1000}`, { token }))));
    const all = pages.flat();
    if (!all.length || !all.every((d) => d && d.id && Array.isArray(d.recipe_ingredients))) throw new Error("dinners");
    return all;
  }

  // ---------- photos ----------
  // Each photo is made small the moment it comes in, one at a time: three full-size ones at once can crash a phone's browser.
  // The small ones stay in this tab until the scan is done, because opening the camera can make an Android phone reload the page.
  const photos = [null, null, null]; // { blob, url }
  async function shrink(file, wide, quality) {
    const img = new Image(), url = URL.createObjectURL(file);
    try {
      img.src = url; await img.decode();
      const k = Math.min(1, wide / img.naturalWidth), c = document.createElement("canvas");
      c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const blob = await new Promise((r) => c.toBlob(r, "image/jpeg", quality));
      c.width = c.height = 0;
      if (!blob) throw new Error("jpeg");
      return blob;
    } finally { img.src = ""; URL.revokeObjectURL(url); }
  }
  const asText = (blob) => new Promise((r) => { const f = new FileReader(); f.onload = () => r(f.result); f.onerror = () => r(null); f.readAsDataURL(blob); });
  function place(i, blob) { if (photos[i]) URL.revokeObjectURL(photos[i].url); photos[i] = blob ? { blob, url: URL.createObjectURL(blob) } : null; }
  function forget() { for (let i = 0; i < 3; i++) { place(i, null); tab.set("photo" + i, null); } }
  let making = 0, line = Promise.resolve();
  function put(i, file) {
    making++; bad(); drawAdd();
    line = line.then(async () => {
      try { const blob = await shrink(file, 1568, 0.85); place(i, blob); tab.set("photo" + i, null); const t = await asText(blob); try { sessionStorage.setItem("wheel_photo" + i, JSON.stringify(t)); } catch { /* no room: only a reload would miss it */ } making--; drawAdd(false); }
      catch { making--; drawAdd(false); bad(`The ${SPOTS[i][0].toLowerCase()} photo didn't open. Take it again.`); }
    });
  }
  async function restore() {
    for (let i = 0; i < 3; i++) { const t = tab.get("photo" + i); if (typeof t !== "string" || !t.startsWith("data:image/jpeg;base64,") || photos[i]) continue; try { const s = atob(t.slice(23)), b = new Uint8Array(s.length); for (let j = 0; j < s.length; j++) b[j] = s.charCodeAt(j); place(i, new Blob([b], { type: "image/jpeg" })); } catch { tab.set("photo" + i, null); } }
  }

  /** Three photos in, food names and dinners out. The guest account goes away whatever happens. */
  async function readFridge() {
    const shots = photos.map((p) => p.blob);
    await tries(2, askDoor); // before an account is made or a photo is sent
    const guest = await tries(2, () => call("/auth/v1/signup", { method: "POST", body: { data: { known: "creator-wheel" } } }));
    const token = guest && guest.access_token, me = guest && guest.user && guest.user.id;
    if (!token || !me) throw new Error("guest");
    const account = { id: me, a: token, r: guest.refresh_token, on: Date.now() };
    owed.put(account); scanning = account;
    try {
      const dinners = loadDinners(token); dinners.catch(() => {});
      const [scan] = await tries(2, () => call("/rest/v1/scans", { token, method: "POST", body: { deep_scan: false, user_id: me }, headers: { prefer: "return=representation" } }));
      const sent = await Promise.allSettled(shots.map(async (blob, i) => {
        const k = `${me}/${scan.id}/${i}.jpg`;
        await tries(3, async (n) => call("/storage/v1/object/scan-photos/" + k, { token, method: "POST", type: "image/jpeg", headers: { "x-upsert": "true" }, body: n ? await shrink(blob, 1024, 0.7) : blob }));
        await tries(3, () => call("/rest/v1/scan_photos", { token, method: "POST", body: { scan_id: scan.id, storage_key: k, zone: SPOTS[i][1], photo_order: i } }).catch((e) => { if (e.code !== "23505" && e.status !== 409) throw e; }));
      }));
      // all three have ended before anything is thrown: nothing may still be on its way when the account is deleted
      const lost = sent.find((s) => s.status === "rejected"); if (lost) throw lost.reason;
      const done = await door("scan", { token, body: { scan_id: scan.id }, ms: 120000 });
      if (!done || done.status !== "ready") throw Object.assign(new Error("scan"), { status: 503 });
      const items = await tries(3, () => call(`/rest/v1/detected_items?select=name&included=is.true&scan_id=eq.${scan.id}`, { token }));
      return { found: (items || []).map((x) => x.name), dinners: await dinners };
    } finally { await remove(account); ended.add(me); scanning = null; showOwed(); }
  }

  // ---------- food rules ----------
  let picked = new Set();
  function drawRules() {
    picked = new Set(rulesNow() || []); $("chips").innerHTML = "";
    const label = () => { $("rulesOk").textContent = picked.size ? "Save" : "I eat everything"; };
    for (const k of [...Object.keys(C.ALLERGY), ...C.DIETS]) {
      const b = document.createElement("button"); b.type = "button"; b.textContent = C.LABELS[k]; b.setAttribute("aria-pressed", picked.has(k));
      b.onclick = () => { picked.has(k) ? picked.delete(k) : picked.add(k); b.setAttribute("aria-pressed", picked.has(k)); label(); };
      $("chips").append(b);
    }
    label(); show("rules");
  }
  $("rulesOk").onclick = () => { store.set("rules", [...picked].sort()); keep(null); drawAdd(); };
  $("editRules").onclick = drawRules;
  // another tab changed the rules: whatever is on this screen may be wrong for them
  addEventListener("storage", (e) => { if (e.key === "wheel_rules" && !busy) open(); });

  // ---------- three photos ----------
  const CAM = '<svg viewBox="0 0 24 24" fill="none" stroke="#1f6fae" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true"><path d="M3 8h4l2-3h6l2 3h4v11H3z"/><circle cx="12" cy="13" r="3.6"/></svg>';
  let busy = false;
  const bad = (t) => { $("bad").textContent = t || ""; $("bad").hidden = !t; };
  function drawAdd(open = true) { // open = false: only redraw, the person may be on another page
    $("shots").innerHTML = "";
    SPOTS.forEach(([name], i) => {
      const l = document.createElement("label"), inp = document.createElement("input"), s = document.createElement("span");
      l.innerHTML = CAM; s.textContent = name; inp.type = "file"; inp.accept = "image/*"; inp.setAttribute("capture", "environment"); inp.setAttribute("aria-label", photos[i] ? `${name}: take again` : `${name}: take a photo`);
      inp.disabled = busy; inp.onchange = () => { if (inp.files[0]) put(i, inp.files[0]); };
      if (photos[i]) { l.className = "on"; l.style.backgroundImage = `url("${photos[i].url}")`; }
      l.append(s, inp); $("shots").append(l);
    });
    $("fill").disabled = busy || making > 0 || photos.some((p) => !p);
    $("fill").textContent = busy ? "Finding your food..." : making ? "One moment..." : "Agree and fill my wheel";
    $("saved").disabled = $("editRules").disabled = busy || making > 0;
    if (open && $("add").hidden) show("add");
  }
  $("saved").onclick = () => $("many").click();
  $("many").onchange = () => {
    const files = [...$("many").files].slice(0, 3); $("many").value = "";
    if (files.length === 3) return files.forEach((f, i) => put(i, f));
    const free = [0, 1, 2].filter((i) => !photos[i]); files.forEach((f, n) => put(free[n] ?? n, f));
  };
  $("fill").onclick = async () => {
    if (busy || making || photos.some((p) => !p)) return;
    const rules = rulesNow(); if (!rules) return drawRules();
    busy = true; bad(); drawAdd();
    try {
      const { found, dinners } = await readFridge(), p = C.plan(found, dinners, rules);
      busy = false;
      if (!p.sets.length) throw new Say(found.length ? "Not enough food for a dinner. Take fuller photos." : "No food found. Try brighter photos.");
      if (!keep({ slices: p.slices, sets: p.sets, rules, at: 0, on: Date.now() })) return open(); // the rules changed in another tab meanwhile
      forget(); start();
    } catch (e) {
      busy = false; drawAdd();
      bad(e instanceof Say ? e.message : e && CLOSED[e.reason] ? CLOSED[e.reason] : e && e.status === 429 ? "Too many tries. Wait an hour." : e && e.status >= 500 ? "That didn't work. Try again later." : "That didn't work. Check your connection and try again.");
    }
  };

  // ---------- the wheel ----------
  const calm = matchMedia("(prefers-reduced-motion:reduce)").matches;
  let left = [], got = [], order = [], set = null, rot = 0, spinning = false;
  const at = (a, r) => [200 + r * Math.cos(a * Math.PI / 180), 200 + r * Math.sin(a * Math.PI / 180)].map((v) => v.toFixed(2)).join(" ");
  const turn = () => { $("disc").style.transform = `rotate(${rot}deg)`; };
  function draw() {
    const n = left.length, a = 360 / n; // every name was checked against core.js's own list (good), never photo text
    $("disc").innerHTML = left.map((f, i) => {
      const c = i === n - 1 && n % 3 === 1 && n > 1 ? "#f4a58a" : COLORS[i % 3], m = (i + 0.5) * a;
      const shape = n === 1 ? `<circle cx="200" cy="200" r="192" fill="${c}"/>` : `<path d="M200 200L${at(i * a, 192)}A192 192 0 ${a > 180 ? 1 : 0} 1 ${at((i + 1) * a, 192)}Z" fill="${c}"/>`;
      return `${shape}<text transform="rotate(${m} 200 200)" x="366" y="200" text-anchor="end" dominant-baseline="central" font-size="19" font-family="-apple-system,Segoe UI,Roboto,Arial,sans-serif" fill="#111">${f}</text>`;
    }).join("");
    turn();
  }
  function slots() {
    $("slots").innerHTML = "";
    for (let i = 0; i < 3; i++) { const d = document.createElement("div"); d.textContent = got[i] || i + 1; if (got[i]) { d.style.background = COLORS[i]; d.style.color = "#16202a"; if (i === got.length - 1) d.className = "hit"; } $("slots").append(d); }
  }
  function start() {
    if (!keep(fridge)) return open();
    set = fridge.sets[fridge.at % fridge.sets.length]; left = fridge.slices.slice(); got = []; spinning = false; rot = Math.random() * 360;
    order = set.pick.slice().sort(() => Math.random() - 0.5);
    set.dinners.forEach((d) => { new Image().src = d.hero_image_url; });
    draw(); slots(); $("say").textContent = "Spin for dinner"; $("spin").textContent = "Spin"; $("spin").disabled = false; show("play");
  }
  function finish() {
    if (!keep({ ...fridge, at: fridge.at + 1 })) return open();
    $("combo").textContent = got.join(" + "); $("ideas").innerHTML = "";
    for (const d of set.dinners) {
      const a = document.createElement("article"), i = document.createElement("img"), b = document.createElement("div"), h = document.createElement("h2"), s = document.createElement("span");
      i.src = d.hero_image_url; i.alt = ""; h.textContent = d.name; s.textContent = `${d.minutes} minutes` + (Array.isArray(d.uses) && d.uses.length < 3 ? ` · ${d.uses.join(", ")}` : "");
      b.append(h, s); a.append(i, b); $("ideas").append(a);
    }
    show("done");
  }
  function spin() {
    if (spinning || got.length > 2) return;
    spinning = true; $("spin").disabled = true; $("say").textContent = "Spinning...";
    const mine = got, f = order[got.length], i = left.indexOf(f), a = 360 / left.length, from = rot, stop = -(i + 0.5) * a + (Math.random() - 0.5) * a * 0.7;
    const to = from + ((stop - from) % 360 + 360) % 360 + 360 * (calm ? 0 : 5), ms = calm ? 400 : 4300, t0 = performance.now(); let tick = Math.floor(from / a);
    const step = (t) => {
      if (mine !== got) return; // another wheel was started meanwhile
      const p = Math.min(1, Math.max(0, (t - t0) / ms)); rot = from + (to - from) * (1 - (1 - p) ** 3.4); turn();
      const k = Math.floor(rot / a); $("arrow").style.transform = k !== tick ? "rotate(-9deg)" : ""; tick = k;
      if (p < 1) return requestAnimationFrame(step);
      $("arrow").style.transform = ""; got.push(f); slots(); $("say").textContent = f + "!";
      setTimeout(() => {
        if (mine !== got) return;
        spinning = false; if (got.length > 2) return finish();
        left = left.filter((x) => x !== f); draw(); $("spin").textContent = got.length === 2 ? "Last spin" : "Spin again"; $("spin").disabled = false;
      }, got.length > 2 ? 1500 : 900);
    };
    requestAnimationFrame(step);
  }
  $("spin").onclick = $("wheel").onclick = spin; $("again").onclick = start;
  $("fresh1").onclick = $("fresh2").onclick = () => { got = []; spinning = false; forget(); bad(); drawAdd(); };

  // A saved fridge opens straight on the wheel, so the photos can be done before filming.
  function open() {
    got = []; spinning = false;
    if (!linkCode()) return show("nolink");
    if (!rulesNow()) { keep(null); return drawRules(); }
    if (keep(store.get("fridge"))) return start();
    drawAdd();
    askDoor().catch((e) => { if (CLOSED[e.reason] && !busy) bad(CLOSED[e.reason]); }); // said before three photos are taken; no answer: the button asks again
  }
  addEventListener("hashchange", () => location.reload()); // another link opened in the same tab
  restore().then(open);
})();
