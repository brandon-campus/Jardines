import { useNavigate } from 'react-router-dom';
import { Settings, LogOut, Bell } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useState, useEffect, useCallback } from 'react';
import type { Notificacion } from '../../types';

interface NotificationsPanelProps {
  accent: 'naranja' | 'violeta';
  onClose: () => void;
  onSelect?: (tipo: Notificacion['tipo']) => void;
}

function NotificationsPanel({ accent, onClose, onSelect }: NotificationsPanelProps) {
  const { state, markNotificacionesRead } = useApp();
  const unreadNotifs = state.notificaciones.filter(n => !n.leida);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleSelect = (n: Notificacion) => {
    if (!n.leida) markNotificacionesRead([n.id]);
    onClose();
    onSelect?.(n.tipo);
  };

  return (
    <>
      {/* Fondo transparente: tocar fuera del panel lo cierra */}
      <div className="fixed inset-0 z-40" onClick={onClose} aria-hidden="true" />
      <div className="fixed top-16 right-4 w-72 max-w-[calc(100vw-2rem)] bg-white rounded-2xl shadow-xl border border-gray-100 z-50 overflow-hidden animate-slide-up">
        <div className="bg-gray-50 px-4 py-3 border-b border-gray-100 flex justify-between items-center gap-2">
          <h3 className="font-bold text-gray-800 text-sm">Notificaciones</h3>
          <div className="flex items-center gap-3">
            {unreadNotifs.length > 0 && (
              <button
                onClick={() => markNotificacionesRead(unreadNotifs.map(n => n.id))}
                className={`text-xs font-bold hover:underline ${accent === 'naranja' ? 'text-naranja' : 'text-violeta'}`}
              >
                Marcar leídas
              </button>
            )}
            <button onClick={onClose} className="text-gray-400 hover:text-gray-600 font-bold" aria-label="Cerrar notificaciones">
              ✕
            </button>
          </div>
        </div>
        <div className="max-h-64 overflow-y-auto">
          {state.notificaciones.length === 0 ? (
            <p className="text-center text-xs text-gray-400 py-6">No hay notificaciones</p>
          ) : (
            state.notificaciones.slice(0, 10).map(n => (
              <button
                key={n.id}
                onClick={() => handleSelect(n)}
                className={`w-full text-left px-4 py-3 border-b border-gray-50 flex gap-3 hover:bg-gray-50 transition-colors ${
                  n.leida ? 'opacity-60' : accent === 'naranja' ? 'bg-naranja-50/30' : 'bg-violeta-50/30'
                }`}
              >
                <div className="text-xl mt-0.5">
                  {n.tipo === 'registro' ? '📝' : n.tipo === 'mensaje' ? '💬' : n.tipo === 'video' ? '🎬' : '🔔'}
                </div>
                <div>
                  <p className="text-sm font-bold text-gray-800 leading-tight">{n.titulo}</p>
                  <p className="text-xs text-gray-500 mt-0.5">{n.mensaje}</p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>
    </>
  );
}

interface TeacherHeaderProps {
  title?: string;
  subtitle?: string;
  showBack?: boolean;
  onBack?: () => void;
  onNotificationSelect?: (tipo: Notificacion['tipo']) => void;
}

export function TeacherHeader({ title, subtitle, showBack, onBack, onNotificationSelect }: TeacherHeaderProps) {
  const { state, logout } = useApp();
  const navigate = useNavigate();
  const { jardin, user } = state;

  const [showNotifs, setShowNotifs] = useState(false);
  const unreadNotifs = state.notificaciones.filter(n => !n.leida);

  const closeNotifs = useCallback(() => setShowNotifs(false), []);

  const handleLogout = () => { logout(); navigate('/login'); };

  if (showBack) {
    return (
      <div className="bg-gradient-to-br from-naranja to-naranja-400 px-4 pt-4 pb-6 rounded-b-3xl shadow-[0_8px_24px_rgba(255,107,53,0.30)]">
        <button
          onClick={onBack || (() => navigate('/teacher'))}
          className="mb-3 px-4 py-2 bg-white/20 text-white rounded-xl text-sm font-bold border-0 cursor-pointer hover:bg-white/30 transition-colors"
        >
          ← Volver
        </button>
        {title && (
          <h2 className="text-xl font-black text-white">{title}</h2>
        )}
        {subtitle && (
          <p className="text-sm text-white/80 mt-1">{subtitle}</p>
        )}
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-naranja to-naranja-400 px-4 pt-4 pb-5 rounded-b-3xl md:rounded-none shadow-[0_8px_24px_rgba(255,107,53,0.30)] md:shadow-md">
      {/* Top row */}
      <div className="flex items-center gap-3 mb-3">
        {/* Logo / Avatar */}
        {jardin.logo_url ? (
          <img
            src={jardin.logo_url}
            alt="Logo"
            className="w-11 h-11 rounded-full object-cover border-[3px] border-white/40 flex-shrink-0"
          />
        ) : (
          <div className="w-11 h-11 rounded-full bg-white/25 border-[3px] border-white/40 flex items-center justify-center text-xl flex-shrink-0">
            🌼
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="font-black text-lg text-white leading-tight truncate">{jardin.nombre}</div>
          <div className="text-xs font-medium text-white/90">Sistema de Seguimiento Diario</div>
        </div>
        <button
          onClick={() => setShowNotifs(!showNotifs)}
          className="relative w-9 h-9 flex items-center justify-center bg-white/20 rounded-xl hover:bg-white/30 transition-colors border-0 cursor-pointer"
        >
          <Bell size={16} className="text-white" />
          {unreadNotifs.length > 0 && (
            <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center border-2 border-naranja">
              {unreadNotifs.length}
            </span>
          )}
        </button>
        <button
          onClick={() => navigate('/config')}
          className="w-9 h-9 flex items-center justify-center bg-white/20 rounded-xl hover:bg-white/30 transition-colors border-0 cursor-pointer"
        >
          <Settings size={16} className="text-white" />
        </button>
        <button
          onClick={handleLogout}
          className="flex items-center gap-1.5 px-3 py-2 bg-white/20 rounded-xl hover:bg-white/30 transition-colors border-0 cursor-pointer text-white text-xs font-bold"
        >
          <LogOut size={14} />
          <span className="hidden sm:inline">Salir</span>
        </button>
      </div>

      {showNotifs && (
        <NotificationsPanel accent="naranja" onClose={closeNotifs} onSelect={onNotificationSelect} />
      )}

      {/* Welcome */}
      <p className="text-[15px] font-medium text-white mb-0.5">
        👋 Bienvenida, {user?.nombre}
      </p>
      <p className="text-xs font-medium text-white/90">
        🗓️ {new Date().toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })}
      </p>
    </div>
  );
}

interface ParentHeaderProps {
  kidName?: string;
  kidAvatar?: string;
  sala?: string;
  alergias?: string;
  hasTodayReport?: boolean;
  reportTime?: string;
  reportMaestro?: string;
  animoEmoji?: string;
  onNotificationSelect?: (tipo: Notificacion['tipo']) => void;
}

export function ParentHeader({
  kidName, kidAvatar, sala, alergias,
  hasTodayReport, reportTime, reportMaestro, animoEmoji, onNotificationSelect,
}: ParentHeaderProps) {
  const { state, logout } = useApp();
  const navigate = useNavigate();
  const { jardin, user } = state;
  const [showNotifs, setShowNotifs] = useState(false);
  const unreadNotifs = state.notificaciones.filter(n => !n.leida);
  const closeNotifs = useCallback(() => setShowNotifs(false), []);

  return (
    <div className="bg-gradient-to-br from-violeta to-violeta-light px-4 pt-4 pb-5 rounded-b-3xl md:rounded-none shadow-[0_8px_24px_rgba(124,58,237,0.30)] md:shadow-md">
      {/* Garden name */}
      <div className="flex items-center gap-2 mb-3 opacity-90">
        {jardin.logo_url ? (
          <img src={jardin.logo_url} alt="" className="w-7 h-7 rounded-full object-cover" />
        ) : (
          <span className="text-lg">🌼</span>
        )}
        <span className="font-bold text-sm text-white">{jardin.nombre}</span>
      </div>

      {/* Kid info */}
      <div className="flex justify-between items-start">
        <div>
          <p className="text-[13px] text-white/80 mb-1">👋 ¡Hola, {user?.nombre}!</p>
          <div className="flex items-center gap-2 mt-1 mb-1">
            {kidAvatar && kidAvatar.startsWith('http') ? (
              <img src={kidAvatar} alt={kidName} className="w-12 h-12 rounded-full object-cover shadow-sm border-2 border-white/20 flex-shrink-0" />
            ) : (
              <span className="text-3xl">{kidAvatar || '👶'}</span>
            )}
            <h1 className="text-2xl font-black text-white leading-tight">
              {kidName}
            </h1>
          </div>
          <div className="flex gap-2 mt-2 flex-wrap">
            {sala && (
              <span className="px-2.5 py-0.5 bg-white/20 text-white text-xs font-bold rounded-full">
                {sala}
              </span>
            )}
            {alergias && alergias !== 'Ninguna' && (
              <span className="px-2.5 py-0.5 bg-red-400/30 text-white text-xs font-bold rounded-full">
                ⚠️ {alergias}
              </span>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowNotifs(!showNotifs)}
            className="relative w-9 h-9 flex items-center justify-center bg-white/20 rounded-xl hover:bg-white/30 transition-colors border-0 cursor-pointer"
          >
            <Bell size={16} className="text-white" />
            {unreadNotifs.length > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 rounded-full text-[9px] font-bold text-white flex items-center justify-center border-2 border-violeta">
                {unreadNotifs.length}
              </span>
            )}
          </button>
          <button
            onClick={() => { logout(); navigate('/login'); }}
            className="flex items-center gap-1.5 px-3 py-2 bg-white/20 rounded-xl hover:bg-white/30 transition-colors border-0 cursor-pointer text-white text-xs font-bold"
          >
            <LogOut size={14} />
            <span className="hidden sm:inline">Salir</span>
          </button>
        </div>
      </div>

      {showNotifs && (
        <NotificationsPanel accent="violeta" onClose={closeNotifs} onSelect={onNotificationSelect} />
      )}

      {/* Report banner */}
      {hasTodayReport && (
        <div className="mt-3 bg-white/15 rounded-2xl px-3 py-2.5 flex items-center gap-3">
          <span className="text-2xl">{animoEmoji}</span>
          <div>
            <div className="font-black text-sm text-white">🎉 Reporte de hoy disponible</div>
            <div className="text-[11px] text-white/80">
              Cargado a las {reportTime}hs · Maestra {reportMaestro}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
