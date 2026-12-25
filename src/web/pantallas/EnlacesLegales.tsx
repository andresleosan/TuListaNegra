import './EnlacesLegales.css';

type Versiones = { version_terminos: string | null; version_privacidad: string | null };

/** Los enlaces de alta y del recibo apuntan al texto exacto, incluso después de un cambio de versión. */
export function EnlacesLegales({ versiones }: { versiones?: Versiones }) {
  const enlace = (ruta: string, nombre: string, version?: string | null) => (
    <a href={version ? `${ruta}?v=${encodeURIComponent(version)}` : ruta} target="_blank" rel="noopener">
      <span>{nombre}</span>
      {version && <code>{version}</code>}
    </a>
  );
  return (
    <div className="enlaces-legales">
      {enlace('/terminos', 'Términos', versiones?.version_terminos)}
      {enlace('/privacidad', 'Aviso de privacidad', versiones?.version_privacidad)}
    </div>
  );
}
