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
  const estilos = {
    grano: { base: .73, capas: 5, amplitud: .70, retorno: .33 }
  };

  let cuadro = 0;
  let ultimoDibujo = -Infinity;
  let animacionActiva = !reducirMovimiento.matches;
  let eleccionManual = false;

  // El grano se genera una vez y se reutiliza como máscara de los trazos.
  const grano = document.createElement("canvas");
  grano.width = grano.height = 192;
  const ctxGrano = grano.getContext("2d");
  if (!ctxGrano) return;
  const pixeles = ctxGrano.createImageData(grano.width, grano.height);
  let semilla = 1907;
  for (let i = 3; i < pixeles.data.length; i += 4) {
    semilla = (Math.imul(1664525, semilla) + 1013904223) >>> 0;
    pixeles.data[i] = (semilla >>> 24) < 125 ? semilla >>> 16 & 255 : 0;
  }
  ctxGrano.putImageData(pixeles, 0, 0);

  function prepararPulso(anchura, fuerza) {
    const estilo = estilos.grano;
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

    return Array.from({ length: estilo.capas }, (_, capa) => {
      const profundidad = capa / (estilo.capas - 1);
      const alcance = .99 - profundidad * .27;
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

  function trazarSenal({ picos, paso, tiempo, duracion }, retorno) {
    const ventana = 2.8;
    const trazado = new Path2D();
    const muestras = Math.ceil(ventana / paso);
    const punto = Math.floor(tiempo / paso);
    const resto = tiempo - punto * paso;
    const avance = (i) => (resto + i * paso) / (2 * ventana);
    const amplitud = (i) => {
      const instante = ((tiempo - resto - i * paso) % duracion + duracion) % duracion;
      return picos[Math.min(picos.length - 1, Math.round(instante / paso))];
    };

    trazado.moveTo(0, amplitud(0));
    for (let i = 0; i <= muestras; i += 1) trazado.lineTo(avance(i), amplitud(i));
    for (let i = muestras; i >= 0; i -= 1) trazado.lineTo(avance(i), -amplitud(i) * retorno);
    trazado.lineTo(0, -amplitud(0) * retorno);
    trazado.closePath();
    return trazado;
  }

  function trazarLateral({ espectro, tiempo }) {
    const { bandas, ataques, intervalo } = espectro;
    const cuadro = tiempo / intervalo;
    const indice = Math.floor(cuadro);
    const fraccion = cuadro - indice;
    const interpolar = (banda) => {
      const actual = banda[indice % banda.length];
      const siguiente = banda[(indice + 1) % banda.length];
      return actual + (siguiente - actual) * fraccion;
    };
    const niveles = bandas.map(interpolar);
    const impulso = interpolar(ataques);
    const desplazamiento = .54 * window.scrollY / window.innerHeight;
    const trazado = new Path2D();
    trazado.moveTo(0, 0);
    for (let i = 0; i <= 160; i += 1) {
      const y = i / 160;
      const posicion = y + desplazamiento;
      // El desplazamiento mueve la geometría; la energía solo la empuja hacia dentro.
      const deformacion = impulso * .95 * Math.sin(9 * posicion);
      const cresta = (.5 + .5 * Math.sin(14 * posicion + .65 * Math.sin(5 * posicion) + deformacion)) ** 2;
      const detalle = (.5 + .5 * Math.sin(38 * posicion + 1.2 * Math.sin(8 * posicion) - deformacion)) ** 2;
      const banda = (.5 + .5 * Math.sin(8 * posicion)) * (niveles.length - 1);
      const inferior = Math.floor(banda);
      const mezcla = banda - inferior;
      const energia = niveles[inferior] * (1 - mezcla) + niveles[Math.min(inferior + 1, niveles.length - 1)] * mezcla;
      const fondo = .045 + .105 * cresta + .04 * detalle + energia * (.12 + .23 * cresta);
      const empuje = impulso * (.12 + .37 * cresta + .18 * detalle + .13 * energia);
      const alcance = Math.min(1.1, fondo + empuje);
      trazado.lineTo(alcance, y);
    }
    trazado.lineTo(0, 1);
    trazado.closePath();
    return trazado;
  }

  function dibujarLateral(ctx, ancho, alto, trazado) {
    ctx.fillStyle = ctx.strokeStyle = "#95c7bb";
    for (let i = 0; i < 24; i += 1) {
      const profundidad = i / 23;
      ctx.setTransform(ancho * (.07 + profundidad * .72), 0, 0, alto, 0, 0);
      ctx.globalAlpha = .27 + .45 * profundidad;
      if (i === 0) ctx.fill(trazado);
      else {
        ctx.lineWidth = .002;
        ctx.stroke(trazado);
      }
    }
    ctx.resetTransform();
    ctx.globalAlpha = 1;
  }

  function dibujarSenal(ctx, ancho, alto, direccion, senal) {
    const estilo = estilos.grano;
    for (let i = 0; i < estilo.capas; i += 1) {
      const profundidad = i / (estilo.capas - 1);
      const fuerza = estilo.amplitud * (1 - .25 * profundidad);
      ctx.setTransform(direccion * ancho, 0, 0, -alto * fuerza, ancho * .5, alto * estilo.base);
      ctx.globalAlpha = .24 - .09 * profundidad;
      ctx.fill(senal);
    }
  }

  function dibujarOnda(ctx, ancho, alto, tiempo, luz, mascara, senal) {
    const base = estilos.grano.base;
    ctx.fillStyle = luz;
    ctx.globalAlpha = .28;
    ctx.fillRect(0, base * alto - 1, ancho, 2);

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
          const eco = posicion - direccion * capa * .0025;
          ctx.setTransform(direccion * ancho, 0, 0, alto, ancho * eco, alto * base);
          const profundidad = capa / (capas.length - 1);
          ctx.globalAlpha = .23 - profundidad * .08;
          ctx.fill(trazado);
        });
      }
      ctx.restore();
    }

    ctx.globalAlpha = .71;
    ctx.globalCompositeOperation = "destination-out";
    ctx.fillStyle = mascara;
    ctx.fillRect(0, 0, ancho, alto);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
  }

  function dibujar(superficie, tiempo, senal) {
    const { nodo, canvas, ctx, tipo } = superficie;
    if (tipo === "contornos" && !senal) return;
    if (superficie.redimensionar) {
      const ancho = canvas.clientWidth;
      const alto = canvas.clientHeight;
      if (!ancho || !alto) return;
      superficie.redimensionar = false;
      const escala = Math.min(window.devicePixelRatio || 1, 1.25, Math.sqrt(900000 / (ancho * alto)));
      canvas.width = Math.max(1, Math.round(ancho * escala));
      canvas.height = Math.max(1, Math.round(alto * escala));
      if (tipo === "grano") {
        superficie.luz = ctx.createLinearGradient(0, 0, 0, canvas.height);
        superficie.luz.addColorStop(0, "#95c7bb");
        superficie.luz.addColorStop(.72, "#95c7bb");
        superficie.luz.addColorStop(1, "rgba(149, 199, 187, .24)");
      }
    }

    const { width: ancho, height: alto } = canvas;
    ctx.clearRect(0, 0, ancho, alto);
    if (tipo === "contornos") dibujarLateral(ctx, ancho, alto, senal);
    else dibujarOnda(ctx, ancho, alto, tiempo, superficie.luz, superficie.mascara, senal);
    nodo.classList.add("dibujada");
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
    return acceso.open ? !capa : capa?.classList.contains("activa");
  }

  function animar(ahora) {
    cuadro = 0;
    if (document.hidden || !animacionActiva) return;
    if (ahora - ultimoDibujo >= intervalo) {
      ultimoDibujo = ahora - ((ahora - ultimoDibujo) % intervalo || 0);
      const datos = window.BatsAudio.senal;
      const senales = {};
      for (const superficie of visibles) {
        if (!puedeDibujar(superficie)) continue;
        const tipo = superficie.tipo;
        if (datos && !senales[tipo]) {
          senales[tipo] = tipo === "contornos" && datos.espectro
            ? trazarLateral(datos)
            : tipo === "grano" ? trazarSenal(datos, estilos.grano.retorno) : null;
        }
        dibujar(superficie, ahora / 1000, senales[tipo]);
      }
    }
    solicitarCuadro();
  }

  function solicitarCuadro() {
    if (!cuadro && !document.hidden && animacionActiva && [...visibles].some(puedeDibujar)) {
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
    superficies.set(nodo, { nodo, canvas, ctx, tipo, capa, mascara: ctx.createPattern(grano, "repeat"), redimensionar: true });
    interseccion.observe(nodo);
    tamanio.observe(nodo);
  });

  function configurarAnimacion(activa) {
    animacionActiva = activa;
    boton.setAttribute("aria-pressed", String(activa));
    boton.title = activa ? "Desactivar animación de ondas" : "Activar animación de ondas";
    for (const { nodo, canvas } of superficies.values()) {
      canvas.hidden = !activa;
      if (!activa) nodo.classList.remove("dibujada");
    }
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
