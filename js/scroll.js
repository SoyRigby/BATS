(function () {
  "use strict";

  const movimientoReducido = window.matchMedia("(prefers-reduced-motion: reduce)");
  const carrusel = document.querySelector(".especies");
  const escena = carrusel.querySelector(".especies__escena");
  const pista = carrusel.querySelector(".especies__pista");
  const tarjetas = [...pista.querySelectorAll(".especie__boton")];
  const mapa = document.querySelector(".mapa");
  const marcadores = [...mapa.querySelectorAll(".mapa__marcador")];
  const perfiles = [...document.querySelectorAll(".perfil")];
  const ondas = [...document.querySelectorAll(".onda")].map((onda) => ({
    onda,
    escena: onda.parentElement
  }));

  let recorrido = 0;
  let cuadro = 0;
  let pistaMostrada = false;
  let posicionAnterior = window.scrollY;
  let puntero = null;
  let tarjetaBajoPuntero = null;

  function limitar(valor) {
    return Math.max(0, Math.min(1, valor));
  }

  function avance(seccion) {
    const escenaFija = seccion.firstElementChild;
    return limitar(-seccion.getBoundingClientRect().top / Math.max(1, seccion.offsetHeight - escenaFija.offsetHeight));
  }

  function actualizarPuntero() {
    // Las caras giratorias ignoran el puntero. La zona de contacto es el botón.
    const elemento = puntero && document.elementFromPoint(puntero.x, puntero.y);
    const tarjeta = elemento?.closest(".especie__boton") ?? null;
    if (tarjeta === tarjetaBajoPuntero) return;

    tarjetaBajoPuntero?.classList.remove("bajo-puntero");
    tarjetaBajoPuntero = tarjeta;
    tarjeta?.classList.remove("pista");
    tarjeta?.classList.add("bajo-puntero");
  }

  function actualizar() {
    cuadro = 0;
    if (movimientoReducido.matches) {
      actualizarPuntero();
      return;
    }

    const progreso = avance(carrusel);
    pista.style.transform = `translate3d(${-progreso * recorrido}px, 0, 0)`;
    actualizarPuntero();

    const posicion = carrusel.getBoundingClientRect().top;
    if (!pistaMostrada && window.scrollY >= posicionAnterior && posicion <= 4 && progreso < 0.1) {
      pistaMostrada = true;
      if (!tarjetas[0].matches(":focus-visible, .bajo-puntero")) tarjetas[0].classList.add("pista");
    }
    posicionAnterior = window.scrollY;

    const progresoMapa = avance(mapa);
    marcadores.forEach((marcador, indice) => {
      marcador.classList.toggle("visible", progresoMapa >= 0.13 + indice * 0.15);
    });

    perfiles.forEach((perfil) => {
      const entrada = limitar((avance(perfil) - 0.13) / 0.63);
      perfil.style.setProperty("--entrada", `${(1 - entrada) * 100}%`);
    });

    ondas.forEach(({ onda, escena: zona }, indice) => {
      if (indice === 0) return;
      const rect = zona.getBoundingClientRect();
      if (rect.bottom <= 0 || rect.top >= window.innerHeight) return;
      const posicionOnda = limitar((window.innerHeight - rect.top) / (window.innerHeight + rect.height));
      onda.style.setProperty("--onda-desplazamiento", `${(posicionOnda - 0.5) * (56 + indice * 14)}px`);
    });
  }

  function solicitarCuadro() {
    if (!cuadro) cuadro = requestAnimationFrame(actualizar);
  }

  function registrarPuntero(evento) {
    puntero = evento.pointerType === "touch" ? null : { x: evento.clientX, y: evento.clientY };
    actualizarPuntero();
  }

  function limpiarPuntero() {
    puntero = null;
    actualizarPuntero();
  }

  function medir() {
    const animar = !movimientoReducido.matches;
    document.documentElement.classList.toggle("con-desplazamiento", animar);
    recorrido = animar ? Math.max(0, pista.offsetWidth - escena.clientWidth) : 0;
    carrusel.style.height = animar ? `${escena.offsetHeight + recorrido}px` : "";
    if (!animar) {
      pista.style.transform = "";
      ondas.forEach(({ onda }) => onda.style.removeProperty("--onda-desplazamiento"));
    }
    solicitarCuadro();
  }

  tarjetas.forEach((tarjeta) => {
    tarjeta.addEventListener("focus", () => {
      if (movimientoReducido.matches || !tarjeta.matches(":focus-visible")) return;
      const inicio = window.scrollY + carrusel.getBoundingClientRect().top;
      const destino = tarjeta.closest(".especie").offsetLeft + tarjeta.offsetWidth / 2 - escena.clientWidth / 2;
      window.scrollTo({ top: inicio + Math.max(0, Math.min(recorrido, destino)), behavior: "instant" });
    });

    tarjeta.addEventListener("click", () => {
      const estabaAbierta = tarjeta.getAttribute("aria-pressed") === "true";
      tarjetas.forEach((otra) => otra.setAttribute("aria-pressed", "false"));
      tarjeta.setAttribute("aria-pressed", String(!estabaAbierta));
    });
  });

  tarjetas[0].addEventListener("animationend", () => tarjetas[0].classList.remove("pista"));
  window.addEventListener("pointermove", registrarPuntero, { passive: true });
  window.addEventListener("wheel", registrarPuntero, { passive: true });
  document.documentElement.addEventListener("pointerleave", limpiarPuntero);
  window.addEventListener("blur", limpiarPuntero);
  pista.addEventListener("scroll", solicitarCuadro, { passive: true });
  window.addEventListener("scroll", solicitarCuadro, { passive: true });
  window.addEventListener("resize", medir);
  movimientoReducido.addEventListener("change", medir);
  medir();

  window.BatsScroll = {
    reiniciar() {
      pistaMostrada = false;
      tarjetas[0].classList.remove("pista");
      tarjetas.forEach((tarjeta) => tarjeta.setAttribute("aria-pressed", "false"));
    }
  };
})();
