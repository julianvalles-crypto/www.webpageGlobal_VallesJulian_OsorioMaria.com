/* ════════════════════════════════════════════════════════════════
   ModelProb — script.js
   Lógica principal: Simulación (C8) y Modelado de Datos (C9)
   Comentarios en español — Modularizado por funciones claras
   ════════════════════════════════════════════════════════════════ */

"use strict";

// ─────────────────────────────────────────────
// ESTADO GLOBAL
// ─────────────────────────────────────────────

let mainChart = null;       // Instancia de Chart.js (reutilizada, no recreada)
let currentMode = "simulation"; // Modo activo: "simulation" | "modeling"
let csvData = [];           // Datos numéricos cargados del CSV
let csvStats = {};          // Estadísticos calculados del CSV

// ─────────────────────────────────────────────
// INICIALIZACIÓN
// ─────────────────────────────────────────────

/**
 * Punto de entrada al cargar la página.
 * Inicializa el gráfico vacío y renderiza la primera distribución.
 */
document.addEventListener("DOMContentLoaded", () => {
  initChart();
  onDistChange(); // Renderiza Uniforme por defecto
});

// ─────────────────────────────────────────────
// CONTROL DE MODOS
// ─────────────────────────────────────────────

/**
 * Alterna entre el modo Simulación (C8) y Modelado de Datos (C9).
 * @param {string} mode - "simulation" o "modeling"
 */
function switchMode(mode) {
  currentMode = mode;

  // Actualizar pestañas
  document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  });

  // Mostrar panel correcto
  document.getElementById("panel-simulation").classList.toggle("active", mode === "simulation");
  document.getElementById("panel-modeling").classList.toggle("active", mode === "modeling");

  if (mode === "simulation") {
    onDistChange(); // Recalcula el gráfico de simulación
  } else if (csvData.length > 0) {
    drawHistogram(); // Si hay datos CSV, redibuja el histograma
  } else {
    clearChart("Carga un archivo CSV para comenzar", "Histograma + FDP Ajustada");
  }
}

// ─────────────────────────────────────────────
// INICIALIZAR GRÁFICO (Chart.js)
// ─────────────────────────────────────────────

/**
 * Crea la instancia de Chart.js una sola vez.
 * Se actualizará con mainChart.data y mainChart.update("none")
 * para evitar parpadeos o reanimaciones innecesarias.
 */
function initChart() {
  const ctx = document.getElementById("main-chart").getContext("2d");

  mainChart = new Chart(ctx, {
    type: "line",
    data: { labels: [], datasets: [] },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: false,          // Sin animación para actualizaciones en tiempo real
      interaction: { mode: "index", intersect: false },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#1c2230",
          borderColor: "#30363d",
          borderWidth: 1,
          titleColor: "#8b949e",
          bodyColor: "#2dd4bf",
          titleFont: { family: "DM Mono", size: 10 },
          bodyFont:  { family: "DM Mono", size: 12 },
          callbacks: {
            label: ctx => ` f(x) = ${ctx.parsed.y.toFixed(5)}`
          }
        }
      },
      scales: {
        x: {
          type: "linear",
          grid: { color: "#21293a" },
          ticks: {
            color: "#484f58",
            font: { family: "DM Mono", size: 10 },
            maxTicksLimit: 10,
            callback: v => Number(v).toFixed(2)
          }
        },
        y: {
          grid: { color: "#21293a" },
          ticks: { color: "#484f58", font: { family: "DM Mono", size: 10 } },
          title: {
            display: true,
            text: "f(x) — Densidad",
            color: "#484f58",
            font: { family: "DM Mono", size: 10 }
          }
        }
      }
    }
  });
}

// ─────────────────────────────────────────────
// DEFINICIÓN DE DISTRIBUCIONES
// ─────────────────────────────────────────────

/**
 * Catálogo completo de distribuciones.
 * Cada entrada contiene:
 *   params  → definición de los sliders (nombre, min, max, step, defecto)
 *   pdf     → función de densidad de probabilidad f(x; params)
 *   cdf     → función de distribución acumulada F(x; params)  [P(X < x)]
 *   range   → función que devuelve [xMin, xMax] para el eje
 *   formula → cadena con la expresión matemática para mostrar
 *   title   → nombre largo de la distribución
 */
