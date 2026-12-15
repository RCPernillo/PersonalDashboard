/* ═══ APP · arranque y pegamento ═══ */
"use strict";

const App = (() => {

  async function init() {
    Theme.init();
    Clock.init();
    Cabinet.init();
    await Promise.all([Cal.render(), Verse.render()]);

    // Avisar al shell que la página está lista: vacía la cola de acciones
    // de Telegram acumuladas durante la carga.
    try {
      if (window.Android && Android.ready) Android.ready();
    } catch (_) { /* navegador de escritorio */ }
  }

  /* Media noche (o vuelta de BLACK-OFF): recalcular lo que depende del día. */
  function onNewDay() {
    Cal.render();
    Verse.render();
  }

  /* Pantalla completa: instalado desde "Agregar a pantalla principal" ya abre
     sin barra (manifest display:fullscreen). En una pestaña normal de Chrome,
     el primer toque pide pantalla completa (el navegador exige un gesto). */
  function fullscreenOnTouch() {
    const installed = matchMedia("(display-mode: fullscreen), (display-mode: standalone)").matches;
    if (installed || window.Android || !document.fullscreenEnabled) return;
    const go = () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
      }
    };
    ["pointerup", "touchend", "click"].forEach(t => document.addEventListener(t, go));
  }

  document.addEventListener("DOMContentLoaded", () => { fullscreenOnTouch(); init(); });

  return { onNewDay };
})();
