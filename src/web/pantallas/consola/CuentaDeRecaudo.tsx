import { useRef, useState } from 'react';
import { cuentasDePago, esNequi, numeroDeRecaudoValido, type CuentaPago } from '../../../shared/cuentas-pago';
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
        <p>Configura tu Nequi personal u otra cuenta para que las tiendas puedan pagar el pase y enviar el comprobante.</p>
        <Boton variante="secundaria" aria-expanded={abierta} onClick={() => abrir(!abierta)}>
          {abierta ? 'Cerrar y borrar el borrador' : 'Preparar cuenta de recaudo'}
        </Boton>
        {abierta && <PrepararCuenta />}
      </Tarjeta>
    </section>
  );
}

const nequiPersonal: CuentaPago = { banco: 'Nequi', tipo: 'Billetera', numero: '', titular: '' };
const otraCuenta: CuentaPago = { banco: '', tipo: '', numero: '', titular: '' };

/** Solo en memoria. No se envía a la API ni se persiste en el navegador. */
function PrepararCuenta() {
  const [personal, elegirPersonal] = useState(true);
  const [datos, cambiar] = useState(nequiPersonal);
  const [aviso, avisar] = useState('');
  const salida = useRef<HTMLTextAreaElement>(null);
  const revision = useRef(0);
  const cuentas = cuentasDePago(JSON.stringify([datos]));
  const valor = cuentas.length ? JSON.stringify(cuentas) : '';
  const nequi = esNequi(datos.banco);
  const errorNumero = nequi
    ? 'Usa los 10 dígitos del celular que empieza por 3. Puedes incluir +57 al inicio.'
    : 'Usa solo cifras. Puedes separar grupos con un espacio o un guion.';
  function cambiarCuenta() {
    revision.current++;
    elegirPersonal(!personal);
    cambiar(personal ? otraCuenta : nequiPersonal);
    avisar('');
  }
  const campo = (nombre: keyof CuentaPago) => ({
    autoComplete: 'off', value: datos[nombre],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => {
      revision.current++;
      cambiar({ ...datos, [nombre]: e.target.value });
      avisar('');
    },
  });
  async function copiar() {
    const intento = ++revision.current;
    try {
      await navigator.clipboard.writeText(valor);
      if (intento === revision.current) avisar('Copiado. Falta guardarlo en Cloudflare.');
    } catch {
      if (intento !== revision.current) return;
      salida.current?.select();
      avisar('Copia el texto seleccionado y pégalo en Cloudflare.');
    }
  }
  return (
    <>
      <Boton variante="secundaria" onClick={cambiarCuenta}>
        {personal ? 'Usar otra cuenta' : 'Usar Nequi personal'}
      </Boton>
      {personal
        ? <p>Las tiendas verán tu celular de Nequi y el nombre del titular al pagar el pase. Nunca te pediremos el PIN ni códigos de verificación.</p>
        : <p>Usa solo los datos que deben ver los tenderos al pagar un pase. Nunca escribas claves, códigos ni datos de tarjeta.</p>}
      <div className="consola__columnas">
        {!personal && (
          <>
            <Campo etiqueta="Banco o billetera" {...campo('banco')} />
            <Campo etiqueta="Tipo de cuenta" ayuda="Por ejemplo, ahorros o billetera." {...campo('tipo')} />
          </>
        )}
        <Campo etiqueta={nequi ? 'Celular de Nequi' : 'Número de recaudo'} inputMode={nequi ? 'tel' : 'numeric'} {...campo('numero')}
          ayuda={nequi ? '10 dígitos. Puedes incluir el prefijo +57.' : undefined}
          error={datos.numero && !numeroDeRecaudoValido(datos.numero, datos.banco) ? errorNumero : null} />
        <Campo etiqueta={personal ? 'Nombre del titular' : 'Titular'} ayuda="Como aparece al confirmar la transferencia." {...campo('titular')} />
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
