// Pruebas de cómo se dicen las fechas del servicio (src/lib/serviceWhen.ts), de la
// vista que comparten la tarjeta «Cuándo ir» y el aviso (serviceView) y del aviso
// (src/lib/serviceAdvice.ts). Datos sintéticos: el repo es público.
// Correr: npm run test:servicio
import { test } from "node:test";
import assert from "node:assert/strict";
import { whenFor, exactFor, dayShort, dayLong, serviceView } from "@/lib/serviceWhen";
import { serviceAdvice } from "@/lib/serviceAdvice";
import { computeServiceProjection } from "@/lib/serviceProjection";

const plus = (iso, n) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10);
// Un texto "tiene día" si le queda algún número quitando los km.
const tieneDia = (s) => /\d/.test(s.replace(/[\d,]+ km/g, ""));

// ── whenFor: antes del margen ──

test("escalones antes del margen: bordes de 7, 14 y 45 días", () => {
  const hoy = "2026-03-01";
  assert.equal(whenFor(plus(hoy, 7), hoy).tier, "day");
  assert.equal(whenFor(plus(hoy, 8), hoy).tier, "half");
  assert.equal(whenFor(plus(hoy, 14), hoy).tier, "half");
  assert.equal(whenFor(plus(hoy, 15), hoy).tier, "twoHalves");
  assert.equal(whenFor(plus(hoy, 45), hoy).tier, "twoHalves");
  assert.equal(whenFor(plus(hoy, 46), hoy).tier, "months");
  assert.equal(whenFor("2026-02-20", hoy).tier, "day"); // fecha pasada: como hoy, no revienta
});

test("textos de cada escalón", () => {
  const d = whenFor("2026-12-26", "2026-12-20");
  assert.deepEqual([d.short, d.phrase, d.label, d.strong], ["sáb 26 dic", "el sábado 26 de diciembre", "Confianza alta · ±3 días", true]);
  assert.equal(whenFor("2027-01-02", "2026-12-28").short, "sáb 2 ene"); // sin "2027" a 5 días
  assert.equal(whenFor("2026-12-15", "2026-12-03").short, "1.ª quincena de diciembre");
  assert.equal(whenFor("2026-12-16", "2026-12-03").short, "2.ª quincena de diciembre");
  assert.equal(whenFor("2026-12-16", "2026-12-03").phrase, "la segunda quincena de diciembre");
  assert.equal(whenFor("2026-12-16", "2026-12-03").label, "Confianza media");
  assert.equal(whenFor("2027-01-08", "2026-11-28").short, "Mediados dic – mediados ene");
  assert.equal(whenFor("2027-01-08", "2026-11-28").phrase, "entre mediados de diciembre y mediados de enero");
  assert.equal(whenFor("2027-01-15", "2026-12-05").short, "Mediados dic – mediados ene"); // día 15: primera mitad
  assert.equal(whenFor("2027-01-16", "2026-12-05").short, "En enero");
  assert.equal(whenFor("2027-03-06", "2026-09-25").short, "Entre febrero y marzo");
  assert.equal(whenFor("2027-03-06", "2026-09-25").label, "Estimada");
  assert.equal(whenFor("2027-01-10", "2026-11-01").short, "Entre diciembre y enero");
  assert.equal(whenFor("2026-10-01", "2026-05-01").short, "Entre septiembre y octubre"); // mismo nombre de mes que format.ts
  assert.equal(whenFor("2026-10-01", "2026-05-01").compact, "Sep – oct");
});

test("dos quincenas: si la primera ya empezó, el rango va desde hoy", () => {
  assert.equal(whenFor("2027-01-08", "2026-12-17").short, "Antes de mediados de ene");
  assert.equal(whenFor("2027-01-08", "2026-12-17").phrase, "antes de mediados de enero");
  assert.equal(whenFor("2027-01-08", "2026-12-15").short, "Mediados dic – mediados ene"); // 15 dic: aún primera quincena
});