const DISTRIBUTIONS = {

  // ── Distribución Uniforme: f(x) = 1/(b-a) para a ≤ x ≤ b ──
  uniform: {
    title: "Distribución Uniforme",
    formula: params => `f(x) = 1 / (b − a)\n     = 1 / (${params.b} − ${params.a})\n     = ${(1/(params.b - params.a)).toFixed(4)}`,
    params: [
      { id: "a", label: "a (mínimo)",  min: 0,  max: 50, step: 0.5, def: 2  },
      { id: "b", label: "b (máximo)",  min: 1,  max: 100, step: 0.5, def: 8  }
    ],
    range: p => [p.a - 1, p.b + 1],
    pdf: (x, p) => (x >= p.a && x <= p.b) ? 1 / (p.b - p.a) : 0,
    cdf: (x, p) => {
      if (x <= p.a) return 0;
      if (x >= p.b) return 1;
      return (x - p.a) / (p.b - p.a);
    }
  },

  // ── Distribución Triangular: tres tramos lineales que forman un triángulo ──
  triangular: {
    title: "Distribución Triangular",
    formula: params => {
      const { a, b, c } = params;
      const h = 2 / (b - a);
      return `f(x) = tramo ascendente:  ${h.toFixed(3)}·(x−${a})/(${c}−${a})\n       tramo descendente: ${h.toFixed(3)}·(${b}−x)/(${b}−${c})`;
    },
    params: [
      { id: "a", label: "a (mínimo)", min: 0,   max: 40,  step: 0.5, def: 2  },
      { id: "b", label: "b (máximo)", min: 5,   max: 100, step: 0.5, def: 10 },
      { id: "c", label: "c (moda)",   min: 0.5, max: 99,  step: 0.5, def: 6  }
    ],
    range: p => [p.a - 1, p.b + 1],
    pdf: (x, p) => {
      const { a, b, c } = p;
      if (x < a || x > b) return 0;
      if (x <= c) return 2 * (x - a) / ((b - a) * (c - a));
      return 2 * (b - x) / ((b - a) * (b - c));
    },
    cdf: (x, p) => {
      const { a, b, c } = p;
      if (x <= a) return 0;
      if (x >= b) return 1;
      if (x <= c) return Math.pow(x - a, 2) / ((b - a) * (c - a));
      return 1 - Math.pow(b - x, 2) / ((b - a) * (b - c));
    }
  },

  // ── Distribución Lineal (creciente o decreciente) ──
  // f(x) = (a + b·x) normalizada en [lo, hi]
  // Para creciente: f(x) = 2(x−lo)/(hi−lo)²  → pendiente positiva
  // Para decreciente: f(x) = 2(hi−x)/(hi−lo)² → pendiente negativa
  linear: {
    title: "Distribución Lineal",
    formula: params => {
      const { lo, hi, dir } = params;
      const rng = hi - lo;
      const tipo = dir >= 0.5 ? "Creciente" : "Decreciente";
      const expr = dir >= 0.5
        ? `2(x − ${lo}) / (${rng.toFixed(1)})²`
        : `2(${hi} − x) / (${rng.toFixed(1)})²`;
      return `Tipo: ${tipo}\nf(x) = ${expr}`;
    },
    params: [
      { id: "lo",  label: "lo (inicio)", min: 0,  max: 50,  step: 0.5, def: 0  },
      { id: "hi",  label: "hi (fin)",    min: 1,  max: 100, step: 0.5, def: 10 },
      { id: "dir", label: "dir (0=↓  1=↑)", min: 0, max: 1, step: 1,   def: 1  }
    ],
    range: p => [p.lo - 0.5, p.hi + 0.5],
    pdf: (x, p) => {
      const { lo, hi, dir } = p;
      if (x < lo || x > hi) return 0;
      const rng = hi - lo;
      return dir >= 0.5
        ? 2 * (x - lo) / (rng * rng)
        : 2 * (hi - x) / (rng * rng);
    },
    cdf: (x, p) => {
      const { lo, hi, dir } = p;
      if (x <= lo) return 0;
      if (x >= hi) return 1;
      const rng = hi - lo;
      return dir >= 0.5
        ? Math.pow(x - lo, 2) / (rng * rng)
        : 1 - Math.pow(hi - x, 2) / (rng * rng);
    }
  },

  // ── Distribución Por Partes (Mixta): dos tramos uniformes con altura diferente ──
  // Primer tramo [a, m] con densidad h1; segundo tramo (m, b] con densidad h2
  // Se normaliza para que el área total = 1: h1·(m−a) + h2·(b−m) = 1
  piecewise: {
    title: "Distribución Por Partes",
    formula: params => {
      const { a, m, b, r } = params;
      const w1 = m - a, w2 = b - m;
      const h1 = r / (r * w1 + w2);
      const h2 = 1  / (r * w1 + w2);
      return `Tramo 1 [${a}, ${m}]: f(x) = ${h1.toFixed(4)}\nTramo 2 [${m}, ${b}]: f(x) = ${h2.toFixed(4)}\n(Área total = 1 ✓)`;
    },
    params: [
      { id: "a", label: "a (inicio)",     min: 0,   max: 40,  step: 0.5, def: 0  },
      { id: "m", label: "m (punto medio)",min: 1,   max: 60,  step: 0.5, def: 4  },
      { id: "b", label: "b (fin)",        min: 2,   max: 100, step: 0.5, def: 10 },
      { id: "r", label: "r (ratio h1/h2)",min: 0.1, max: 5,   step: 0.1, def: 2  }
    ],
    range: p => [p.a - 0.5, p.b + 0.5],
    pdf: (x, p) => {
      const { a, m, b, r } = p;
      if (x < a || x > b || m <= a || b <= m) return 0;
      const w1 = m - a, w2 = b - m;
      const denom = r * w1 + w2;
      const h1 = r / denom;
      const h2 = 1 / denom;
      if (x <= m) return h1;
      return h2;
    },
    cdf: (x, p) => {
      const { a, m, b, r } = p;
      if (x <= a) return 0;
      if (x >= b) return 1;
      const w1 = m - a, w2 = b - m;
      const denom = r * w1 + w2;
      const h1 = r / denom;
      const h2 = 1 / denom;
      if (x <= m) return h1 * (x - a);
      return h1 * w1 + h2 * (x - m);
    }
  },

  // ── Distribución Normal: campana de Gauss ──
  // f(x) = (1 / σ√2π) · exp(−(x−μ)² / 2σ²)
  normal: {
    title: "Distribución Normal",
    formula: params => {
      const { mu, sigma } = params;
      return `f(x) = 1/(${sigma.toFixed(2)}·√2π) · exp(−(x−${mu})²/2·${sigma.toFixed(2)}²)`;
    },
    params: [
      { id: "mu",    label: "μ (media)",        min: -20, max: 80,  step: 0.5, def: 5  },
      { id: "sigma", label: "σ (desv. estándar)", min: 0.1, max: 20,  step: 0.1, def: 2  }
    ],
    range: p => [p.mu - 4 * p.sigma, p.mu + 4 * p.sigma],
    pdf: (x, p) => {
      const { mu, sigma } = p;
      const coeff = 1 / (sigma * Math.sqrt(2 * Math.PI));
      return coeff * Math.exp(-0.5 * Math.pow((x - mu) / sigma, 2));
    },
    // CDF Normal usando la función de error (erf) aproximada
    cdf: (x, p) => normalCDF(x, p.mu, p.sigma)
  }
};

