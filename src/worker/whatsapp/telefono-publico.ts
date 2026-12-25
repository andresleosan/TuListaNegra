/** Destino de los códigos del tendero. Se publica solo el teléfono en E.164, nunca el id interno de Meta. */
export const telefonoPublico = (valor: string | undefined): string | null =>
  valor && /^\+[1-9]\d{7,14}$/.test(valor) ? valor : null;
