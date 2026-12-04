import { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { Card } from '../ui/Card';
import { SalaBadge } from '../ui/Badge';
import { EmptyState } from '../ui/EmptyState';
import { fmtFecha } from '../../lib/utils';
import { Send, ChevronDown, ChevronUp, Clock, MessageCircle } from 'lucide-react';
import type { Mensaje } from '../../types';

// "Hace 5 min", "Hace 1 h", "Ayer 19:30" o "28/11 10:15"
function tiempoRelativo(fecha: string, hora: string): string {
  const [y, mo, d] = fecha.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  const cuando = new Date(y, mo - 1, d, h || 0, mi || 0);
  const ahora = new Date();
  const hoy = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate());
  const diaMsg = new Date(y, mo - 1, d);
  const dias = Math.round((hoy.getTime() - diaMsg.getTime()) / 86400000);
  const hhmm = hora.slice(0, 5);
  if (dias === 0) {
    const min = Math.max(0, Math.floor((ahora.getTime() - cuando.getTime()) / 60000));
    if (min < 1) return 'Recién';
    if (min < 60) return `Hace ${min} min`;
    return `Hace ${Math.floor(min / 60)} h`;
  }
  if (dias === 1) return `Ayer ${hhmm}`;
  return `${fmtFecha(fecha).slice(0, 5)} ${hhmm}`;
}

