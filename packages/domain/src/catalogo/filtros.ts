import * as Schema from "effect/Schema";
import { CodigoCompetencia } from "./competencia.ts";
import { Id } from "./comunes.ts";
import { TipoContenido } from "./contenido.ts";
import { Canal, Ciclo, CodigoEje, CodigoTema, Modalidad } from "./matriz.ts";

/**
 * Filters of `GET /catalogo/contenidos` (scope §5.1). Every filter is optional and they combine
 * with AND. `tema` also matches related topics when `incluirRelacionados` is true. Only published
 * content is ever listed.
 */
export const FiltroContenidos = Schema.Struct({
  tipo: Schema.optionalKey(TipoContenido),
  eje: Schema.optionalKey(CodigoEje),
  tema: Schema.optionalKey(CodigoTema),
  incluirRelacionados: Schema.optionalKey(Schema.Boolean),
  subtemaId: Schema.optionalKey(Id),
  ciclo: Schema.optionalKey(Ciclo),
  modalidad: Schema.optionalKey(Modalidad),
  competencia: Schema.optionalKey(CodigoCompetencia),
  canal: Schema.optionalKey(Canal),
});
export type FiltroContenidos = typeof FiltroContenidos.Type;
