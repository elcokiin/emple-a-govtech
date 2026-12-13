import {
  type CierreCopiloto,
  RespuestaCierre,
  RespuestaCopiloto,
  type SolicitudCopiloto,
} from "@govtech/domain/copiloto";
import { apiRoutes } from "@govtech/domain/routes";
import { pedirSimuladorJson } from "../simulador/api.ts";

/**
 * Copilot calls. They reuse the simulator transport (cookie session, JSON decoded with the shared
 * schema). The copilot sends only the situation picked from the list: no free text from this screen.
 */

/** Asks for the guide of one situation. */
export const pedirGuiaCopiloto = (solicitud: SolicitudCopiloto): Promise<RespuestaCopiloto> =>
  pedirSimuladorJson(apiRoutes.copiloto, RespuestaCopiloto, {
    metodo: "POST",
    cuerpo: JSON.stringify(solicitud),
  });

/** Sends how the servant felt afterwards and gets the fixed message back. */
export const enviarCierreCopiloto = (cierre: CierreCopiloto): Promise<RespuestaCierre> =>
  pedirSimuladorJson(apiRoutes.copilotoCierre, RespuestaCierre, {
    metodo: "POST",
    cuerpo: JSON.stringify(cierre),
  });
