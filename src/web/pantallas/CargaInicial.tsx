import { lazy } from 'react';
import { Aviso } from '../ui/Aviso';
import { Boton } from '../ui/Boton';
import { Hoja } from './Hoja';

// Una pestaña abierta durante un despliegue puede pedir un archivo que ya no existe.
// Recargar a petición del usuario trae el HTML vigente sin crear un bucle si no hay red.
export function FalloDeCarga({ titulo, alSalir }: { titulo: string; alSalir?: () => void }) {
  return (
    <Hoja alSalir={alSalir}>
      <Aviso tono="error" titulo={titulo}>
        <p>Revisa tu conexión y recarga la página para abrir la versión más reciente.</p>
      </Aviso>
      <Boton onClick={() => location.reload()}>Recargar página</Boton>
    </Hoja>
  );
}

function FalloDeConsola({ alSalir }: { alSalir: () => void }) {
  return <FalloDeCarga titulo="No pudimos cargar la consola" alSalir={alSalir} />;
}

// La consola sigue separada del resto de la app. Solo se descarga al entrar a /superadmin.
export const Consola = lazy(() => import('./consola/Consola').catch(() => ({ default: FalloDeConsola })));
