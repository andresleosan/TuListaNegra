// Cliente de la API del Worker. Cada petición lleva el ID token del proveedor de sesión.
import type { EstadoNegocio, Permisos } from '../shared/acceso';
import type { Tono } from '../shared/cobro';
import type { MotivoBloqueo } from '../shared/contacto';
import { cargarProveedor } from './sesion';

/** Respuesta de error de la API: `error` es el código del servidor (`sin_negocio`, `telefono_en_uso`…). */
export class ErrorApi extends Error {
  constructor(
    readonly status: number,
    readonly error: string,
    /** Lo envía el guardián al bloquear (`acceso_denegado`). */
    readonly estado?: EstadoNegocio,
    /** Campos rechazados (`datos_invalidos`). */
    readonly campos?: string[],
    /** El cuerpo completo del error, por si trae más datos (`saldo`, `tope`, `motivo`, `mensaje`…). */
    readonly datos: Record<string, unknown> = {},
  ) {
    super(`${status} ${error}`);
  }
}

/** `GET /api/negocio` y la respuesta del alta. */
export type Negocio = {
  id: string;
  /** Puede faltar en una copia local anterior. La fecha no acredita versiones que nunca se registraron. */
  aceptacion?: { fecha: number; version_terminos: string | null; version_privacidad: string | null };
  name: string;
  estado: Exclude<EstadoNegocio, 'SUSPENDED_BY_ADMIN'>;
  permisos: Permisos;
  plan: string;
  gratis: boolean;
  /** Milisegundos UTC; `null` en una cuenta gratis. */
  vence_en: number | null;
  desbloqueo_hasta: number | null;
  /** Cuotas del plan; `deudores: null` = sin límite. */
  limites: { deudores: number | null; ocr: number; ia: number; cobros: number };
  /** Lo gastado en el ciclo actual. */
  usados: { ocr: number; ia: number; cobros: number };
  /** Ajustes de la tienda (AJU-01). */
  default_alert_days: number;
  payment_methods_info: string | null;
  tono_cobro: Tono;
  whatsapp_phone: string | null;
  /** Cuándo se verificó el teléfono de la tienda (WAP-02); `null` = sin verificar: sus mensajes no son órdenes. */
  whatsapp_verificado_en: number | null;
  /** Conexión de WhatsApp para verificar la tienda. Los cobros del bot solo se ensayan en el simulador. */
  bot_whatsapp_activo: boolean;
  bot_whatsapp_telefono?: string | null;
  bot_whatsapp_simulado: boolean;
};

/** Por qué quedó fuera un deudor del cobro masivo (WAP-07): las reglas de contacto de B6 y los motivos propios del bot. */
export type MotivoFuera = MotivoBloqueo | 'SIN_SALDO' | 'SIN_TELEFONO' | 'SIN_CUOTA' | 'RECHAZADO' | 'NO_ENCONTRADO';

/** Respuesta de `POST /api/cobros-bot/lote`: cuántos salieron, cuántos sin confirmar (pudo llegar) y los de fuera por motivo. */
export type ResumenLote = { simulado: boolean; enviados: number; sin_confirmar: number; fuera: Partial<Record<MotivoFuera, number>> };

/** Un negocio suspendido solo recibe el aviso y cómo contactar. */
export type NegocioSuspendido = { estado: 'SUSPENDED_BY_ADMIN'; permisos: Permisos; contacto: string | null };

