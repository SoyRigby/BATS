(function () {
  "use strict";

  const acceso = document.querySelector("#acceso");
  const tituloAcceso = acceso.querySelector("#titulo-acceso img");
  const controlesAcceso = acceso.querySelectorAll(".acceso__contenido > p, .acceso__opciones");
  const portada = document.querySelector("#inicio h1");
  const tituloPortada = portada.querySelector("img");
  const flechaPortada = document.querySelector(".portada__flecha");
  const reproductor = document.querySelector("#reproductor");
  const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  let entrando = false;

  async function entrar(conSonido) {
    if (entrando) return;
    entrando = true;

    window.BatsScroll.reiniciar();
    window.scrollTo({ top: 0, behavior: "instant" });
    window.BatsAudio.iniciar(conSonido);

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

    acceso.after(reproductor);
    acceso.close();
    actualizarControlesPortada();
    portada.focus({ preventScroll: true });
    if (!movimientoReducido.matches) {
      flechaPortada.querySelector("svg").animate(
        [{ opacity: 0 }, { opacity: 1 }], { duration: 360, easing: "ease-out" }
      );
    }
  }

  document.querySelector("#entrar").addEventListener("click", () => entrar(true));
  document.querySelector("#entrar-sin-sonido").addEventListener("click", () => entrar(false));
  acceso.addEventListener("cancel", (evento) => {
    evento.preventDefault();
    entrar(false);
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

  function actualizarControlesPortada() {
    const desplazado = window.scrollY > 0;
    flechaPortada.classList.toggle("oculta", desplazado);
    reproductor.classList.toggle("compacto", desplazado && !acceso.open);
  }

  window.addEventListener("scroll", actualizarControlesPortada, { passive: true });
  if (window.BatsAudio.recordarSilencio) acceso.after(reproductor);
  else acceso.showModal();
  actualizarControlesPortada();
  window.BatsAudio.previsualizar();
})();
