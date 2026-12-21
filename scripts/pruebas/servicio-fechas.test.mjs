// Pruebas de cómo se dicen las fechas del servicio (src/lib/serviceWhen.ts) y del
// aviso que las usa (src/lib/serviceAdvice.ts). Datos sintéticos: el repo es público.
// Correr: npm run test:servicio
import { test } from "node:test";
import assert from "node:assert/strict";
import { whenFor, exactFor, dayShort, dayLong } from "@/lib/serviceWhen";
import { serviceAdvice } from "@/lib/serviceAdvice";
import { computeServiceProjection } from "@/lib/serviceProjection";

const plus = (iso, n) => new Date(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10) + n)).toISOString().slice(0, 10);

test("escalones antes del margen: bordes de 7, 14 y 45 días", () => {
  const hoy = "2026-03-01";
  assert.equal(whenFor(plus(hoy, 7), hoy).tier, "day");
  assert.equal(whenFor(plus(hoy, 8), hoy).tier, "half");
  assert.equal(whenFor(plus(hoy, 14), hoy).tier, "half");
  assert.equal(whenFor(plus(hoy, 15), hoy).tier, "twoHalves");
  assert.equal(whenFor(plus(hoy, 45), hoy).tier, "twoHalves");
  assert.equal(whenFor(plus(hoy, 46), hoy).tier, "months");
  // Una fecha pasada (lectura vieja) se trata como hoy, no revienta.
  assert.equal(whenFor("2026-02-20", hoy).tier, "day");
});

test("textos de cada escalón, con cruce de año", () => {
  assert.deepEqual(
    [whenFor("2026-12-26", "2026-12-20").short, whenFor("2026-12-26", "2026-12-20").phrase],
    ["sáb 26 dic", "el sábado 26 de diciembre"],
  );
  assert.equal(whenFor("2027-01-02", "2026-12-28").short, "sáb 2 ene"); // sin "2027" a 5 días
  assert.equal(whenFor("2026-12-15", "2026-12-03").short, "1.ª quincena de diciembre");
  assert.equal(whenFor("2026-12-16", "2026-12-03").short, "2.ª quincena de diciembre");
  assert.equal(whenFor("2026-12-16", "2026-12-03").phrase, "la segunda quincena de diciembre");
  assert.equal(whenFor("2027-01-08", "2026-11-28").short, "Mediados dic – mediados ene");
  assert.equal(whenFor("2027-01-08", "2026-11-28").phrase, "entre mediados de diciembre y mediados de enero");
  assert.equal(whenFor("2027-01-21", "2026-12-17").short, "En enero");
  assert.equal(whenFor("2027-03-06", "2026-09-25").short, "Entre febrero y marzo");
  assert.equal(whenFor("2027-01-10", "2026-11-01").short, "Entre diciembre y enero"); // 70 días: sin año
});

test("el año aparece solo cuando hace falta", () => {
  assert.equal(whenFor("2027-08-10", "2026-12-20").short, "Entre julio y agosto"); // 233 días: sin año
  assert.equal(whenFor("2027-11-10", "2026-12-20").short, "Entre octubre y noviembre de 2027"); // 325 días
  assert.equal(whenFor("2028-01-10", "2026-12-20").short, "Entre diciembre y enero de 2028");
  assert.equal(whenFor("2026-10-01", "2026-05-01").short, "Entre setiembre y octubre"); // mismo año, lejos
  assert.equal(dayShort("2027-01-19", "2026-12-20"), "mar 19 ene");
  assert.equal(dayLong("2027-01-19", "2026-12-20"), "martes 19 de enero");
  assert.doesNotMatch(dayShort("2027-06-01", "2026-12-20"), /2027/);
  assert.match(dayShort("2027-12-01", "2026-12-20"), /2027/); // a más de 10 meses y en otro año
});

test("dentro del margen siempre hay día; la etiqueta depende de los km", () => {
  const hoy = "2026-12-20", f = "2026-12-26";
  const et = (km) => exactFor(f, km, hoy).label;
  assert.equal(et(150), "Confianza alta · ±3 días");
  assert.equal(et(151), "Confianza media · ±1 semana");
  assert.equal(et(300), "Confianza media · ±1 semana");
  assert.equal(et(301), "Estimada · ±2 semanas");
  assert.equal(et(500), "Estimada · ±2 semanas");
  assert.equal(et(501), "Estimada · ±3 semanas");
  assert.equal(et(750), "Estimada · ±3 semanas");
  assert.equal(et(751), "Aproximada");
  for (const km of [0, 150, 400, 900]) assert.equal(exactFor(f, km, hoy).tier, "day");
  assert.equal(exactFor(f, 100, hoy).strong, true);
  assert.equal(exactFor(f, 200, hoy).strong, false);
  assert.equal(exactFor("2027-01-28", 973, "2026-12-09").short, "jue 28 ene");
});

