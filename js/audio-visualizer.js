(function () {
  "use strict";

  const audio = document.querySelector("#grabacion");
  const boton = document.querySelector("#sonido");
  const aviso = document.querySelector("#aviso-sonido");
  const informacion = document.querySelector(".reproductor__informacion");
  const titulo = informacion.querySelector(".reproductor__titulo");
  const tipo = informacion.querySelector(".reproductor__detalle span");
  const credito = informacion.querySelector(".reproductor__detalle a");
  const avatar = informacion.querySelector(".reproductor__avatar");
  const cambio = document.querySelector(".reproductor__cambio");
  const anuncio = document.querySelector("#pista-actual");
  const intervalo = .008;
  const pistas = [
    {
      especie: "canoso", archivo: "canoso-ecolocalizacion-bucle.flac",
      tipo: "Ecolocalización", fuente: "USGS",
      enlace: "https://www.usgs.gov/media/audio/hoary-bat-lasiurus-cinereus-echo-call"
    },
    {
      especie: "frugivoro", archivo: "frugivoro-gigante-bioweb.mp3",
      tipo: "Llamada de tipo sin confirmar", fuente: "BioWeb Ecuador",
      enlace: "https://bioweb.bio/mammalia/taxa/audios?lang=en&name=Artibeus+lituratus&rank=species"
    },
    {
      especie: "trompudo", archivo: "trompudo-ecolocalizacion-simulada.wav",
      tipo: "Ecolocalización simulada", fuente: "Caltrans (referencia)",
      enlace: "https://dot.ca.gov/-/media/dot-media/programs/environmental-analysis/documents/env/noise-effects-on-bats-jul2016-a11y.pdf"
    },
    {
      especie: "raton", archivo: "raton-de-las-cuevas-ecolocalizacion-nabat.wav",
      tipo: "Ecolocalización ralentizada", fuente: "USGS / NABat",
      enlace: "https://www.usgs.gov/data/training-dataset-nabat-machine-learning-v10"
    },
    {
      especie: "cola-libre", archivo: "cola-libre-ecolocalizacion-cloudbridge.wav",
      tipo: "Ecolocalización ralentizada", fuente: "Cloudbridge",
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
  let indice = 0;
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
    const suena = !audio.muted && !audio.paused;
    const accion = suena ? "Silenciar sonido" : "Activar sonido";
    boton.dataset.silenciado = String(!suena);
    boton.setAttribute("aria-label", accion);
    boton.title = accion;
  }

  async function iniciar(conSonido) {
    audio.muted = !conSonido;
    aviso.hidden = true;
    try {
      await audio.play();
    } catch {
      audio.muted = true;
      aviso.hidden = !conSonido;
    }
    actualizarBoton();
  }

  async function prepararOnda(ruta) {
    const respuesta = await fetch(ruta);
    if (!respuesta.ok) throw new Error("No se pudo cargar la grabación.");
    const contexto = new OfflineAudioContext(1, 1, 44100);
    const datos = await contexto.decodeAudioData(await respuesta.arrayBuffer());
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
    return { picos, paso, espectro };
  }

  function prepararPista(pista) {
    if (analisis.has(pista)) return;
    analisis.set(pista, null);
    prepararOnda(pista.ruta)
      .then((senal) => analisis.set(pista, senal))
      .catch((error) => {
        analisis.delete(pista);
        console.warn("No se pudo preparar la forma de onda.", error);
      });
  }

  function avanzar() {
    const conSonido = !audio.muted;
    indice = (indice + 1) % pistas.length;
    const pista = pistas[indice];
    titulo.textContent = pista.nombre;
    tipo.textContent = pista.tipo;
    credito.textContent = pista.fuente;
    credito.href = pista.enlace;
    avatar.src = pista.retrato;
    cambio.querySelector("img").src = pista.retrato;
    cambio.querySelector("p").textContent = pista.nombre;
    anuncio.textContent = `Pista actual: ${pista.nombre}`;
    animacionCambio?.cancel();
    animacionCambio = cambio.animate([
      { opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .88 }, { opacity: 0 }
    ], 3200);
    prepararPista(pista);
    audio.src = pista.ruta;
    iniciar(conSonido);
  }

  boton.addEventListener("click", () => {
    if (audio.paused) {
      iniciar(true);
    } else {
      audio.muted = !audio.muted;
    }
  });
  audio.addEventListener("volumechange", actualizarBoton);
  audio.addEventListener("playing", actualizarBoton);
  audio.addEventListener("playing", () => prepararPista(pistas[(indice + 1) % pistas.length]));
  audio.addEventListener("pause", actualizarBoton);
  audio.addEventListener("ended", avanzar);
  prepararPista(pistas[0]);

  window.BatsAudio = {
    iniciar,
    get senal() {
      const senal = analisis.get(pistas[indice]);
      if (!senal || audio.paused || audio.readyState < 2) return null;
      return { ...senal, tiempo: audio.currentTime };
    }
  };
})();
