import { Enlace } from '../ruta';
import { Aviso } from '../ui/Aviso';
import { Hoja } from './Hoja';
import { documento, type RutaLegal } from './documentos';

export function Legal({ ruta }: { ruta: RutaLegal }) {
  const texto = documento(ruta, new URLSearchParams(location.search).get('v'));
  if (!texto) {
    return (
      <Hoja>
        <h1>Versión no disponible</h1>
        <p>No encontramos esa edición. El texto actual puede ser diferente.</p>
        <a href={ruta}>Consultar la versión actual</a>
      </Hoja>
    );
  }
  return (
    <Hoja>
      <h1>{texto.titulo}</h1>
      <Aviso titulo={`Versión ${texto.version}`}>
        <p>{texto.nota}</p>
      </Aviso>
      {texto.secciones.map(([titulo, detalle]) => (
        <section key={titulo}>
          <h2>{titulo}</h2>
          <p>{detalle}</p>
        </section>
      ))}
      <p>
        <Enlace a="/">Ir al inicio</Enlace>
      </p>
    </Hoja>
  );
}