test("el año aparece solo cuando hace falta, y sin ambigüedad al cruzar de año", () => {
  const hoy = "2026-12-20";
  assert.equal(whenFor("2027-08-10", hoy).short, "Entre julio y agosto"); // 233 días
  assert.equal(whenFor("2027-11-10", hoy).short, "Entre octubre y noviembre de 2027"); // 325 días
  assert.equal(whenFor("2027-11-10", hoy).compact, "Oct – nov 2027");
  assert.equal(whenFor("2029-01-10", hoy).short, "Entre dic 2028 y ene 2029");
  assert.equal(whenFor("2029-01-10", hoy).compact, "Dic 2028 – ene 2029");
  assert.doesNotMatch(whenFor(plus(hoy, 300), hoy).short, /2027/);
  assert.match(whenFor(plus(hoy, 301), hoy).short, /2027$/);
  assert.equal(whenFor("2026-12-10", "2026-01-05").short, "Entre noviembre y diciembre"); // lejos pero mismo año
  assert.equal(dayShort("2027-01-19", hoy), "mar 19 ene");
  assert.equal(dayLong("2027-01-19", hoy), "martes 19 de enero");
  assert.doesNotMatch(dayShort(plus(hoy, 300), hoy), /2027/);
  assert.match(dayShort(plus(hoy, 301), hoy), /2027/);
});

test("whenFor: la etiqueta baja con lectura vieja y con pocas lecturas", () => {
  const h = "2026-03-01";
  // A 3 días, pero la última lectura es de hace 20: son 23 días de proyección.
  assert.equal(whenFor(plus(h, 3), h, "high", 20).label, "Confianza media");
  assert.equal(whenFor(plus(h, 3), h, "high", 20).strong, false);
  assert.match(whenFor(plus(h, 3), h, "high", 20).phrase, /^hacia el /);
  assert.equal(whenFor(plus(h, 3), h, "high", 50).label, "Estimada");
  assert.equal(whenFor(plus(h, 3), h, "high", 4).label, "Confianza alta · ±3 días");
  assert.equal(whenFor(plus(h, 3), h, "medium").strong, false);
  assert.equal(whenFor(plus(h, 3), h, "medium").label, "Confianza media");
  assert.equal(whenFor(plus(h, 10), h, "medium").label, "Confianza media");
  assert.equal(whenFor(plus(h, 100), h, "medium").label, "Estimada");
  for (const q of ["low", "none"]) assert.equal(whenFor(plus(h, 3), h, q).label, "Pocas lecturas");
});

// ── exactFor: dentro del margen ──

test("dentro del margen siempre hay día; etiqueta por km", () => {
  const hoy = "2026-12-20", f = "2026-12-26";
  const et = (km) => exactFor(f, km, hoy).label;
  assert.equal(et(150), "Confianza alta · ±3 días");
  assert.equal(et(151), "Confianza media · ±1 semana");
  assert.equal(et(300), "Confianza media · ±1 semana");
  assert.equal(et(301), "Estimada · ±2 semanas");
  assert.equal(et(500), "Estimada · ±2 semanas");
  assert.equal(et(501), "Estimada · ±3 semanas");
  assert.equal(et(750), "Estimada · ±3 semanas");
  assert.equal(et(751), "Aproximada · más de ±3 semanas");
  assert.deepEqual([150, 300, 500, 750, 751].map((k) => exactFor(f, k, hoy).marginDays), [3, 7, 14, 21, null]);
  for (const km of [0, 150, 400, 900]) assert.equal(exactFor(f, km, hoy).tier, "day");
  assert.equal(exactFor(f, 100, hoy).strong, true);
  assert.equal(exactFor(f, 100, hoy).phrase, "el sábado 26 de diciembre");
  assert.equal(exactFor(f, 200, hoy).strong, false);
  assert.equal(exactFor(f, 200, hoy).phrase, "hacia el sábado 26 de diciembre");
  assert.equal(exactFor("2027-01-28", 973, "2026-12-09").short, "jue 28 ene");
});

test("exactFor: también manda el tiempo de proyección (ritmo bajo o lectura vieja)", () => {
  const hoy = "2026-12-20";
  // Pocos km pero muchos días (auto casi parado): no puede decir ±2 semanas.
  assert.equal(exactFor(plus(hoy, 133), 400, hoy).label, "Aproximada · más de ±3 semanas");
  assert.equal(exactFor(plus(hoy, 8), 100, hoy).label, "Confianza media · ±1 semana");
  assert.equal(exactFor(plus(hoy, 16), 100, hoy).label, "Estimada · ±2 semanas");
  assert.equal(exactFor(plus(hoy, 26), 100, hoy).label, "Estimada · ±3 semanas");
  assert.equal(exactFor(plus(hoy, 38), 100, hoy).label, "Aproximada · más de ±3 semanas");
  // A 6 días de hoy pero con la lectura de hace 10: 16 días de proyección.
  assert.equal(exactFor(plus(hoy, 6), 100, hoy, "high", 10).label, "Estimada · ±2 semanas");
});

