const beamLengthInput = document.querySelector("#beamLength");
const sampleCountInput = document.querySelector("#sampleCount");
const elasticModulusInput = document.querySelector("#elasticModulus");
const supportModeSelect = document.querySelector("#supportMode");
const sectionTypeSelect = document.querySelector("#sectionType");
const supportInputs = document.querySelector("#supportInputs");
const sectionInputs = document.querySelector("#sectionInputs");
const loadTable = document.querySelector("#loadTable");
const diagramCanvas = document.querySelector("#diagramCanvas");
const ctx = diagramCanvas.getContext("2d");

const reactionAEl = document.querySelector("#reactionA");
const reactionBEl = document.querySelector("#reactionB");
const maxMomentEl = document.querySelector("#maxMoment");
const maxShearEl = document.querySelector("#maxShear");
const maxStressEl = document.querySelector("#maxStress");
const inertiaValueEl = document.querySelector("#inertiaValue");
const maxDeflectionEl = document.querySelector("#maxDeflection");
const midDeflectionEl = document.querySelector("#midDeflection");
const loadDeflectionEl = document.querySelector("#loadDeflection");
const statusEl = document.querySelector("#status");
const reportOutput = document.querySelector("#reportOutput");

const addLoadBtn = document.querySelector("#addLoadBtn");
const removeLoadBtn = document.querySelector("#removeLoadBtn");
const calculateBtn = document.querySelector("#calculateBtn");
const resetBtn = document.querySelector("#resetBtn");
const loadExampleBtn = document.querySelector("#loadExampleBtn");
const copyBtn = document.querySelector("#copyBtn");

const storageKey = "biegemoment-state-v1";

let state = {
  beamLength: 6,
  sampleCount: 320,
  elasticModulus: 210000,
  supportMode: "simply",
  supports: {
    a: 0.8,
    b: 5.5
  },
  sectionType: "rect",
  section: {
    width: 80,
    height: 140,
    diameter: 120,
    tubeOuter: 120,
    tubeInner: 80,
    flangeWidth: 140,
    totalHeight: 180,
    webThickness: 8,
    flangeThickness: 14,
    tFlangeWidth: 140,
    tTotalHeight: 180,
    tWebThickness: 10,
    tFlangeThickness: 16,
    topFlangeWidth: 120,
    topFlangeThickness: 12,
    bottomFlangeWidth: 170,
    bottomFlangeThickness: 18
  },
  loads: [
    { type: "point", x: 2.5, x2: 3.5, value: 12 },
    { type: "udl", x: 3.5, x2: 5.5, value: 4 }
  ]
};

let lastResult = null;

function formatNumber(value, digits = 4) {
  if (!Number.isFinite(value)) return "-";
  if (Math.abs(value) < 1e-10) return "0";
  return Number(value.toFixed(digits)).toString();
}

function setStatus(message, type = "ok") {
  statusEl.textContent = message;
  statusEl.className = `status ${type}`;
}

function inputNumber(value, attrs = "") {
  return `<input type="number" step="any" value="${formatNumber(value, 6)}" ${attrs} />`;
}

function saveState() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Persistence is optional.
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    return parsed;
  } catch {
    return null;
  }
}

function exampleState() {
  state = {
    beamLength: 6,
    sampleCount: 320,
    elasticModulus: 210000,
    supportMode: "simply",
    supports: { a: 0.8, b: 5.5 },
    sectionType: "rect",
    section: { ...state.section, width: 80, height: 140 },
    loads: [
      { type: "point", x: 2.5, x2: 3.5, value: 12 },
      { type: "udl", x: 3.5, x2: 5.5, value: 4 },
      { type: "moment", x: 4.7, x2: 4.7, value: -5 }
    ]
  };
  renderAll();
  calculate();
}

function readGlobalInputs() {
  state.beamLength = Number(beamLengthInput.value);
  state.sampleCount = Math.round(Number(sampleCountInput.value));
  state.elasticModulus = Number(elasticModulusInput.value);
  state.supportMode = supportModeSelect.value;
  state.sectionType = sectionTypeSelect.value;
}

function readSupportInputs() {
  const inputs = supportInputs.querySelectorAll("input");
  if (state.supportMode === "simply") {
    state.supports.a = Number(inputs[0]?.value);
    state.supports.b = Number(inputs[1]?.value);
  }
}

