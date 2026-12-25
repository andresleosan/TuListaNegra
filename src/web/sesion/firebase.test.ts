import { FirebaseError } from 'firebase/app';
import { beforeEach, expect, it, vi } from 'vitest';
import { crearFirebase } from './firebase';
import { ErrorDeIngreso } from './index';

// AUT-02: se prueba el adaptador real sin conectar con Firebase ni enviar correos.
vi.mock('firebase/app', async (original) => ({
  ...(await original<typeof import('firebase/app')>()),
  initializeApp: vi.fn(),
}));
const sdk = vi.hoisted(() => ({
  getAuth: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  sendEmailVerification: vi.fn(),
  signInWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  GoogleAuthProvider: class {},
  signOut: vi.fn(),
}));
vi.mock('firebase/auth', () => sdk);

beforeEach(() => {
  vi.resetAllMocks();
});

async function preparar() {
  const usuario = {
    uid: 'piloto',
    email: 'piloto@ejemplo.test',
    emailVerified: false,
    reload: vi.fn(),
    getIdToken: vi.fn((renovar?: boolean) => Promise.resolve(renovar ? 'nuevo' : 'guardado')),
  };
  const auth = {
    languageCode: '',
    currentUser: usuario as typeof usuario | null,
    authStateReady: vi.fn(),
  };
  sdk.getAuth.mockReturnValue(auth);
  return { usuario, auth, sesion: await crearFirebase({}) };
}

it('al confirmar el correo, renueva el token una vez y después reutiliza la sesión', async () => {
  const { sesion, usuario } = await preparar();
  usuario.reload.mockImplementationOnce(async () => {
    usuario.emailVerified = true;
  });
  expect(await sesion.token()).toBe('nuevo');
  expect(await sesion.token()).toBe('guardado');
  expect(usuario.reload).toHaveBeenCalledTimes(1);
  expect(usuario.getIdToken.mock.calls).toEqual([[true], []]);
});

it('consulta el estado del correo sin forzar un token nuevo mientras siga sin verificar', async () => {
  const { sesion, usuario } = await preparar();
  expect(await sesion.token()).toBe('guardado');
  expect(usuario.reload).toHaveBeenCalledTimes(1);
  expect(usuario.getIdToken).toHaveBeenCalledExactlyOnceWith();
});

it('al registrarse envía el enlace en español al usuario recién creado', async () => {
  const { sesion, auth, usuario } = await preparar();
  auth.currentUser = null;
  sdk.createUserWithEmailAndPassword.mockResolvedValue({ user: usuario });
  await sesion.registrarConCorreo(usuario.email, 'ejemplo');
  expect(auth.languageCode).toBe('es');
  expect(sdk.createUserWithEmailAndPassword).toHaveBeenCalledExactlyOnceWith(auth, usuario.email, 'ejemplo');
  expect(sdk.sendEmailVerification).toHaveBeenCalledExactlyOnceWith(usuario);
});

it('si el correo ya existe, explica cómo entrar y no solicita otro enlace', async () => {
  const { sesion, usuario } = await preparar();
  sdk.createUserWithEmailAndPassword.mockRejectedValue(new FirebaseError('auth/email-already-in-use', 'Email in use'));
  await expect(sesion.registrarConCorreo(usuario.email, 'ejemplo')).rejects.toThrow('Ya hay una cuenta con ese correo');
  expect(sdk.sendEmailVerification).not.toHaveBeenCalled();
});

it.each([
  ['auth/invalid-credential', 'El correo o la contraseña no coinciden'],
  ['auth/network-request-failed', 'No hay conexión'],
  ['auth/desconocido', 'No pudimos entrar'],
])('explica en español el error %s de ingreso', async (codigo, mensaje) => {
  const { sesion, usuario } = await preparar();
  sdk.signInWithEmailAndPassword.mockRejectedValue(new FirebaseError(codigo, 'Internal error'));
  await expect(sesion.entrarConCorreo(usuario.email, 'ejemplo')).rejects.toThrow(mensaje);
});

it('Google distingue cancelar el ingreso de tener la ventana bloqueada', async () => {
  const { sesion } = await preparar();
  sdk.signInWithPopup
    .mockRejectedValueOnce(new FirebaseError('auth/popup-closed-by-user', 'Closed'))
    .mockRejectedValueOnce(new FirebaseError('auth/popup-blocked', 'Blocked'));
  await expect(sesion.entrarConGoogle()).resolves.toBeUndefined();
  await expect(sesion.entrarConGoogle()).rejects.toThrow('El navegador bloqueó la ventana de Google');
});

it('al salir deja de exponer el usuario y de obtener tokens', async () => {
  const { sesion, auth, usuario } = await preparar();
  expect(sesion.usuario()).toEqual({ uid: usuario.uid, email: usuario.email });
  sdk.signOut.mockImplementation(async () => {
    auth.currentUser = null;
  });
  await sesion.salir();
  expect(sdk.signOut).toHaveBeenCalledExactlyOnceWith(auth);
  expect(sesion.usuario()).toBeNull();
  await expect(sesion.token()).rejects.toThrow(ErrorDeIngreso);
  expect(usuario.getIdToken).not.toHaveBeenCalled();
});
