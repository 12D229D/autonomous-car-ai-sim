# plan.md — Autonomous Car AI Sim (Simulador de Conducción Autónoma)

> **Estado del Subproyecto:** 🟢 Completado
> **Categoría:** 🪐 Simuladores / 🎮 Juegos
> **Fecha de creación:** 2026-08-10
> **Última actualización:** 2026-09-04
> **Tecnologías:** HTML5 Canvas 2D, Vanilla JS ES6+ (Módulos), Vanilla CSS (HSL), Sin dependencias externas

---

## 📌 Resumen del Proyecto

`autonomous-car-ai-sim` es una simulación de Inteligencia Artificial en el navegador donde una población de vehículos virtuales aprende a conducir autónomamente a través de circuitos complejos. Cada vehículo está equipado con **sensores de proximidad por trazado de rayos** (Ray-casting de 7 rayos), un **cerebro basado en una red neuronal feedforward** (arquitectura 7→6→4 sin librerías), y evoluciona generación tras generación mediante **Algoritmos Genéticos** con selección por torneo, crossover de genes y mutación gaussiana.

---

## 🎯 Objetivos Principales

- [x] **Fase 1: Arquitectura y Sistema de Diseño (CSS / UI)**
  - [x] Diseñar el layout dark tech-lab de 3 columnas (HUD izquierdo, Canvas central, Panel neuronal derecho).
  - [x] Aplicar paleta HSL oscura (`hsl(220, 25%, 6%)`) con acentos cyan tech (`hsl(195, 100%, 55%)`).
  - [x] Glassmorphism en paneles laterales con `backdrop-filter: blur(12px)`.
  - [x] Cuadrícula de fondo animada (CSS `background-image` con gradientes lineales).
  - [x] Tipografía Google Fonts: Inter (UI) + Roboto Mono (métricas).
  - [x] Microinteracciones: hover con glow neon, transiciones suaves en toggles/sliders/botones.

- [x] **Fase 2: Motor Físico de Vehículo 2D (`js/car.js`)**
  - [x] Física realista: aceleración, frenado, fricción de rodado (0.96) y fricción lateral anti-derrape (0.75).
  - [x] Hit-polygon rotado (4 vértices) para colisiones pixel-perfect con muros.
  - [x] Sistema de timeout: autos que no avanzan en checkpoints son eliminados automáticamente.
  - [x] Detección de checkpoints con acumulación de fitness.

- [x] **Fase 3: Sensores Ray-Casting 2D (`js/sensor.js`)**
  - [x] 7 rayos en abanico de 144° (de −72° a +72° respecto a la dirección del auto).
  - [x] Longitud máxima de rayo: 180px. Intersección rayo-segmento con fórmula paramétrica exacta.
  - [x] Lecturas normalizadas [0,1] (1 = peligro, 0 = libre) para alimentar la red neuronal.
  - [x] Visualización de rayos en canvas (cyan = libre, rojo = bloqueado).

- [x] **Fase 4: Red Neuronal Feedforward (`js/neural-network.js`)**
  - [x] Arquitectura 7 inputs → 6 neuronas ocultas → 4 outputs (forward, brake, left, right).
  - [x] Activación tanh en capa oculta, sigmoid en salida (umbral 0.5 para decisión binaria).
  - [x] Implementación con `Float32Array` para rendimiento máximo. Inicialización Glorot/Xavier.
  - [x] Mutación gaussiana (Box-Muller), crossover de pesos, serialización JSON para guardar/cargar cerebros.

- [x] **Fase 5: Algoritmo Genético (`js/genetic-algorithm.js`)**
  - [x] Fitness: checkpoints alcanzados + distancia continua al siguiente.
  - [x] Selección por élite (top 20%) + torneo (k=3) para diversidad genética.
  - [x] Preservación de los mejores (top 5%) sin mutación (elitismo).
  - [x] Historial de fitness por generación (mejor y promedio).
  - [x] Export/Import del mejor cerebro en JSON.

- [x] **Fase 6: Pistas y Editor (`js/track.js`)**
  - [x] 3 pistas prediseñadas: Oval, Chicanes (serpentina S), Urbana (serpentina rectangular).
  - [x] Editor drag-to-draw de muros con modos: dibujar, borrar, colocar punto de inicio.
  - [x] Export/Import de pistas custom en formato JSON.

- [x] **Fase 7: Visualizador Neural y Gráfico de Fitness (`js/visualizer.js`)**
  - [x] Dibuja la red neuronal del mejor auto en tiempo real: nodos coloreados por activación, conexiones por peso.
  - [x] Gráfico de evolución del fitness por generación (línea mejor + promedio punteado + área de relleno).

