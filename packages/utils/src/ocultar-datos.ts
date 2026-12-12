const CORREO = /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/gu;
const DIRECCION =
  /\b(?:calle|cll?|carrera|cra|kra?|avenida|av|diagonal|dg|transversal|tv)\.?\s*\d+\s*[a-z]?(?:\s*bis)?\s*(?:#|n[o°º]\.?)\s*\d+\s*[a-z]?\s*-\s*\d+\b/giu;
const TELEFONO = /(?:\+?57[\s-]?)?\b(?:3\d{2}|60\d)[\s-]?\d{3}[\s-]?\d{2}[\s-]?\d{2}\b/gu;
const DOCUMENTO = /(?<![$\d.,])\b(?:\d{1,3}(?:\.\d{3}){2,3}|\d{6,10})\b(?![.,]\d)/gu;

/**
 * Hides e-mails, addresses, Colombian phone numbers and ID numbers before a transcript is shown
 * to the AI or stored. Amounts written with a `$` are kept. Person names are not detected here:
 * a regular expression cannot recognise them reliably.
 */
export function ocultarDatosPersonales(texto: string): string {
  return texto
    .replace(CORREO, "[correo]")
    .replace(DIRECCION, "[dirección]")
    .replace(TELEFONO, "[teléfono]")
    .replace(DOCUMENTO, "[documento]");
}