// ─────────────────────────────────────────────
// FUNCIONES MATEMÁTICAS AUXILIARES
// ─────────────────────────────────────────────

/**
 * Aproximación de la función de error (erf) de Abramowitz & Stegun.
 * Necesaria para calcular la CDF de la distribución Normal.
 */
function erf(z) {
  const t = 1 / (1 + 0.3275911 * Math.abs(z));
  const poly = t * (0.254829592 + t * (-0.284496736 + t * (1.421413741
             + t * (-1.453152027 + t * 1.061405429))));
  const val = 1 - poly * Math.exp(-z * z);
  return z >= 0 ? val : -val;
}

/**
 * Función de distribución acumulada (CDF) de la Normal estándar.
 * @param {number} x - Valor a evaluar
 * @param {number} mu - Media
 * @param {number} sigma - Desviación estándar
 */
function normalCDF(x, mu, sigma) {
  return 0.5 * (1 + erf((x - mu) / (sigma * Math.sqrt(2))));
}

/**
 * Integración numérica por la regla del trapecio.
 * Útil para calcular P(a < X < b) cuando no hay CDF analítica.
 * @param {Function} f - Función pdf(x)
 * @param {number} a - Límite inferior
 * @param {number} b - Límite superior
 * @param {number} n - Número de particiones
 */