function readSectionInputs() {
  const values = [...sectionInputs.querySelectorAll("input")].map((input) => Number(input.value));
  if (state.sectionType === "rect") {
    [state.section.width, state.section.height] = values;
  } else if (state.sectionType === "circle") {
    [state.section.diameter] = values;
  } else if (state.sectionType === "tube") {
    [state.section.tubeOuter, state.section.tubeInner] = values;
  } else if (state.sectionType === "ibeam") {
    [state.section.flangeWidth, state.section.totalHeight, state.section.webThickness, state.section.flangeThickness] = values;
  } else if (state.sectionType === "tbeam") {
    [state.section.tFlangeWidth, state.section.tTotalHeight, state.section.tWebThickness, state.section.tFlangeThickness] = values;
  } else {
    [
      state.section.topFlangeWidth,
      state.section.topFlangeThickness,
      state.section.bottomFlangeWidth,
      state.section.bottomFlangeThickness,
      state.section.totalHeight,
      state.section.webThickness
    ] = values;
  }
}

function readLoads() {
  state.loads = [...loadTable.querySelectorAll("tr")].map((row) => {
    const type = row.querySelector("select").value;
    const inputs = row.querySelectorAll("input");
    return {
      type,
      x: Number(inputs[0].value),
      x2: Number(inputs[1].value),
      value: Number(inputs[2].value)
    };
  });
}

function readStateFromDom() {
  readGlobalInputs();
  readSupportInputs();
  readSectionInputs();
  readLoads();
  saveState();
}

function renderSupportInputs() {
  if (state.supportMode === "simply") {
    supportInputs.innerHTML = `
      <label>
        Auflager A x [m]
        ${inputNumber(state.supports.a, "min='0'")}
      </label>
      <label>
        Auflager B x [m]
        ${inputNumber(state.supports.b, "min='0'")}
      </label>
    `;
  } else {
    const side = state.supportMode === "cantilever-left" ? "links bei x = 0" : "rechts bei x = L";
    supportInputs.innerHTML = `
      <label>
        Festlager
        <input type="text" value="${side}" disabled />
      </label>
      <label>
        Unbekannte
        <input type="text" value="R und Einspannmoment" disabled />
      </label>
    `;
  }
}

function renderSectionInputs() {
  if (state.sectionType === "rect") {
    sectionInputs.innerHTML = `
      <label>Breite b ${inputNumber(state.section.width, "min='0'")}</label>
      <label>Hoehe h ${inputNumber(state.section.height, "min='0'")}</label>
    `;
  } else if (state.sectionType === "circle") {
    sectionInputs.innerHTML = `
      <label>Durchmesser d ${inputNumber(state.section.diameter, "min='0'")}</label>
    `;
  } else if (state.sectionType === "tube") {
    sectionInputs.innerHTML = `
      <label>Aussendurchmesser D ${inputNumber(state.section.tubeOuter, "min='0'")}</label>
      <label>Innendurchmesser d ${inputNumber(state.section.tubeInner, "min='0'")}</label>
    `;
  } else if (state.sectionType === "ibeam") {
    sectionInputs.innerHTML = `
      <label>Flanschbreite b ${inputNumber(state.section.flangeWidth, "min='0'")}</label>
      <label>Gesamthoehe h ${inputNumber(state.section.totalHeight, "min='0'")}</label>
      <label>Stegdicke s ${inputNumber(state.section.webThickness, "min='0'")}</label>
      <label>Flanschdicke t ${inputNumber(state.section.flangeThickness, "min='0'")}</label>
    `;
  } else if (state.sectionType === "tbeam") {
    sectionInputs.innerHTML = `
      <label>Flanschbreite b ${inputNumber(state.section.tFlangeWidth, "min='0'")}</label>
      <label>Gesamthoehe h ${inputNumber(state.section.tTotalHeight, "min='0'")}</label>
      <label>Stegdicke s ${inputNumber(state.section.tWebThickness, "min='0'")}</label>
      <label>Flanschdicke t ${inputNumber(state.section.tFlangeThickness, "min='0'")}</label>
    `;
  } else {
    sectionInputs.innerHTML = `
      <label>Oberflansch b1 ${inputNumber(state.section.topFlangeWidth, "min='0'")}</label>
      <label>Oberflansch t1 ${inputNumber(state.section.topFlangeThickness, "min='0'")}</label>
      <label>Unterflansch b2 ${inputNumber(state.section.bottomFlangeWidth, "min='0'")}</label>
      <label>Unterflansch t2 ${inputNumber(state.section.bottomFlangeThickness, "min='0'")}</label>
      <label>Gesamthoehe h ${inputNumber(state.section.totalHeight, "min='0'")}</label>
      <label>Stegdicke s ${inputNumber(state.section.webThickness, "min='0'")}</label>
    `;
  }
}

