import React, { createContext, useContext, useReducer, useCallback, useEffect } from 'react';
import type { Jardin, Usuario, Nino, RegistroDiario, Mensaje, Video, Notificacion } from '../types';
import { supabase } from '../lib/supabase';
import { nid, horaActual } from '../lib/utils';
import { TODAY } from '../data/mock'; // We still use TODAY from mock for consistency in frontend matching
import { usePushNotifications } from '../lib/usePushNotifications';

// ============================================================
// STATE
// ============================================================
interface AppState {
  jardin: Jardin;
  user: Usuario | null;
  kids: Nino[];
  records: RegistroDiario[];
  messages: Mensaje[];
  videos: Video[];
  notificaciones: Notificacion[];
  docenteSalas: { id: string; docente_id: string; sala: string }[];
  docentes: Usuario[];
  toast: { msg: string; type: 'ok' | 'err' } | null;
  loading: boolean;
}

const initialState: AppState = {
  jardin: { id: '', nombre: 'Jardín Maternal', logo_url: null },
  user: null,
  kids: [],
  records: [],
  messages: [],
  videos: [],
  notificaciones: [],
  docenteSalas: [],
  docentes: [],
  toast: null,
  loading: true,
};

// ============================================================
// ACTIONS
// ============================================================
type Action =
  | { type: 'SET_LOADING'; payload: boolean }
  | { type: 'LOGIN'; payload: Usuario }
  | { type: 'LOGOUT' }
  | { type: 'SET_JARDIN'; payload: Partial<Jardin> }
  | { type: 'SET_KIDS'; payload: Nino[] }
  | { type: 'SET_RECORDS'; payload: RegistroDiario[] }
  | { type: 'SET_MESSAGES'; payload: Mensaje[] }
  | { type: 'SET_VIDEOS'; payload: Video[] }
  | { type: 'SET_NOTIFICACIONES'; payload: Notificacion[] }
  | { type: 'SET_DOCENTE_SALAS'; payload: { id: string; docente_id: string; sala: string }[] }
  | { type: 'SET_DOCENTES'; payload: Usuario[] }
  | { type: 'ADD_KID'; payload: Nino }
  | { type: 'REMOVE_KID'; payload: string }
  | { type: 'UPDATE_KID'; payload: Nino }
  | { type: 'SAVE_RECORD'; payload: RegistroDiario }
  | { type: 'ADD_MESSAGE'; payload: Mensaje }
  | { type: 'MARK_MESSAGES_READ'; payload: string[] }
  | { type: 'ADD_VIDEO'; payload: Video }
  | { type: 'DELETE_VIDEO'; payload: string }
  | { type: 'ADD_NOTIFICACION'; payload: Notificacion }
  | { type: 'MARK_NOTIFICACIONES_READ'; payload: string[] }
  | { type: 'SHOW_TOAST'; payload: { msg: string; type: 'ok' | 'err' } }
  | { type: 'HIDE_TOAST' };

