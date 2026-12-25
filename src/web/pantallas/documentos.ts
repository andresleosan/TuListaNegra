import { VERSIONES_ALTA } from '../../shared/legal';

type Edicion = { titulo: string; nota: string; secciones: readonly [string, string][] };
export type RutaLegal = '/terminos' | '/privacidad';

// Conservar las ediciones anteriores para los enlaces que aparecen en Ajustes.
// Estos textos describen el funcionamiento del piloto. LEG-01 sigue esperando la aprobación jurídica.
const ediciones: Record<RutaLegal, Record<string, Edicion>> = {
  '/terminos': {
    'piloto-2026-12-25.1': {
      titulo: 'Términos del piloto',
      nota: 'Estas condiciones describen la prueba por invitación. Los términos definitivos aún están en revisión.',
      secciones: [
        ['Acceso a la prueba', 'Puedes registrar una tienda por cuenta verificada. Cada tienda necesita un número de WhatsApp distinto. La prueba dura 72 horas desde el alta, admite hasta 15 clientes y no genera cobros automáticos. Al vencer, puedes seguir consultando tu libreta.'],
        ['Tu libreta', 'Revisa a quién le fías, los importes y los abonos antes de confirmar. Un movimiento confirmado se corrige con un ajuste. La marca de no fiar es privada de tu tienda.'],
        ['Datos de clientes', 'Explica a cada cliente qué anotas y para qué. Conserva el respaldo de sus permisos. Usa WhatsApp solo si eligió ese canal y deja de escribirle si te lo pide. No compartas saldos con terceros.'],
        ['Uso de la cuenta', 'Protege tu acceso y cierra la sesión si compartes el equipo. La tienda puede registrar movimientos a mano. Revisa las propuestas del asistente antes de guardarlas.'],
      ],
    },
  },
  '/privacidad': {
    'piloto-2026-12-25.1': {
      titulo: 'Aviso de privacidad del piloto',
      nota: 'Este aviso explica cómo funciona la prueba. La política de tratamiento de datos definitiva aún está en revisión.',
      secciones: [
        ['Tu cuenta y tu tienda', 'ALS DevStudio opera TuListaNegra y usa Google Firebase para iniciar sesión y verificar el correo. Recibimos el identificador, el correo y su estado de verificación antes de que registres la tienda. Al crearla guardamos su nombre, WhatsApp, fecha de aceptación de los términos y versiones mostradas.'],
        ['La libreta', 'La tienda registra nombres o apodos, saldos, movimientos y, si corresponde, documentos, teléfonos y permisos. Cloudflare aloja la aplicación, la base y los archivos. El personal autorizado puede revisar información de las tiendas y comprobantes.'],
        ['En este dispositivo', 'El navegador puede conservar la sesión y una copia de la tienda y los saldos para consultar sin conexión. Usa «Salir» para cerrar la sesión y retirar la copia local.'],
        ['Conservación de datos', 'En el piloto los datos de la libreta se conservan en el servidor sin un plazo de borrado automático. Archivar una ficha la oculta y conserva su historial. Si hay un error en un movimiento, la tienda puede registrar un ajuste.'],
        ['Fotos y asistente', 'DeepSeek puede procesar fuera de Colombia el texto enviado al asistente y las imágenes completas de cuadernos y comprobantes de pases. Al subir un comprobante, la lectura puede empezar automáticamente. Recorta cualquier dato innecesario. La foto puede quedar guardada aunque falle la lectura.'],
        ['WhatsApp', 'Al abrir un enlace de cobro, WhatsApp puede recibir el número y el mensaje con el nombre, el saldo y los datos de pago antes de que lo envíes. El permiso para ese contacto lo da cada cliente por separado.'],
        ['Si compraste fiado', 'Puedes pedir a la tienda que revise tus datos o corrija un saldo sin tener una cuenta. Para dejar de recibir cobros por WhatsApp, díselo a la tienda o responde «SALIR». Durante el piloto, la tienda debe atender esa petición manualmente.'],
      ],
    },
  },
};

export function documento(ruta: RutaLegal, solicitada: string | null) {
  const version = solicitada ?? (ruta === '/terminos' ? VERSIONES_ALTA.version_terminos : VERSIONES_ALTA.version_privacidad);
  // Nunca sustituir una referencia histórica desconocida por el texto actual.
  if (!Object.hasOwn(ediciones[ruta], version)) return null;
  return { ...ediciones[ruta][version]!, version };
}