function trapezoidIntegral(f, a, b, n = 500) {
  const h = (b - a) / n;
  let sum = 0.5 * (f(a) + f(b));
  for (let i = 1; i < n; i++) sum += f(a + i * h);
  return sum * h;
}

// ─────────────────────────────────────────────
// MÓDULO C8 — SIMULACIÓN INTERACTIVA
// ─────────────────────────────────────────────

/**
 * Genera dinámicamente los sliders de parámetros para la distribución seleccionada.
 * Se llama cada vez que el usuario cambia el menú desplegable.
 */
function onDistChange() {
  const distKey = document.getElementById("dist-select").value;
  const dist = DISTRIBUTIONS[distKey];

  // Actualizar título del gráfico
  document.getElementById("chart-title").textContent = dist.title;
  document.getElementById("chart-subtitle").textContent = "Función de Densidad de Probabilidad";

  // Construir sliders dinámicamente
  const container = document.getElementById("params-container");
  container.innerHTML = "";

  dist.params.forEach(p => {
    const block = document.createElement("div");
    block.className = "param-block";
    block.innerHTML = `
      <div class="param-header">
        <span class="param-name">${p.label}</span>
        <span class="param-val" id="val-${p.id}">${p.def}</span>
      </div>
      <input type="range" id="sl-${p.id}"
        min="${p.min}" max="${p.max}" step="${p.step}" value="${p.def}"
        oninput="syncSlider('${p.id}'); updateChart()">
    `;
    container.appendChild(block);
  });

  // Regenerar inputs de probabilidad según el intervalo actual
  buildProbInputs(getParams(distKey));
  updateChart();
}

/**
 * Sincroniza el valor numérico mostrado junto a cada slider.
 * @param {string} id - Identificador del parámetro
 */
function syncSlider(id) {
  const val = document.getElementById("sl-" + id).value;
  document.getElementById("val-" + id).textContent = Number(val).toFixed(
    val % 1 === 0 ? 0 : 2
  );
}

/**
 * Obtiene el objeto de parámetros actuales leyendo los sliders.
 * @param {string} distKey - Clave de la distribución
 * @returns {Object} - Mapa id → valor numérico
 */
function getParams(distKey) {
  const dist = DISTRIBUTIONS[distKey];
  const params = {};
  dist.params.forEach(p => {
    const el = document.getElementById("sl-" + p.id);
    params[p.id] = el ? parseFloat(el.value) : p.def;
  });
  return params;
}

/**
 * Construye los inputs numéricos para el intervalo de probabilidad.
 * Cambia según si el tipo es "less", "greater" o "between".
 */
