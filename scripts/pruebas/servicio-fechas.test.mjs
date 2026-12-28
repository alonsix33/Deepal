// Pruebas de cómo se dicen las fechas del servicio (src/lib/serviceWhen.ts), de la
// vista que comparten la tarjeta «Cuándo ir» y el aviso (serviceView) y del aviso
// (src/lib/serviceAdvice.ts). Datos sintéticos: el repo es público.
// Correr: npm run test:servicio
import { test } from "node:test";
import assert from "node:assert/strict";
import { whenFor, exactFor, dayShort, dayLong, serviceView, serviceCycle, rowText } from "@/lib/serviceWhen";
import { serviceAdvice } from "@/lib/serviceAdvice";
import { computeServiceProjection, addMonths } from "@/lib/serviceProjection";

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
// Ritmo parejo: las fechas se pueden calcular a mano. Aquí se prueba la rama por km,
// con un ciclo de 5,000 km y sin plazo en meses que se cruce.
function escenario(hoy, kmHoy, { ritmo = 20, appt = null, sinLeer = 0 } = {}) {
  const ultima = plus(hoy, -sinLeer);
  const compra = plus(ultima, -Math.round(kmHoy / ritmo));
  const vehicle = { purchaseDate: compra, odometerStart: 0, currentOdometer: kmHoy };
  const charges = [];
  for (let d = 0, km = 0; km <= kmHoy; d += 3, km = d * ritmo) charges.push({ date: plus(compra, d), odometerEnd: km });
  charges.push({ date: ultima, odometerEnd: kmHoy });
  const proj = computeServiceProjection(vehicle, charges, [], [], [], hoy, 1200, 5000);
  return { proj, view: serviceView(proj, hoy), adv: serviceAdvice(proj, appt, hoy) };
}
// Proyección armada a mano: bordes exactos y target distinto de targetLate.
const fake = (next, extra = {}) => ({
  intervalMonths: 12,
  next: { km: 5000, fromKm: 4500, toKm: 5500, targetEarly: null, targetLate: null, dueDate: "2099-01-01", reason: "km", since: { date: "2026-02-18", odometer: 0 }, done: false, doneBy: null, ...next },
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

// ── El plan real: 10,000 km o 12 meses, lo que llegue primero ──
const COMPRA = "2026-02-18";
// Compra el 18 feb 2026 y ritmo parejo hasta hoy.
function plan(hoy, { ritmo = 20, services = [], appt = null, meses, leidoHasta = hoy } = {}) {
  const dias = Math.round((Date.parse(leidoHasta) - Date.parse(COMPRA)) / 864e5);
  const charges = [];
  for (let d = 0; d <= dias; d += 3) charges.push({ date: plus(COMPRA, d), odometerEnd: d * ritmo });
  charges.push({ date: leidoHasta, odometerEnd: dias * ritmo });
  const vehicle = { purchaseDate: COMPRA, odometerStart: 0, currentOdometer: dias * ritmo };
  const proj = computeServiceProjection(vehicle, charges, [], services, [], hoy, meses);
  return { proj, adv: serviceAdvice(proj, appt, hoy), cycle: serviceCycle(proj, hoy), view: serviceView(proj, hoy) };
}
const hecho = (date, odometer, serviceType = "Servicio programado") => ({ id: date, date, odometer, serviceType });

test("sumar meses: fin de mes, bisiesto y cruce de año", () => {
  assert.equal(addMonths("2026-02-18", 12), "2027-02-18");
  assert.equal(addMonths("2026-08-31", 6), "2027-02-28");
  assert.equal(addMonths("2028-02-29", 12), "2029-02-28");
  assert.equal(addMonths("2026-12-31", 1), "2027-01-31");
  assert.equal(addMonths("2026-11-30", 1), "2026-12-30");
});

test("a ritmo normal manda el tiempo, con fecha fija, y a los 5,000 km no toca nada", () => {
  const { proj, adv, cycle } = plan("2026-12-28"); // 6,260 km
  assert.equal(proj.next.reason, "time");
  assert.equal(proj.next.km, 10000);
  assert.equal(proj.next.dueDate, "2027-02-18");
  assert.equal(proj.next.status, "before");
  assert.equal(adv.headline, "Vas bien: faltan 52 días");
  assert.equal(adv.brief, "Te toca el jue 18 feb");
  assert.equal(adv.detail, "Te toca por tiempo: cumples 12 meses el jueves 18 de febrero. A tu ritmo llegarías con unos 7,300 km, antes de los 10,000.");
  assert.equal(adv.suggestedDate, "2027-02-18");
  assert.deepEqual([cycle.amount, cycle.unit, cycle.left], ["52", "días por delante", "Faltan 52 días"]);
});

test("la fecha fija no se mueve con el ritmo ni con lecturas viejas", () => {
  for (const ritmo of [1, 8, 20, 26]) for (const leidoHasta of ["2026-12-28", "2026-11-01"]) {
    assert.equal(plan("2026-12-28", { ritmo, leidoHasta }).proj.next.dueDate, "2027-02-18");
  }
});

test("a ritmo alto mandan los km, con la fecha como tope", () => {
  const { proj, cycle, view } = plan("2026-10-20", { ritmo: 40 }); // 9,760 km
  assert.equal(proj.next.reason, "km");
  assert.equal(proj.next.status, "open");
  assert.equal(cycle.left, "Faltan unos 6 días");
  assert.ok(view.safeBy <= proj.next.dueDate);
  // Km y plazo casi juntos: el día seguro no pasa del plazo.
  const junto = plan("2027-02-16", { ritmo: 27.4 }); // 9,946 km; 10,000 en 2 días, plazo en 2
  assert.ok(!junto.view.safeBy || junto.view.safeBy <= "2027-02-18");
});

test("Inicio: «faltan» solo con menos de 100 días", () => {
  assert.equal(plan("2026-11-10").cycle.near, false); // 100 días
  assert.equal(plan("2026-11-11").cycle.near, true); // 99 días
  assert.equal(plan("2027-02-25").cycle.near, true); // atrasado
  assert.equal(plan("2026-06-01", { ritmo: 40 }).cycle.near, false); // por km, a 147 días
  assert.equal(plan("2026-10-20", { ritmo: 40 }).cycle.near, true);
});

test("avisos por tiempo según lo que falta", () => {
  assert.match(plan("2027-01-03").adv.headline, /^Vas bien/); // 46 días
  assert.equal(plan("2027-01-04").adv.headline, "Ya puedes agendar tu cita"); // 45
  assert.equal(plan("2027-02-11").adv.headline, "Faltan 7 días para tu servicio");
  assert.equal(plan("2027-02-17").adv.headline, "Falta 1 día para tu servicio");
  const hoy = plan("2027-02-18");
  assert.equal(hoy.adv.headline, "Te toca hoy");
  assert.equal(hoy.proj.isOverdue, false);
  const tarde = plan("2027-02-19");
  assert.equal(tarde.proj.isOverdue, true);
  assert.equal(tarde.adv.tone, "danger");
  assert.equal(tarde.adv.suggestedDate, "2027-02-19");
  assert.match(tarde.adv.detail, /hace 1 día\.$/);
  assert.equal(tarde.cycle.left, "1 día de atraso");
});

test("cita: muy pronto, a tiempo y tarde", () => {
  const con = (hoy, date, x = {}) => plan(hoy, { appt: { date }, ...x }).adv;
  // El caso real: 5 meses antes de los km y lejos de la fecha, el taller no lo hizo.
  assert.equal(con("2026-12-28", "2026-12-28").brief, "Puede ser muy pronto: confirma con el taller");
  assert.equal(con("2026-12-28", "2027-01-18").tone, "warn"); // 31 días antes
  assert.equal(con("2026-12-28", "2027-01-19").tone, "ok"); // 30
  assert.equal(con("2026-12-28", "2027-02-18").brief, "Justo en tu fecha");
  assert.equal(con("2026-12-28", "2027-02-19").tone, "warn");
  assert.equal(con("2026-12-28", "2027-02-19").brief, "1 día después de tu fecha límite");
  assert.match(con("2027-02-25", "2027-02-25").detail, /ve hoy\.$/);
  // Pronto por fecha pero ya dentro del margen de km: no es pronto.
  assert.equal(con("2026-10-20", "2026-10-22", { ritmo: 40 }).tone, "ok");
});

test("cita después del plazo aunque manden los km: avisa por la fecha", () => {
  const p = fake(
    { km: 10000, fromKm: 9500, toKm: 10500, status: "open", opens: "2027-02-01", target: "2027-02-17", closes: "2027-04-10", dueDate: "2027-02-18" },
    { currentOdometer: 9900, estimatedOdometer: 9900, kmPerDayEwma: 10, intervalMonths: 12, lastReading: { date: "2027-02-07", odometer: 9900 } },
  );
  const a = serviceAdvice(p, { date: "2027-02-20" }, "2027-02-07");
  assert.equal(a.tone, "warn");
  assert.equal(a.brief, "2 días después de tu fecha límite");
});

test("un servicio programado reinicia km y meses; otros trabajos no", () => {
  const { proj } = plan("2027-02-20", { services: [hecho("2027-02-16", 7260)] });
  assert.deepEqual([proj.next.dueDate, proj.next.km], ["2028-02-16", 17260]);
  assert.equal(proj.windows[0].doneBy.date, "2027-02-16");
  assert.equal(plan("2027-01-20", { services: [hecho("2026-12-28", 6260, "Rotación de llantas")] }).proj.next.dueDate, "2027-02-18");
  // Anotado sin odómetro: usa la última lectura hasta ese día.
  assert.equal(plan("2027-02-20", { services: [hecho("2027-02-16", 0)] }).proj.next.km, 17260);
  // Los tipos de antes siguen contando.
  assert.equal(plan("2027-02-20", { services: [hecho("2027-02-16", 7260, "Primer servicio (5,000 km)")] }).proj.next.dueDate, "2028-02-16");
  // Dos seguidos, anotados en desorden: cuenta el último.
  assert.equal(plan("2027-02-20", { services: [hecho("2027-02-16", 7260), hecho("2026-08-01", 3280)] }).proj.next.dueDate, "2028-02-16");
});

test("se pasó de los dos: manda el que de verdad se pasó", () => {
  const soloFecha = plan("2027-03-05", { ritmo: 26.6 }); // 10,108 km: dentro del margen de km, fuera de plazo
  assert.equal(soloFecha.proj.next.reason, "time");
  assert.match(soloFecha.adv.detail, /se cumplieron el jueves 18 de febrero/);
  const ambos = plan("2027-03-20", { ritmo: 30 }); // 11,850 km
  assert.equal(ambos.proj.next.reason, "km");
  assert.equal(ambos.adv.tone, "danger");
});

test("los meses se pueden cambiar", () => {
  const { proj, adv } = plan("2026-12-28", { meses: 6 });
  assert.equal(proj.next.dueDate, "2026-08-18");
  assert.match(adv.detail, /^Los 6 meses se cumplieron el martes 18 de agosto, hace 132 días\.$/);
});

test("fecha en domingo: se sugiere el sábado", () => {
  const { proj, adv } = plan("2027-02-20", { services: [hecho("2027-02-20", 7340)] }); // 20 feb 2028 es domingo
  assert.equal(proj.next.dueDate, "2028-02-20");
  assert.equal(adv.suggestedDate, "2028-02-19");
});

test("invariantes del plan: día a día durante 14 meses y varios ritmos", () => {
  let n = 0;
  for (const ritmo of [3, 12, 21, 26, 28, 35, 60]) for (let i = 30; i < 425; i += 3) for (const atras of [0, 12]) {
    const hoy = plus(COMPRA, i);
    const { proj, adv, cycle, view } = plan(hoy, { ritmo, leidoHasta: plus(hoy, -atras) });
    const ctx = `ritmo ${ritmo}, ${hoy}, lectura de hace ${atras} d`; n++;
    const w = proj.next;
    assert.doesNotMatch([adv.headline, adv.brief, adv.detail, adv.appointmentHint, cycle.left].join(" "), /undefined|NaN|null|-\d/, ctx);
    assert.ok(cycle.done >= 0 && cycle.done <= 1, ctx);
    if (hoy > w.dueDate) assert.ok(proj.isOverdue && adv.tone === "danger", ctx);
    if (w.reason === "time" && hoy <= w.dueDate) assert.ok(w.target === null || w.target >= w.dueDate, ctx);
    if (w.reason === "km" && proj.currentOdometer <= w.toKm) {
      assert.ok(w.target <= w.dueDate, ctx);
      if (view.safeBy) assert.ok(view.safeBy <= w.dueDate, ctx);
      assert.ok(adv.suggestedDate <= w.dueDate, `${ctx}: sugiere ${adv.suggestedDate}`);
    }
    for (let k = 1; k < proj.windows.length; k++) assert.ok(proj.windows[k].dueDate > proj.windows[k - 1].dueDate && proj.windows[k].km > proj.windows[k - 1].km, ctx);
  }
  assert.ok(n > 1500, String(n));
});

test("detalles del plan: atraso, singular, km cerca de 10,000", () => {
  // Atrasado: el siguiente se cuenta desde hoy, no desde la fecha que se pasó.
  assert.equal(plan("2027-02-25").proj.windows[1].dueDate, "2028-02-25");
  assert.equal(plan("2027-02-17").cycle.left, "Falta 1 día");
  // No se redondea hacia arriba: nunca «con 10,000 km, antes de los 10,000».
  assert.match(plan("2026-12-28", { ritmo: 27.3 }).adv.detail, /unos 9,900 km, antes de los 10,000/);
  // Lejos de la fecha pero ya dentro del margen de km: el taller sí lo hace.
  const p = fake(
    { km: 10000, fromKm: 9500, toKm: 10500, status: "open", reason: "time", opens: "2027-01-05", target: "2027-03-26", closes: null, dueDate: "2027-02-18" },
    { currentOdometer: 9600, estimatedOdometer: 9600, kmPerDayEwma: 5, intervalMonths: 12, lastReading: { date: "2027-01-05", odometer: 9600 } },
  );
  assert.equal(serviceAdvice(p, { date: "2027-01-08" }, "2027-01-05").tone, "ok");
});

// ── Hallazgos de la verificación del 28-dic-2026 ──
test("solo el nombre exacto reinicia el plazo", () => {
  for (const t of ["Rotación de llantas (10,000 km)", "Servicio programado (no lo hicieron)", "Revisión general"]) {
    assert.equal(plan("2026-12-28", { services: [hecho("2026-12-20", 6100, t)] }).proj.next.dueDate, "2027-02-18", t);
  }
  assert.equal(plan("2026-12-28", { services: [hecho("2026-12-20", 6100, " servicio Programado ")] }).proj.next.dueDate, "2027-12-20");
});

test("un servicio con fecha futura o anterior a la compra no mueve el plazo", () => {
  for (const d of ["2027-02-16", "2025-12-28"]) assert.equal(plan("2026-12-28", { services: [hecho(d, 0)] }).proj.next.dueDate, "2027-02-18", d);
  assert.equal(plan("2026-12-28", { services: [hecho("2026-12-28", 0)] }).proj.next.dueDate, "2027-12-28"); // hoy sí
});

test("la fila de km dice lo que pasó, no «a más de 3 años»", () => {
  const r = plan("2027-03-05", { ritmo: 26.6 }); // 10,108 km, vencido por fecha
  assert.equal(r.proj.next.reason, "time");
  assert.equal(rowText(r.view.rows[1], true), "Ya llegaste");
  assert.equal(rowText({ state: "probable", when: null }, true), "Quizás ya llegaste");
  assert.equal(rowText({ state: "far", when: null }, true), "A más de 3 años");
  assert.equal(rowText({ state: "far", when: null }, false), "Faltan lecturas");
});

test("nunca recomienda una fecha posterior al plazo", () => {
  const a = plan("2027-01-27", { ritmo: 27.5, appt: { date: "2027-03-07" } }).adv;
  assert.equal(a.tone, "danger");
  assert.match(a.detail, /los 12 meses se cumplen el 18 de febrero: adelántala a más tardar a ese día\.$/);
  assert.doesNotMatch(a.detail, /marzo/);
});

test("Inicio: siempre en días, y con lectura vieja pide anotar", () => {
  for (const ritmo of [20, 27.4, 34, 45]) for (const hoy of ["2026-08-20", "2026-12-10"]) {
    assert.doesNotMatch(plan(hoy, { ritmo }).cycle.left, /km/, `${ritmo} ${hoy}`);
  }
  const v = plan("2027-01-20", { ritmo: 34, leidoHasta: "2026-12-05" }); // 9,860 leídos, ~11,400 estimados
  assert.equal(v.cycle.left, "Anota el odómetro");
  assert.equal(v.adv.headline, "Quizás ya pasaste el margen");
});

test("cita antes de la fecha: verde, pero dice que se confirme", () => {
  assert.match(plan("2026-12-28", { appt: { date: "2027-02-10" } }).adv.detail, /confirma que te lo hacen antes de esa fecha\.$/);
  assert.doesNotMatch(plan("2026-12-28", { appt: { date: "2027-02-18" } }).adv.detail, /confirma/);
});

test("mandan los km con el plazo cerca: el aviso nombra el tope", () => {
  assert.match(plan("2027-01-05", { ritmo: 27.5 }).adv.detail, /Tope: cumples 12 meses el jueves 18 de febrero\.$/);
  assert.doesNotMatch(plan("2026-06-01", { ritmo: 40 }).adv.detail, /Tope/);
});

test("no compara mal los km: «con 10,400, antes de los 10,000»", () => {
  const { adv } = plan("2027-02-18", { ritmo: 28.5, leidoHasta: "2027-01-20" });
  assert.doesNotMatch(adv.detail, /antes de los 10,000/);
});
