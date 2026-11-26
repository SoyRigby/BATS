(function () {
  "use strict";

  const boton = document.querySelector("#sonido");
  const aviso = document.querySelector("#aviso-sonido");
  const informacion = document.querySelector(".reproductor__informacion");
  const titulo = informacion.querySelector(".reproductor__titulo");
  const tipo = informacion.querySelector(".reproductor__detalle span");
  const credito = informacion.querySelector(".reproductor__detalle a");
  const avatar = informacion.querySelector(".reproductor__avatar");
  const cambio = document.querySelector(".reproductor__cambio");
  const anuncio = document.querySelector("#pista-actual");
  const preferenciaSilencio = "bats.sinSonido";
  const intervalo = .008;
  const pistas = [
    {
      especie: "canoso", archivo: "canoso-ecolocalizacion-bucle.flac",
      tipo: "Ecolocalización", fuente: "USGS",
      enlace: "https://www.usgs.gov/media/audio/hoary-bat-lasiurus-cinereus-echo-call"
    },
    {
      especie: "frugivoro", archivo: "frugivoro-gigante-bioweb.mp3",
      tipo: "Llamada sin clasificar", fuente: "BioWeb Ecuador",
      enlace: "https://bioweb.bio/mammalia/taxa/audios?lang=en&name=Artibeus+lituratus&rank=species"
    },
    {
      especie: "trompudo", archivo: "trompudo-ecolocalizacion-simulada.wav",
      tipo: "Simulación", fuente: "Caltrans (referencia)",
      enlace: "https://dot.ca.gov/-/media/dot-media/programs/environmental-analysis/documents/env/noise-effects-on-bats-jul2016-a11y.pdf"
    },
    {
      especie: "raton", archivo: "raton-de-las-cuevas-ecolocalizacion-nabat.wav",
      tipo: "Llamada ralentizada", fuente: "USGS / NABat",
      enlace: "https://www.usgs.gov/data/training-dataset-nabat-machine-learning-v10"
    },
    {
      especie: "cola-libre", archivo: "cola-libre-ecolocalizacion-cloudbridge.wav",
      tipo: "Llamada ralentizada", fuente: "Cloudbridge",
      enlace: "https://www.cloudbridge.org/have-you-ever-heard-a-bat/"
    }
  ].map((pista) => {
    const nombre = document.querySelector(`#nombre-${pista.especie}`);
    return {
      ...pista,
      nombre: nombre.textContent,
      retrato: nombre.closest(".especie").querySelector(".especie__frente").src,
      ruta: `audio/tracks/${pista.archivo}`
    };
  });
  const analisis = new Map();
  const cruce = .09;
  const historial = [];
  let contexto;
  let salida;
  let origenAudio;
  let actual;
  let silenciado = true;
  let especieActiva = null;
  let indiceSolicitado = 0;
  let solicitud = 0;
  let temporizador;
  let animacionCambio;

  function prepararEspectro(datos, amplitudes, paso) {
    const tamano = 1024;
    const salto = Math.round(datos.sampleRate * .04);
    const cantidad = Math.ceil(datos.length / salto);
    const bandas = [100, 210, 430, 850, 1650, 3100, 5600, 9400, 14500];
    const canales = Array.from({ length: datos.numberOfChannels }, (_, i) => datos.getChannelData(i));
    const ventana = Float32Array.from({ length: tamano }, (_, i) => .5 - .5 * Math.cos(2 * Math.PI * i / (tamano - 1)));
    const muestras = new Float32Array(tamano);
    const valores = bandas.map(() => new Float32Array(cantidad));
    const coeficientes = bandas.map((frecuencia) => [.78, 1, 1.28].map((factor) =>
      2 * Math.cos(2 * Math.PI * frecuencia * factor / datos.sampleRate)));

    // Goertzel mide la energía de frecuencias concretas en cada ventana de audio.
    for (let cuadro = 0; cuadro < cantidad; cuadro += 1) {
      for (let i = 0; i < tamano; i += 1) {
        const posicion = cuadro * salto + i - tamano / 2;
        let muestra = 0;
        for (const canal of canales) muestra += canal[posicion] ?? 0;
        muestras[i] = muestra * ventana[i];
      }
      coeficientes.forEach((banda, indice) => {
        let energia = 0;
        for (const coeficiente of banda) {
          let anterior = 0;
          let previo = 0;
          for (const muestra of muestras) {
            const actual = muestra + coeficiente * anterior - previo;
            previo = anterior;
            anterior = actual;
          }
          energia += anterior ** 2 + previo ** 2 - coeficiente * anterior * previo;
        }
        valores[indice][cuadro] = Math.sqrt(Math.max(0, energia));
      });
    }

    const pesos = [.24, .32, .46, .64, .86, 1, 1, .82, .53];
    const pisos = valores.map((banda) => banda.slice().sort()[Math.floor(cantidad * .75)] * 1.35);
    const referencia = Math.max(...valores.map((banda, i) =>
      (banda.reduce((maximo, energia) => Math.max(maximo, energia), 0) - pisos[i]) * pesos[i]));
    valores.forEach((banda, indice) => {
      let suavizado = 0;
      for (let i = 0; i < cantidad; i += 1) {
        const energia = Math.max(0, banda[i] - pisos[indice]) * pesos[indice];
        const nivel = referencia > 0 ? Math.log1p(18 * energia / referencia) / Math.log1p(18) : 0;
        suavizado += (nivel - suavizado) * (nivel > suavizado ? .42 : .17);
        banda[i] = suavizado;
      }
    });
    const intervaloEspectro = salto / datos.sampleRate;
    const ataques = Float32Array.from({ length: cantidad }, (_, i) => {
      const inicio = Math.floor(i * intervaloEspectro / paso);
      const fin = Math.min(amplitudes.length, Math.ceil((i + 1) * intervaloEspectro / paso));
      let pico = 0;
      for (let j = inicio; j < fin; j += 1) pico = Math.max(pico, amplitudes[j]);
      return pico;
    });
    const ordenados = ataques.slice().sort();
    const umbral = Math.min(.82, ordenados[Math.floor(cantidad * .6)] + .07);
    let impulso = 0;
    for (let i = 0; i < cantidad; i += 1) {
      const nivel = Math.min(1, Math.max(0, (ataques[i] - umbral) / (1 - umbral)) ** .7 * 1.25);
      // Ataque rápido y caída más lenta para que el chirrido se alcance a ver.
      impulso += (nivel - impulso) * (nivel > impulso ? .86 : .20);
      ataques[i] = impulso;
    }
    return { bandas: valores, ataques, intervalo: intervaloEspectro };
  }

  function actualizarBoton() {
    const suena = !silenciado && contexto?.state === "running" && actual;
    const accion = suena ? "Silenciar sonido" : "Activar sonido";
    boton.dataset.silenciado = String(!suena);
    boton.setAttribute("aria-label", accion);
    boton.title = accion;
  }

  function reloj() {
    return origenAudio === undefined ? performance.now() / 1000 : origenAudio + contexto.currentTime;
  }

  async function iniciar(conSonido) {
    silenciado = !conSonido;
    try {
      if (silenciado) localStorage.setItem(preferenciaSilencio, "true");
      else localStorage.removeItem(preferenciaSilencio);
    } catch {
      // La preferencia se conserva en memoria si el almacenamiento no está disponible.
    }
    if (silenciado) {
      animacionCambio?.cancel();
      anuncio.textContent = "";
    }
    actualizarBoton();
    aviso.hidden = true;
    try {
      if (!contexto) {
        contexto = new AudioContext();
        salida = contexto.createGain();
        salida.gain.value = 0;
        salida.connect(contexto.destination);
        contexto.addEventListener("statechange", () => {
          actualizarBoton();
          programarAvance();
        });
      }
      salida.gain.setTargetAtTime(silenciado ? 0 : 1, contexto.currentTime, .012);
      await contexto.resume();
      if (origenAudio === undefined) {
        const instante = reloj();
        origenAudio = instante - contexto.currentTime;
        for (const toma of historial) {
          if (toma.fin > instante) conectar(toma, instante);
        }
        programarAvance();
      }
      if (!actual) await reproducir(indiceSolicitado);
    } catch {
      aviso.hidden = false;
    }
    actualizarBoton();
  }

  function recortar(datos, pista) {
    // El canoso ya tiene un recorte y un cruce hechos en el archivo.
    if (pista.especie === "canoso") return datos;
    const bloque = Math.round(datos.sampleRate * .02);
    const canales = Array.from({ length: datos.numberOfChannels }, (_, i) => datos.getChannelData(i));
    const energia = new Float32Array(Math.ceil(datos.length / bloque));
    for (let i = 0; i < energia.length; i += 1) {
      const inicio = i * bloque;
      const fin = Math.min(inicio + bloque, datos.length);
      let suma = 0;
      for (const canal of canales) {
        for (let j = inicio; j < fin; j += 1) suma += canal[j] ** 2;
      }
      energia[i] = Math.sqrt(suma / ((fin - inicio) * canales.length));
    }
    const pico = energia.reduce((maximo, nivel) => Math.max(maximo, nivel), 0);
    const umbral = pico * .04;
    const primero = energia.findIndex((nivel) => nivel > umbral);
    if (primero < 0) return datos;
    let ultimo = energia.length - 1;
    while (energia[ultimo] <= umbral) ultimo -= 1;
    const inicio = Math.max(0, (primero - 1) * bloque);
    const fin = Math.min(datos.length, (ultimo + 2) * bloque);
    const recorte = new AudioBuffer({
      length: fin - inicio, numberOfChannels: canales.length, sampleRate: datos.sampleRate
    });
    const fundido = Math.min(Math.round(datos.sampleRate * .012), recorte.length / 2);
    canales.forEach((canal, i) => {
      const muestras = recorte.getChannelData(i);
      for (let j = 0; j < muestras.length; j += 1) {
        muestras[j] = canal[inicio + j] * Math.min(1, j / fundido, (muestras.length - 1 - j) / fundido);
      }
    });
    return recorte;
  }

  async function prepararOnda(pista) {
    const respuesta = await fetch(pista.ruta);
    if (!respuesta.ok) throw new Error("No se pudo cargar la grabación.");
    const decodificador = new OfflineAudioContext(1, 1, 44100);
    const datos = recortar(await decodificador.decodeAudioData(await respuesta.arrayBuffer()), pista);
    const muestrasPorPico = Math.round(intervalo * datos.sampleRate);
    const paso = muestrasPorPico / datos.sampleRate;
    const valores = new Float32Array(Math.ceil(datos.length / muestrasPorPico));
    let maximo = 0;
    for (let canal = 0; canal < datos.numberOfChannels; canal += 1) {
      const muestras = datos.getChannelData(canal);
      for (let i = 0; i < valores.length; i += 1) {
        const fin = Math.min(muestras.length, (i + 1) * muestrasPorPico);
        let pico = valores[i];
        for (let j = i * muestrasPorPico; j < fin; j += 1) {
          pico = Math.max(pico, Math.abs(muestras[j]));
        }
        valores[i] = pico;
        maximo = Math.max(maximo, pico);
      }
    }
    if (maximo > 0) {
      const compresionVisual = 64;
      const escala = Math.log1p(compresionVisual);
      for (let i = 0; i < valores.length; i += 1) {
        valores[i] = Math.log1p(compresionVisual * valores[i] / maximo) / escala;
      }
    }
    const espectro = prepararEspectro(datos, valores, paso);
    // Suaviza solo el perfil de la portada para que se distingan los contornos.
    const radio = Math.min(8, valores.length - 1);
    const picos = Float32Array.from(valores, (_, indice) => {
      let promedio = 0;
      for (let i = -radio; i <= radio; i += 1) {
        const vecino = Math.max(0, Math.min(valores.length - 1, indice + i));
        promedio += valores[vecino] * (radio + 1 - Math.abs(i));
      }
      return promedio / (radio + 1) ** 2;
    });
    return { datos, picos, paso, espectro };
  }

  function prepararPista(pista) {
    if (!analisis.has(pista)) {
      analisis.set(pista, prepararOnda(pista).catch((error) => {
        analisis.delete(pista);
        console.warn("No se pudo preparar la grabación.", error);
        return null;
      }));
    }
    return analisis.get(pista);
  }

  function mostrarPista(pista) {
    titulo.textContent = pista.nombre;
    tipo.textContent = pista.tipo;
    credito.textContent = pista.fuente;
    credito.href = pista.enlace;
    avatar.src = pista.retrato;
    if (silenciado || contexto?.state !== "running") return;
    cambio.querySelector("img").src = pista.retrato;
    cambio.querySelector("p").textContent = pista.nombre;
    anuncio.textContent = `Pista actual: ${pista.nombre}`;
    animacionCambio?.cancel();
    animacionCambio = cambio.animate([
      { opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .88 }, { opacity: 0 }
    ], 3200);
  }

  async function reproducir(indice) {
    indiceSolicitado = indice;
    const turno = ++solicitud;
    const pista = pistas[indice];
    const senal = await prepararPista(pista);
    if (turno !== solicitud) return;
    if (!senal) {
      aviso.hidden = false;
      return;
    }
    if (actual?.indice === indice && actual.fin === Infinity) return;

    const inicio = reloj();
    const anterior = actual;
    if (anterior?.fin === Infinity) {
      anterior.salidaGradual = true;
      anterior.fin = inicio + cruce;
      if (anterior.fuente) {
        anterior.volumen.gain.cancelAndHoldAtTime(inicio - origenAudio);
        anterior.volumen.gain.linearRampToValueAtTime(0, anterior.fin - origenAudio);
        anterior.fuente.stop(anterior.fin - origenAudio);
      }
    }

    const toma = { ...senal, indice, inicio, fin: Infinity, bucle: especieActiva !== null };
    actual = toma;
    historial.push(toma);
    while (historial[0].fin < inicio - 3) historial.shift();
    if (origenAudio !== undefined) conectar(toma, inicio);
    if (anterior?.indice !== indice) mostrarPista(pista);
    aviso.hidden = true;
    actualizarBoton();
    programarAvance();
  }

  function conectar(toma, instante) {
    const fuente = contexto.createBufferSource();
    const volumen = contexto.createGain();
    const inicio = instante - origenAudio;
    fuente.buffer = toma.datos;
    fuente.loop = toma.bucle;
    fuente.connect(volumen).connect(salida);
    volumen.gain.setValueAtTime(peso(toma, instante), inicio);
    if (toma.salidaGradual) {
      volumen.gain.linearRampToValueAtTime(0, toma.fin - origenAudio);
      fuente.stop(toma.fin - origenAudio);
    } else if (instante < toma.inicio + cruce) {
      volumen.gain.linearRampToValueAtTime(1, toma.inicio + cruce - origenAudio);
    }
    fuente.start(inicio, tiempoDe(toma, instante));
    toma.fuente = fuente;
    toma.volumen = volumen;
    fuente.addEventListener("ended", () => {
      fuente.disconnect();
      volumen.disconnect();
      if (actual !== toma || toma.fin !== Infinity) return;
      toma.fin = reloj();
      if (indiceSolicitado !== toma.indice) return;
      reproducir(especieActiva === null ? (toma.indice + 1) % pistas.length : toma.indice);
    });
  }

  function programarAvance() {
    clearTimeout(temporizador);
    if (especieActiva || !actual || actual.fin !== Infinity) return;
    if (origenAudio !== undefined && contexto.state !== "running") return;
    const toma = actual;
    const siguiente = (toma.indice + 1) % pistas.length;
    prepararPista(pistas[siguiente]);
    const restante = toma.datos.duration - tiempoDe(toma, reloj());
    temporizador = setTimeout(() => {
      if (actual === toma && !especieActiva && indiceSolicitado === toma.indice) reproducir(siguiente);
    }, Math.max(0, (restante - cruce) * 1000));
  }

  function enfocar(especie) {
    if (especie === especieActiva) return;
    especieActiva = especie;
    clearTimeout(temporizador);
    if (!especie) {
      if (actual) actual.bucle = false;
      if (actual?.fuente) actual.fuente.loop = false;
      programarAvance();
      return;
    }
    const indice = pistas.findIndex((pista) => pista.especie === especie);
    if (actual?.indice === indice && actual.fin === Infinity) {
      // Invalida una pista que todavía esté cargando al regresar a esta tarjeta.
      solicitud += 1;
      indiceSolicitado = indice;
      actual.bucle = true;
      if (actual.fuente) actual.fuente.loop = true;
      return;
    }
    reproducir(indice);
  }

  function peso(toma, instante) {
    if (instante >= toma.fin) return 0;
    const salida = toma.salidaGradual ? (toma.fin - instante) / cruce : 1;
    return Math.max(0, Math.min(1, (instante - toma.inicio) / cruce, salida));
  }

  function tiempoDe(toma, instante) {
    return (instante - toma.inicio) % toma.datos.duration;
  }

  function medirNivel(valores, posicion) {
    const indice = Math.floor(posicion);
    const a = valores[Math.min(indice, valores.length - 1)];
    const b = valores[Math.min(indice + 1, valores.length - 1)];
    return a + (b - a) * (posicion - indice);
  }

  boton.addEventListener("click", () => iniciar(silenciado || contexto?.state !== "running"));
  // Anticipa la navegación rápida entre fichas sin bloquear la primera pista.
  pistas.reduce((anterior, pista) => anterior.then(() => prepararPista(pista)), Promise.resolve());

  window.BatsAudio = {
    get recordarSilencio() {
      try {
        return localStorage.getItem(preferenciaSilencio) === "true";
      } catch {
        return false;
      }
    },
    previsualizar() { reproducir(indiceSolicitado); },
    iniciar,
    enfocar,
    get senal() {
      if (!actual) return null;
      const tiempo = reloj();
      const bandas = actual.espectro.bandas.map(() => 0);
      let impulso = 0;
      for (const toma of historial) {
        const mezcla = peso(toma, tiempo);
        if (!mezcla) continue;
        const posicion = tiempoDe(toma, tiempo) / toma.espectro.intervalo;
        toma.espectro.bandas.forEach((banda, i) => {
          bandas[i] += mezcla * medirNivel(banda, posicion);
        });
        impulso += mezcla * medirNivel(toma.espectro.ataques, posicion);
      }
      return {
        bandas, impulso, tiempo,
        amplitudEn(retardo) {
          const instante = tiempo - retardo;
          let amplitud = 0;
          for (const toma of historial) {
            const mezcla = peso(toma, instante);
            if (mezcla) amplitud += mezcla * medirNivel(toma.picos, tiempoDe(toma, instante) / toma.paso);
          }
          return amplitud;
        }
      };
    }
  };
})();