test("exactFor con pocas o medianas lecturas", () => {
  const hoy = "2026-12-20";
  for (const q of ["low", "none"]) {
    const e = exactFor("2026-12-26", 100, hoy, q);
    assert.deepEqual([e.label, e.strong, e.marginDays], ["Pocas lecturas", false, null]);
    assert.match(e.phrase, /^hacia el /);
  }
  assert.equal(exactFor("2026-12-26", 100, hoy, "medium").label, "Confianza media · ±1 semana");
  assert.equal(exactFor("2026-12-26", 100, hoy, "medium").strong, false);
  assert.equal(exactFor("2026-12-26", 400, hoy, "medium").label, "Estimada · ±2 semanas"); // no sube
});

// ── Escenarios con la proyección real sobre lecturas sintéticas ──
// Ritmo parejo: las fechas se pueden calcular a mano.
function escenario(hoy, kmHoy, { ritmo = 20, appt = null, sinLeer = 0 } = {}) {
  const ultima = plus(hoy, -sinLeer);
  const compra = plus(ultima, -Math.round(kmHoy / ritmo));
  const vehicle = { purchaseDate: compra, odometerStart: 0, currentOdometer: kmHoy };
  const charges = [];
  for (let d = 0, km = 0; km <= kmHoy; d += 3, km = d * ritmo) charges.push({ date: plus(compra, d), odometerEnd: km });
  charges.push({ date: ultima, odometerEnd: kmHoy });
  const proj = computeServiceProjection(vehicle, charges, [], [], [], hoy);
  return { proj, view: serviceView(proj, hoy), adv: serviceAdvice(proj, appt, hoy) };
}
// Proyección armada a mano: bordes exactos y target distinto de targetLate.
const fake = (next, extra = {}) => ({
  next: { km: 5000, fromKm: 4500, toKm: 5500, targetEarly: null, targetLate: null, done: false, doneBy: null, ...next },
  currentOdometer: 4700, kmRemaining: 300, estimatedOdometer: 4700, kmPerDayEwma: 20,
  lastReading: { date: "2026-12-20", odometer: 4700 }, daysSinceReading: 0, confidence: "high", ...extra,
});

test("lejos: «Vas bien» con los meses", () => {
  const { proj, adv } = escenario("2026-06-01", 2000);
  assert.equal(proj.next.status, "before");
  assert.match(adv.headline, /^Vas bien/);
  assert.match(adv.brief, /^Próximo servicio entre \w+ y \w+$/);
  assert.match(adv.detail, /Cuando pases los 4,500 km te doy el día\./);
  assert.equal(adv.appointmentHint, "Anota fecha, hora y taller para tenerla a la vista");
});

test("borde de 45 días al Desde: «Vas bien» o «Ya puedes ir viendo tu cita»", () => {
  const a = escenario("2026-06-01", 3600);
  assert.equal(a.proj.next.opens, plus("2026-06-01", 45));
  assert.equal(a.adv.soon, true);
  assert.equal(a.adv.headline, "Ya puedes ir viendo tu cita");
  const b = escenario("2026-06-01", 3580);
  assert.equal(b.proj.next.opens, plus("2026-06-01", 46));
  assert.equal(b.adv.soon, false);
  assert.match(b.adv.headline, /^Vas bien/);
});

test("cerca del margen: sin día en el aviso", () => {
  const { proj, adv } = escenario("2026-06-01", 3900); // Ideal a 55 días
  assert.equal(proj.next.status, "before");
  assert.equal(adv.headline, "Ya puedes ir viendo tu cita");
  assert.match(adv.brief, /^Llegas a los 5,000 km entre/);
  assert.equal(tieneDia(adv.brief), false);
  const b = escenario("2026-06-01", 4300).adv; // Ideal a 35 días (6 jul)
  assert.equal(b.brief, "Llegas a los 5,000 km entre mediados de junio y mediados de julio");
  assert.equal(b.headline, "Ya puedes ir viendo tu cita");
  assert.equal(tieneDia(b.brief), false);
  assert.equal(tieneDia("Llegas a los 5,000 km el sábado 26 de diciembre"), true); // el chequeo sí ve la forma larga
});

