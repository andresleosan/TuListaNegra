// Dinero en pesos colombianos: siempre enteros, sin centavos.
// Se formatea a mano (no con Intl 'es-CO') para que Node, Workers y navegador den exactamente lo mismo.

/** `49900` → `'$ 49.900'`. Los negativos llevan el signo menos tipográfico (U+2212) delante: `'−$ 5.000'`. */
export function formatoCOP(valor: number): string {
  const miles = String(Math.abs(valor)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `${valor < 0 ? '−' : ''}$ ${miles}`;
}

/** Tope razonable para cualquier monto que entra al sistema (B5): cien millones de pesos. */
export const MONTO_MAXIMO_COP = 100_000_000;

export const ERROR_PESOS = 'Escribe pesos enteros sin signo ni centavos. Ejemplo: 5.000.';

/** El formato colombiano admite puntos de miles y, al pegar un valor, centavos iguales a cero. */
export function aPesos(texto: string): number {
  const limpio = texto.trim();
  if (!limpio) return 0;
  const partes = /^\$?\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,00)?$/.exec(limpio);
  return partes ? Number(partes[1]!.replaceAll('.', '')) : NaN;
}

/** Al teclear o borrar un dígito, los puntos automáticos pueden quedar desplazados.
 * Un texto pegado se valida completo. El texto inválido sigue visible para corregirlo. */
export function editarPesos(texto: string, anterior: string, cambio: { inputType?: string; data?: string | null }): string {
  const tecla = cambio.inputType === 'insertText' && /^\d$/.test(cambio.data ?? '');
  const borrar = cambio.inputType?.startsWith('delete');
  // Conservar la coma al editar. Si se eliminase al teclear «5,00», el siguiente cero dejaría «50».
  if ((tecla || borrar) && texto.includes(',')) return texto;
  const reagrupa = (tecla || borrar) && anterior.includes('.') && Number.isSafeInteger(aPesos(anterior));
  const entrada = reagrupa ? texto.replaceAll('.', '') : texto;
  if (!entrada.trim()) return '';
  const monto = aPesos(entrada);
  return Number.isSafeInteger(monto) ? formatoCOP(monto).slice(2) : texto;
}
