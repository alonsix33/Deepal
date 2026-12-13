export interface Vehicle {
  id: string;
  make: string;
  model: string;
  year: number;
  trim: string;
  color: string;
  vin?: string;
  purchaseDate: string;
  purchasePrice: number;
  odometerStart: number;
  currentOdometer: number;
}

export interface Charge {
  id: string;
  vehicleId: string;
  date: string;
  location: string;
  chargeType: "AC_7kW" | "AC_22kW" | "DC_50kW";
  batteryStartPercent?: number;
  batteryEndPercent?: number;
  kwhCharged: number;
  kwhRate?: number;
  isFree: boolean;
  parkingCostPEN: number;
  totalCost: number;
  odometerStart?: number;
  odometerEnd?: number;
  durationMinutes?: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FuelUp {
  id: string;
  vehicleId: string;
  date: string;
  odometer: number;
  gallons: number;
  costPEN: number;
  costPerGallon: number;
  location?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Service {
  id: string;
  vehicleId: string;
  date: string;
  odometer: number;
  serviceType: string;
  costPEN: number;
  provider?: string;
  notes?: string;
  receiptUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OdometerLog {
  id: string;
  vehicleId: string;
  date: string;
  odometer: number;
  batteryLevel?: number | null;
  notes?: string | null;
  createdAt: string;
}

export interface Trip {
  id: string;
  vehicleId: string;
  date: string;
  startOdometer: number;
  endOdometer: number;
  distance: number;
  purpose: "work" | "personal" | "weekend";
  mode: "electric" | "reev" | "mixed";
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Settings {
  id: string;
  currency: string;
  units: "metric" | "imperial";
  language: "es" | "en";
  theme: "dark" | "light" | "system";
  notificationsEnabled: boolean;
  electricityRateKwh: number;
  batteryCapacity: number;
  chargingEfficiency: number;
  // Eco-metric parameters (local-only, configurable by user)
  gasolineRefConsumptionL100km: number; // Reference gasoline SUV, default 7.5
  gasolinePricePEN: number;             // Gasoline price S//L, default 5.87
  co2GridIntensityGkwh: number;         // Peru grid CO2 intensity g/kWh, default 218
  evConsumptionKwh100km: number;        // S05 consumption kWh/100km, default 15.1
  // Solo en el dispositivo
  palette?: PaletteId;
  homeVariant?: HomeVariant;
  serviceAppointment?: ServiceAppointment | null;
  /** Margen del servicio en % del kilometraje (5,000 ± 10 % = 4,500 a 5,500). Solo local. */
  serviceTolerancePct?: number;
}

export type PaletteId = "2" | "3" | "9";
export type HomeVariant = "tablero" | "bitacora" | "boleta" | "clasico";

export interface ServiceAppointment {
  date: string; // "YYYY-MM-DD"
  time?: string; // "HH:MM"
  place?: string;
}

export interface DashboardStats {
  totalKmDriven: number;
  totalChargeCost: number;
  totalFuelCost: number;
  totalMaintenanceCost: number;
  electricUsagePercent: number;
  averageCostPerKm: number;
  nextServiceKm: number;
}

export type ChargeLocation =
  | "home"
  | "jockey_plaza"
  | "larcomar"
  | "la_rambla"
  | "real_plaza"
  | "other";

export const CHARGE_LOCATIONS: Record<ChargeLocation, string> = {
  home: "Casa",
  jockey_plaza: "Jockey Plaza",
  larcomar: "Larcomar",
  la_rambla: "La Rambla San Borja",
  real_plaza: "Real Plaza Salaverry",
  other: "Otro",
};

export const CHARGE_TYPES: Record<Charge["chargeType"], string> = {
  AC_7kW: "AC 7kW (Casa)",
  AC_22kW: "AC 22kW (Rápido)",
  DC_50kW: "DC 50kW+ (Ultra Rápido)",
};

export const SERVICE_TYPES = [
  "Primer servicio (5,000 km)",
  "Segundo servicio (10,000 km)",
  "Tercer servicio (20,000 km)",
  "Cuarto servicio (30,000 km)",
  "Quinto servicio (40,000 km)",
  "Cambio de aceite",
  "Rotación de llantas",
  "Frenos",
  "Batería 12V",
  "Revisión general",
  "Otro",
];

export const TRIP_PURPOSES: Record<Trip["purpose"], string> = {
  work: "Trabajo",
  personal: "Personal",
  weekend: "Fin de semana",
};

export const TRIP_MODES: Record<Trip["mode"], string> = {
  electric: "Eléctrico",
  reev: "REEV (Generador)",
  mixed: "Mixto",
};
