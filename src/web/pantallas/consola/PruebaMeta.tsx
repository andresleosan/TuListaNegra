import { useRef, useState } from 'react';
import { Boton } from '../../ui/Boton';
import { Campo } from '../../ui/Campo';
import { Tarjeta } from '../../ui/Tarjeta';

export function PruebaMeta() {
  return (
    <section className="consola__bloque consola__bloque--cuentas" aria-labelledby="pue-inicio">
      <Tarjeta>
        <h2 id="pue-inicio">Prueba con el número de Meta</h2>
        <ol className="consola__pasos">
          <li>En Meta abre o crea la app TuListaNegra con WhatsApp. Entra en <strong>Configuración de la API</strong>.</li>
          <li>Genera el token de acceso temporal en Meta. En <strong>De</strong> elige el número de prueba de Meta. En <strong>Para</strong> agrega tu propio WhatsApp y verifica el código en Meta.</li>
          <li>Usa la plantilla de ejemplo de Meta. Pulsa <strong>Enviar mensaje</strong> y revisa tu teléfono.</li>
        </ol>
        <a className="boton boton--primaria" href="https://developers.facebook.com/apps/" target="_blank" rel="noreferrer">Abrir Meta</a>
        <p className="consola__nota">Esta prueba sale desde Meta. No requiere conectar el bot ni guardar el token de acceso en TuListaNegra.</p>
      </Tarjeta>
    </section>
  );
}

type AvisoCopia = 'inicio' | 'url' | 'token' | 'url_manual' | 'token_manual';

// El token se genera solo a petición del dueño. Al salir de la vista o actualizar se descarta el borrador.
export function PrepararWebhook({ simulador, permitirToken }: { simulador: boolean; permitirToken: boolean }) {
  const url = location.origin + '/api/whatsapp/webhook';
  const texto = useRef<HTMLElement>(null);
  const [token, cambiar] = useState('');
  const [aviso, avisar] = useState<AvisoCopia>('inicio');
  const [visible, mostrar] = useState(false);
  const [copiando, ocupar] = useState(false);

  function crear() {
    const bytes = crypto.getRandomValues(new Uint8Array(32));
    cambiar(Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join(''));
    avisar('inicio');
  }

  async function copiar(dato: 'url' | 'token') {
    ocupar(true);
    mostrar(false);
    avisar('inicio');
    try {
      await navigator.clipboard.writeText(dato === 'url' ? url : token);
      avisar(dato);
    } catch {
      if (dato === 'url' && texto.current) window.getSelection()?.selectAllChildren(texto.current);
      avisar(dato === 'url' ? 'url_manual' : 'token_manual');
    } finally {
      ocupar(false);
    }
  }

  return (
    <>
      <p>URL de devolución de llamada</p>
      <code ref={texto}>{url}</code>
      {!simulador && <Boton variante="secundaria" disabled={copiando} onClick={() => copiar('url')}>Copiar URL</Boton>}
      {aviso === 'url' && <p role="status">URL copiada.</p>}
      {aviso === 'url_manual' && <p role="status">Copia la URL manualmente.</p>}
      {permitirToken && (
        <>
          <p>Guarda un token privado como secreto <code>WHATSAPP_VERIFY_TOKEN</code> en el Worker <code>tulistanegra</code> de Cloudflare. Usa un valor distinto al token de acceso.</p>
          {!token ? (
            <Boton variante="secundaria" disabled={copiando} onClick={crear}>Crear token de verificación</Boton>
          ) : (
            <>
              <Campo etiqueta="Token de verificación local" type={visible ? 'text' : 'password'} autoComplete="off"
                readOnly value={token} onFocus={(e) => e.target.select()}
                ayuda="Guárdalo en tu gestor de contraseñas antes de actualizar o salir. Solo se genera en este navegador." />
              <div className="consola__acciones-meta">
                <Boton disabled={copiando} onClick={() => copiar('token')}>Copiar token</Boton>
                {aviso === 'token_manual' && (
                  <Boton variante="secundaria" onClick={() => mostrar(!visible)}>{visible ? 'Ocultar' : 'Mostrar para copiar'}</Boton>
                )}
                <Boton variante="secundaria" disabled={copiando} onClick={() => { cambiar(''); mostrar(false); avisar('inicio'); }}>Borrar de pantalla</Boton>
              </div>
              {aviso === 'token' && <p role="status">Token copiado.</p>}
              {aviso === 'token_manual' && <p role="status">El navegador bloqueó la copia. Muestra el token en privado y cópialo a mano.</p>}
            </>
          )}
        </>
      )}
    </>
  );
}