function renderLoadTable() {
  loadTable.innerHTML = "";
  state.loads.forEach((load, index) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${index + 1}</td>
      <td>
        <select>
          <option value="point"${load.type === "point" ? " selected" : ""}>P [kN]</option>
          <option value="udl"${load.type === "udl" ? " selected" : ""}>q [kN/m]</option>
          <option value="moment"${load.type === "moment" ? " selected" : ""}>M [kNm]</option>
        </select>
      </td>
      <td>${inputNumber(load.x)}</td>
      <td>${inputNumber(load.x2)}</td>
      <td>${inputNumber(load.value)}</td>
    `;
    loadTable.appendChild(row);
  });
}

function renderAll() {
  beamLengthInput.value = formatNumber(state.beamLength, 6);
  sampleCountInput.value = state.sampleCount;
  elasticModulusInput.value = formatNumber(state.elasticModulus, 6);
  supportModeSelect.value = state.supportMode;
  sectionTypeSelect.value = state.sectionType;
  renderSupportInputs();
  renderSectionInputs();
  renderLoadTable();
  attachDynamicListeners();
}

function compositeSection(parts, totalHeight, label) {
  const area = parts.reduce((sum, part) => sum + part.area, 0);
  const yBar = parts.reduce((sum, part) => sum + part.area * part.y, 0) / area;
  const i = parts.reduce((sum, part) => sum + part.iOwn + part.area * Math.pow(part.y - yBar, 2), 0);
  const cTop = totalHeight - yBar;
  const cBottom = yBar;
  return { i, c: Math.max(cTop, cBottom), cTop, cBottom, yBar, label };
}

function rectPart(width, height, yBottom) {
  return {
    area: width * height,
    y: yBottom + height / 2,
    iOwn: (width * Math.pow(height, 3)) / 12
  };
}

function sectionProperties() {
  const s = state.section;
  if (state.sectionType === "rect") {
    const i = (s.width * Math.pow(s.height, 3)) / 12;
    return { i, c: s.height / 2, cTop: s.height / 2, cBottom: s.height / 2, yBar: s.height / 2, label: `Rechteck ${formatNumber(s.width)} x ${formatNumber(s.height)} mm` };
  }
  if (state.sectionType === "circle") {
    const i = (Math.PI * Math.pow(s.diameter, 4)) / 64;
    return { i, c: s.diameter / 2, cTop: s.diameter / 2, cBottom: s.diameter / 2, yBar: s.diameter / 2, label: `Vollkreis d = ${formatNumber(s.diameter)} mm` };
  }
  if (state.sectionType === "tube") {
    const i = (Math.PI * (Math.pow(s.tubeOuter, 4) - Math.pow(s.tubeInner, 4))) / 64;
    return { i, c: s.tubeOuter / 2, cTop: s.tubeOuter / 2, cBottom: s.tubeOuter / 2, yBar: s.tubeOuter / 2, label: `Rohr D/d = ${formatNumber(s.tubeOuter)}/${formatNumber(s.tubeInner)} mm` };
  }

  if (state.sectionType === "ibeam") {
    const webHeight = s.totalHeight - 2 * s.flangeThickness;
    return compositeSection(
      [
        rectPart(s.flangeWidth, s.flangeThickness, 0),
        rectPart(s.webThickness, webHeight, s.flangeThickness),
        rectPart(s.flangeWidth, s.flangeThickness, s.totalHeight - s.flangeThickness)
      ],
      s.totalHeight,
      `I-Profil b/h/s/t = ${formatNumber(s.flangeWidth)}/${formatNumber(s.totalHeight)}/${formatNumber(s.webThickness)}/${formatNumber(s.flangeThickness)} mm`
    );
  }

  if (state.sectionType === "tbeam") {
    const webHeight = s.tTotalHeight - s.tFlangeThickness;
    return compositeSection(
      [
        rectPart(s.tWebThickness, webHeight, 0),
        rectPart(s.tFlangeWidth, s.tFlangeThickness, webHeight)
      ],
      s.tTotalHeight,
      `T-Traeger b/h/s/t = ${formatNumber(s.tFlangeWidth)}/${formatNumber(s.tTotalHeight)}/${formatNumber(s.tWebThickness)}/${formatNumber(s.tFlangeThickness)} mm`
    );
  }

  const webHeight = s.totalHeight - s.topFlangeThickness - s.bottomFlangeThickness;
  return compositeSection(
    [
      rectPart(s.bottomFlangeWidth, s.bottomFlangeThickness, 0),
      rectPart(s.webThickness, webHeight, s.bottomFlangeThickness),
      rectPart(s.topFlangeWidth, s.topFlangeThickness, s.totalHeight - s.topFlangeThickness)
    ],
    s.totalHeight,
    `I asym. b1/t1/b2/t2/h/s = ${formatNumber(s.topFlangeWidth)}/${formatNumber(s.topFlangeThickness)}/${formatNumber(s.bottomFlangeWidth)}/${formatNumber(s.bottomFlangeThickness)}/${formatNumber(s.totalHeight)}/${formatNumber(s.webThickness)} mm`
  );
}

function equivalentForces(loads) {
  const forces = [];
  const moments = [];
  loads.forEach((load) => {
    if (load.type === "point") {
      forces.push({ x: load.x, value: load.value });
    } else if (load.type === "udl") {
      const x1 = Math.min(load.x, load.x2);
      const x2 = Math.max(load.x, load.x2);
      const total = load.value * (x2 - x1);
      forces.push({ x: (x1 + x2) / 2, value: total });
    } else {
      moments.push({ x: load.x, value: load.value });
    }
  });
  return { forces, moments };
}

function validateInput(section) {
  const l = state.beamLength;
  const positive = (values) => values.every((value) => Number.isFinite(value) && value > 0);
  if (!Number.isFinite(l) || l <= 0) return "Die Traegerlaenge muss groesser als 0 sein.";
  if (!Number.isFinite(state.sampleCount) || state.sampleCount < 80) return "Das Berechnungsraster muss mindestens 80 Punkte haben.";
  if (!Number.isFinite(state.elasticModulus) || state.elasticModulus <= 0) return "Der E-Modul muss groesser als 0 sein.";
  if (!Number.isFinite(section.i) || section.i <= 0 || !Number.isFinite(section.c) || section.c <= 0) return "Der Querschnitt muss positive Abmessungen haben.";
  if (state.sectionType === "rect" && !positive([state.section.width, state.section.height])) return "Beim Rechteck muessen b und h groesser als 0 sein.";
  if (state.sectionType === "circle" && !positive([state.section.diameter])) return "Beim Vollkreis muss d groesser als 0 sein.";
  if (state.sectionType === "tube" && !positive([state.section.tubeOuter, state.section.tubeInner])) return "Beim Rohr muessen D und d groesser als 0 sein.";
  if (state.sectionType === "ibeam" && !positive([state.section.flangeWidth, state.section.totalHeight, state.section.webThickness, state.section.flangeThickness])) return "Beim I-Profil muessen alle Abmessungen groesser als 0 sein.";
  if (state.sectionType === "tbeam" && !positive([state.section.tFlangeWidth, state.section.tTotalHeight, state.section.tWebThickness, state.section.tFlangeThickness])) return "Beim T-Traeger muessen alle Abmessungen groesser als 0 sein.";
  if (state.sectionType === "asym-ibeam" && !positive([state.section.topFlangeWidth, state.section.topFlangeThickness, state.section.bottomFlangeWidth, state.section.bottomFlangeThickness, state.section.totalHeight, state.section.webThickness])) {
    return "Beim asymmetrischen I-Profil muessen alle Abmessungen groesser als 0 sein.";
  }
  if (state.sectionType === "tube" && state.section.tubeInner >= state.section.tubeOuter) return "Beim Rohr muss der Innendurchmesser kleiner als der Aussendurchmesser sein.";
  if (state.sectionType === "ibeam" && state.section.totalHeight <= 2 * state.section.flangeThickness) return "Beim I-Profil muss h groesser als 2 * t sein.";
  if (state.sectionType === "tbeam" && state.section.tTotalHeight <= state.section.tFlangeThickness) return "Beim T-Traeger muss h groesser als t sein.";
  if (state.sectionType === "asym-ibeam" && state.section.totalHeight <= state.section.topFlangeThickness + state.section.bottomFlangeThickness) {
    return "Beim asymmetrischen I-Profil muss h groesser als t1 + t2 sein.";
  }

  if (state.supportMode === "simply") {
    const { a, b } = state.supports;
    if (![a, b].every(Number.isFinite)) return "Auflagerpositionen muessen gueltige Zahlen sein.";
    if (a < 0 || b < 0 || a > l || b > l || Math.abs(a - b) < 1e-9) return "Die zwei Auflager muessen getrennt innerhalb der Traegerlaenge liegen.";
  }

  for (const load of state.loads) {
    if (![load.x, load.x2, load.value].every(Number.isFinite)) return "Alle Lastwerte muessen gueltige Zahlen sein.";
    if (load.x < 0 || load.x > l) return "Lastpositionen muessen innerhalb der Traegerlaenge liegen.";
    if (load.type === "udl") {
      if (load.x2 < 0 || load.x2 > l || Math.abs(load.x2 - load.x) < 1e-9) return "Streckenlasten brauchen einen Start- und Endpunkt innerhalb der Traegerlaenge.";
    }
  }
  return "";
}

function valueAt(points, x, key) {
  if (x <= points[0].x) return points[0][key];
  if (x >= points[points.length - 1].x) return points[points.length - 1][key];

  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const next = points[i];
    if (next.x >= x) {
      const t = (x - prev.x) / (next.x - prev.x);
      return prev[key] + (next[key] - prev[key]) * t;
    }
  }

  return points[points.length - 1][key];
}

function loadDeflectionPositions() {
  const positions = [];
  state.loads.forEach((load) => {
    if (load.type === "point") {
      positions.push(load.x);
    } else if (load.type === "udl") {
      positions.push((load.x + load.x2) / 2);
    }
  });
  return positions;
}

function addDeflection(points, section, reaction) {
  const ei = state.elasticModulus * section.i;
  const integrated = [];
  points.forEach((point, index) => {
    if (index === 0) {
      integrated.push({ ...point, slopeBase: 0, deflectionBase: 0 });
      return;
    }

    const prev = points[index - 1];
    const current = point;
    const dx = (current.x - prev.x) * 1000;
    const prevKappa = (prev.moment * 1000000) / ei;
    const currentKappa = (current.moment * 1000000) / ei;
    const slopeBase = integrated[index - 1].slopeBase + ((prevKappa + currentKappa) / 2) * dx;
    const deflectionBase = integrated[index - 1].deflectionBase + ((integrated[index - 1].slopeBase + slopeBase) / 2) * dx;
    integrated.push({ ...point, slopeBase, deflectionBase });
  });

  const lengthMm = state.beamLength * 1000;
  let c1 = 0;
  let c2 = 0;

  if (state.supportMode === "simply") {
    const xa = reaction.a * 1000;
    const xb = reaction.b * 1000;
    const wa = valueAt(integrated, reaction.a, "deflectionBase");
    const wb = valueAt(integrated, reaction.b, "deflectionBase");
    c1 = -(wb - wa) / (xb - xa);
    c2 = -wa - c1 * xa;
  } else if (state.supportMode === "cantilever-right") {
    const slopeL = integrated[integrated.length - 1].slopeBase;
    const deflectionL = integrated[integrated.length - 1].deflectionBase;
    c1 = -slopeL;
    c2 = -deflectionL - c1 * lengthMm;
  }

  return integrated.map((point) => ({
    ...point,
    deflection: point.deflectionBase + c1 * point.x * 1000 + c2
  }));
}

function reactions() {
  const { forces, moments } = equivalentForces(state.loads);
  const totalForce = forces.reduce((sum, force) => sum + force.value, 0);
  const totalMomentAtZero = forces.reduce((sum, force) => sum + force.value * force.x, 0) + moments.reduce((sum, moment) => sum + moment.value, 0);

  if (state.supportMode === "simply") {
    const a = state.supports.a;
    const b = state.supports.b;
    const reactionB = (totalMomentAtZero - totalForce * a) / (b - a);
    const reactionA = totalForce - reactionB;
    return { a, b, reactionA, reactionB, fixedMoment: 0 };
  }

  if (state.supportMode === "cantilever-left") {
    return { a: 0, b: null, reactionA: totalForce, reactionB: 0, fixedMoment: -totalMomentAtZero };
  }

  const l = state.beamLength;
  return { a: l, b: null, reactionA: totalForce, reactionB: 0, fixedMoment: totalMomentAtZero - totalForce * l };
}

function calculateAt(x, reaction) {
  let shear = 0;
  let moment = 0;

  function addPointForce(position, value) {
    if (position <= x + 1e-9) {
      shear += value;
      moment += value * (x - position);
    }
  }

  if (state.supportMode !== "cantilever-right") {
    addPointForce(reaction.a, reaction.reactionA);
    if (reaction.b !== null) addPointForce(reaction.b, reaction.reactionB);
  } else {
    if (reaction.a <= x + 1e-9) {
      shear += reaction.reactionA;
      moment += reaction.fixedMoment + reaction.reactionA * (x - reaction.a);
    }
  }

  if (state.supportMode === "cantilever-left" && x >= 0) {
    moment += reaction.fixedMoment;
  }

  state.loads.forEach((load) => {
    if (load.type === "point") {
      addPointForce(load.x, -load.value);
    } else if (load.type === "moment") {
      if (load.x <= x + 1e-9) moment -= load.value;
    } else {
      const x1 = Math.min(load.x, load.x2);
      const x2 = Math.max(load.x, load.x2);
      const activeLength = Math.max(0, Math.min(x, x2) - x1);
      if (activeLength > 0) {
        const force = -load.value * activeLength;
        const centroid = x1 + activeLength / 2;
        shear += force;
        moment += force * (x - centroid);
      }
    }
  });

  return { x, shear, moment: -moment };
}

function solve() {
  const section = sectionProperties();
  const validationMessage = validateInput(section);
  if (validationMessage) throw new Error(validationMessage);

  const reaction = reactions();
  const count = Math.max(80, Math.min(1000, state.sampleCount));
  const points = [];
  for (let i = 0; i <= count; i += 1) {
    const x = (state.beamLength * i) / count;
    points.push(calculateAt(x, reaction));
  }

  const stressFactor = (section.c / section.i) * 1000000;
  const withDeflection = addDeflection(points, section, reaction);
  const enriched = withDeflection.map((point) => {
    const stress = point.moment * stressFactor;
    return { ...point, momentAbs: Math.abs(point.moment), stress, stressAbs: Math.abs(stress) };
  });
  const maxMoment = enriched.reduce((best, p) => (p.momentAbs > best.momentAbs ? p : best), enriched[0]);
  const maxShear = enriched.reduce((best, p) => (Math.abs(p.shear) > Math.abs(best.shear) ? p : best), enriched[0]);
  const maxStress = enriched.reduce((best, p) => (p.stressAbs > best.stressAbs ? p : best), enriched[0]);
  const maxDeflection = enriched.reduce((best, p) => (Math.abs(p.deflection) > Math.abs(best.deflection) ? p : best), enriched[0]);
  const midDeflection = valueAt(enriched, state.beamLength / 2, "deflection");
  const loadPositions = loadDeflectionPositions();
  const loadDeflections = loadPositions.map((x) => ({ x, deflection: valueAt(enriched, x, "deflection") }));
  const loadDeflection = loadDeflections.reduce((best, entry) => (Math.abs(entry.deflection) > Math.abs(best.deflection) ? entry : best), { x: NaN, deflection: NaN });

  return { section, reaction, points: enriched, maxMoment, maxShear, maxStress, maxDeflection, midDeflection, loadDeflection };
}

function resizeCanvas() {
  const rect = diagramCanvas.getBoundingClientRect();
  if (rect.width <= 0) return;
  const dpr = window.devicePixelRatio || 1;
  const displayHeight = Math.max(520, rect.width * 0.6);
  diagramCanvas.style.height = `${displayHeight}px`;
  const width = Math.floor(rect.width * dpr);
  const height = Math.floor(displayHeight * dpr);
  if (diagramCanvas.width !== width || diagramCanvas.height !== height) {
    diagramCanvas.width = width;
    diagramCanvas.height = height;
  }
}

function drawDiagram(result) {
  resizeCanvas();
  const width = diagramCanvas.width;
  const height = diagramCanvas.height;
  const padL = Math.max(92, width * 0.095);
  const padR = Math.max(52, width * 0.055);
  const plotW = width - padL - padR;
  const rowH = (height - 80) / 5;
  const rows = [
    { label: "Traeger", top: 28, max: 1 },
    { label: "V [kN]", top: 28 + rowH, max: Math.max(...result.points.map((p) => Math.abs(p.shear)), 1) },
    { label: "M [kNm]", top: 28 + rowH * 2, max: Math.max(...result.points.map((p) => p.momentAbs), 1) },
    { label: "sigma [MPa]", top: 28 + rowH * 3, max: Math.max(...result.points.map((p) => p.stressAbs), 1) },
    { label: "w [mm]", top: 28 + rowH * 4, max: Math.max(...result.points.map((p) => Math.abs(p.deflection)), 1) }
  ];
  const xPx = (x) => padL + (x / state.beamLength) * plotW;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = "#0a0a0a";
  ctx.fillRect(0, 0, width, height);
  ctx.font = `${Math.max(13, width * 0.012)}px ui-monospace, Consolas, monospace`;
  ctx.lineWidth = Math.max(1, width / 900);

  rows.forEach((row) => {
    const mid = row.top + rowH * 0.5;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.beginPath();
    ctx.moveTo(padL, mid);
    ctx.lineTo(width - padR, mid);
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "right";
    ctx.textBaseline = "middle";
    ctx.fillText(row.label, padL - 12, mid);
  });

  drawBeamRow(rows[0], xPx, result);
  drawCurve(rows[1], xPx, result.points, "shear", "#7fd48f", result.maxShear, "kN");
  drawCurve(rows[2], xPx, result.points, "momentAbs", "#c12872", result.maxMoment, "kNm");
  drawCurve(rows[3], xPx, result.points, "stressAbs", "#6fb3ff", result.maxStress, "MPa");
  drawCurve(rows[4], xPx, result.points, "deflection", "#b48cff", result.maxDeflection, "mm");

  ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  for (let i = 0; i <= 6; i += 1) {
    const x = (state.beamLength * i) / 6;
    const px = xPx(x);
    ctx.beginPath();
    ctx.moveTo(px, height - 34);
    ctx.lineTo(px, height - 24);
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.fillText(`${formatNumber(x, 2)} m`, px, height - 20);
  }
}

function drawBeamRow(row, xPx, result) {
  const y = row.top + rowHGlobal(row) * 0.5;
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(xPx(0), y);
  ctx.lineTo(xPx(state.beamLength), y);
  ctx.stroke();

  const supportY = y + 30;
  drawSupport(xPx(result.reaction.a), supportY, state.supportMode === "simply" ? "A" : "F");
  if (state.supportMode === "simply") drawSupport(xPx(result.reaction.b), supportY, "B");
  if (state.supportMode === "simply") {
    drawValueTag(xPx(result.reaction.a), supportY + 52, `R_A = ${formatNumber(result.reaction.reactionA, 2)} kN`, "#7fd48f");
    drawValueTag(xPx(result.reaction.b), supportY + 52, `R_B = ${formatNumber(result.reaction.reactionB, 2)} kN`, "#7fd48f");
  } else {
    drawValueTag(xPx(result.reaction.a), supportY + 52, `R = ${formatNumber(result.reaction.reactionA, 2)} kN`, "#7fd48f");
    drawValueTag(xPx(result.reaction.a), supportY + 72, `M_E = ${formatNumber(result.reaction.fixedMoment, 2)} kNm`, "#6fb3ff");
  }

  state.loads.forEach((load) => {
    if (load.type === "point") {
      drawArrow(xPx(load.x), y - 60, xPx(load.x), y - 12, `${formatNumber(load.value, 2)} kN`);
    } else if (load.type === "udl") {
      const x1 = Math.min(load.x, load.x2);
      const x2 = Math.max(load.x, load.x2);
      ctx.strokeStyle = "#e0559a";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(xPx(x1), y - 54);
      ctx.lineTo(xPx(x2), y - 54);
      ctx.stroke();
      for (let i = 0; i <= 6; i += 1) {
        const px = xPx(x1 + ((x2 - x1) * i) / 6);
        drawArrow(px, y - 54, px, y - 12, "");
      }
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(`${formatNumber(load.value, 2)} kN/m`, (xPx(x1) + xPx(x2)) / 2, y - 66);
    } else {
      ctx.strokeStyle = "#6fb3ff";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(xPx(load.x), y - 18, 18, 0.25 * Math.PI, 1.65 * Math.PI, load.value < 0);
      ctx.stroke();
      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(`${formatNumber(load.value, 2)} kNm`, xPx(load.x), y - 48);
    }
  });
}

function rowHGlobal(row) {
  return (diagramCanvas.height - 80) / 5;
}

function drawSupport(x, y, label) {
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(x, y - 22);
  ctx.lineTo(x - 18, y + 12);
  ctx.lineTo(x + 18, y + 12);
  ctx.closePath();
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillText(label, x, y + 22);
}

function drawArrow(x1, y1, x2, y2, label) {
  ctx.strokeStyle = "#e0559a";
  ctx.fillStyle = "#e0559a";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x2, y2);
  ctx.lineTo(x2 - 7, y2 - 12);
  ctx.lineTo(x2 + 7, y2 - 12);
  ctx.closePath();
  ctx.fill();
  if (label) {
    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(label, x1, y1 - 12);
  }
}

function drawValueTag(x, y, label, color) {
  ctx.font = `${Math.max(12, diagramCanvas.width * 0.011)}px ui-monospace, Consolas, monospace`;
  const padding = 5;
  const textWidth = ctx.measureText(label).width;
  const boxX = Math.min(Math.max(x - textWidth / 2 - padding, 8), diagramCanvas.width - textWidth - padding * 2 - 8);
  ctx.fillStyle = "rgba(20, 20, 20, 0.94)";
  ctx.fillRect(boxX, y - 14, textWidth + padding * 2, 20);
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(boxX, y - 14, textWidth + padding * 2, 20);
  ctx.fillStyle = "#ffffff";
  ctx.textAlign = "left";
  ctx.textBaseline = "middle";
  ctx.fillText(label, boxX + padding, y - 4);
}

function drawCurve(row, xPx, points, key, color, maxPoint, unit) {
  const mid = row.top + rowHGlobal(row) * 0.5;
  const amp = rowHGlobal(row) * 0.3;
  const yPx = (value) => mid - (value / row.max) * amp;

  ctx.fillStyle = "rgba(255, 255, 255, 0.045)";
  ctx.beginPath();
  ctx.moveTo(xPx(points[0].x), mid);
  points.forEach((point) => ctx.lineTo(xPx(point.x), yPx(point[key])));
  ctx.lineTo(xPx(points[points.length - 1].x), mid);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  points.forEach((point, index) => {
    const px = xPx(point.x);
    const py = yPx(point[key]);
    if (index === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.stroke();

  const markX = xPx(maxPoint.x);
  const markY = yPx(maxPoint[key]);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(markX, markY, 5.5, 0, Math.PI * 2);
  ctx.fill();
  drawValueTag(markX, markY - 12, `${formatNumber(maxPoint[key], 2)} ${unit}`, color);
}

function renderReport(result) {
  const r = result.reaction;
  reportOutput.textContent = [
    "Biegemoment Rechner",
    "",
    `Traegerlaenge L = ${formatNumber(state.beamLength, 3)} m`,
    `Auflagerung = ${supportModeSelect.options[supportModeSelect.selectedIndex].text}`,
    `Querschnitt = ${result.section.label}`,
    `Schwerpunkt y = ${formatNumber(result.section.yBar, 3)} mm ab Unterkante`,
    `Randabstand oben/unten = ${formatNumber(result.section.cTop, 3)} / ${formatNumber(result.section.cBottom, 3)} mm`,
    "",
    "Reaktionen:",
    `R_A = ${formatNumber(r.reactionA, 4)} kN bei x = ${formatNumber(r.a, 4)} m`,
    r.b === null ? `Einspannmoment = ${formatNumber(r.fixedMoment, 4)} kNm` : `R_B = ${formatNumber(r.reactionB, 4)} kN bei x = ${formatNumber(r.b, 4)} m`,
    "",
    "Maximalwerte:",
    `V bei |V|max = ${formatNumber(result.maxShear.shear, 4)} kN bei x = ${formatNumber(result.maxShear.x, 4)} m`,
    `M_max = ${formatNumber(result.maxMoment.momentAbs, 4)} kNm bei x = ${formatNumber(result.maxMoment.x, 4)} m`,
    `sigma_max = ${formatNumber(result.maxStress.stressAbs, 4)} MPa bei x = ${formatNumber(result.maxStress.x, 4)} m`,
    `w bei |w|max = ${formatNumber(result.maxDeflection.deflection, 4)} mm bei x = ${formatNumber(result.maxDeflection.x, 4)} m`,
    `w(L/2) = ${formatNumber(result.midDeflection, 4)} mm`,
    Number.isFinite(result.loadDeflection.x) ? `w(Last) = ${formatNumber(result.loadDeflection.deflection, 4)} mm bei x = ${formatNumber(result.loadDeflection.x, 4)} m` : "w(Last) = -",
    "",
    "Vorzeichen:",
    "Punkt- und Streckenlasten positiv nach unten eingeben.",
    "Einzelmomente positiv gegen den Uhrzeigersinn eingeben."
  ].join("\n");
}

function updateOutputs(result) {
  const r = result.reaction;
  reactionAEl.textContent = formatNumber(r.reactionA, 4);
  reactionBEl.textContent = r.b === null ? `M=${formatNumber(r.fixedMoment, 4)}` : formatNumber(r.reactionB, 4);
  maxMomentEl.textContent = formatNumber(result.maxMoment.momentAbs, 4);
  maxShearEl.textContent = formatNumber(result.maxShear.shear, 4);
  maxStressEl.textContent = formatNumber(result.maxStress.stressAbs, 4);
  inertiaValueEl.textContent = formatNumber(result.section.i, 2);
  maxDeflectionEl.textContent = formatNumber(result.maxDeflection.deflection, 4);
  midDeflectionEl.textContent = formatNumber(result.midDeflection, 4);
  loadDeflectionEl.textContent = Number.isFinite(result.loadDeflection.deflection) ? formatNumber(result.loadDeflection.deflection, 4) : "-";
}

function calculate() {
  readStateFromDom();
  try {
    const result = solve();
    lastResult = result;
    updateOutputs(result);
    renderReport(result);
    drawDiagram(result);
    setStatus("Berechnung erfolgreich.", "ok");
  } catch (error) {
    lastResult = null;
    setStatus(error.message, "error");
  }
}

function attachDynamicListeners() {
  document.querySelectorAll("input, select").forEach((element) => {
    element.addEventListener("input", calculate);
    element.addEventListener("change", () => {
      readStateFromDom();
      renderSupportInputs();
      renderSectionInputs();
      renderLoadTable();
      attachDynamicListeners();
      calculate();
    });
  });
}

addLoadBtn.addEventListener("click", () => {
  readStateFromDom();
  state.loads.push({ type: "point", x: state.beamLength / 2, x2: state.beamLength / 2, value: 5 });
  renderLoadTable();
  attachDynamicListeners();
  calculate();
});

removeLoadBtn.addEventListener("click", () => {
  readStateFromDom();
  state.loads.pop();
  renderLoadTable();
  attachDynamicListeners();
  calculate();
});

calculateBtn.addEventListener("click", calculate);
resetBtn.addEventListener("click", exampleState);
loadExampleBtn.addEventListener("click", exampleState);

copyBtn.addEventListener("click", async () => {
  const text = reportOutput.textContent.trim();
  if (!text) {
    setStatus("Es gibt noch keine Ausgabe zum Kopieren.", "warn");
    return;
  }
  try {
    await navigator.clipboard.writeText(text);
    setStatus("Textausgabe wurde in die Zwischenablage kopiert.", "ok");
  } catch {
    setStatus("Kopieren war nicht moeglich. Browserberechtigung pruefen.", "error");
  }
});

window.addEventListener("resize", () => {
  if (lastResult) drawDiagram(lastResult);
});

const stored = loadState();
if (stored) {
  state = {
    ...state,
    ...stored,
    supports: { ...state.supports, ...stored.supports },
    section: { ...state.section, ...stored.section },
    loads: Array.isArray(stored.loads) ? stored.loads : state.loads
  };
}

renderAll();
calculate();