function buildProbInputs(params) {
  const type = document.querySelector("input[name='itype']:checked")?.value || "less";
  const container = document.getElementById("prob-inputs");
  container.innerHTML = "";

  // Obtener rango de la distribución actual para los sliders de probabilidad
  const distKey = document.getElementById("dist-select").value;
  const dist = DISTRIBUTIONS[distKey];
  const [rMin, rMax] = dist.range(params);
  const midVal = ((rMin + rMax) / 2).toFixed(2);

  if (type === "less" || type === "greater") {
    container.innerHTML = `
      <div class="param-block">
        <div class="param-header">
          <span class="param-name">x</span>
          <span class="param-val" id="val-px">${midVal}</span>
        </div>
        <input type="range" id="sl-px"
          min="${rMin.toFixed(2)}" max="${rMax.toFixed(2)}"
          step="${((rMax - rMin) / 200).toFixed(4)}" value="${midVal}"
          oninput="document.getElementById('val-px').textContent=parseFloat(this.value).toFixed(3); updateChart()">
      </div>`;
  } else {
    const q1 = (rMin + (rMax - rMin) * 0.3).toFixed(2);
    const q2 = (rMin + (rMax - rMin) * 0.7).toFixed(2);
    const step = ((rMax - rMin) / 200).toFixed(4);
    container.innerHTML = `
      <div class="param-block">
        <div class="param-header">
          <span class="param-name">a</span>
          <span class="param-val" id="val-pa">${q1}</span>
        </div>
        <input type="range" id="sl-pa"
          min="${rMin.toFixed(2)}" max="${rMax.toFixed(2)}"
          step="${step}" value="${q1}"
          oninput="document.getElementById('val-pa').textContent=parseFloat(this.value).toFixed(3); updateChart()">
      </div>
      <div class="param-block">
        <div class="param-header">
          <span class="param-name">b</span>
          <span class="param-val" id="val-pb">${q2}</span>
        </div>
        <input type="range" id="sl-pb"
          min="${rMin.toFixed(2)}" max="${rMax.toFixed(2)}"
          step="${step}" value="${q2}"
          oninput="document.getElementById('val-pb').textContent=parseFloat(this.value).toFixed(3); updateChart()">
      </div>`;
  }
}

/**
 * Función principal: calcula la FDP, el área de probabilidad y actualiza Chart.js.
 * Se llama en cada cambio de slider o radio button.
 */
function updateChart() {
  if (currentMode !== "simulation") return;

  const distKey = document.getElementById("dist-select").value;
  const dist    = DISTRIBUTIONS[distKey];
  const params  = getParams(distKey);

  // Actualizar fórmula mostrada
  document.getElementById("formula-text").textContent = dist.formula(params);

  // Rango del eje X
  const [xMin, xMax] = dist.range(params);
  const N = 400; // Resolución de la curva
  const step = (xMax - xMin) / N;

  // Dataset 1: Curva FDP completa
  const labels = [];
  const fdpData = [];
  for (let i = 0; i <= N; i++) {
    const x = xMin + i * step;
    labels.push(x);
    fdpData.push(dist.pdf(x, params));
  }

  // ── Calcular probabilidad e intervalo sombreado ──
  const itype = document.querySelector("input[name='itype']:checked")?.value || "less";
  let prob = 0;
  let shadeLo, shadeHi;

  if (itype === "less") {
    const xCut = parseFloat(document.getElementById("sl-px")?.value ?? xMin);
    prob = dist.cdf(xCut, params);
    shadeLo = xMin;
    shadeHi = xCut;
  } else if (itype === "greater") {
    const xCut = parseFloat(document.getElementById("sl-px")?.value ?? xMax);
    prob = 1 - dist.cdf(xCut, params);
    shadeLo = xCut;
    shadeHi = xMax;
  } else {
    const xA = parseFloat(document.getElementById("sl-pa")?.value ?? xMin);
    const xB = parseFloat(document.getElementById("sl-pb")?.value ?? xMax);
    shadeLo = Math.min(xA, xB);
    shadeHi = Math.max(xA, xB);
    prob = dist.cdf(shadeHi, params) - dist.cdf(shadeLo, params);
  }

  // Asegurar que la probabilidad esté en [0, 1]
  prob = Math.max(0, Math.min(1, prob));
  document.getElementById("prob-result").textContent = prob.toFixed(6);

  // Dataset 2: Zona sombreada (mismos puntos pero cero fuera del intervalo)
  const shadeData = labels.map((x, i) =>
    (x >= shadeLo && x <= shadeHi) ? fdpData[i] : 0
  );

  // Actualizar Chart.js SIN animación (update("none"))
  mainChart.data.labels = labels;
  mainChart.data.datasets = [
    {
      label: "f(x) — FDP",
      data: fdpData,
      borderColor: "#2dd4bf",
      borderWidth: 2,
      pointRadius: 0,
      fill: false,
      tension: 0.3,
      order: 1
    },
    {
      label: "Área P",
      data: shadeData,
      borderColor: "transparent",
      backgroundColor: "rgba(45, 212, 191, 0.22)",
      fill: true,
      pointRadius: 0,
      tension: 0.3,
      order: 2
    }
  ];

  mainChart.options.scales.x.min = xMin;
  mainChart.options.scales.x.max = xMax;
  mainChart.update("none");

  // Regenerar inputs de probabilidad si cambia el intervalo (evita bucles)
  buildProbInputs(params);
}

