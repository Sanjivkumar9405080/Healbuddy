import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, User, AlertTriangle, Database, PhoneCall, Clock, ExternalLink, CheckCircle2, Square } from 'lucide-react';
import assistantService from '../../services/assistantService';

/**
 * Lightweight safe inline markdown formatter for AI responses (bold, italic, bullets, paragraphs).
 * Renders React elements directly without dangerouslySetInnerHTML.
 */
const formatInlineText = (text) => {
  const parts = text.split(/(\*\*[^*]+\*\*|_[^_]+_)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('_') && part.endsWith('_') && part.length > 2) {
      return (
        <em key={idx} className="italic text-slate-600 text-xs">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
};

const FormattedContent = ({ content, isUser }) => {
  if (isUser) {
    return <p className="whitespace-pre-wrap leading-relaxed text-sm">{content}</p>;
  }

  const lines = (content || '').split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed text-slate-700">
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) {
          return <div key={index} className="h-1" />;
        }
        if (trimmed.startsWith('- ') || trimmed.startsWith('• ') || trimmed.startsWith('* ')) {
          return (
            <div key={index} className="flex items-start gap-2 pl-1">
              <span className="w-1.5 h-1.5 rounded-full bg-healTeal-500 mt-2 shrink-0" />
              <span>{formatInlineText(trimmed.slice(2))}</span>
            </div>
          );
        }
        return <p key={index}>{formatInlineText(line)}</p>;
      })}
    </div>
  );
};

const MessageBubble = ({ message }) => {
  const isUser = message.role === 'user';
  const [confirmState, setConfirmState] = useState({ busy: false, doneMsg: '', error: '' });
  const timeLabel = message.timestamp
    ? new Date(message.timestamp).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      })
    : '';

  const handleConfirmSchedule = async (pendingAction) => {
    setConfirmState({ busy: true, doneMsg: '', error: '' });
    try {
      const res = await assistantService.confirmScheduleAction({
        scheduleId: pendingAction.scheduleId,
        targetStatus: pendingAction.targetStatus,
        confirm: true
      });
      setConfirmState({
        busy: false,
        doneMsg: res.message || `Schedule marked ${pendingAction.targetStatus}.`,
        error: ''
      });
    } catch (err) {
      setConfirmState({
        busy: false,
        doneMsg: '',
        error: err.message || 'Failed to update schedule.'
      });
    }
  };

  return (
    <div className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}>
      {/* Avatar */}
      <div
        className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0 shadow-xs ${
          isUser
            ? 'bg-gradient-to-tr from-brand-600 to-brand-500 text-white'
            : message.isEmergency
            ? 'bg-rose-100 text-rose-700 border border-rose-200'
            : 'bg-gradient-to-tr from-healTeal-500 to-brand-500 text-white'
        }`}
      >
        {isUser ? <User className="w-4 h-4" /> : <Bot className="w-4 h-4" />}
      </div>

      {/* Bubble */}
      <div
        className={`max-w-[85%] sm:max-w-[78%] rounded-2xl px-4 py-3 shadow-xs ${
          isUser
            ? 'bg-brand-600 text-white rounded-tr-sm'
            : message.isEmergency
            ? 'bg-rose-50/90 border-2 border-rose-300 text-slate-800 rounded-tl-sm'
            : 'bg-white border border-slate-200/80 text-slate-800 rounded-tl-sm'
        }`}
      >
        {/* Assistant metadata pills */}
        {!isUser && (message.isEmergency || message.usedPersonalContext) && (
          <div className="flex flex-wrap items-center gap-1.5 mb-2">
            {message.isEmergency && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-rose-600 text-white">
                <AlertTriangle className="w-3 h-3" />
                <span>Emergency Care Advised</span>
              </span>
            )}
            {message.usedPersonalContext && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-teal-50 text-teal-700 border border-teal-200">
                <Database className="w-3 h-3" />
                <span>Referenced Your Records</span>
              </span>
            )}
          </div>
        )}

        <FormattedContent content={message.content} isUser={isUser} />

        {/* Clickable Health History Record Citations */}
        {!isUser && Array.isArray(message.referencedRecords) && message.referencedRecords.length > 0 && (
          <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5">
            <div className="text-[11px] font-bold text-slate-600">
              Referenced HealBuddy Records:
            </div>
            <div className="flex flex-wrap gap-1.5">
              {message.referencedRecords.map((rec, idx) => (
                <Link
                  key={idx}
                  to={rec.urlPath || `/dashboard/history?recordId=${rec.historyRecordId}`}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-brand-50 text-brand-700 border border-brand-200 hover:bg-brand-100 transition-colors"
                >
                  <Clock className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[220px]">
                    [{rec.recordedAt ? new Date(rec.recordedAt).toLocaleDateString() : 'Record'}] {rec.title}
                  </span>
                  <ExternalLink className="w-3 h-3 shrink-0" />
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Historical Analysis Badge when triggered by new symptom/problem in chat */}
        {!isUser && message.historicalAnalysisSummary && (
          <div className="mt-3 p-2.5 rounded-xl bg-teal-50/70 border border-teal-200 text-xs text-teal-950 space-y-1">
            <div className="font-bold">
              Historical Comparison: {message.historicalAnalysisSummary.status?.replace(/_/g, ' ')}
            </div>
            {(message.historicalAnalysisSummary.possiblePatterns || []).slice(0, 2).map((p, i) => (
              <div key={i} className="text-[11px]">• {p}</div>
            ))}
          </div>
        )}

        {/* Explicit Confirmation Gate for Completing / Stopping a Schedule from Assistant */}
        {!isUser && message.pendingScheduleAction && (
          <div className="mt-3 p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs space-y-2">
            <div className="font-bold text-amber-950">
              {message.pendingScheduleAction.prompt}
            </div>
            {confirmState.doneMsg ? (
              <div className="text-emerald-800 font-bold flex items-center gap-1">
                <CheckCircle2 className="w-4 h-4" />
                <span>{confirmState.doneMsg}</span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={confirmState.busy}
                  onClick={() => handleConfirmSchedule(message.pendingScheduleAction)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold disabled:opacity-50"
                >
                  {message.pendingScheduleAction.targetStatus === 'STOPPED' ? (
                    <Square className="w-3 h-3" />
                  ) : (
                    <CheckCircle2 className="w-3 h-3" />
                  )}
                  <span>
                    {confirmState.busy
                      ? 'Confirming...'
                      : `Confirm ${message.pendingScheduleAction.targetStatus}`}
                  </span>
                </button>
                <Link
                  to="/dashboard/schedules"
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-slate-200 font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Open Active Schedules
                </Link>
              </div>
            )}
            {confirmState.error && <p className="text-rose-600 font-semibold">{confirmState.error}</p>}
          </div>
        )}

        {/* Quick 112 call link on emergency assistant bubbles */}
        {!isUser && message.isEmergency && (
          <div className="mt-3 pt-2.5 border-t border-rose-200">
            <a
              href="tel:112"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white transition-colors"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call 112 (Emergency Services - India)</span>
            </a>
          </div>
        )}

        {/* Timestamp */}
        {timeLabel && (
          <div
            className={`text-[10px] mt-1.5 ${
              isUser ? 'text-brand-100 text-right' : 'text-slate-400'
            }`}
          >
            {timeLabel}
          </div>
        )}
      </div>
    </div>
  );
};

export default MessageBubble;
