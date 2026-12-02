import React from 'react';
import {
  Plus,
  MessageSquare,
  Trash2,
  X,
  AlertTriangle,
  Clock
} from 'lucide-react';

const ConversationSidebar = ({
  conversations = [],
  activeConversationId,
  loadingHistory,
  onSelectConversation,
  onNewChat,
  onRequestDeleteConversation,
  isMobileOpen,
  onCloseMobile
}) => {
  const sidebarContent = (
    <div className="flex flex-col h-full bg-white">
      {/* Header & New Chat */}
      <div className="p-4 border-b border-slate-100 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">
            Previous Chats ({conversations.length})
          </h3>
          <button
            type="button"
            onClick={onCloseMobile}
            className="md:hidden p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            aria-label="Close chat history"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile?.();
          }}
          className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-brand-600 to-healTeal-600 hover:from-brand-700 hover:to-healTeal-700 shadow-sm transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>New Chat</span>
        </button>
      </div>

      {/* Conversations List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-1.5">
        {loadingHistory ? (
          <div className="space-y-2 p-1">
            {[1, 2, 3].map((item) => (
              <div key={item} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : conversations.length === 0 ? (
          <div className="text-center py-8 px-3 space-y-2">
            <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <MessageSquare className="w-5 h-5" />
            </div>
            <p className="text-xs font-medium text-slate-500">
              No saved conversations yet. Start asking health questions!
            </p>
          </div>
        ) : (
          conversations.map((conv) => {
            const isActive = conv._id === activeConversationId;
            return (
              <div
                key={conv._id}
                onClick={() => {
                  onSelectConversation(conv._id);
                  onCloseMobile?.();
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelectConversation(conv._id);
                    onCloseMobile?.();
                  }
                }}
                className={`group flex items-start justify-between gap-2 p-3 rounded-xl cursor-pointer transition-all border ${
                  isActive
                    ? 'bg-brand-50/80 border-brand-200 shadow-2xs'
                    : 'bg-white border-transparent hover:bg-slate-50 hover:border-slate-200/70'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    {conv.hasEmergency && (
                      <AlertTriangle
                        className="w-3.5 h-3.5 text-rose-500 shrink-0"
                        title="Emergency warning flagged"
                      />
                    )}
                    <p
                      className={`text-xs font-bold truncate ${
                        isActive ? 'text-brand-800' : 'text-slate-800'
                      }`}
                    >
                      {conv.title || 'Health Conversation'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 text-[10px] text-slate-500">
                    <span className="px-1.5 py-0.5 rounded bg-slate-100 font-semibold text-slate-600">
                      {conv.preferredLanguage || 'English'}
                    </span>
                    <span className="flex items-center gap-1">
                      <Clock className="w-2.5 h-2.5" />
                      {new Date(conv.updatedAt).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric'
                      })}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onRequestDeleteConversation(conv);
                  }}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-all shrink-0"
                  title="Delete conversation"
                  aria-label="Delete conversation"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Embedded Sidebar */}
      <div className="hidden md:block w-72 shrink-0 border-r border-slate-200/80 h-full overflow-hidden">
        {sidebarContent}
      </div>

      {/* Mobile Slide-Over Drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            onClick={onCloseMobile}
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            aria-hidden="true"
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 overflow-hidden">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
};

export default ConversationSidebar;