test("ritmo alto antes del margen: ideal en una quincena → agenda para esa quincena", () => {
  const { proj, view, adv } = escenario("2026-06-01", 4480, { ritmo: 40 }); // Ideal a 13 días
  assert.equal(proj.next.status, "before");
  assert.equal(view.inside, false);
  assert.equal(adv.headline, "Agenda para la 1.ª quincena de junio");
  assert.equal(adv.brief, "Llegas a los 5,000 km la primera quincena de junio");
  assert.equal(adv.appointmentHint, "Sugerida: la 1.ª quincena de junio");
});

test("ritmo muy alto antes del margen: ideal en la semana → día", () => {
  const { proj, adv } = escenario("2026-06-01", 4490, { ritmo: 80 }); // Ideal a 6 días: dom 7 jun
  assert.equal(proj.next.status, "before");
  assert.equal(proj.next.target, "2026-06-07");
  assert.equal(adv.headline, "Agenda para esta semana"); // 1 jun es lunes: el lunes del ideal es hoy
  assert.equal(adv.brief, "Llegas a los 5,000 km el domingo 7 de junio");
  assert.equal(adv.appointmentHint, "Sugerida: dom 7 jun");
  const p = fake({ status: "before", opens: "2026-12-22", target: "2026-12-24", closes: "2027-01-10" }, { currentOdometer: 4400, estimatedOdometer: 4400, lastReading: { date: "2026-12-21", odometer: 4400 } });
  assert.equal(serviceAdvice(p, null, "2026-12-21").headline, "Agenda para esta semana"); // lunes 21 = lunes del ideal
  const q = fake({ status: "before", opens: "2026-12-19", target: "2026-12-23", closes: "2027-01-10" }, { currentOdometer: 4400, estimatedOdometer: 4400, lastReading: { date: "2026-12-17", odometer: 4400 } });
  assert.equal(serviceAdvice(q, null, "2026-12-17").headline, "Agenda para la semana del 21 de diciembre");
  assert.equal(serviceAdvice(q, null, "2026-12-17").brief, "Llegas a los 5,000 km el miércoles 23 de diciembre");
  // Con lecturas medianas, el mismo día ya no es firme.
  assert.equal(serviceAdvice({ ...q, confidence: "medium" }, null, "2026-12-17").brief, "Llegas a los 5,000 km hacia el miércoles 23 de diciembre");
});

test("dentro del margen: Ideal y Hasta con día, el aviso dice el mismo día que la fila", () => {
  const hoy = "2026-12-20";
  const { proj, view, adv } = escenario(hoy, 4866); // Ideal a 7 días (134 km), Hasta a 32 (634 km)
  assert.equal(proj.next.status, "open");
  assert.equal(view.inside, true);
  assert.equal(view.rows[0].state, "reached");
  assert.equal(proj.next.target, "2026-12-27");
  assert.equal(proj.next.closes, "2027-01-21");
  assert.deepEqual([view.rows[1].when.short, view.rows[1].when.label], ["dom 27 dic", "Confianza alta · ±3 días"]);
  assert.deepEqual([view.rows[2].when.short, view.rows[2].when.label], ["jue 21 ene", "Estimada · ±3 semanas"]);
  assert.equal(view.safeBy, "2027-01-01"); // 40 % de los 32 días hasta el Hasta
  assert.equal(adv.headline, "Ya puedes ir al servicio");
  assert.equal(adv.brief, "Lo ideal: dom 27 dic");
  assert.equal(adv.detail, "Llegas a los 5,000 km el domingo 27 de diciembre. Para ir seguro, a más tardar el viernes 1 de enero.");
  assert.equal(adv.appointmentHint, "Sugerida: dom 27 dic");
  assert.equal(adv.suggestedDate, proj.next.target);
  assert.doesNotMatch(adv.detail + adv.brief, /2027/);
});

