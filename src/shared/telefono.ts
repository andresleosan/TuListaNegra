// Teléfonos móviles. Módulo puro: lo usan igual el navegador (alta, ficha) y el Worker (validación).
// Colombia es el país por defecto y el único con regla estricta; los demás solo validan el largo.

export type Pais = {
  iso: string;
  nombre: string;
  /** Prefijo internacional sin «+». */
  codigo: string;
  /** Largo del número nacional, sin prefijo ni el 0 troncal: [mínimo, máximo]. */
  largo: [number, number];
  /** Cómo se escribe un número de ejemplo en ese país. */
  ejemplo: string;
  /** Primer dígito obligatorio (solo Colombia: sus celulares empiezan por 3). */
  empieza?: string;
  /** En ese país se marca un 0 antes del número dentro del país; se quita al guardar. */
  cero?: true;
  /** Dígito que WhatsApp pone entre el prefijo y el número en los móviles (Argentina: +54 9 …); se añade al guardar. */
  movil?: string;
};

// ponytail: lista corta a mano, sin librería de teléfonos. Para cualquier otro país hay que añadir una fila.
// Rep. Dominicana usa +1 como EE. UU. Argentina: se guarda +54 9 + área + número (así lo muestra WhatsApp); sin verificar
// con un número real cómo lo abre wa.me ni cómo llega `from` de Meta.
export const PAISES: readonly Pais[] = [
  { iso: 'CO', nombre: 'Colombia', codigo: '57', largo: [10, 10], ejemplo: '300 123 4567', empieza: '3' },
  { iso: 'VE', nombre: 'Venezuela', codigo: '58', largo: [10, 10], ejemplo: '414 123 4567', cero: true },
  { iso: 'EC', nombre: 'Ecuador', codigo: '593', largo: [9, 9], ejemplo: '99 123 4567', cero: true },
  { iso: 'PE', nombre: 'Perú', codigo: '51', largo: [9, 9], ejemplo: '912 345 678' },
  { iso: 'PA', nombre: 'Panamá', codigo: '507', largo: [8, 8], ejemplo: '6123 4567' },
  { iso: 'MX', nombre: 'México', codigo: '52', largo: [10, 10], ejemplo: '55 1234 5678' },
  { iso: 'CL', nombre: 'Chile', codigo: '56', largo: [9, 9], ejemplo: '9 1234 5678' },
  { iso: 'AR', nombre: 'Argentina', codigo: '54', largo: [10, 10], ejemplo: '11 1234 5678', cero: true, movil: '9' },
  { iso: 'BR', nombre: 'Brasil', codigo: '55', largo: [10, 11], ejemplo: '11 91234 5678', cero: true },
  { iso: 'CR', nombre: 'Costa Rica', codigo: '506', largo: [8, 8], ejemplo: '8312 3456' },
  { iso: 'US', nombre: 'EE. UU., Canadá y Rep. Dominicana', codigo: '1', largo: [10, 10], ejemplo: '305 123 4567' },
  { iso: 'ES', nombre: 'España', codigo: '34', largo: [9, 9], ejemplo: '612 345 678' },
];

export const paisDe = (iso: string): Pais | undefined => PAISES.find((p) => p.iso === iso);

/**
 * Normaliza a E.164 un celular escrito como lo escriba la gente, para el país elegido:
 * `300 123 4567`, `(300) 123-4567`, `57 300 123 4567`, `+57 300 123 4567`.
 * Devuelve `null` si no es un celular de ese país (o si trae un prefijo de otro).
 */
export function normalizarTelefono(iso: string, entrada: string): string | null {
  const pais = paisDe(iso);
  if (!pais || !/^\+?[\d\s().-]+$/.test(entrada.trim())) return null;
  const conMas = entrada.trim().startsWith('+');
  let digitos = entrada.replace(/\D/g, '');
  const [min, max] = pais.largo;
  const sobra = pais.cero ? 1 : 0;
  if (conMas) {
    if (!digitos.startsWith(pais.codigo)) return null;
    digitos = digitos.slice(pais.codigo.length);
  } else if (digitos.startsWith(pais.codigo) && digitos.length > max + sobra && digitos.length - pais.codigo.length >= min) {
    digitos = digitos.slice(pais.codigo.length); // escribió el prefijo sin «+»
  }
  if (pais.cero && digitos.startsWith('0')) digitos = digitos.slice(1);
  if (pais.movil && digitos.length === max + 1 && digitos.startsWith(pais.movil)) digitos = digitos.slice(1); // ya traía el 9 de móvil
  if (digitos.length < min || digitos.length > max || (pais.empieza && !digitos.startsWith(pais.empieza))) return null;
  return `+${pais.codigo}${pais.movil ?? ''}${digitos}`;
}

/** Celular de Colombia (`+573XXXXXXXXX`). */
export const normalizarTelefonoCO = (entrada: string): string | null => normalizarTelefono('CO', entrada);

/** Separa un E.164 guardado en su país y su número nacional, o `null` si el prefijo no está en la lista. */
export function partirTelefono(e164: string): { pais: Pais; nacional: string } | null {
  const digitos = e164.replace(/^\+/, '');
  const pais = [...PAISES].sort((a, b) => b.codigo.length - a.codigo.length).find((p) => digitos.startsWith(p.codigo));
  if (!pais) return null;
  const resto = digitos.slice(pais.codigo.length);
  return { pais, nacional: pais.movil && resto.startsWith(pais.movil) ? resto.slice(1) : resto };
}

/** «+57 300 123 4567» para Colombia; «+34 612345678» para el resto. */
export function formatoTelefono(e164: string): string {
  const partido = partirTelefono(e164);
  if (!partido) return e164;
  const { pais, nacional } = partido;
  return pais.iso === 'CO' ? `+57 ${nacional.replace(/^(\d{3})(\d{3})(\d{4})$/, '$1 $2 $3')}` : `+${pais.codigo} ${pais.movil ? `${pais.movil} ` : ''}${nacional}`;
}

/** Mensaje de error del campo de teléfono: qué falta y un ejemplo. */
export function errorTelefono(iso: string): string {
  const pais = paisDe(iso);
  if (!pais || pais.iso === 'CO') return 'Debe ser un celular de Colombia: 10 dígitos que empiezan por 3. Ejemplo: 300 123 4567.';
  return `Escribe el celular como se marca en ${pais.nombre}, sin el +${pais.codigo}. Ejemplo: ${pais.ejemplo}.`;
}
