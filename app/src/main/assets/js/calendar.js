/* ═══ 02 · CALENDARIO ═══
   Hoy en naranja; puntos naranja = días con evento; todos los domingos
   marcados como día de culto (verde hueco); domingos con asignación de
   servicio en verde sólido. Los eventos llegan por Telegram
   (/recordar, /servicio) o vienen sembrados en db.js. */
"use strict";

const Cal = (() => {

  async function render() {
    const n = GT.now();
    const occ = await Events.forMonth(n.y, n.m);

    // días con evento / con asignación de servicio
    const evDays = new Set(occ.map(o => o.day));
    const svcDays = new Set(
      occ.filter(o => o.ev.type === "church" && o.ev.serviceText).map(o => o.day)
    );

    renderGrid(n, evDays, svcDays);
  }

  function renderGrid(n, evDays, svcDays) {
    document.getElementById("cal-month").textContent =
      `${GT.MON_FULL[n.m - 1]} ${n.y}`;

    const head = document.getElementById("cal-head");
    head.innerHTML = "";
    for (const d of ["D", "L", "M", "M", "J", "V", "S"]) {
      const s = document.createElement("span");
      s.textContent = d;
      head.appendChild(s);
    }

    const first = new Date(Date.UTC(n.y, n.m - 1, 1)).getUTCDay();
    const days = new Date(Date.UTC(n.y, n.m, 0)).getUTCDate();

    const grid = document.getElementById("cal-grid");
    grid.innerHTML = "";
    for (let i = 0; i < first; i++) {
      const c = document.createElement("div");
      c.className = "cal-cell out";
      grid.appendChild(c);
    }
    for (let d = 1; d <= days; d++) {
      const c = document.createElement("div");
      c.className = "cal-cell" + (d === n.d ? " today" : "");
      c.textContent = d;

      const dow = (first + d - 1) % 7;
      const dots = document.createElement("div");
      dots.className = "cal-dots";
      if (evDays.has(d)) dots.appendChild(dot("dot-orange"));
      if (dow === 0) { // domingo: día de culto siempre
        dots.appendChild(dot(svcDays.has(d) ? "dot-green" : "dot-green-o"));
      }
      if (dots.childNodes.length) c.appendChild(dots);
      grid.appendChild(c);
    }
  }

  function dot(cls) {
    const i = document.createElement("i");
    i.className = "dot " + cls;
    return i;
  }

  return { render };
})();