test("dentro y lejos del ideal: «hacia el», nunca firme", () => {
  const { view, adv } = escenario("2026-12-09", 4527); // Ideal a 473 km
  assert.equal(view.rows[1].when.label, "Estimada · ±2 semanas");
  assert.match(adv.brief, /^Lo ideal: hacia el /);
  assert.match(adv.detail, /^Llegas a los 5,000 km hacia el /);
  assert.equal(view.rows[2].when.label, "Aproximada · más de ±3 semanas");
  // Con el Hasta a 973 km, el 40 % del tiempo cae antes del ideal: el día seguro es el ideal.
  assert.equal(view.safeBy, "2027-01-02");
  assert.equal(view.rows[1].when.short, "sáb 2 ene");
  assert.match(adv.detail, / Para ir seguro, no lo dejes para después de ese día\.$/);
});

test("el aviso usa la fecha de la fila (target), no targetLate", () => {
  const hoy = "2026-12-20";
  const p = fake({ status: "open", opens: "2026-12-10", target: "2026-12-30", closes: "2027-01-19", targetLate: "2027-01-02" });
  assert.equal(serviceAdvice(p, null, hoy).brief, `Lo ideal: hacia el ${dayShort("2026-12-30", hoy)}`);
  assert.equal(serviceView(p, hoy).rows[1].when.short, dayShort("2026-12-30", hoy));
});

test("pasado el ideal: «a más tardar» el día seguro, no «cualquier día hasta»", () => {
  const hoy = "2026-12-20";
  const { proj, view, adv } = escenario(hoy, 5100); // Hasta a 400 km, 20 días → 40 %: 8 días
  assert.equal(proj.next.closes, "2027-01-09");
  assert.equal(view.rows[1].state, "reached");
  assert.equal(view.rows[2].when.label, "Estimada · ±2 semanas");
  assert.equal(view.safeBy, "2026-12-28");
  assert.equal(adv.brief, "Ve a más tardar el lun 28 dic");
  assert.equal(adv.appointmentHint, "A más tardar el lunes 28 de diciembre");
  assert.equal(adv.suggestedDate, "2026-12-24"); // con holgura: a mitad de camino al día seguro
  assert.equal(adv.detail, "Estás dentro del margen (4,500 a 5,500 km). Para ir seguro, a más tardar el lunes 28 de diciembre.");
});

test("pasado el ideal y el día seguro encima: mañana o cuanto antes", () => {
  const a = escenario("2026-12-20", 5420); // Hasta a 4 días → 1 día
  assert.equal(a.view.safeBy, "2026-12-21");
  assert.equal(a.adv.brief, "Ve a más tardar el lun 21 dic");
  const b = escenario("2026-12-20", 5460); // Hasta a 2 días → hoy
  assert.equal(b.view.safeBy, "2026-12-20");
  assert.equal(b.adv.brief, "Ve cuanto antes");
  assert.equal(b.adv.tone, "warn");
  assert.equal(b.adv.appointmentHint, "Mejor cuanto antes");
  // Si la cita ya es hoy, no se le pide adelantarla.
  const hoyMismo = escenario("2026-12-20", 5460, { appt: { date: "2026-12-20" } }).adv;
  assert.equal(hoyMismo.tone, "ok");
  assert.doesNotMatch(hoyMismo.detail, /muévela|adelántala/);
});

test("lectura vieja: el estimado ya pasó el Desde → ya se dan días, con aviso", () => {
  const hoy = "2026-12-20";
  const { proj, view, adv } = escenario(hoy, 4300, { ritmo: 25, sinLeer: 20 }); // estimado 4,800
  assert.equal(proj.next.status, "before"); // la lectura no lo confirma
  assert.equal(proj.estimatedOdometer, 4800);
  assert.equal(view.inside, true);
  assert.equal(view.insideConfirmed, false);
  assert.equal(view.rows[0].state, "probable");
  assert.equal(view.rows[1].state, "date");
  assert.equal(view.rows[1].when.tier, "day");
  // 700 km desde la lectura y 28 días de proyección: ±3 semanas, no «alta».
  assert.equal(view.rows[1].when.label, "Estimada · ±3 semanas");
  // El día seguro se cuenta desde la lectura (hace 20 días) y no baja del ideal.
  assert.equal(view.safeBy, proj.next.target);
  assert.equal(proj.next.target, plus(hoy, 8));
  assert.equal(adv.headline, "Quizás ya puedes ir al servicio");
  assert.match(adv.brief, /^Lo ideal: hacia el /);
  assert.match(adv.detail, /Tu última lectura es de hace 20 días; hoy irías por unos 4,800 km\. Anota el odómetro para afinarlo\.$/);
});