// Listener para cambios en el tipo de intervalo
document.addEventListener("change", e => {
  if (e.target.name === "itype") {
    const distKey = document.getElementById("dist-select").value;
    buildProbInputs(getParams(distKey));
    updateChart();
  }
});

// ─────────────────────────────────────────────
// MÓDULO C9 — MODELADO DE DATOS CSV
// ─────────────────────────────────────────────

/**
 * Carga y parsea el archivo CSV usando Papa Parse.
 * Extrae la primera columna numérica encontrada.
 * @param {Event} event - Evento del input file
 */
function loadCSV(event) {
  const file = event.target.files[0];
  if (!file) return;

  PapaParse.parse(file, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
    complete: result => {
      // Buscar la primera columna con valores numéricos
      const fields = result.meta.fields || [];
      let numCol = null;

      for (const field of fields) {
        const sample = result.data.slice(0, 10).map(row => row[field]);
        if (sample.some(v => typeof v === "number" && !isNaN(v))) {
          numCol = field;
          break;
        }
      }

      if (!numCol) {
        alert("No se encontró ninguna columna numérica en el CSV.");
        return;
      }

      // Filtrar valores numéricos válidos
      csvData = result.data
        .map(row => row[numCol])
        .filter(v => typeof v === "number" && isFinite(v));

      if (csvData.length < 5) {
        alert("Se necesitan al menos 5 datos numéricos.");
        return;
      }

      computeStats();
      showStatsUI();
      document.getElementById("model-select-wrap").style.display = "block";
      onModelChange();
    }
  });
}

/**
 * Calcula los estadísticos muestrales básicos del array csvData:
 * Mínimo, Máximo, Media, Varianza muestral y Desviación Estándar.
 */
function computeStats() {
  const n = csvData.length;
  const sorted = [...csvData].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[n - 1];

  // Media aritmética
  const mean = csvData.reduce((s, x) => s + x, 0) / n;

  // Varianza muestral (divisor n-1 de Bessel)
  const variance = csvData.reduce((s, x) => s + Math.pow(x - mean, 2), 0) / (n - 1);
  const std = Math.sqrt(variance);

  csvStats = { n, min, max, mean, variance, std, sorted };
}

/**
 * Muestra los estadísticos calculados en el panel de control.
 */
function showStatsUI() {
  const { n, min, max, mean, variance, std } = csvStats;
  document.getElementById("st-n").textContent    = n;
  document.getElementById("st-min").textContent  = min.toFixed(4);
  document.getElementById("st-max").textContent  = max.toFixed(4);
  document.getElementById("st-mean").textContent = mean.toFixed(4);
  document.getElementById("st-var").textContent  = variance.toFixed(4);
  document.getElementById("st-std").textContent  = std.toFixed(4);
  document.getElementById("stats-box").style.display = "grid";
}

/**
 * Estima automáticamente los parámetros óptimos de cada distribución
 * a partir de los estadísticos muestrales, usando las fórmulas estadísticas
 * de Método de Momentos (MOM).
 * @param {string} model - Clave de la distribución
 * @returns {Object} - Parámetros estimados
 */
