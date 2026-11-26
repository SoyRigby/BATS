# Pistas de audio

Coloca aquí los audios del proyecto y registra sus rutas en `js/audio-visualizer.js`.

El navegador solamente permite iniciar sonido después de una acción de la persona usuaria. Por eso la reproducción debe permanecer vinculada al botón **Entrar**.

Formatos recomendados para web: `.mp3`, `.ogg` o `.wav` optimizado. Conserva también los créditos y permisos de uso de cada pista.

El reproductor recorre las cinco especies y vuelve al canoso al terminar. En el carrusel se repite la pista de la ficha activa y se retoma la lista al salir. El reproductor recorta las zonas de baja energía al inicio y al final de cada muestra, conservando el recorte previo del canoso. Aplica un fundido cruzado al cambiar de pista y calcula el perfil del visualizador a partir del audio que reproduce.

## Grabación inicial

- `canoso-ecolocalizacion-usgs.mp3` — grabación original de ecolocalización del murciélago canoso de cola peluda (*Lasiurus cinereus*), publicada por el Servicio Geológico de Estados Unidos (USGS). Dominio público. [Ficha y grabación original](https://www.usgs.gov/media/audio/hoary-bat-lasiurus-cinereus-echo-call)
- `canoso-ecolocalizacion-bucle.flac` — versión para el reproductor y la forma de onda. Se recortó el silencio de los extremos y se aplicó un cruce de 18 ms en la unión. Duración de 15.95 segundos.

## Muestras por especie

- `frugivoro-gigante-bioweb.mp3` — audio de *Artibeus lituratus* de BioWeb Ecuador, copiado del archivo descargado. Tipo de llamada sin confirmar. [Ficha de audio](https://bioweb.bio/mammalia/taxa/audios?lang=en&name=Artibeus+lituratus&rank=species)
- `raton-de-las-cuevas-ecolocalizacion-nabat.wav` — ecolocalización de *Myotis velifer*. Fragmento de 6.15 a 7.04 s de `MYVE-266032.wav`, reproducido a una décima de la velocidad original para oír los pulsos. [Datos de USGS/NABat](https://www.usgs.gov/data/training-dataset-nabat-machine-learning-v10)
- `cola-libre-ecolocalizacion-cloudbridge.wav` — audio extraído del video de *Tadarida brasiliensis* de Cloudbridge Nature Reserve. El audio de origen ya estaba ralentizado. Se eliminaron 2.47 s de silencio al final. [Grabación y descripción](https://www.cloudbridge.org/have-you-ever-heard-a-bat/)
- `trompudo-ecolocalizacion-simulada.wav` — **simulación sonora** de *Choeronycteris mexicana*. Ilustra un barrido de 125 a 75 kHz en el segundo armónico, convertido a 12.5–7.5 kHz para poder oírlo. El ritmo, la duración y la intensidad de los armónicos son ilustrativos. [Referencia acústica de Caltrans](https://dot.ca.gov/-/media/dot-media/programs/environmental-analysis/documents/env/noise-effects-on-bats-jul2016-a11y.pdf)