test("lectura de hace 10 días a 8 km/día: los días de proyección bajan la etiqueta", () => {
  const { proj, view } = escenario("2026-12-20", 4880, { ritmo: 8, sinLeer: 10 }); // estimado 4,960
  assert.equal(proj.next.status, "open");
  assert.equal(view.age, 10);
  assert.equal(view.rows[1].state, "date");
  // 120 km (sería «alta») pero 15 días desde la lectura: ±1 semana.
  assert.equal(view.rows[1].when.label, "Confianza media · ±1 semana");
});

test("lectura de hace 3 días que cruza el Desde solo por el estimado: se dice por qué", () => {
  const { view, adv } = escenario("2026-12-20", 4460, { sinLeer: 3 }); // estimado 4,520
  assert.equal(view.inside, true);
  assert.equal(view.stale, false);
  assert.equal(adv.headline, "Quizás ya puedes ir al servicio");
  assert.match(adv.detail, /Tu última lectura es de hace 3 días; hoy irías por unos 4,520 km\./);
});

test("lectura de hoy justo en 5,500: sigue dentro del margen", () => {
  const { view, adv } = escenario("2026-12-21", 5500);
  assert.equal(view.probablyLate, false);
  assert.equal(adv.tone === "danger", false);
  assert.doesNotMatch(adv.headline, /Quizás/);
});

test("cita para hoy pasado el margen: «ve hoy», no «adelántala»", () => {
  const viejo = escenario("2026-12-21", 5360, { ritmo: 5, sinLeer: 30, appt: { date: "2026-12-21" } }).adv; // estimado 5,510
  assert.equal(viejo.kmAtAppointment, 5510);
  assert.match(viejo.detail, /Es lo más pronto posible: ve hoy\.$/);
  assert.doesNotMatch(viejo.detail, /adelantarla/);
});

test("estimado justo en 5,500: ya es «quizás pasaste», no verde", () => {
  const { view, adv } = escenario("2026-12-20", 5100, { sinLeer: 20 }); // estimado 5,500
  assert.equal(view.probablyLate, true);
  assert.equal(adv.tone, "danger");
});

test("lectura vieja: el estimado ya pasó el Hasta → peligro, no «todo bien»", () => {
  const { proj, view, adv } = escenario("2026-12-21", 4600, { ritmo: 30, sinLeer: 40 }); // estimado 5,800
  assert.equal(proj.next.status, "open");
  assert.equal(view.probablyLate, true);
  assert.deepEqual(view.rows.map((r) => r.state), ["reached", "probable", "probable"]);
  assert.equal(adv.tone, "danger");
  assert.equal(adv.headline, "Quizás ya pasaste el margen");
  assert.doesNotMatch(adv.brief, /Lo ideal/);
});

test("con cita: dentro por km pero después del día seguro → advertencia", () => {
  const hoy = "2026-12-20";
  const tarde = escenario(hoy, 4866, { appt: { date: "2027-01-08" } }).adv; // ~5,250 km; seguro hasta el 5 ene
  assert.ok(tarde.kmAtAppointment > 5200 && tarde.kmAtAppointment < 5300, String(tarde.kmAtAppointment)); // ~20 km/día × 19 días
  assert.equal(tarde.tone, "warn");
  assert.match(tarde.brief, /^Llegarías con 5,\d{3} km: puede quedar tarde$/);
  assert.match(tarde.detail, /pueden adelantarse\. Para ir seguro, muévela a más tardar al viernes 1 de enero\.$/);
  assert.equal(escenario(hoy, 4866, { appt: { date: "2027-01-01" } }).adv.tone, "ok"); // el mismo día seguro vale
  const bien = escenario(hoy, 4866, { appt: { date: "2026-12-28" } }).adv;
  assert.equal(bien.tone, "ok");
  assert.match(bien.brief, /dentro del margen/);
  const p = fake({ status: "before", opens: "2026-12-30", target: "2027-01-24", closes: "2027-02-18" }, { currentOdometer: 4300, estimatedOdometer: 4300, lastReading: { date: "2026-12-20", odometer: 4300 } });
  const borde = serviceAdvice(p, { date: "2026-12-30" }, "2026-12-20"); // llega justo a 4,500
  assert.equal(borde.kmAtAppointment, 4500);
  assert.equal(borde.tone, "ok");
});

