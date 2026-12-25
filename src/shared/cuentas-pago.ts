export type CuentaPago = { banco: string; tipo: string; numero: string; titular: string };

const campos = ['banco', 'tipo', 'numero', 'titular'] as const;

export const esNequi = (banco: string) => banco.trim().toLowerCase() === 'nequi';

export function numeroDeRecaudoValido(valor: string, banco = ''): boolean {
  if (esNequi(banco)) return /^(?:\+57[ -]?)?3(?:[ -]?\d){9}$/.test(valor.trim());
  return /^\d+(?:[ -]\d+)*$/.test(valor.trim());
}

function esCuenta(dato: unknown): dato is CuentaPago {
  if (!dato || typeof dato !== 'object' || Array.isArray(dato) || Object.keys(dato).length !== campos.length) return false;
  const registro = dato as Record<string, unknown>;
  return campos.every((campo) => {
    const texto = registro[campo];
    return Object.hasOwn(registro, campo) && typeof texto === 'string' && texto.trim() !== '';
  });
}

/** Todos los campos se muestran al tendero. Un destino incompleto o con campos ajenos desactiva la lista completa. */
export function cuentasDePago(json: string | undefined): CuentaPago[] {
  if (!json) return [];
  let datos: unknown;
  try {
    datos = JSON.parse(json);
  } catch {
    return [];
  }
  if (!Array.isArray(datos) || !datos.every(esCuenta)) return [];
  if (!datos.every(({ banco, numero }) => numeroDeRecaudoValido(numero, banco))) return [];
  return datos.map(({ banco, tipo, numero, titular }) => ({
    banco: banco.trim(),
    tipo: tipo.trim(),
    numero: esNequi(banco) ? numero.trim().replace(/^\+57/, '').replace(/[ -]/g, '') : numero.trim(),
    titular: titular.trim(),
  }));
}
