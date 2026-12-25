import { useRef, useState } from 'react';
import { cuentasDePago, numeroDeRecaudoValido, type CuentaPago } from '../../../shared/cuentas-pago';
import { Boton } from '../../ui/Boton';
import { Campo } from '../../ui/Campo';
import { Tarjeta } from '../../ui/Tarjeta';

export type Recaudo = 'sin_configurar' | 'revisar' | 'configurado';

export function CuentaDeRecaudo({ estado }: { estado: Recaudo }) {
  const [abierta, abrir] = useState(false);
  if (estado === 'configurado') {
    return <p className="consola__nota">Recaudo configurado. Confirma cada ingreso en tu cuenta antes de aprobar el pase.</p>;
  }
  return (
    <section className="consola__bloque" aria-labelledby="titulo-recaudo">
      <Tarjeta>
        <h2 id="titulo-recaudo">{estado === 'revisar' ? 'Revisa los datos de recaudo' : 'Falta la cuenta de recaudo'}</h2>
        <p>Las tiendas podrán enviar comprobantes cuando haya una cuenta de destino válida.</p>
        <Boton variante="secundaria" aria-expanded={abierta} onClick={() => abrir(!abierta)}>
          {abierta ? 'Cerrar y borrar el borrador' : 'Preparar cuenta de recaudo'}
        </Boton>
        {abierta && <PrepararCuenta />}
      </Tarjeta>
    </section>
  );
}

/** Solo en memoria. No se envía a la API ni se persiste en el navegador. */
function PrepararCuenta() {
  const [datos, cambiar] = useState<CuentaPago>({ banco: '', tipo: '', numero: '', titular: '' });
  const [aviso, avisar] = useState('');
  const salida = useRef<HTMLTextAreaElement>(null);
  const cuentas = cuentasDePago(JSON.stringify([datos]));
  const valor = cuentas.length ? JSON.stringify(cuentas) : '';
  const campo = (nombre: keyof CuentaPago) => ({
    autoComplete: 'off', value: datos[nombre],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      cambiar({ ...datos, [nombre]: e.target.value });
      avisar('');
    },
  });
  async function copiar() {
    try {
      await navigator.clipboard.writeText(valor);
      avisar('Copiado. Falta guardarlo en Cloudflare.');
    } catch {
      salida.current?.select();
      avisar('Copia el texto seleccionado y pégalo en Cloudflare.');
    }
  }
  return (
    <>
      <p>Usa solo los datos que deben ver los tenderos al pagar un pase. Nunca escribas claves, códigos ni datos de tarjeta.</p>
      <div className="consola__columnas">
        <Campo etiqueta="Banco o billetera" {...campo('banco')} />
        <Campo etiqueta="Tipo de cuenta" ayuda="Por ejemplo, ahorros o billetera." {...campo('tipo')} />
        <Campo etiqueta="Número de recaudo" inputMode="numeric" {...campo('numero')}
          error={datos.numero && !numeroDeRecaudoValido(datos.numero) ? 'Usa solo cifras. Puedes separar grupos con un espacio o un guion.' : null} />
        <Campo etiqueta="Titular" ayuda="Como aparece al confirmar la transferencia." {...campo('titular')} />
      </div>
      <p className="consola__nota">El borrador queda solo en esta pantalla. Comprueba el número y el nombre del titular antes de publicarlos.</p>
      {valor && (
        <>
          <label htmlFor="datos-recaudo">Configuración para Cloudflare</label>
          <textarea id="datos-recaudo" className="consola__json" ref={salida} readOnly rows={4} value={valor} onFocus={(e) => e.target.select()} />
          <Boton onClick={copiar}>Copiar configuración</Boton>
          {aviso && <p role="status">{aviso}</p>}
          <p>En Cloudflare abre el Worker <code>tulistanegra</code>. En Ajustes, entra a Variables y secretos y guarda el texto como secreto <code>PAYMENT_ACCOUNTS_JSON</code>. Vuelve a cargar esta página para comprobar el estado.</p>
          <p className="consola__nota">El texto contiene una sola cuenta. Si ya tenías otras, revisa la lista antes de reemplazarla.</p>
        </>
      )}
    </>
  );
}