test("cita pasada de 5,500 con el Hasta ya en el pasado: «lo antes posible», no una fecha de hoy", () => {
  const adv = escenario("2026-12-20", 5100, { sinLeer: 30, appt: { date: "2026-12-23" } }).adv; // estimado 5,700
  assert.equal(adv.tone, "danger");
  assert.match(adv.detail, /Conviene adelantarla lo antes posible\.$/);
});

test("atrasado y sin fecha", () => {
  const late = escenario("2026-12-20", 5600).adv;
  assert.equal(late.headline, "Agenda el servicio cuanto antes");
  assert.equal(late.suggestedDate, "2026-12-20");
  assert.equal(late.soon, true);
  const p = fake({ status: "open", opens: null, target: null, closes: "2027-01-19" });
  const sin = serviceAdvice(p, null, "2026-12-20");
  assert.equal(sin.headline, "Ya puedes ir al servicio");
  assert.equal(serviceView(p, "2026-12-20").rows[1].state, "far");
});

test("invariantes en 1,500 situaciones: el día seguro nunca antes del ideal ni contradice la sugerencia", () => {
  const hoy = "2026-12-21";
  let n = 0;
  for (const ritmo of [5, 12, 20, 25, 30, 40, 60]) for (let km = 4300; km <= 5600; km += 25) for (const sinLeer of [0, 3, 10, 25]) {
    const { proj, view: v, adv } = escenario(hoy, km, { ritmo, sinLeer });
    if (!v) continue;
    n++;
    const ctx = `ritmo ${ritmo}, ${km} km, lectura de hace ${sinLeer} d`;
    if (v.safeBy) {
      assert.ok(v.safeBy >= hoy, ctx);
      if (v.rows[1].state === "date") assert.ok(v.safeBy >= proj.next.target, `${ctx}: seguro ${v.safeBy} < ideal ${proj.next.target}`);
    }
    if (v.rows[1].state === "date") {
      // Con el ideal todavía por delante no se dice «cuanto antes» (si el ideal es hoy, sí puede).
      if (proj.next.target > hoy) assert.doesNotMatch(adv.detail + adv.brief, /cuanto antes/, ctx);
      if (v.safeBy) assert.ok(adv.suggestedDate <= v.safeBy, ctx);
    }
    if (adv.tone === "ok") assert.equal(v.probablyLate, false, ctx);
    assert.doesNotMatch(adv.detail + adv.brief + adv.appointmentHint, /undefined|NaN|null|los 5,500 hacia|\d{4} hacia/, ctx);
    // El día que dice el aviso es el de la fila Ideal.
    if (v.inside && v.rows[1].state === "date") assert.ok(adv.brief.endsWith(v.rows[1].when.short), ctx);
  }
  assert.ok(n > 1000, String(n));
});

test("a ritmo parejo, día a día: el día seguro nunca retrocede y la cita prellenada nunca sale tarde", () => {
  for (const ritmo of [12, 20, 25, 35]) {
    let prev = null;
    for (let i = 0; i < 60; i++) {
      const hoy = plus("2026-12-01", i), km = 4300 + ritmo * i;
      if (km >= 5500) break;
      const { view: v, adv } = escenario(hoy, km, { ritmo });
      const ctx = `ritmo ${ritmo}, ${hoy}, ${km} km`;
      if (v.safeBy) {
        if (prev) assert.ok(v.safeBy >= prev, `${ctx}: ${v.safeBy} < ${prev}`);
        prev = v.safeBy;
      }
      // Agendar en la fecha que la app prellena: ese día el aviso no puede decir que queda tarde.
      if (adv.suggestedDate && v.inside) {
        const conCita = escenario(hoy, km, { ritmo, appt: { date: adv.suggestedDate } }).adv;
        assert.notEqual(conCita.tone, "warn", `${ctx}: ${conCita.brief}`);
        assert.notEqual(conCita.tone, "danger", `${ctx}: ${conCita.brief}`);
      }
    }
  }
});
