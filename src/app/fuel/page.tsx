import { redirect } from "next/navigation";

// Gasolina ahora vive dentro de Cargas.
export default function FuelPage() {
  redirect("/charges#gasolina");
}