- [x] **Fase 8: App Loop e Integración (`js/app.js`)**
  - [x] Game loop con `requestAnimationFrame` + multi-tick (1×, 2×, 5×, 10×).
  - [x] Cámara suave que sigue al mejor auto (lerp 5%).
  - [x] Renderizado completo: cuadrícula, muros, checkpoints, autos, rayos, preview del editor.
  - [x] UI completa: botones, sliders de población/mutación, toggles de visualización, atajos de teclado.
  - [x] Auto-evolución cuando todos los autos han muerto.
  - [x] Contador de FPS en tiempo real.

---

## 🏗️ Arquitectura

- **Patrón arquitectónico:** SPA de una sola pantalla / Game Loop con separación modular de responsabilidades en JavaScript ES6+ (ES Modules nativos, sin bundler).
- **Estructura de archivos:**
  ```text
  autonomous-car-ai-sim/
  ├── index.html              # Layout semántico: header + 3 columnas (HUD / Canvas / Panel)
  ├── css/
  │   └── style.css           # Sistema de diseño HSL dark tech-lab + glassmorphism
  └── js/
      ├── app.js              # Loop principal, integración, UI, cámara y renderizado
      ├── track.js            # 3 pistas predefinidas + editor interactivo + export/import JSON
      ├── car.js              # Física 2D del vehículo, hit-polygon, colisión, checkpoints
      ├── sensor.js           # 7 rayos Ray-casting, intersección rayo-segmento, normalización
      ├── neural-network.js   # Red feedforward 7→6→4, tanh/sigmoid, mutación, crossover, JSON
      ├── genetic-algorithm.js # Selección, crossover, mutación, historial, export/import cerebro
      └── visualizer.js       # Visualizador de NN + gráfico de fitness por generación
  ```
- **Flujo de datos:**
  ```
  Sensor.update(car.pos, walls) → readings[7]
  → NeuralNetwork.predict(readings) → controls[4]
  → Car.update(controls, walls, checkpoints) → car.alive/fitness
  → GeneticAlgorithm.evolve() → nueva generación con crossover+mutación
  → Visualizer.drawNetwork() + drawFitnessChart()
  ```

---

## 🧠 Paradigma de Programación

- **Híbrido: Orientado a Objetos (POO) + Event-Driven + Imperativo/Procedimental**
- **Justificación:**
  - Las entidades principales (`Car`, `Sensor`, `NeuralNetwork`, `Layer`, `GeneticAlgorithm`, `TrackManager`, `Visualizer`) se modelan como clases con estado encapsulado y métodos bien definidos (POO).
  - El bucle de juego y el renderizado son imperativo/procedural (secuencia de operaciones por frame).
  - Los controles de UI (botones, sliders, toggles, teclado) funcionan con el patrón Event-Driven de DOM.
  - El flujo de datos es Pipeline: sensores → red neuronal → física → genética → visualización.

---

## 🌐 Propósito de Visibilidad y Destino Remoto

- **Visibilidad**: `Público (Open Source / Portafolio)`.
- **Plataforma Remota Asignada**: `GitHub`.
- **Plataforma de Despliegue CI/CD**: `GitHub Pages` / `Cloudflare Pages`.
- **Justificación**: Demostración interactiva de Inteligencia Artificial (algoritmos genéticos y redes neuronales) ejecutada 100% en el cliente sin backend; excelente pieza de portafolio para GitHub Pages.

---

## 📝 Bitácora de Cambios

- **2026-09-04:** Implementación completa del simulador:
  - Creación de `index.html` con layout de 3 columnas, HUD completo, canvas principal + editor overlay, panel de red neuronal y gráfico de fitness.
  - Creación de `css/style.css` con sistema de diseño dark tech-lab: glassmorphism, cuadrícula animada, sliders/toggles custom, microanimaciones con keyframes, paleta HSL cyan/verde/rojo.
  - Creación de `js/track.js` con 3 pistas procedimentales (Oval elíptico, Chicanes, Urbana) y editor drag-to-draw con export/import JSON.
  - Creación de `js/car.js` con física 2D completa: aceleración, fricción lateral anti-derrape, hit-polygon rotado, detección de checkpoints y timeout de inactividad.
  - Creación de `js/sensor.js` con 7 rayos en abanico de 144° usando intersección paramétrica rayo-segmento.
  - Creación de `js/neural-network.js` con red feedforward 7→6→4, Float32Array, inicialización Glorot, mutación Box-Muller, crossover de genes y serialización JSON.
  - Creación de `js/genetic-algorithm.js` con selección por élite + torneo (k=3), elitismo top-5%, historial de fitness y export del mejor cerebro.
  - Creación de `js/visualizer.js` con visualizador de red neuronal (nodos activados, pesos coloreados) y gráfico de evolución de fitness.
  - Creación de `js/app.js` con game loop multi-velocidad (1×/2×/5×/10×), cámara suave lerp, UI completa y atajos de teclado.
  - Proyecto marcado como **🟢 Completado**.
- **2026-08-10:** Inicialización del `plan.md` inicial.

## Estado actual

🟢 **Completado** — 42 tareas completadas, 0 pendientes (sincronizado en auditoría 2026-10-03).
