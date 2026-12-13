import * as HttpApi from "effect/http-api/HttpApi";
import * as HttpApiEndpoint from "effect/http-api/HttpApiEndpoint";
import * as HttpApiGroup from "effect/http-api/HttpApiGroup";
import * as Schema from "effect/Schema";
import { CATALOGO_PREFIX } from "../routes.ts";
import { Id } from "./comunes.ts";
import { Competencia } from "./competencia.ts";
import { CodigoContenido, Contenido, ProtocoloConCasos } from "./contenido.ts";
import { ContenidoNoEncontrado } from "./errores.ts";
import { FiltroCasos, FiltroContenidos } from "./filtros.ts";
import { EjeConTemas } from "./matriz.ts";

/**
 * Read access to the catalog (scope §5.1). Everything here is published content: drafts and
 * content in review never leave the console. Query values travel as strings and are decoded by
 * the same schemas the repository uses.
 */
export class CatalogoLecturaGroup extends HttpApiGroup.make("CatalogoLectura")
  .add(HttpApiEndpoint.get("ejes", "/ejes", { success: Schema.Array(EjeConTemas) }))
  .add(HttpApiEndpoint.get("competencias", "/competencias", { success: Schema.Array(Competencia) }))
  .add(
    HttpApiEndpoint.get("contenidos", "/contenidos", {
      query: FiltroContenidos.fields,
      success: Schema.Array(Contenido),
    }),
  )
  .add(
    HttpApiEndpoint.get("contenido", "/contenidos/:id", {
      params: { id: Id },
      success: Contenido,
      error: ContenidoNoEncontrado,
    }),
  )
  .add(
    HttpApiEndpoint.get("protocolo", "/protocolos/:codigo", {
      params: { codigo: CodigoContenido },
      success: ProtocoloConCasos,
      error: ContenidoNoEncontrado,
    }),
  )
  .add(
    HttpApiEndpoint.get("casos", "/casos", {
      query: FiltroCasos.fields,
      success: Schema.Array(Contenido),
    }),
  )
  .prefix(CATALOGO_PREFIX) {}

/**
 * The catalog API. It is separate from `GovtechApi` because it needs the catalog database: it is
 * served where that database is reachable (Bun locally, Azure Container Apps), not by the
 * stateless Cloudflare Worker.
 */
export class CatalogoApi extends HttpApi.make("CatalogoApi").add(CatalogoLecturaGroup) {}