function estimateParams(model) {
  const { min, max, mean, std } = csvStats;

  switch (model) {
    case "uniform":
      // MOM Uniforme: E[X] = (a+b)/2, Var[X] = (b-a)²/12
      // → a = media − √(3)·std, b = media + √(3)·std
      return {
        a: Math.max(min, mean - Math.sqrt(3) * std),
        b: Math.min(max, mean + Math.sqrt(3) * std)
      };

    case "triangular":
      // MOM Triangular: E[X] = (a+b+c)/3, Var[X] = (a²+b²+c²−ab−ac−bc)/18
      // Aproximación: a≈min, b≈max, c≈3·mean−min−max
      return {
        a: min,
        b: max,
        c: Math.min(max - 0.01, Math.max(min + 0.01, 3 * mean - min - max))
      };

    case "linear":
      // Lineal ajustada: detectar dirección por posición de la media
      // Si mean > (min+max)/2 → creciente, si no → decreciente
      return {
        lo: min,
        hi: max,
        dir: mean > (min + max) / 2 ? 1 : 0
      };

    case "piecewise":
      // Por partes: punto medio como quiebre, ratio basado en diferencia de medias
      const mid = (min + max) / 2;
      const ratio = Math.min(4, Math.max(0.25, Math.abs(mean - mid) / (std + 0.001) + 1));
      return {
        a: min,
        m: mid,
        b: max,
        r: mean > mid ? ratio : 1 / ratio
      };

    case "normal":
    default:
      // MOM Normal: μ = media, σ = desviación estándar
      return { mu: mean, sigma: std };
  }
}

/**
 * Se ejecuta cuando cambia el modelo ajustado.
 * Estima parámetros, muestra info y redibuja histograma + FDP.
 */
function onModelChange() {
  if (csvData.length === 0) return;
  const model = document.getElementById("model-select").value;
  const p = estimateParams(model);

  // Mostrar parámetros estimados
  const info = Object.entries(p)
    .map(([k, v]) => `${k} = ${Number(v).toFixed(4)}`)
    .join("\n");
  document.getElementById("model-params-info").textContent = "Parámetros estimados:\n" + info;

  drawHistogram();
}

/**
 * Construye el histograma de densidad relativa y superpone la FDP ajustada.
 * Regla de Sturges para número de bins: k = 1 + 3.322·log10(n)
 */
function drawHistogram() {
  const { n, min, max } = csvStats;
  const model = document.getElementById("model-select").value;
  const dist  = DISTRIBUTIONS[model];
  const params = estimateParams(model);

  // Número de bins con regla de Sturges
  const numBins = Math.max(5, Math.min(30, Math.round(1 + 3.322 * Math.log10(n))));
  const binW = (max - min) / numBins;

  // Contar frecuencias absolutas por bin
  const counts = new Array(numBins).fill(0);
  csvData.forEach(x => {
    let idx = Math.floor((x - min) / binW);
    if (idx >= numBins) idx = numBins - 1; // Incluir el valor máximo
    counts[idx]++;
  });

  // Convertir a Frecuencia Relativa de Densidad: frq = conteo / (n · ancho_bin)
  // → el área total del histograma = Σ(frq · binW) = 1
  const densities = counts.map(c => c / (n * binW));

  // Etiquetas: punto central de cada bin
  const binCenters = counts.map((_, i) => min + (i + 0.5) * binW);

  // Curva FDP teórica evaluada en 300 puntos
  const xMin = min - binW;
  const xMax = max + binW;
  const curveN = 300;
  const curveStep = (xMax - xMin) / curveN;
  const curveX = [], curveY = [];
  for (let i = 0; i <= curveN; i++) {
    const x = xMin + i * curveStep;
    curveX.push(x);
    curveY.push(dist.pdf(x, params));
  }

  // Calcular MSE entre densidades observadas y las esperadas según el modelo
  const mse = computeMSE(densities, binCenters, dist, params);
  showMSE(mse, model);

  // Actualizar títulos del gráfico
  document.getElementById("chart-title").textContent = `Histograma + Modelo ${dist.title}`;
  document.getElementById("chart-subtitle").textContent = `n = ${n} datos · ${numBins} bins · densidad relativa`;

  // ── Configurar Chart.js como gráfico mixto (combo: bar + line) ──
  mainChart.config.type = "bar"; // Tipo base: barras para histograma

  mainChart.data.labels = binCenters.map(x => x.toFixed(3));
  mainChart.data.datasets = [
    {
      // Barras del histograma (densidad relativa)
      type: "bar",
      label: "Histograma (densidad)",
      data: densities,
      backgroundColor: "rgba(45, 212, 191, 0.25)",
      borderColor: "rgba(45, 212, 191, 0.7)",
      borderWidth: 1.5,
      order: 2,
      categoryPercentage: 1.0,
      barPercentage: 1.0
    },
    {
      // Curva de la FDP ajustada superpuesta
      type: "line",
      label: `FDP ${dist.title}`,
      data: curveX.map((x, i) => ({ x, y: curveY[i] })),
      borderColor: "#f59e0b",
      borderWidth: 2.5,
      pointRadius: 0,
      fill: false,
      tension: 0.4,
      order: 1
    }
  ];

  // Escala X continua para la línea y discreta para las barras
  mainChart.options.scales.x = {
    type: "linear",
    min: xMin,
    max: xMax,
    grid: { color: "#21293a" },
    ticks: {
      color: "#484f58",
      font: { family: "DM Mono", size: 10 },
      maxTicksLimit: 10,
      callback: v => Number(v).toFixed(2)
    }
  };

  mainChart.update("none");
}

