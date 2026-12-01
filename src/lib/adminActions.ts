import { supabase } from './supabase';

export const MIN_PASSWORD_LENGTH = 6;

function traducirError(msg: string): string {
  const m = msg.toLowerCase();
  if (m.includes('already been registered') || m.includes('already registered') || m.includes('already exists')) {
    return 'Ya existe un usuario con ese correo electrónico';
  }
  if (m.includes('password should be at least') || m.includes('password is too short')) {
    return `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`;
  }
  if (m.includes('weak password') || m.includes('password is known')) {
    return 'La contraseña es demasiado fácil, elegí otra';
  }
  if (m.includes('invalid email') || m.includes('unable to validate email')) {
    return 'El correo electrónico no es válido';
  }
  if (m.includes('no autorizado') || m.includes('jwt')) {
    return 'Tu sesión venció, volvé a iniciar sesión';
  }
  return msg;
}

// supabase-js descarta el cuerpo de las respuestas no-2xx y solo deja
// "Edge Function returned a non-2xx status code": el motivo real va en error.context.
export async function invokeAdminAction<T = any>(action: string, payload: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke('admin-actions', {
    body: { action, payload }
  });

  if (error) {
    let msg = error.message;
    const context = (error as { context?: Response }).context;
    if (context && typeof context.json === 'function') {
      try {
        const body = await context.json();
        if (body?.error) msg = body.error;
      } catch {
        // El cuerpo no era JSON: queda el mensaje genérico
      }
    }
    throw new Error(traducirError(msg));
  }

  if (data?.error) throw new Error(traducirError(data.error));
  return data as T;
}