function reducer(state: AppState, action: Action): AppState {
  switch (action.type) {
    case 'SET_LOADING':
      return { ...state, loading: action.payload };
    case 'LOGIN':
      return { ...state, user: action.payload };
    case 'LOGOUT':
      return { ...state, user: null };
    case 'SET_JARDIN':
      return { ...state, jardin: { ...state.jardin, ...action.payload } };
    case 'SET_KIDS':
      return { ...state, kids: action.payload };
    case 'SET_RECORDS':
      return { ...state, records: action.payload };
    case 'SET_MESSAGES':
      return { ...state, messages: action.payload };
    case 'ADD_KID':
      return { ...state, kids: [...state.kids, action.payload] };
    case 'REMOVE_KID':
      return { ...state, kids: state.kids.filter(k => k.id !== action.payload) };
    case 'UPDATE_KID':
      return { ...state, kids: state.kids.map(k => k.id === action.payload.id ? action.payload : k) };
    case 'SAVE_RECORD': {
      const existing = state.records.findIndex(
        r => r.nino_id === action.payload.nino_id && r.fecha === action.payload.fecha
      );
      if (existing >= 0) {
        const updated = [...state.records];
        updated[existing] = action.payload;
        return { ...state, records: updated };
      }
      return { ...state, records: [...state.records, action.payload] };
    }
    case 'ADD_MESSAGE': {
      if (state.messages.some(m => m.id === action.payload.id)) return state;
      return { ...state, messages: [...state.messages, action.payload] };
    }
    case 'MARK_MESSAGES_READ':
      return {
        ...state,
        messages: state.messages.map(m =>
          action.payload.includes(m.id) ? { ...m, leido: true } : m
        ),
      };
    case 'SET_VIDEOS':
      return { ...state, videos: action.payload };
    case 'ADD_VIDEO':
      return { ...state, videos: [action.payload, ...state.videos] };
    case 'DELETE_VIDEO':
      return { ...state, videos: state.videos.filter(v => v.id !== action.payload) };
    case 'SET_NOTIFICACIONES':
      return { ...state, notificaciones: action.payload };
    case 'SET_DOCENTE_SALAS':
      return { ...state, docenteSalas: action.payload };
    case 'SET_DOCENTES':
      return { ...state, docentes: action.payload };
    case 'ADD_NOTIFICACION': {
      if (state.notificaciones.some(n => n.id === action.payload.id)) return state;
      return { ...state, notificaciones: [action.payload, ...state.notificaciones] };
    }
    case 'MARK_NOTIFICACIONES_READ':
      return {
        ...state,
        notificaciones: state.notificaciones.map(n => action.payload.includes(n.id) ? { ...n, leida: true } : n)
      };
    case 'SHOW_TOAST':
      return { ...state, toast: action.payload };
    case 'HIDE_TOAST':
      return { ...state, toast: null };
    default:
      return state;
  }
}

// ============================================================
// CONTEXT
// ============================================================
interface AppContextValue {
  state: AppState;
  login: (email: string, password: string) => Promise<Usuario | null>;
  logout: () => void;
  updateJardin: (data: Partial<Jardin>) => void;
  addKid: (kid: Omit<Nino, 'id' | 'activo' | 'jardin_id'>) => Promise<void>;
  removeKid: (id: string) => Promise<void>;
  saveRecord: (record: Omit<RegistroDiario, 'id' | 'jardin_id'>) => Promise<void>;
  getRecordForKidToday: (kidId: string) => RegistroDiario | undefined;
  addMessage: (msg: Omit<Mensaje, 'id' | 'fecha' | 'hora' | 'jardin_id'>) => Promise<void>;
  markMessagesRead: (ids: string[]) => void;
  addVideo: (video: Omit<Video, 'id' | 'fecha' | 'created_at' | 'jardin_id' | 'docente_id'>) => Promise<void>;
  deleteVideo: (id: string) => Promise<void>;
  markNotificacionesRead: (ids: string[]) => Promise<void>;
  showToast: (msg: string, type?: 'ok' | 'err') => void;
  fetchData: () => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

// Sin .select(): RLS solo deja leer las notificaciones propias, y el RETURNING
// sobre filas de otro usuario haría fallar todo el insert.
async function crearNotificaciones(notifs: Omit<Notificacion, 'id' | 'leida' | 'created_at'>[]) {
  if (notifs.length === 0) return;
  const { error } = await supabase.from('notificaciones').insert(notifs);
  if (error) console.error('Error creando notificaciones:', error);
}

export const MSG_JARDIN_INACTIVO = '⛔ El jardín se encuentra inactivo. Contactá al administrador de la plataforma.';

// true si el usuario pertenece a un jardín dado de baja por el superadmin.
async function jardinInactivo(rol: string, jardinId: string | null | undefined): Promise<boolean> {
  if (rol === 'superadmin' || !jardinId) return false;
  const { data } = await supabase.from('jardines').select('activo').eq('id', jardinId).maybeSingle();
  // Sin fila visible (RLS lo oculta) también se trata como bloqueado.
  return !data || data.activo === false;
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const { requestPermission, sendNotification } = usePushNotifications();
  const [state, dispatch] = useReducer(reducer, initialState);

  const fetchData = useCallback(async () => {
    dispatch({ type: 'SET_LOADING', payload: true });
    
    const [jardinRes, kidsRes, recordsRes, msgsRes, videosRes, notifRes, docenteSalasRes, docentesRes] = await Promise.all([
      supabase.from('jardines').select('*').maybeSingle(),
      supabase.from('ninos').select('*').eq('activo', true),
      supabase.from('registros_diarios').select('*'),
      supabase.from('mensajes').select('*'),
      supabase.from('videos').select('*'),
      supabase.from('notificaciones').select('*').order('created_at', { ascending: false }),
supabase.from('docente_sala').select('*'),
      supabase.from('profiles').select('*').in('rol', ['docente', 'admin_jardin'])
    ]);

    if (jardinRes.data) dispatch({ type: 'SET_JARDIN', payload: jardinRes.data });
    if (kidsRes.data) {
      dispatch({ type: 'SET_KIDS', payload: kidsRes.data });
      // Auto-fix adult avatars to kid-friendly ones
      kidsRes.data.forEach(kid => {
        if (kid.avatar && typeof kid.avatar === 'string' && kid.avatar.includes('dicebear')) {
          const newAvatar = kid.sala === 'Maternal' ? '👶' : (kid.sexo === 'F' ? '👧' : '👦');
          supabase.from('ninos').update({ avatar: newAvatar }).eq('id', kid.id).then();
        }
      });
    }
    if (recordsRes.data) dispatch({ type: 'SET_RECORDS', payload: recordsRes.data });
    if (msgsRes.data) dispatch({ type: 'SET_MESSAGES', payload: msgsRes.data });
    if (videosRes.data) dispatch({ type: 'SET_VIDEOS', payload: videosRes.data });
    if (notifRes.data) dispatch({ type: 'SET_NOTIFICACIONES', payload: notifRes.data });
    if (docenteSalasRes.data) dispatch({ type: 'SET_DOCENTE_SALAS', payload: docenteSalasRes.data });
    if (docentesRes.data) dispatch({ type: 'SET_DOCENTES', payload: docentesRes.data as Usuario[] });
    
    dispatch({ type: 'SET_LOADING', payload: false });
  }, []);

  useEffect(() => {
    // 1. Initial session check
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session?.user) {
        loadUserProfile(session.user.id, session.user.email!);
      } else {
        dispatch({ type: 'SET_LOADING', payload: false });
      }
    });

