import { type ComponentProps, useId } from 'react';
import { PAISES, paisDe } from '../../shared/telefono';
import { Campo } from './Campo';
import './Campo.css';
import './CampoTelefono.css';

type Props = Omit<ComponentProps<typeof Campo>, 'ayuda' | 'type'> & {
  /** Código del país elegido (`CO`, `ES`…). El prefijo sale de él: la persona escribe solo su número. */
  pais: string;
  alCambiarPais: (iso: string) => void;
  /** Frase que explica qué número se pide; el prefijo y el ejemplo del país se añaden solos. */
  ayuda: string;
};

/** País con su prefijo + número. Se guarda en E.164; el servidor vuelve a validar. */
export function CampoTelefono({ pais, alCambiarPais, ayuda, id, ...resto }: Props) {
  const propio = useId();
  const campo = id ?? propio;
  const elegido = paisDe(pais) ?? PAISES[0]!;
  return (
    <div className="campo-telefono">
      <div className="campo">
        <label htmlFor={`${campo}-pais`}>País</label>
        <select id={`${campo}-pais`} value={elegido.iso} onChange={(e) => alCambiarPais(e.target.value)} autoComplete="country">
          {PAISES.map((p) => (
            <option key={p.iso} value={p.iso}>
              {p.nombre} (+{p.codigo})
            </option>
          ))}
        </select>
      </div>
      <Campo
        {...resto}
        id={campo}
        type="tel"
        inputMode="tel"
        autoComplete="tel-national"
        ayuda={`${ayuda} Escribe solo el número, sin el +${elegido.codigo}. Ejemplo: ${elegido.ejemplo}.`}
      />
    </div>
  );
}