/**
 * Calcula el Error Cuadrático Medio (MSE) entre:
 * - La densidad observada (histograma) en cada bin
 * - La densidad esperada por el modelo en el centro de cada bin
 * MSE = (1/k) · Σ(observado_i − esperado_i)²
 * @param {number[]} observed - Densidades del histograma
 * @param {number[]} centers  - Centros de los bins
 * @param {Object}   dist     - Distribución
 * @param {Object}   params   - Parámetros estimados
 * @returns {number} MSE
 */
function computeMSE(observed, centers, dist, params) {
  const k = observed.length;
  let sum = 0;
  for (let i = 0; i < k; i++) {
    const expected = dist.pdf(centers[i], params);
    sum += Math.pow(observed[i] - expected, 2);
  }
  return sum / k;
}

/**
 * Muestra el diagnóstico de ajuste (MSE) en el panel lateral.
 * Clasifica el ajuste como excelente, razonable o deficiente.
 * @param {number} mse   - Valor del MSE calculado
 * @param {string} model - Clave del modelo ajustado
 */
function showMSE(mse, model) {
  const dist = DISTRIBUTIONS[model];
  document.getElementById("mse-value").textContent = mse.toExponential(4);
  document.getElementById("mse-box").style.display = "block";

  // Umbrales orientativos (dependen de la escala de los datos)
  let diagnosis;
  if (mse < 0.0005) {
    diagnosis = `✅ Ajuste EXCELENTE. El modelo ${dist.title} describe los datos con alta precisión. El MSE es muy bajo, lo que indica que las frecuencias teóricas son muy cercanas a las observadas.`;
  } else if (mse < 0.005) {
    diagnosis = `⚠️ Ajuste RAZONABLE. El modelo ${dist.title} aproxima bien los datos, aunque existen algunas discrepancias en ciertos intervalos. Puede ser aceptable para propósitos de modelado.`;
  } else if (mse < 0.02) {
    diagnosis = `🔶 Ajuste MODERADO. El modelo ${dist.title} captura la tendencia general, pero hay diferencias notables entre la curva teórica y el histograma. Considera explorar otros modelos.`;
  } else {
    diagnosis = `❌ Ajuste DEFICIENTE. El MSE es alto, lo que indica que el modelo ${dist.title} no representa adecuadamente la distribución de los datos. Se recomienda probar una distribución diferente.`;
  }

  document.getElementById("mse-diagnosis").textContent = diagnosis;
}

/**
 * Borra el gráfico y muestra un mensaje.
 * @param {string} title    - Título principal
 * @param {string} subtitle - Subtítulo
 */
function clearChart(title, subtitle) {
  document.getElementById("chart-title").textContent = title;
  document.getElementById("chart-subtitle").textContent = subtitle;
  mainChart.data.labels = [];
  mainChart.data.datasets = [];
  mainChart.update("none");
}