export function MessagesTab({ openNinoId }: { openNinoId?: string | null }) {
  const { state, markMessagesRead, markNotificacionesRead, addMessage, showToast } = useApp();
  const [replyText, setReplyText] = useState<Record<string, string>>({});
  const [expandedConvo, setExpandedConvo] = useState<string | null>(openNinoId ?? null);

  // Al llegar desde una notificación, abrir esa conversación
  useEffect(() => {
    if (openNinoId) setExpandedConvo(openNinoId);
  }, [openNinoId]);

  // Find salas assigned to this teacher using the DB relations
  const misSalas = state.user 
    ? state.docenteSalas.filter(ds => ds.docente_id === state.user!.id).map(ds => ds.sala)
    : [];

  const allMsgs = state.messages
    .filter(m => misSalas.includes(m.sala) || m.destinatario_id === state.user?.id || m.remitente_id === state.user?.id)
    .sort((a, b) => a.fecha.localeCompare(b.fecha) || a.hora.localeCompare(b.hora)); // Sort ascending for chat

  // Group by nino_id
  const convos = allMsgs.reduce((acc, m) => {
    if (!acc[m.nino_id]) acc[m.nino_id] = [];
    acc[m.nino_id].push(m);
    return acc;
  }, {} as Record<string, Mensaje[]>);

  const kidMap = Object.fromEntries(state.kids.map(k => [k.id, k]));

  // Todas las familias de las salas de la docente, hayan escrito o no,
  // más las conversaciones de niños que ya no están en la lista.
  const ninoIds = new Set<string>([
    ...state.kids.filter(k => k.activo !== false && misSalas.includes(k.sala)).map(k => k.id),
    ...Object.keys(convos),
  ]);
  const activeConvos: [string, Mensaje[]][] = Array.from(ninoIds)
    .map(id => [id, convos[id] ?? []] as [string, Mensaje[]])
    .sort((a, b) => {
      const lastA = a[1][a[1].length - 1];
      const lastB = b[1][b[1].length - 1];
      if (lastA && lastB) return lastB.fecha.localeCompare(lastA.fecha) || lastB.hora.localeCompare(lastA.hora);
      if (lastA) return -1;
      if (lastB) return 1;
      const kA = kidMap[a[0]], kB = kidMap[b[0]];
      return `${kA?.nombre} ${kA?.apellido}`.localeCompare(`${kB?.nombre} ${kB?.apellido}`);
    });

  // Marcar como leídos solo los de la conversación abierta, así el punto rojo
  // sigue indicando qué familias escribieron.
  const unreadOpenIds = expandedConvo
    ? (convos[expandedConvo] ?? [])
        .filter(m => !m.leido && m.remitente_id !== state.user?.id)
        .map(m => m.id)
    : [];
  const unreadOpenKey = unreadOpenIds.join(',');
  useEffect(() => {
    if (unreadOpenKey) markMessagesRead(unreadOpenKey.split(','));
  }, [unreadOpenKey, markMessagesRead]);

  // También marcar como leídos los avisos de la campanita de esa conversación
  const openMsgIds = new Set((expandedConvo ? convos[expandedConvo] ?? [] : []).map(m => m.id));
  const notifOpenKey = state.notificaciones
    .filter(n => !n.leida && n.tipo === 'mensaje' && n.referencia_id && openMsgIds.has(n.referencia_id))
    .map(n => n.id)
    .join(',');
  useEffect(() => {
    if (notifOpenKey) markNotificacionesRead(notifOpenKey.split(','));
  }, [notifOpenKey, markNotificacionesRead]);

  const handleReply = async (ninoId: string, convMsgs: Mensaje[]) => {
    const txt = replyText[ninoId];
    if (!txt?.trim()) return;
    if (!state.user) return;

    // Find the last received message from a parent to get their ID
    const lastParentMsg = [...convMsgs].reverse().find(m => m.remitente_id !== state.user?.id);

    // La familia sale del niño: el último remitente puede ser una docente anterior
    const destinatarioId = kidMap[ninoId]?.familia_id ?? lastParentMsg?.remitente_id;
    if (!destinatarioId) {
      showToast('⚠️ Este niño no tiene una familia asignada');
      return;
    }
    const sala = lastParentMsg?.sala || kidMap[ninoId]?.sala || 'Maternal';
    const turno = lastParentMsg?.turno || 'Mañana';

    await addMessage({
      nino_id: ninoId,
      remitente_id: state.user.id,
      remitente_nombre: state.user.nombre,
      destinatario_id: destinatarioId,
      sala: sala,
      turno: turno,
      contenido: txt.trim(),
      leido: false,
    });

    showToast('✅ Respuesta enviada');
    setReplyText(prev => ({ ...prev, [ninoId]: '' }));
  };

  const toggleConvo = (ninoId: string) => {
    setExpandedConvo(prev => prev === ninoId ? null : ninoId);
  };

  return (
    <div className="px-4 pt-3 pb-28 tab-content">
      <div className="mb-3">
        <h3 className="text-[17px] font-black text-gray-700">💬 Mensajes de Familias</h3>
        <p className="text-[13px] text-gray-400 mt-0.5">
          Salas: <strong className="text-gray-600">{misSalas.join(', ')}</strong>
        </p>
      </div>

      {activeConvos.length === 0 ? (
        <EmptyState icon="💬" title="Sin mensajes aún" subtitle="Cuando las familias te escriban, aparecerán aquí." />
      ) : (
        <div className="flex flex-col gap-3">
          {activeConvos.map(([ninoId, msgs]) => {
            const kid = kidMap[ninoId];
            const isExpanded = expandedConvo === ninoId;
            const unreadCount = msgs.filter(m => !m.leido && m.remitente_id !== state.user?.id).length;
            const hasUnread = unreadCount > 0;
            const lastMsg = msgs[msgs.length - 1];
            // Si el niño no está en la lista (p. ej. dado de baja), usar el nombre de quien escribió
            const remitenteFamilia = msgs.find(m => m.remitente_id !== state.user?.id)?.remitente_nombre;

            return (
              <Card key={ninoId} accent="#6366F1" className="p-0 overflow-hidden">
                {/* Cabecera de la conversación */}
                <div 
                  className={`p-4 flex justify-between items-center cursor-pointer transition-colors ${hasUnread ? 'bg-violeta/5' : 'hover:bg-gray-50'}`}
                  onClick={() => toggleConvo(ninoId)}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="text-2xl flex-shrink-0">{kid ? (kid.avatar || (kid.sala === 'Maternal' ? '👶' : (kid.sexo === 'F' ? '👧' : '👦'))) : '👨‍👩‍👧'}</span>
                    <div className="min-w-0">
                      <div className="font-black text-[14px] text-gray-800">
                        {kid ? `Familia de ${kid.nombre} ${kid.apellido}` : (remitenteFamilia || 'Familia')}
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                        <SalaBadge sala={kid?.sala || lastMsg?.sala} />
                        {hasUnread ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-red-500">
                            <MessageCircle size={12} />
                            {unreadCount} {unreadCount === 1 ? 'mensaje' : 'mensajes'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] text-gray-400">
                            <MessageCircle size={12} />
                            {msgs.length === 0 ? 'Sin mensajes' : 'Sin mensajes nuevos'}
                          </span>
                        )}
                        {lastMsg && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-gray-400">
                            <Clock size={12} />
                            {tiempoRelativo(lastMsg.fecha, lastMsg.hora)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-col items-center gap-1 flex-shrink-0 ml-2 text-gray-400">
                    {hasUnread && (
                      <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1 rounded-full bg-red-500 text-white text-[11px] font-black">
                        {unreadCount}
                      </span>
                    )}
                    {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                  </div>
                </div>

                {/* Hilo de mensajes */}
                {isExpanded && (
                  <div className="border-t border-gray-100 bg-gray-50/50 p-4 flex flex-col gap-3">
                    {msgs.length === 0 && (
                      <p className="text-[12px] text-gray-400 text-center">Todavía no hay mensajes con esta familia.</p>
                    )}
                    {msgs.map(m => {
                      const isFromMe = m.remitente_id === state.user?.id;
                      return (
                        <div key={m.id} className={`flex flex-col ${isFromMe ? 'items-end' : 'items-start'}`}>
                          <div className={`max-w-[85%] rounded-2xl px-3 py-2 text-[14px] shadow-sm ${
                            isFromMe ? 'bg-violeta text-white rounded-tr-sm' : 'bg-white text-gray-800 border border-gray-100 rounded-tl-sm'
                          }`}>
                            {!isFromMe && <div className="text-[11px] font-bold text-violeta mb-0.5">{m.remitente_nombre}</div>}
                            <div className="leading-relaxed">{m.contenido}</div>
                            <div className={`text-[10px] mt-1 flex items-center gap-1 ${isFromMe ? 'text-violeta-200 justify-end' : 'text-gray-400'}`}>
                              <span>{m.hora}hs · {fmtFecha(m.fecha)}</span>
                              {isFromMe && (
                                <span className={m.leido ? 'text-white' : 'text-violeta-300'}>
                                  {m.leido ? '✓✓' : '✓'}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    {/* Input de respuesta */}
                    <div className="mt-2 flex gap-2">
                      <textarea
                        rows={1}
                        placeholder="Escribe tu respuesta..."
                        value={replyText[ninoId] || ''}
                        onChange={e => setReplyText({ ...replyText, [ninoId]: e.target.value })}
                        className="flex-1 text-sm p-2.5 border border-gray-200 rounded-xl outline-none resize-none bg-white focus:border-violeta"
                      />
                      <button 
                        onClick={() => handleReply(ninoId, msgs)} 
                        className="w-10 flex-shrink-0 flex items-center justify-center bg-violeta text-white font-bold rounded-xl hover:brightness-110"
                      >
                        <Send size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