    // 2. Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        loadUserProfile(session.user.id, session.user.email!);
      } else {
        dispatch({ type: 'LOGOUT' });
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!state.user?.jardin_id) return;

    const channel = supabase.channel('realtime_jardin')
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'mensajes', filter: `jardin_id=eq.${state.user.jardin_id}` },
        (payload) => {
          const newMsg = payload.new as Mensaje;
          dispatch({ type: 'ADD_MESSAGE', payload: newMsg });
        }
      )
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'notificaciones', filter: `jardin_id=eq.${state.user.jardin_id}` },
        (payload) => {
          const newNotif = payload.new as Notificacion;
          if (newNotif.usuario_id === state.user?.id) {
             dispatch({ type: 'ADD_NOTIFICACION', payload: newNotif });
             sendNotification(newNotif.titulo, { body: newNotif.mensaje });
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [state.user, sendNotification]);

  // Expulsar a usuarios ya logueados si el jardín se desactiva mientras usan la app
  useEffect(() => {
    const user = state.user;
    if (!user || user.rol === 'superadmin' || !user.jardin_id) return;

    const verificar = async () => {
      if (await jardinInactivo(user.rol, user.jardin_id)) {
        await supabase.auth.signOut();
        dispatch({ type: 'LOGOUT' });
        dispatch({ type: 'SHOW_TOAST', payload: { msg: MSG_JARDIN_INACTIVO, type: 'err' } });
        setTimeout(() => dispatch({ type: 'HIDE_TOAST' }), 6000);
      }
    };
    const onVisible = () => { if (document.visibilityState === 'visible') verificar(); };

    document.addEventListener('visibilitychange', onVisible);
    const interval = setInterval(verificar, 60_000);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      clearInterval(interval);
    };
  }, [state.user]);

  const loadUserProfile = async (userId: string, email: string) => {
    const { data, error } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    if (data && !error) {
      // Bloquear acceso si la familia/docente fue dada de baja
      if (data.activo === false) {
        await supabase.auth.signOut();
        dispatch({ type: 'LOGOUT' });
        dispatch({ type: 'SHOW_TOAST', payload: { msg: '⛔ Tu cuenta fue desactivada. Contactá al jardín.', type: 'err' } });
        setTimeout(() => dispatch({ type: 'HIDE_TOAST' }), 5000);
        return;
      }
      // Bloquear acceso si el superadmin desactivó el jardín
      if (await jardinInactivo(data.rol, data.jardin_id)) {
        await supabase.auth.signOut();
        dispatch({ type: 'LOGOUT' });
        dispatch({ type: 'SHOW_TOAST', payload: { msg: MSG_JARDIN_INACTIVO, type: 'err' } });
        setTimeout(() => dispatch({ type: 'HIDE_TOAST' }), 6000);
        return;
      }
      const user: Usuario = {
        id: data.id,
        jardin_id: data.jardin_id,
        email: email,
        password: '', // we don't store password in state anymore
        rol: data.rol as any,
        nombre: data.nombre,
        childId: data.child_id
      };
      dispatch({ type: 'LOGIN', payload: user });
      fetchData(); // Load app data once logged in
    } else {
      // If profile is missing (e.g. database was reset but local session remained)
      await supabase.auth.signOut();
      dispatch({ type: 'LOGOUT' });
    }
  };

  const login = useCallback(async (email: string, password: string): Promise<Usuario | null> => {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    
    if (error || !data.user) {
      console.error("Login error:", error?.message);
      return null;
    }
    
    requestPermission();

    const { data: profile } = await supabase.from('profiles').select('*').eq('id', data.user.id).single();
    if (!profile) {
      await supabase.auth.signOut();
      return null;
    }

    if (profile.activo === false) {
      await supabase.auth.signOut();
      throw new Error('⛔ Tu cuenta fue desactivada. Contactá al jardín.');
    }

    if (await jardinInactivo(profile.rol, profile.jardin_id)) {
      await supabase.auth.signOut();
      throw new Error(MSG_JARDIN_INACTIVO);
    }

    return {
      id: profile.id,
      jardin_id: profile.jardin_id,
      email,
      password: '',
      rol: profile.rol as any,
      nombre: profile.nombre,
      childId: profile.child_id
    };
  }, []);

  const logout = useCallback(async () => {
    await supabase.auth.signOut();
    dispatch({ type: 'LOGOUT' });
  }, []);

  const updateJardin = useCallback((data: Partial<Jardin>) =>
    dispatch({ type: 'SET_JARDIN', payload: data }), []);

  const addKid = useCallback(async (kid: Omit<Nino, 'id' | 'activo' | 'jardin_id'>) => {
    const { data, error } = await supabase.from('ninos').insert([{ ...kid, activo: true, jardin_id: state.user?.jardin_id }]).select().single();
    if (!error && data) {
      dispatch({ type: 'ADD_KID', payload: data });
    }
  }, []);

  const removeKid = useCallback(async (id: string) => {
    const { error } = await supabase.from('ninos').update({ activo: false }).eq('id', id);
    if (!error) {
      dispatch({ type: 'REMOVE_KID', payload: id });
    }
  }, []);

  const saveRecord = useCallback(async (record: Omit<RegistroDiario, 'id' | 'jardin_id'>) => {
    const existing = state.records.find(r => r.nino_id === record.nino_id && r.fecha === record.fecha);
    
    if (existing) {
      const { data, error } = await supabase.from('registros_diarios').update(record).eq('id', existing.id).select().single();
      if (!error && data) dispatch({ type: 'SAVE_RECORD', payload: data });
    } else {
      const payload = { ...record, jardin_id: state.user?.jardin_id };
      const { data, error } = await supabase.from('registros_diarios').insert([payload]).select().single();
      if (!error && data) {
        dispatch({ type: 'SAVE_RECORD', payload: data });
        // Create auto-notification for the parents
        const kid = state.kids.find(k => k.id === data.nino_id);
        if (kid && kid.familia_id) {
          await crearNotificaciones([{
            jardin_id: state.user?.jardin_id,
            usuario_id: kid.familia_id,
            titulo: 'Nuevo reporte diario',
            mensaje: `La maestra ha cargado el reporte de hoy para ${kid.nombre}.`,
            tipo: 'registro',
            referencia_id: data.id
          }]);
}
      }
    }
  }, [state.records, state.user]);

  const getRecordForKidToday = useCallback((kidId: string) =>
    state.records.find(r => r.nino_id === kidId && r.fecha === TODAY), [state.records]);

  const addMessage = useCallback(async (msg: Omit<Mensaje, 'id' | 'fecha' | 'hora' | 'jardin_id'>) => {
    const payload = { ...msg, fecha: TODAY, hora: horaActual(), leido: false, jardin_id: state.user?.jardin_id };
    const { data, error } = await supabase.from('mensajes').insert([payload]).select().single();
    if (error) {
      console.error('Error in addMessage:', error);
    }
    if (!error && data) {
      dispatch({ type: 'ADD_MESSAGE', payload: data });
      
      const isFamilySender = state.user?.rol === 'familia';
      const texto = data.contenido.length > 80 ? `${data.contenido.slice(0, 80)}…` : data.contenido;
      const kid = state.kids.find(k => k.id === data.nino_id);

      if (isFamilySender) {
        // Notificar a todas las docentes activas de la sala de este mensaje
        const docentesActivas = new Set(state.docentes.filter(d => d.activo !== false).map(d => d.id));
        const docentesSala = new Set(
          state.docenteSalas
            .filter(ds => ds.sala === data.sala && docentesActivas.has(ds.docente_id))
            .map(ds => ds.docente_id)
        );

        await crearNotificaciones(Array.from(docentesSala).map(docenteId => ({
          jardin_id: state.user?.jardin_id,
          usuario_id: docenteId,
          titulo: kid
            ? `Mensaje de la familia de ${kid.nombre} ${kid.apellido}`.trim()
            : `Mensaje de ${data.remitente_nombre}`,
          mensaje: `${data.remitente_nombre}: "${texto}"`,
          tipo: 'mensaje',
          referencia_id: data.id
        })));
      } else if (data.destinatario_id) {
        // Si no es familia (es docente) enviando a una familia específica
        await crearNotificaciones([{
          jardin_id: state.user?.jardin_id,
          usuario_id: data.destinatario_id,
          titulo: `Mensaje de ${data.remitente_nombre}`,
          mensaje: `"${texto}"`,
          tipo: 'mensaje',
          referencia_id: data.id
        }]);
      }
    }
  }, [state.user, state.docenteSalas, state.docentes, state.kids]);

  const markMessagesRead = useCallback(async (ids: string[]) => {
    await supabase.from('mensajes').update({ leido: true }).in('id', ids);
    dispatch({ type: 'MARK_MESSAGES_READ', payload: ids });
  }, []);

  const addVideo = useCallback(async (video: Omit<Video, 'id' | 'fecha' | 'created_at' | 'jardin_id' | 'docente_id'>) => {
    const payload = {
      ...video,
      jardin_id: state.user?.jardin_id,
      docente_id: state.user?.id,
    };
    const { data, error } = await supabase.from('videos').insert([payload]).select().single();
    if (!error && data) {
      dispatch({ type: 'ADD_VIDEO', payload: data });
      
      // Notificar a todas las familias de esa sala
      const familiasToNotify = new Set(
        state.kids
          .filter(k => (video.sala === 'Todas' || k.sala === video.sala) && k.familia_id)
          .map(k => k.familia_id as string)
      );

      await crearNotificaciones(Array.from(familiasToNotify).map(fid => ({
        jardin_id: state.user?.jardin_id,
        usuario_id: fid,
        titulo: 'Nuevo video en la sala',
        mensaje: video.sala === 'Todas'
          ? 'Se ha subido un nuevo video para todas las salas.'
          : `Se ha subido un nuevo video a la ${video.sala}.`,
        tipo: 'video',
        referencia_id: data.id
      })));
    }
}, [state.user, state.kids]);

  const deleteVideo = useCallback(async (id: string) => {
    const { error } = await supabase.from('videos').delete().eq('id', id);
    if (!error) dispatch({ type: 'DELETE_VIDEO', payload: id });
  }, []);

  const markNotificacionesRead = useCallback(async (ids: string[]) => {
    await supabase.from('notificaciones').update({ leida: true }).in('id', ids);
    dispatch({ type: 'MARK_NOTIFICACIONES_READ', payload: ids });
  }, []);

  const showToast = useCallback((msg: string, type: 'ok' | 'err' = 'ok') => {
    dispatch({ type: 'SHOW_TOAST', payload: { msg, type } });
    setTimeout(() => dispatch({ type: 'HIDE_TOAST' }), 3200);
  }, []);

  return (
    <AppContext.Provider value={{
      state, login, logout, updateJardin,
      addKid, removeKid, saveRecord, getRecordForKidToday,
      addMessage, markMessagesRead, addVideo, deleteVideo, markNotificacionesRead, showToast, fetchData
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
