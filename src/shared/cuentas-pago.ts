export type CuentaPago = { banco: string; tipo: string; numero: string; titular: string };

const campos = ['banco', 'tipo', 'numero', 'titular'] as const;

export const numeroDeRecaudoValido = (valor: string) => /^\d+(?:[ -]\d+)*$/.test(valor.trim());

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
  const cuentas = datos.map(({ banco, tipo, numero, titular }) => ({
    banco: banco.trim(), tipo: tipo.trim(), numero: numero.trim(), titular: titular.trim(),
  }));
  return cuentas.every(({ numero }) => numeroDeRecaudoValido(numero)) ? cuentas : [];
}
