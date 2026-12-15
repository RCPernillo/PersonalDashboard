/* ═══ ARCHIVERO · SPOTIFY (reproductor "ahora sonando" estilo iPod) + control ═══
   Solo queda el fólder SPOTIFY: muestra la CARÁTULA CUADRADA de la canción en
   reproducción y consulta la API cada 2 s.

   La canción en reproducción SOLO la da la API con sesión de usuario
   (OAuth Authorization Code + PKCE, permiso user-read-currently-playing).
   Eso exige redirigir a accounts.spotify.com y volver, lo cual funciona en una
   PÁGINA WEB REAL (p. ej. GitHub Pages) o en la app nativa, NO dentro del lienzo
   de la vista previa de Claude. El Client ID es público; NUNCA va el secreto. */
"use strict";

const Cabinet = (() => {
  const $ = (id) => document.getElementById(id);

  /* ── pestañas (solo SPOTIFY, pero se mantiene el mecanismo) ── */
  function initTabs() {
    document.querySelectorAll(".tab").forEach(tab => {
      tab.addEventListener("click", () => {
        document.querySelectorAll(".tab").forEach(t =>
          t.classList.toggle("active", t === tab));
        const f = tab.dataset.folder;
        document.querySelectorAll(".folder").forEach(el =>
          el.hidden = el.id !== "folder-" + f);
      });
    });
  }

  /* ─────────────────── SPOTIFY · OAuth PKCE + ahora sonando ─────────────── */
  const SP = {
    CLIENT_ID: "1e69f9c79c434985b671bf24f1caf057", // público (PKCE, sin secreto)
    SCOPES: "user-read-currently-playing user-read-playback-state",
    AUTH: "https://accounts.spotify.com/authorize",
    TOKEN: "https://accounts.spotify.com/api/token",
    NOW: "https://api.spotify.com/v1/me/player/currently-playing",
    /* Debe coincidir EXACTO con una Redirect URI registrada en el dashboard
       de Spotify. En GitHub Pages, /PersonalDashboard/ y …/index.html son la
       misma página: se normaliza a la carpeta. */
    redirect() {
      const p = location.pathname;
      return location.origin +
        (location.hostname.endsWith("github.io") ? p.replace(/index\.html$/, "") : p);
    },
    get(k) { try { return localStorage.getItem(k); } catch (_) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (_) {} },
    rm(k) { try { localStorage.removeItem(k); } catch (_) {} }
  };

  function status(txt) { const e = $("sp-status"); if (e) e.textContent = txt; }

  /* base64url de un ArrayBuffer */
  function b64url(buf) {
    const a = new Uint8Array(buf);
    let s = "";
    for (let i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function randVerifier() {
    const a = new Uint8Array(64);
    crypto.getRandomValues(a);
    return b64url(a.buffer);
  }
  async function challenge(verifier) {
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
    return b64url(digest);
  }

  function framed() {
    try { return window.self !== window.top; } catch (_) { return true; }
  }

  async function login() {
    // Dentro de un iframe (vista previa de Claude) Spotify no deja mostrar su
    // login y la redirección no puede volver: avisar en vez de dejar la
    // pantalla en blanco.
    if (framed()) {
      note = "ABRE EL TABLERO EN SU PROPIA PÁGINA PARA CONECTAR";
      status(note); return;
    }
    try {
      const verifier = randVerifier();
      SP.set("sp_verifier", verifier);
      const code_challenge = await challenge(verifier);
      const p = new URLSearchParams({
        client_id: SP.CLIENT_ID,
        response_type: "code",
        redirect_uri: SP.redirect(),
        code_challenge_method: "S256",
        code_challenge,
        scope: SP.SCOPES
      });
      location.href = SP.AUTH + "?" + p.toString();
    } catch (_) {
      status("NO SE PUDO INICIAR SESIÓN AQUÍ");
    }
  }

  function storeToken(j) {
    if (j.access_token) SP.set("sp_access", j.access_token);
    if (j.refresh_token) SP.set("sp_refresh", j.refresh_token);
    if (j.expires_in) SP.set("sp_expires", String(Date.now() + (j.expires_in - 60) * 1000));
  }

  async function exchangeCode(code) {
    const body = new URLSearchParams({
      client_id: SP.CLIENT_ID,
      grant_type: "authorization_code",
      code,
      redirect_uri: SP.redirect(),
      code_verifier: SP.get("sp_verifier") || ""
    });
    const r = await fetch(SP.TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body
    });
    if (!r.ok) throw new Error("token " + r.status);
    storeToken(await r.json());
    SP.rm("sp_verifier");
  }

  async function refresh() {
    const rt = SP.get("sp_refresh");
    if (!rt) return false;
    const body = new URLSearchParams({
      client_id: SP.CLIENT_ID,
      grant_type: "refresh_token",
      refresh_token: rt
    });
    try {
      const r = await fetch(SP.TOKEN, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body
      });
      if (!r.ok) {
        // 400/401 = sesión revocada o caducada de verdad → pedir login otra vez
        if (r.status === 400 || r.status === 401) clearSession();
        return false;
      }
      storeToken(await r.json());
      return true;
    } catch (_) { return false; }        // red caída: se conserva la sesión
  }

  function clearSession() {
    ["sp_access", "sp_refresh", "sp_expires"].forEach(k => SP.rm(k));
  }

  async function token() {
    const exp = +(SP.get("sp_expires") || 0);
    if (SP.get("sp_access") && Date.now() < exp) return SP.get("sp_access");
    if (await refresh()) return SP.get("sp_access");
    return null;
  }

  function fmt(ms) {
    const s = Math.max(0, Math.floor((ms || 0) / 1000));
    return Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }

  let lastArt = null;
  function paint(data) {
    const art = $("sp-art"), track = $("sp-track"), artist = $("sp-artist"),
          album = $("sp-album"),
          fill = $("sp-bar-fill"), cur = $("sp-cur"), dur = $("sp-dur");

    if (!data || !data.item) {           // 204 o sin pista: nada sonando
      track.textContent = "NADA EN REPRODUCCIÓN";
      artist.textContent = "—";
      album.textContent = "";
      fill.style.width = "0%";
      cur.textContent = "0:00"; dur.textContent = "0:00";
      if (lastArt !== "") { art.style.backgroundImage = ""; art.classList.remove("has"); lastArt = ""; }
      status(""); return;
    }

    const it = data.item;
    const imgs = (it.album && it.album.images) || [];
    const url = imgs.length ? imgs[0].url : "";
    if (url !== lastArt) {               // solo redibuja la carátula si cambió
      art.style.backgroundImage = url ? 'url("' + url + '")' : "";
      art.classList.toggle("has", !!url);
      lastArt = url;
    }
    track.textContent = it.name || "—";
    artist.textContent = (it.artists || []).map(a => a.name).join(", ") || "—";
    album.textContent = (it.album && it.album.name) || "";
    const prog = data.progress_ms || 0, total = it.duration_ms || 1;
    fill.style.width = Math.min(100, prog / total * 100) + "%";
    cur.textContent = fmt(prog); dur.textContent = fmt(total);
    status(data.is_playing ? "♪ EN VIVO" : "EN PAUSA");
  }

  let note = "";                         // aviso que sobrevive al repintado
  function setConnected(on) {
    $("sp-foot").hidden = !!on;          // con sesión: el botón desaparece
    if (!on) {                           // sin sesión: placeholder neutro
      paint(null);
      $("sp-track").textContent = "SPOTIFY";
      $("sp-artist").textContent = "SIN CONECTAR";
      status(note);
    }
  }

  let busy = false, pauseUntil = 0;
  async function poll() {
    if (busy || document.hidden || Date.now() < pauseUntil) return;
    // BLACK-OFF (22:00–05:00): pantalla negra, no tiene caso consultar toda la noche
    if (typeof Theme !== "undefined" && Theme.current === "off") return;
    busy = true;                         // nunca dos consultas encimadas
    try {
      const tk = await token();
      if (!tk) {
        if (SP.get("sp_refresh")) {      // hay sesión, solo falló la red
          setConnected(true); status("SIN CONEXIÓN");
        } else setConnected(false);
        return;
      }
      setConnected(true);
      const r = await fetch(SP.NOW, { headers: { Authorization: "Bearer " + tk } });
      if (r.status === 204) { paint(null); return; }       // nada sonando
      if (r.status === 401) {                              // token vencido/revocado
        if (!(await refresh()) && !SP.get("sp_refresh")) setConnected(false);
        return;
      }
      if (r.status === 429) {                              // límite de Spotify: pausa
        pauseUntil = Date.now() + (+r.headers.get("Retry-After") || 10) * 1000;
        status("ESPERANDO A SPOTIFY…");
        return;
      }
      if (!r.ok) { status("ERROR " + r.status); return; }
      paint(await r.json());
    } catch (_) {
      status("SIN CONEXIÓN");
    } finally {
      busy = false;
    }
  }

  let polling = false;
  async function initSpotify() {
    $("sp-auth").addEventListener("click", () => { note = ""; login(); });

    // ¿volvimos del login con ?code=… (o ?error=…) en la URL?
    const q = new URLSearchParams(location.search);
    if (q.get("code")) {
      status("CONECTANDO…");
      try { await exchangeCode(q.get("code")); }
      catch (_) { note = "FALLÓ LA CONEXIÓN · INTENTA DE NUEVO"; }
      history.replaceState({}, "", SP.redirect());
    } else if (q.get("error")) {
      note = "SPOTIFY: PERMISO NO CONCEDIDO";
      history.replaceState({}, "", SP.redirect());
    }

    poll();
    if (!polling) { polling = true; setInterval(poll, 2000); } // consulta cada 2 s
  }

  /* ── fila de control: LUZ (stub) + BOCINA ── */
  function initControls() {
    $("btn-light").addEventListener("click", () => {
      if (!(window.Android && Android.toggleLight)) {
        $("hw-status").textContent = "SIN PUENTE NATIVO"; return;
      }
      try {
        const st = JSON.parse(Android.toggleLight());
        const label = st.on ? "ENCENDIDA" : "APAGADA";
        $("btn-light").textContent =
          "LUZ · " + label + (st.stub ? " (SIMULADA)" : "");
        $("btn-light").classList.toggle("on", !!st.on);
      } catch (_) {
        $("hw-status").textContent = "ERROR DE LUZ";
      }
    });

    $("btn-speaker").addEventListener("click", () => {
      if (window.Android && Android.connectSpeaker) {
        $("hw-status").textContent = "CONECTANDO BOCINA…";
        Android.connectSpeaker();
      } else {
        $("hw-status").textContent = "SIN PUENTE NATIVO";
      }
    });

    window.onSpeakerStatus = (msg) => {
      $("hw-status").textContent = msg.toUpperCase();
    };
  }

  function init() {
    initTabs();
    initSpotify();
    initControls();
  }

  return { init };
})();