async function pedir(ruta: string, metodo: string, cuerpo?: unknown): Promise<Response> {
  const proveedor = await cargarProveedor();
  if (!proveedor?.usuario()) throw new ErrorApi(401, 'sin_sesion');
  const formulario = cuerpo instanceof FormData; // subida de archivos: el navegador pone el Content-Type con su separador
  try {
    return await fetch(`/api${ruta}`, {
      method: metodo,
      headers: { Authorization: `Bearer ${await proveedor.token()}`, ...(cuerpo === undefined || formulario ? {} : { 'Content-Type': 'application/json' }) },
      body: cuerpo === undefined ? undefined : formulario ? cuerpo : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi(0, 'sin_conexion');
  }
}

async function fallo(respuesta: Response): Promise<never> {
  const datos = ((await respuesta.json().catch(() => null)) ?? {}) as { error?: string; estado?: EstadoNegocio; campos?: string[] };
  throw new ErrorApi(respuesta.status, datos.error ?? 'error_desconocido', datos.estado, datos.campos, datos);
}

/**
 * Pide `/api<ruta>` con la sesión actual. Devuelve el JSON o lanza `ErrorApi` (status 0 = sin conexión).
 * `cuerpo` puede ser un objeto (se envía como JSON) o un `FormData` (subida de archivos).
 */
export async function api<T>(ruta: string, { metodo = 'GET', cuerpo }: { metodo?: string; cuerpo?: unknown } = {}): Promise<T> {
  const respuesta = await pedir(ruta, metodo, cuerpo);
  return respuesta.ok ? ((await respuesta.json()) as T) : fallo(respuesta);
}

/** Un archivo privado (p. ej. una captura de pago): se pide con la sesión y se muestra con `URL.createObjectURL`. */
export async function apiArchivo(ruta: string): Promise<Blob> {
  const respuesta = await pedir(ruta, 'GET');
  return respuesta.ok ? respuesta.blob() : fallo(respuesta);
}

/** `GET /api/abonos`: un abono que llegó por WhatsApp con su comprobante y espera que el tendero lo revise (WAP-06). */
export type AbonoPendiente = {
  id: string;
  debtor_id: string;
  /** Monto sugerido: sin lectura de la imagen, el saldo del deudor cuando envió el comprobante. */
  amount_cop: number;
  created_at: number;
  /** La foto del comprobante: se pide con `apiArchivo(`/archivos/${clave}`)`. */
  evidence_r2_key: string | null;
  full_name: string;
  unique_code: string;
  /** Saldo de hoy: el monto aprobado no puede pasar de aquí. */
  current_balance_cop: number;
};

/** Qué pasó con el mensaje al deudor al revisar (tirilla al aprobar, aviso neutro al rechazar). */
export type EnvioDeudor = 'enviado' | 'sin_telefono' | 'sin_permiso' | 'baja' | 'ventana_cerrada' | 'bot_apagado' | 'fallo' | 'sin_confirmar';

/** Respuesta de `POST /api/abonos/:id/aprobar` y `…/rechazar`. Errores: 404 `no_encontrado`, 409 `ya_revisado` o `supera_saldo` (con `saldo`). */
export type AbonoRevisado = {
  movimiento: { id: string; status: 'CONFIRMADO' | 'RECHAZADO'; amount_cop: number; balance_after_cop: number | null };
  deudor: { current_balance_cop: number; oldest_unpaid_date: number | null; promised_payment_date: number | null };
  envio: EnvioDeudor;
};

/** Estado de un mensaje en `whatsapp_messages`: resultado del envío y, después, lo que avisa Meta. */
export type EstadoWa = 'accepted' | 'rejected' | 'unknown' | 'sent' | 'delivered' | 'read' | 'failed';

/** `GET /api/superadmin/puente` (WAP-08). Sin secretos (solo si están puestos), sin teléfonos ni textos. */
export type EstadoPuente = {
  salud: 'sin_configurar' | 'atencion' | 'sin_eventos' | 'ok';
  /** `envio_real`: WHATSAPP_SEND_READY encendido. Secreto y token: puestos y válidos para el gateway actual. */
  configuracion: { envio_real: boolean; simulador: boolean; saludo_privado?: boolean; secreto_app: boolean; token_verificacion: boolean };
  /** Comprobación local de Cloudflare, sin incluir valores. */
  meta: {
    alta_disponible: boolean;
    secreto_app: boolean;
    token_verificacion: boolean;
    token_acceso: boolean;
    id_numero: boolean;
    telefono_publico: boolean;
  };
  /** Último evento que el webhook aceptó con firma válida: un mensaje entrante o un estado de un envío nuestro. */
  ultimo_evento: { en: number; tipo: 'mensaje' | 'estado' } | null;
  ultimo_saliente: { en: number; estado: EstadoWa } | null;
  ultimas_24h: { entrantes: number; sin_enrutar: number; en_eleccion: number; salientes: Record<EstadoWa, number> };
};

/**
 * `POST /api/superadmin/puente/prueba`. Errores: 409 `bot_apagado`, `sin_telefono_verificado` o `puente_sin_configurar`;
 * 429 `espera_prueba` (con `reintentar_en`).
 */
export type PruebaPuente = { resultado: 'enviada' | 'rechazada' | 'sin_confirmar'; simulado: boolean; en: number; codigo?: string };
