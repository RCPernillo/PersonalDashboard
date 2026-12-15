/* ═══ 02 · CALENDARIO ═══
   Hoy en naranja. Solo se marcan los días festivos de Guatemala (ícono verde)
   y las fechas personales guardadas en este dispositivo (ícono naranja).
   Debajo, la lista de las fechas marcadas del mes. Ver js/fechas.js. */
"use strict";

const Cal = (() => {

  async function render() {
    const n = GT.now();
    const marks = Fechas.forMonth(n.y, n.m);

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
      const num = document.createElement("span");
      num.textContent = d;
      c.appendChild(num);
      const mk = marks.get(d);
      if (mk) {
        const icons = document.createElement("div");
        icons.className = "cal-icons";
        // máximo 2 íconos por día (p. ej. cumpleaños que cae en festivo)
        for (const x of mk.slice(0, 2)) {
          const s = document.createElement("span");
          s.className = x.kind;            // pers = naranja · fest = verde
          s.innerHTML = Fechas.icon(x.icon); // SVG propio, sin texto del usuario
          icons.appendChild(s);
        }
        c.title = mk.map(x => x.name).join(" · ");
        c.appendChild(icons);
      }
      grid.appendChild(c);
    }

    // lista de fechas marcadas del mes (reemplaza la leyenda)
    const list = document.getElementById("cal-marks");
    list.innerHTML = "";
    const keys = [...marks.keys()].sort((a, b) => a - b);
    if (!keys.length) {
      const li = document.createElement("li");
      li.className = "dim";
      li.textContent = "SIN FECHAS MARCADAS ESTE MES";
      list.appendChild(li);
    }
    for (const d of keys) {
      for (const x of marks.get(d)) {
        const li = document.createElement("li");
        if (d < n.d) li.className = "past";
        const ic = document.createElement("span");
        ic.className = x.kind;
        ic.innerHTML = Fechas.icon(x.icon);
        const day = document.createElement("span");
        day.className = "d";
        day.textContent = String(d).padStart(2, "0");
        const name = document.createElement("span");
        name.textContent = x.name.toUpperCase();
        li.append(ic, day, name);
        list.appendChild(li);
      }
    }
  }

  return { render };
})();
