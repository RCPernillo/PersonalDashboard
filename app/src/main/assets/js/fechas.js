/* ═══ FECHAS · días festivos de Guatemala + fechas personales ═══
   Festivos: Código de Trabajo art. 127. Semana Santa se calcula cada año
   (Pascua, algoritmo gregoriano anónimo). Por la Ley de Turismo Interno
   (Decreto 42-2010), el 1 de mayo, el 30 de junio y el 20 de octubre se
   trasladan: martes/miércoles → lunes anterior; jueves/viernes → lunes
   siguiente.

   FECHAS PERSONALES (cumpleaños, aniversario…): NO van en el código, porque
   el repositorio y la página son públicos. Viven solo en el navegador del
   dispositivo (localStorage). Se cargan UNA vez abriendo el tablero con:
     …/#fechas=01.02.corazon.Ejemplo|15.08.pastel.Otro%20ejemplo
   (día.mes.icono.nombre, separados por |). El fragmento # nunca viaja al
   servidor y se borra de la barra en cuanto se guarda.
   #fechas=borrar las elimina. Iconos: arbol corazon pastel cruz estrella. */
"use strict";

const Fechas = (() => {
  const KEY = "tablero.fechas";

  /* Íconos pixel 7×7 (estilo matriz de puntos del reloj), en currentColor. */
  const ICONS = {
    arbol:    ["...#...", "..###..", ".#####.", "..###..", ".#####.", "#######", "...#..."],
    corazon:  [".##.##.", "#######", "#######", ".#####.", "..###..", "...#...", "......."],
    pastel:   [".#.#.#.", ".#.#.#.", "#######", "#.....#", "#######", "#.....#", "#######"],
    cruz:     ["...#...", "...#...", "#######", "...#...", "...#...", "...#...", "...#..."],
    estrella: ["...#...", "...#...", "#######", ".#####.", "..###..", ".##.##.", ".#...#."]
  };

  function icon(name) {
    const rows = ICONS[name] || ICONS.estrella;
    let r = "";
    rows.forEach((row, y) => [...row].forEach((c, x) => {
      if (c === "#") r += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
    }));
    return `<svg class="ico" viewBox="0 0 7 7" aria-hidden="true">${r}</svg>`;
  }

  /* Domingo de Pascua (gregoriano) → {m, d} */
  function easter(y) {
    const a = y % 19, b = Math.floor(y / 100), c = y % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    const m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31);
    const day = ((h + l - 7 * m + 114) % 31) + 1;
    return { m: month, d: day };
  }

  const utc = (y, m, d) => new Date(Date.UTC(y, m - 1, d));
  const md = (dt) => ({ m: dt.getUTCMonth() + 1, d: dt.getUTCDate() });
  const plus = (dt, n) => { const x = new Date(dt); x.setUTCDate(x.getUTCDate() + n); return x; };

  /* Decreto 42-2010: mar/mié → lunes anterior; jue/vie → lunes siguiente */
  function moved(y, m, d) {
    const dt = utc(y, m, d), dow = dt.getUTCDay();
    if (dow === 2 || dow === 3) return md(plus(dt, 1 - dow));
    if (dow === 4 || dow === 5) return md(plus(dt, 8 - dow));
    return { m, d };
  }

  function holidays(y) {
    const e = easter(y), sun = utc(y, e.m, e.d);
    const list = [
      { m: 1,  d: 1,  icon: "estrella", name: "Año Nuevo" },
      { ...md(plus(sun, -3)), icon: "cruz", name: "Jueves Santo" },
      { ...md(plus(sun, -2)), icon: "cruz", name: "Viernes Santo" },
      { ...md(plus(sun, -1)), icon: "cruz", name: "Sábado Santo" },
      { ...moved(y, 5, 1),   icon: "estrella", name: "Día del Trabajo" },
      { ...moved(y, 6, 30),  icon: "estrella", name: "Día del Ejército" },
      { m: 9,  d: 15, icon: "estrella", name: "Independencia" },
      { ...moved(y, 10, 20), icon: "estrella", name: "Revolución" },
      { m: 11, d: 1,  icon: "estrella", name: "Todos los Santos" },
      { m: 12, d: 24, icon: "arbol", name: "Nochebuena" },
      { m: 12, d: 25, icon: "arbol", name: "Navidad" },
      { m: 12, d: 31, icon: "estrella", name: "Fin de año" }
    ];
    return list.map(h => ({ ...h, kind: "fest" }));
  }

  /* ── fechas personales: solo en este dispositivo ── */
  function parse(spec) {
    return spec.split("|").map(s => {
      const [d, m, ic, ...name] = s.split(".");
      return { d: +d, m: +m, icon: ICONS[ic] ? ic : "estrella", name: name.join(".").trim() };
    }).filter(p => p.d >= 1 && p.d <= 31 && p.m >= 1 && p.m <= 12 && p.name)
      .map(p => ({ ...p, name: p.name.slice(0, 40) }));
  }

  function loadFromHash() {
    const h = location.hash.match(/^#fechas=(.*)$/);
    if (!h) return;
    const spec = decodeURIComponent(h[1]);
    try {
      if (spec === "borrar") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify(parse(spec)));
    } catch (_) { /* sin almacenamiento: no se guarda */ }
    history.replaceState(null, "", location.pathname + location.search);
  }

  function personal() {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || "null");
      if (Array.isArray(v)) return v;
    } catch (_) { /* nada guardado */ }
    return Array.isArray(window.__FECHAS__) ? window.__FECHAS__ : [];
  }

  /* Marcas del mes: Map día → [{icon, name, kind}], personales primero */
  function forMonth(y, m) {
    const out = new Map();
    const add = (x, kind) => {
      if (x.m !== m) return;
      if (!out.has(x.d)) out.set(x.d, []);
      out.get(x.d).push({ icon: x.icon, name: x.name, kind });
    };
    personal().forEach(p => add(p, "pers"));
    holidays(y).forEach(h => add(h, "fest"));
    return out;
  }

  loadFromHash();
  return { forMonth, icon, holidays, easter };
})();
