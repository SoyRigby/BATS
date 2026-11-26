(function () {
  "use strict";

  const acceso = document.querySelector("#acceso");
  const tituloAcceso = acceso.querySelector("#titulo-acceso img");
  const controlesAcceso = acceso.querySelectorAll("p, .acceso__opciones");
  const portada = document.querySelector("#inicio h1");
  const tituloPortada = portada.querySelector("img");
  const botonSonido = document.querySelector("#sonido");
  const flechaPortada = document.querySelector(".portada__flecha");
  const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  let entrando = false;

  function mostrarEstadoSonido(activo) {
    botonSonido.setAttribute("aria-pressed", String(activo));
    botonSonido.textContent = activo ? "Silenciar" : "Activar sonido";
  }

  async function entrar(conSonido) {
    if (entrando) return;
    entrando = true;

    window.BatsScroll.reiniciar();
    window.scrollTo({ top: 0, behavior: "instant" });
    if (conSonido) {
      botonSonido.disabled = true;
      window.BatsAudio.start()
        .then(mostrarEstadoSonido)
        .catch(() => mostrarEstadoSonido(false))
        .finally(() => { botonSonido.disabled = false; });
    }

    if (!movimientoReducido.matches) {
      const origen = tituloAcceso.getBoundingClientRect();
      const destino = tituloPortada.getBoundingClientRect();
      const escala = destino.width / origen.width;
      const x = destino.left - origen.left;
      const y = destino.top - origen.top;
      const curva = "cubic-bezier(.22, 1, .36, 1)";

      controlesAcceso.forEach((elemento) => {
        elemento.animate(
          [{ transform: "translateY(0)", opacity: 1 }, { transform: "translateY(4rem)", opacity: 0 }],
          { duration: 460, easing: curva, fill: "forwards" }
        );
      });

      const animacion = tituloAcceso.animate(
        [
          { transformOrigin: "top left", transform: "translate(0, 0) scale(1)" },
          { transformOrigin: "top left", transform: `translate(${x}px, ${y}px) scale(${escala})` }
        ],
        { duration: 800, easing: curva, fill: "forwards" }
      );
      await animacion.finished.catch(() => {});
    }

    acceso.close();
    botonSonido.hidden = false;
    portada.focus({ preventScroll: true });
    if (!movimientoReducido.matches) {
      [botonSonido, flechaPortada.querySelector("svg")].forEach((control) => {
        control.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: "ease-out" });
      });
    }
  }

  document.querySelector("#entrar").addEventListener("click", () => entrar(true));
  document.querySelector("#entrar-sin-sonido").addEventListener("click", () => entrar(false));
  acceso.addEventListener("cancel", (evento) => {
    evento.preventDefault();
    entrar(false);
  });

  botonSonido.addEventListener("click", async () => {
    botonSonido.disabled = true;
    try {
      mostrarEstadoSonido(await window.BatsAudio.toggleMute());
    } catch {
      mostrarEstadoSonido(false);
    } finally {
      botonSonido.disabled = false;
    }
  });

  flechaPortada.addEventListener("click", (evento) => {
    evento.preventDefault();
    const destino = document.querySelector("#introduccion");
    destino.scrollIntoView({ behavior: movimientoReducido.matches ? "instant" : "smooth" });
  });

  document.querySelector("#volver").addEventListener("click", (evento) => {
    evento.preventDefault();
    window.BatsScroll.reiniciar();
    portada.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: movimientoReducido.matches ? "instant" : "smooth" });
  });

  function actualizarFlecha() {
    flechaPortada.classList.toggle("oculta", window.scrollY > 0);
  }

  window.addEventListener("scroll", actualizarFlecha, { passive: true });
  actualizarFlecha();

  acceso.showModal();
})();
