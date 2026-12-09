(function () {
  "use strict";

  const acceso = document.querySelector("#acceso");
  const reducirMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)");
  const boton = document.querySelector("#visualizacion");
  const fondos = [...document.querySelectorAll("[data-fondo]")].map((capa) => ({
    capa,
    seccion: document.getElementById(capa.dataset.fondo)
  }));
  const contenedorFondos = document.querySelector(".fondos");
  const visibles = new Set();
  const intervalo = 1000 / 30;
  const periodo = 8.8;
  const pulsos = [[0, .047, .95], [1.45, .028, .48], [3.3, .046, .77], [5.75, .034, .64]];
  const estiloPortada = { base: .73, capas: 10, amplitud: .70, retorno: .33, nucleo: .044, contornoInterior: .10 };

  let cuadro = 0;
  let ultimoDibujo = -Infinity;
  let animacionActiva = !reducirMovimiento.matches;
  let eleccionManual = false;

  function prepararPulso(anchura, fuerza) {
    const estilo = estiloPortada;
    const radio = anchura;
    const muestras = 144;
    const posiciones = new Float32Array(muestras + 1);
    const amplitudes = new Float32Array(muestras + 1);
    for (let i = 0; i <= muestras; i += 1) {
      const distancia = (i / muestras - .5) * 5.4;
      const fase = (4.1 + distancia * .31) * distancia * Math.PI;
      const oscilacion = Math.abs(Math.sin(fase)) ** 1.35;
      posiciones[i] = (distancia + 2.7) * radio;
      amplitudes[i] = i === 0 || i === muestras ? 0
        : fuerza * Math.exp(-distancia * distancia) * (.35 + .65 * oscilacion);
    }

    return Array.from({ length: estilo.capas + 1 }, (_, indice) => {
      const profundidad = (indice - 1) / (estilo.capas - 1);
      const alcance = indice === 0 ? .032
        : estilo.contornoInterior + (1 - estilo.contornoInterior) * profundidad;
      const trazado = new Path2D();
      trazado.moveTo(0, 0);
      for (let i = 1; i <= muestras; i += 1) {
        trazado.lineTo(posiciones[i], -amplitudes[i] * alcance * estilo.amplitud);
      }
      for (let i = muestras; i >= 0; i -= 1) {
        trazado.lineTo(posiciones[i], amplitudes[i] * alcance * estilo.amplitud * estilo.retorno);
      }
      trazado.closePath();
      return trazado;
    });
  }

  // Se registra la forma de cada pulso una vez. La reproducción solo la desplaza.
  const trazados = pulsos.map(([retraso, anchura, fuerza]) => ({
    retraso,
    longitud: anchura * 5.4,
    capas: prepararPulso(anchura, fuerza)
  }));

  function trazarSenal({ amplitudEn, tiempo }, retorno) {
    const ventana = 2.8;
    const trazado = new Path2D();
    const nucleo = new Path2D();
    const muestras = 280;
    const paso = ventana / muestras;
    const resto = tiempo % paso;
    const avance = (i) => (resto + i * paso) / (2 * ventana);
    const amplitudes = Float32Array.from({ length: muestras + 1 }, (_, i) =>
      amplitudEn(resto + i * paso));
    const amplitud = (i) => amplitudes[i];

    trazado.moveTo(0, amplitud(0));
    nucleo.moveTo(0, amplitud(0));
    for (let i = 0; i <= muestras; i += 1) {
      const x = avance(i);
      const y = amplitud(i);
      trazado.lineTo(x, y);
      nucleo.lineTo(x, y);
    }
    trazado.moveTo(0, -amplitud(0) * retorno);
    for (let i = 0; i <= muestras; i += 1) trazado.lineTo(avance(i), -amplitud(i) * retorno);
    for (let i = muestras; i >= 0; i -= 1) nucleo.lineTo(avance(i), -amplitud(i) * retorno);
    nucleo.lineTo(0, -amplitud(0) * retorno);
    nucleo.closePath();
    return { trazado, nucleo };
  }

  function ruidoSuave(posicion, semilla) {
    const celda = Math.floor(posicion);
    const fraccion = posicion - celda;
    const mezcla = fraccion * fraccion * (3 - 2 * fraccion);
    const valor = (indice) => {
      let hash = Math.imul(indice ^ semilla, 0x45d9f3b);
      hash = Math.imul(hash ^ (hash >>> 16), 0x45d9f3b);
      return ((hash ^ (hash >>> 16)) >>> 0) / 0xffffffff;
    };
    return valor(celda) * (1 - mezcla) + valor(celda + 1) * mezcla;
  }

  function trazarLateral({ bandas: niveles, impulso }, tiempoVisual, desplazamiento = .54 * window.scrollY / window.innerHeight) {
    const puntos = [];
    for (let i = -6; i <= 166; i += 1) {
      const y = i / 160;
      const posicion = y + desplazamiento;
      // Las ondulaciones atraviesan el perfil sin trasladar su forma base.
      const fase = 13 * posicion - 1.9 * tiempoVisual;
      const faseSecundaria = 23 * posicion + 1.2 * tiempoVisual;
      const ondulacion = .62 * Math.sin(fase) + .27 * Math.sin(faseSecundaria);
      const deformacion = impulso * .95 * Math.sin(9 * posicion);
      const variacion = 2.3 * (ruidoSuave(5 * posicion, 1907) - .5);
      const cresta = (.5 + .5 * Math.sin(14 * posicion + variacion + deformacion + ondulacion)) ** 2;
      const detalle = (.5 + .5 * Math.sin(38 * posicion + 1.8 * (ruidoSuave(13 * posicion, 3191) - .5) - deformacion + .6 * ondulacion)) ** 2;
      const banda = (.5 + .5 * Math.sin(8 * posicion)) * (niveles.length - 1);
      const inferior = Math.floor(banda);
      const mezcla = banda - inferior;
      const energia = niveles[inferior] * (1 - mezcla) + niveles[Math.min(inferior + 1, niveles.length - 1)] * mezcla;
      const piso = .045;
      const relieve = .105 * cresta + .04 * detalle;
      const base = piso + relieve;
      const refuerzo = (2 * piso + .5 * relieve) * (1 - impulso);
      const fondo = base + refuerzo + energia * (.12 + .23 * cresta);
      const empuje = impulso * (.12 + .37 * cresta + .18 * detalle + .13 * energia);
      const alcance = Math.min(1.1, fondo + empuje);
      puntos.push({ y, alcance, fase, faseSecundaria });
    }
    return puntos;
  }

  function dibujarLateral(ctx, ancho, alto, puntos) {
    ctx.fillStyle = ctx.strokeStyle = "#95c7bb";
    ctx.lineWidth = Math.max(.85, ancho * .00145);
    for (let i = 0; i < 24; i += 1) {
      const profundidad = i / 23;
      const amplitud = ancho * (.07 + profundidad * .72);
      ctx.beginPath();
      ctx.moveTo(0, -alto * .06);
      for (const { y, alcance, fase, faseSecundaria } of puntos) {
        // La flexión aumenta y se retrasa hacia el extremo libre de cada onda.
        const flexion = profundidad * (
          .015 * Math.sin(fase - 2.7 * profundidad) +
          .005 * Math.sin(faseSecundaria + 1.4 * profundidad)
        );
        ctx.lineTo(alcance * amplitud, (y + flexion) * alto);
      }
      ctx.lineTo(0, alto * 1.06);
      ctx.closePath();
      ctx.globalAlpha = .27 + .45 * profundidad;
      if (i === 0) ctx.fill();
      else ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  function dibujarSenal(ctx, ancho, alto, direccion, senal) {
    const estilo = estiloPortada;
    ctx.setTransform(direccion * ancho, 0, 0, -alto * estilo.amplitud * estilo.nucleo, ancho * .5, alto * estilo.base);
    ctx.globalAlpha = .57;
    ctx.fill(senal.nucleo);
    for (let i = 0; i < estilo.capas; i += 1) {
      const profundidad = i / (estilo.capas - 1);
      const fuerza = estilo.amplitud * (estilo.contornoInterior + (1 - estilo.contornoInterior) * profundidad);
      ctx.setTransform(direccion * ancho, 0, 0, -alto * fuerza, ancho * .5, alto * estilo.base);
      ctx.globalAlpha = .62;
      ctx.lineWidth = .00165 / (.45 + .55 * fuerza);
      ctx.stroke(senal.trazado);
    }
  }

  function dibujarOnda(ctx, ancho, alto, tiempo, senal) {
    const base = estiloPortada.base;
    ctx.fillStyle = ctx.strokeStyle = "#95c7bb";
    ctx.lineWidth = .00165;
    ctx.globalAlpha = .57;
    ctx.fillRect(0, base * alto - .5, ancho, 1);

    for (const direccion of [-1, 1]) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(direccion < 0 ? 0 : ancho / 2, 0, ancho / 2, alto);
      ctx.clip();

      if (senal) {
        dibujarSenal(ctx, ancho, alto, direccion, senal);
        ctx.restore();
        continue;
      }

      for (const { retraso, longitud, capas } of trazados) {
        const desfase = direccion < 0 ? .24 : 0;
        const edad = ((tiempo - retraso - desfase) % periodo + periodo) % periodo;
        const recorrido = .82 * edad / periodo - .27;
        if (recorrido + longitud <= 0 || recorrido >= .515) continue;
        const posicion = .5 + direccion * recorrido;
        capas.forEach((trazado, capa) => {
          const eco = posicion - direccion * Math.max(0, capa - 1) * .0025;
          ctx.setTransform(direccion * ancho, 0, 0, alto, ancho * eco, alto * base);
          if (capa === 0) {
            ctx.globalAlpha = .57;
            ctx.fill(trazado);
            return;
          }
          ctx.globalAlpha = .62;
          ctx.stroke(trazado);
        });
      }
      ctx.restore();
    }

    ctx.globalAlpha = 1;
  }

  function dibujar(superficie, tiempo, senal) {
    const { canvas, ctx, tipo } = superficie;
    if (tipo === "contornos" && !senal) return;
    if (superficie.redimensionar) {
      const ancho = canvas.clientWidth;
      const alto = canvas.clientHeight;
      if (!ancho || !alto) return;
      superficie.redimensionar = false;
      const escala = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(900000 / (ancho * alto)));
      canvas.width = Math.max(1, Math.round(ancho * escala));
      canvas.height = Math.max(1, Math.round(alto * escala));

    }

    const { width: ancho, height: alto } = canvas;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, ancho, alto);
    if (tipo === "contornos") dibujarLateral(ctx, ancho, alto, senal);
    else dibujarOnda(ctx, ancho, alto, tiempo, senal);
    return true;
  }

  function actualizarFondos() {
    const alto = window.innerHeight;
    const [inicio, izquierda, derecha] = fondos;
    const entrada = izquierda.seccion.getBoundingClientRect().top;
    const t = Math.max(0, Math.min(1, (.85 * alto - entrada) / (.7 * alto)));
    const mezcla = t * t * (3 - 2 * t);
    const corte = derecha.seccion.getBoundingClientRect().top + .38 * alto;
    contenedorFondos.style.setProperty("--corte", `${corte}px`);
    inicio.capa.classList.toggle("activa", mezcla < 1);
    inicio.capa.style.setProperty("--mezcla", 1 - mezcla);
    izquierda.capa.classList.toggle("activa", mezcla > 0 && corte > -.12 * alto);
    izquierda.capa.style.setProperty("--mezcla", mezcla);
    derecha.capa.classList.toggle("activa", corte < 1.12 * alto);
    solicitarCuadro();
  }

  function puedeDibujar({ capa }) {
    if (!capa) return acceso.open;
    return capa.classList.contains("activa") && (!acceso.open || capa.dataset.fondo === "inicio");
  }

  const instanteFijo = Math.random() * periodo;
  const contornoFijo = trazarLateral({ bandas: [0], impulso: 0 }, instanteFijo, 0);

  function requiereDibujo(superficie) {
    return puedeDibujar(superficie) && (animacionActiva || superficie.redimensionar || !superficie.estatica);
  }

  function animar(ahora) {
    cuadro = 0;
    if (document.hidden) return;
    if (!animacionActiva) {
      for (const superficie of visibles) {
        if (!requiereDibujo(superficie)) continue;
        const senal = superficie.tipo === "contornos" ? contornoFijo : null;
        superficie.estatica = dibujar(superficie, instanteFijo, senal);
      }
      return;
    }
    if (ahora - ultimoDibujo >= intervalo) {
      ultimoDibujo = ahora - ((ahora - ultimoDibujo) % intervalo || 0);
      const datos = window.BatsAudio.senal;
      const senales = {};
      for (const superficie of visibles) {
        if (!puedeDibujar(superficie)) continue;
        const tipo = superficie.tipo;
        if (datos && !senales[tipo]) {
          senales[tipo] = tipo === "contornos"
            ? trazarLateral(datos, ahora / 1000)
            : tipo === "portada" ? trazarSenal(datos, estiloPortada.retorno) : null;
        }
        const senal = senales[tipo] ?? (tipo === "contornos" ? contornoFijo : null);
        dibujar(superficie, ahora / 1000, senal);
      }
    }
    solicitarCuadro();
  }

  function solicitarCuadro() {
    if (!cuadro && !document.hidden && [...visibles].some(requiereDibujo)) {
      cuadro = requestAnimationFrame(animar);
    }
  }

  const superficies = new Map();
  const interseccion = new IntersectionObserver((entradas) => {
    for (const entrada of entradas) {
      const superficie = superficies.get(entrada.target);
      if (entrada.isIntersecting) visibles.add(superficie);
      else visibles.delete(superficie);
    }
    solicitarCuadro();
  });
  const tamanio = new ResizeObserver((entradas) => {
    for (const entrada of entradas) superficies.get(entrada.target).redimensionar = true;
    solicitarCuadro();
  });

  document.querySelectorAll("[data-onda]").forEach((nodo) => {
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const tipo = nodo.dataset.onda;
    const capa = nodo.closest("[data-fondo]");
    nodo.append(canvas);
    superficies.set(nodo, { nodo, canvas, ctx, tipo, capa, redimensionar: true });
    interseccion.observe(nodo);
    tamanio.observe(nodo);
  });

  function configurarAnimacion(activa) {
    animacionActiva = activa;
    boton.setAttribute("aria-pressed", String(activa));
    boton.title = activa ? "Desactivar animación de ondas" : "Activar animación de ondas";
    if (!activa) for (const superficie of superficies.values()) superficie.estatica = false;
    solicitarCuadro();
  }

  boton.addEventListener("click", () => {
    eleccionManual = true;
    configurarAnimacion(!animacionActiva);
  });
  reducirMovimiento.addEventListener("change", () => {
    if (!eleccionManual) configurarAnimacion(!reducirMovimiento.matches);
  });
  document.addEventListener("visibilitychange", solicitarCuadro);
  acceso.addEventListener("close", solicitarCuadro);
  window.BatsOndas = { actualizarFondos };
  configurarAnimacion(animacionActiva);
  actualizarFondos();
})();
