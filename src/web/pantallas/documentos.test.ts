import { expect, test } from 'vitest';
import { VERSIONES_ALTA } from '../../shared/legal';
import { documento } from './documentos';

for (const [ruta, vigente] of [
  ['/terminos', VERSIONES_ALTA.version_terminos],
  ['/privacidad', VERSIONES_ALTA.version_privacidad],
] as const) {
  test(`${ruta} publica la edición vigente y distingue enlaces desconocidos`, () => {
    expect(documento(ruta, null)?.version).toBe(vigente);
    expect(documento(ruta, vigente)).toEqual(documento(ruta, null));
    for (const clave of ['', 'inexistente', '__proto__', 'constructor']) {
      expect(documento(ruta, clave)).toBeNull();
    }
  });

  // Cada texto publicado queda fijado. Para cambiarlo agrega otra edición y conserva esta prueba.
  test(`${ruta} conserva la edición piloto-2026-12-25.1`, () => {
    const piloto = documento(ruta, 'piloto-2026-12-25.1');
    expect(piloto).not.toBeNull();
    expect(piloto).toMatchSnapshot();
  });
}