test("con pocas lecturas no se promete confianza", () => {
  const hoy = "2026-12-20";
  for (const q of ["low", "none"]) {
    assert.equal(exactFor("2026-12-26", 100, hoy, q).label, "Aproximada · pocas lecturas");
    assert.equal(exactFor("2026-12-26", 100, hoy, q).strong, false);
    assert.equal(whenFor("2026-12-26", hoy, q).label, "Aproximada · pocas lecturas");
    assert.equal(whenFor("2027-03-01", hoy, q).label, "Aproximada · pocas lecturas");
  }
  assert.equal(exactFor("2026-12-26", 100, hoy, "medium").label, "Confianza media · ±1 semana");
  assert.equal(exactFor("2026-12-26", 100, hoy, "medium").strong, false);
  assert.equal(whenFor("2026-12-26", hoy, "medium").label, "Confianza media");
  assert.equal(exactFor("2026-12-26", 400, hoy, "medium").label, "Estimada · ±2 semanas"); // no sube
});

// ── Aviso, con una proyección real calculada sobre lecturas sintéticas ──
// 20 km al día parejo desde la compra: el ritmo y las fechas son exactos.
function escenario(hoy, kmHoy, extra = {}) {
  const compra = plus(hoy, -Math.round(kmHoy / 20));
  const vehicle = { purchaseDate: compra, odometerStart: 0, currentOdometer: kmHoy };
  const charges = [];
  for (let d = 0, km = 0; km <= kmHoy; d += 3, km = d * 20) charges.push({ date: plus(compra, d), odometerEnd: km });
  charges.push({ date: hoy, odometerEnd: kmHoy });
  const proj = computeServiceProjection(vehicle, charges, [], extra.services ?? [], [], hoy);
  return { proj, adv: serviceAdvice(proj, extra.appt ?? null, hoy) };
}

test("aviso lejos: «Vas bien» con los meses", () => {
  const { proj, adv } = escenario("2026-06-01", 2000); // faltan 2,500 km al Desde = 125 días
  assert.equal(proj.next.status, "before");
  assert.match(adv.headline, /^Vas bien/);
  assert.match(adv.brief, /^Próximo servicio entre \w+ y \w+$/);
  assert.match(adv.detail, /Cuando pases los 4,500 km te doy el día\./);
});

test("aviso cerca del margen: «Ya puedes ir viendo tu cita» sin día", () => {
  const { proj, adv } = escenario("2026-06-01", 3900); // Desde a 30 días, Ideal a 55
  assert.equal(proj.next.status, "before");
  assert.equal(adv.headline, "Ya puedes ir viendo tu cita");
  assert.doesNotMatch(adv.brief, /(lun|mar|mié|jue|vie|sáb|dom) \d/);
  assert.match(adv.brief, /^Llegas a los 5,000 km entre/);
});

test("aviso a días del margen con el ideal a un mes: dos quincenas, sin día", () => {
  const { proj, adv } = escenario("2026-06-01", 4300); // Desde a 10 días, Ideal a 35
  assert.equal(proj.next.status, "before");
  assert.equal(whenFor(proj.next.target, "2026-06-01").tier, "twoHalves");
  assert.equal(adv.headline, "Ya puedes ir viendo tu cita");
  assert.equal(adv.brief, "Llegas a los 5,000 km entre mediados de junio y mediados de julio"); // 6 jul
});

test("aviso dentro del margen: el día ideal, igual al de la tarjeta", () => {
  const hoy = "2026-12-20";
  const { proj, adv } = escenario(hoy, 4866);
  assert.equal(proj.next.status, "open");
  assert.equal(proj.next.target, plus(hoy, 7)); // 134 km / 20 = 6.7 → 7 días
  assert.equal(adv.headline, "Ya puedes ir al servicio");
  assert.equal(adv.brief, `Lo ideal: ${dayShort(proj.next.target, hoy)}`);
  assert.equal(adv.brief, "Lo ideal: dom 27 dic");
  assert.equal(adv.detail, `Llegas a los 5,000 km el ${dayLong(proj.next.target, hoy)}; pasarías los 5,500 hacia el ${dayLong(proj.next.closes, hoy)}.`);
  assert.doesNotMatch(adv.detail, /2027/);
});

test("aviso pasado el ideal: hasta cuándo", () => {
  const { proj, adv } = escenario("2026-12-20", 5100);
  assert.equal(proj.next.status, "open");
  assert.equal(adv.brief, `Tienes hasta el ${dayShort(proj.next.closes, "2026-12-20")}`);
  assert.match(adv.detail, /^Estás dentro del margen \(4,500 a 5,500 km\)\. Pasarías los 5,500 hacia el /);
});

test("aviso atrasado y con cita no cambian", () => {
  assert.equal(escenario("2026-12-20", 5600).adv.headline, "Agenda el servicio cuanto antes");
  const conCita = escenario("2026-12-20", 4866, { appt: { date: "2026-12-28" } }).adv;
  assert.match(conCita.headline, /^Cita el /);
  assert.match(conCita.brief, /dentro del margen/);
});
