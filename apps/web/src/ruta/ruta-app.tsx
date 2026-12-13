import { useAtomValue } from "@effect/atom-react";
import { AppHeader, AppNav } from "@govtech/ui";
import * as AsyncResult from "effect/reactivity/AsyncResult";
import { Award, Flame, Map as MapIcon, MessageCircleHeart } from "lucide-react";
import { cicloAtom, rutaAtom, temaAtom, vistaAtom } from "./atoms.ts";
import { Cuentame } from "./cuentame.tsx";
import { Insignias } from "./insignias.tsx";
import { Mapa } from "./mapa.tsx";
import { ParadaVista } from "./parada.tsx";

const NAV = [
  { label: "Mi ruta", href: "?", icon: MapIcon },
  { label: "Insignias", href: "?vista=insignias", icon: Award },
  { label: "Cuéntame", href: "?vista=cuentame", icon: MessageCircleHeart },
];

function Vista({ vista }: { vista: string }) {
  const tema = useAtomValue(temaAtom);
  const ciclo = useAtomValue(cicloAtom);
  if (vista === "parada" && tema !== "") {
    return <ParadaVista tema={tema} ciclo={ciclo === "" ? "1" : ciclo} />;
  }
  if (vista === "insignias") {
    return <Insignias />;
  }
  if (vista === "cuentame") {
    return <Cuentame />;
  }
  return <Mapa />;
}

/** Streak in the header, so it is always in sight. */
function RachaCorta() {
  const ruta = useAtomValue(rutaAtom);
  if (!AsyncResult.isSuccess(ruta)) {
    return null;
  }
  return (
    <a
      href="?"
      className="inline-flex items-center gap-1 rounded-full bg-foreground px-3 py-1 font-extrabold text-brand focus-ring"
      aria-label={`${ruta.value.racha.dias} días de racha`}
    >
      <Flame aria-hidden className="size-5" /> {ruta.value.racha.dias}
    </a>
  );
}

/** The caregiver's learning route, mobile first: map, badges and Cuéntame. */
export function RutaApp() {
  const vista = useAtomValue(vistaAtom);
  const actual = NAV.find((item) => item.href === `?vista=${vista}`)?.label ?? "Mi ruta";
  return (
    <div className="mx-auto grid min-h-svh w-full max-w-md grid-rows-[auto_1fr_auto] bg-background text-foreground">
      <AppHeader className="flex items-center justify-between gap-3">
        <div className="grid">
          <strong className="text-lg font-extrabold">Ruta del Cuidador</strong>
          <span className="text-xs font-semibold">Cuidador de prueba · datos de demostración</span>
        </div>
        <RachaCorta />
      </AppHeader>
      <main className="px-4 py-6">
        <Vista vista={vista} />
      </main>
      <AppNav items={NAV} current={actual} placement="bottom" className="sticky bottom-0" />
    </div>
  );
}
