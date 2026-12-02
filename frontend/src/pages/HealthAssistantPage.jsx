import React, { useState, useEffect, useRef } from 'react';
import {
  Bot,
  Send,
  Plus,
  Trash2,
  Languages,
  ShieldAlert,
  AlertTriangle,
  Sparkles,
  History,
  Database,
  Loader2,
  PhoneCall,
  RefreshCw,
  MessageSquarePlus,
  X
} from 'lucide-react';
import assistantService from '../services/assistantService';
import ConversationSidebar from '../components/assistant/ConversationSidebar';
import MessageBubble from '../components/assistant/MessageBubble';

const SUGGESTED_QUESTIONS = [
  'What does my blood report mean?',
  'How can I improve my sleep?',
  'What causes frequent headaches?',
  'Explain blood pressure in simple language.'
];

const LANGUAGES = [
  { id: 'English', label: 'English' },
  { id: 'Hindi', label: 'हिन्दी (Hindi)' },
  { id: 'Hinglish', label: 'Hinglish' }
];

const MAX_MESSAGE_LENGTH = 2000;

const PII_PATTERNS = [
  {
    label: 'Email address',
    regex: /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi
  },
  {
    label: 'Phone or ID number (10+ digits)',
    regex: /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,6}\b/g
  },
  {
    label: 'Password or PIN mention',
    regex: /\b(?:password|passcode|otp|aadhaar|ssn|cvv)\s*[:=]?\s*\S+/gi
  }
];

const detectPotentialPII = (text = '') => {
  const detected = [];
  for (const item of PII_PATTERNS) {
    const matches = text.match(item.regex);
    if (matches && matches.some((m) => m.replace(/\D/g, '').length >= 10 || item.label !== 'Phone or ID number (10+ digits)')) {
      detected.push(item.label);
    }
  }
  return detected;
};

const redactPotentialPII = (text = '') => {
  let result = text;
  result = result.replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, '[REDACTED_EMAIL]');
  result = result.replace(/\b(?:password|passcode|otp|aadhaar|ssn|cvv)\s*[:=]?\s*\S+/gi, '[REDACTED_CREDENTIAL]');
  result = result.replace(/(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4,6}\b/g, (match) =>
    match.replace(/\d/g, '').length <= 4 && match.replace(/\D/g, '').length >= 10 ? '[REDACTED_NUMBER]' : match
  );
  return result;
};

const HealthAssistantPage = () => {
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [inputMessage, setInputMessage] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState('English');
  const [includeHealthContext, setIncludeHealthContext] = useState(true);

  const [loadingHistory, setLoadingHistory] = useState(true);
  const [loadingConversation, setLoadingConversation] = useState(false);
  const [sending, setSending] = useState(false);
  const [aiUnavailableNotice, setAiUnavailableNotice] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');
  const [lastFailedPrompt, setLastFailedPrompt] = useState('');
  const [piiPrompt, setPiiPrompt] = useState({
    isOpen: false,
    detectedTypes: [],
    pendingText: ''
  });

  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [confirmModal, setConfirmModal] = useState({
    isOpen: false,
    mode: null, // 'clear' | 'delete'
    targetConversation: null
  });
  const [deleting, setDeleting] = useState(false);

  const messagesEndRef = useRef(null);
  const textareaRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, sending]);

  const fetchConversationsList = async () => {
    setLoadingHistory(true);
    try {
      const res = await assistantService.getConversations();
      setConversations(res.data || []);
    } catch (err) {
      console.warn('Failed to fetch assistant conversations:', err.message);
    } finally {
      setLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchConversationsList();
  }, []);

  const handleSelectConversation = async (convId) => {
    if (!convId || convId === activeConversationId) return;
    setLoadingConversation(true);
    setErrorBanner('');
    setLastFailedPrompt('');

    try {
      const res = await assistantService.getConversationById(convId);
      const conv = res.data;
      setActiveConversationId(conv._id);
      setMessages(conv.messages || []);
      if (conv.preferredLanguage) {
        setPreferredLanguage(conv.preferredLanguage);
      }
    } catch (err) {
      setErrorBanner(err.message || 'Unable to load the selected conversation.');
    } finally {
      setLoadingConversation(false);
    }
  };

  const handleNewChat = () => {
    setActiveConversationId(null);
    setMessages([]);
    setInputMessage('');
    setErrorBanner('');
    setLastFailedPrompt('');
    textareaRef.current?.focus();
  };

  const handleSendMessage = async (textOverride = null, bypassPiiCheck = false) => {
    const rawText = typeof textOverride === 'string' ? textOverride : inputMessage;
    const trimmed = rawText.trim();

    if (!trimmed) {
      setErrorBanner('Please enter a health question before sending.');
      return;
    }

    if (trimmed.length > MAX_MESSAGE_LENGTH) {
      setErrorBanner(`Please keep your message within ${MAX_MESSAGE_LENGTH} characters.`);
      return;
    }

    // Optional client-side PII warning without silently modifying the user's medical question
    if (!bypassPiiCheck) {
      const detectedPII = detectPotentialPII(trimmed);
      if (detectedPII.length > 0) {
        setPiiPrompt({
          isOpen: true,
          detectedTypes: detectedPII,
          pendingText: trimmed
        });
        return;
      }
    }

    setPiiPrompt({ isOpen: false, detectedTypes: [], pendingText: '' });
    setErrorBanner('');
    setLastFailedPrompt('');
    setSending(true);

    // Optimistically show the user's message immediately
    const optimisticUserMsg = {
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
      _optimistic: true
    };
    const previousMessages = messages;
    setMessages((prev) => [...prev, optimisticUserMsg]);
    if (typeof textOverride !== 'string') {
      setInputMessage('');
    }

    try {
      const res = await assistantService.sendMessage({
        message: trimmed,
        conversationId: activeConversationId,
        preferredLanguage,
        includeHealthContext
      });

      const { conversation, aiConfigured } = res.data;
      setAiUnavailableNotice(aiConfigured === false);
      setActiveConversationId(conversation._id);
      setMessages(conversation.messages || []);

      // Refresh history sidebar without resetting active view
      const summaryRes = await assistantService.getConversations();
      setConversations(summaryRes.data || []);
    } catch (err) {
      // Revert optimistic message so user can edit or retry cleanly
      setMessages(previousMessages);
      setInputMessage(trimmed);
      setLastFailedPrompt(trimmed);
      setErrorBanner(
        err.message ||
          'AI Health Assistant is temporarily unavailable. Please try again in a moment.'
      );
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sending) {
        handleSendMessage();
      }
    }
  };

  const openClearConfirmation = () => {
    if (activeConversationId) {
      const currentConv = conversations.find((c) => c._id === activeConversationId) || {
        _id: activeConversationId,
        title: 'Current Conversation'
      };
      setConfirmModal({
        isOpen: true,
        mode: 'clear',
        targetConversation: currentConv
      });
    } else if (messages.length > 0) {
      handleNewChat();
    }
  };

  const openDeleteConfirmation = (conv) => {
    setConfirmModal({
      isOpen: true,
      mode: 'delete',
      targetConversation: conv
    });
  };

  const handleConfirmDelete = async () => {
    const target = confirmModal.targetConversation;
    if (!target?._id) {
      setConfirmModal({ isOpen: false, mode: null, targetConversation: null });
      return;
    }

    setDeleting(true);
    try {
      await assistantService.deleteConversation(target._id);
      setConversations((prev) => prev.filter((c) => c._id !== target._id));
      if (activeConversationId === target._id) {
        handleNewChat();
      }
      setConfirmModal({ isOpen: false, mode: null, targetConversation: null });
    } catch (err) {
      setErrorBanner(err.message || 'Failed to delete conversation.');
      setConfirmModal({ isOpen: false, mode: null, targetConversation: null });
    } finally {
      setDeleting(false);
    }
  };

  const hasActiveEmergency = messages.some((m) => m.isEmergency);

  return (
    <div className="space-y-4 pb-4">
      {/* Top Page Title & Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="md:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 shadow-xs hover:bg-slate-50"
          >
            <History className="w-4 h-4 text-brand-600" />
            <span>Chats</span>
          </button>

          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-brand-600 to-healTeal-500 text-white flex items-center justify-center shadow-sm shrink-0">
            <Bot className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
                AI Health Assistant
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-brand-50 text-brand-700 text-[11px] font-bold border border-brand-200">
                <Sparkles className="w-3 h-3" /> Multilingual
              </span>
            </div>
            <p className="text-xs text-slate-500">
              Educational health Q&amp;A in English, Hindi, or Hinglish with optional personal context
            </p>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNewChat}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Chat</span>
          </button>

          {(activeConversationId || messages.length > 0) && (
            <button
              type="button"
              onClick={openClearConfirmation}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear Conversation</span>
            </button>
          )}
        </div>
      </div>

      {/* Mandatory Visible Educational Disclaimer & Privacy Warning */}
      <div className="space-y-2">
        <div className="px-4 py-2.5 rounded-2xl bg-amber-50/80 border border-amber-200/90 text-amber-900 text-xs flex items-center gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0" />
          <span className="font-medium">
            HealBuddy AI provides health information for educational purposes and does not replace professional medical advice.
          </span>
        </div>

        <div className="px-4 py-2 rounded-2xl bg-sky-50/70 border border-sky-200/80 text-sky-900 text-[11px] flex items-center gap-2">
          <Database className="w-3.5 h-3.5 text-sky-600 shrink-0" />
          <span>
            <strong>Privacy Reminder:</strong> Do not enter passwords, phone numbers, email addresses, personal IDs, or unnecessary sensitive medical details in free-text chat. Saved HealBuddy records are kept locally on the backend and are not transmitted to Gemini.
          </span>
        </div>
      </div>

      {/* Transparent AI Unconfigured Notice */}
      {aiUnavailableNotice && (
        <div className="px-4 py-2.5 rounded-2xl bg-slate-900 text-slate-100 text-xs flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <span className="font-medium">
            AI explanations are currently unavailable because the server Gemini API key is not configured. Only local HealBuddy records and emergency safety alerts are active.
          </span>
        </div>
      )}

      {/* Main Chat Container (Sidebar + Chat Feed) */}
      <div className="bg-white rounded-3xl border border-slate-200/80 shadow-sm overflow-hidden flex h-[calc(100vh-255px)] min-h-[520px]">
        {/* Left History Panel (Desktop static + Mobile drawer) */}
        <ConversationSidebar
          conversations={conversations}
          activeConversationId={activeConversationId}
          loadingHistory={loadingHistory}
          onSelectConversation={handleSelectConversation}
          onNewChat={handleNewChat}
          onRequestDeleteConversation={openDeleteConfirmation}
          isMobileOpen={mobileDrawerOpen}
          onCloseMobile={() => setMobileDrawerOpen(false)}
        />

        {/* Right Chat Workspace */}
        <div className="flex-1 flex flex-col min-w-0 bg-slate-50/40">
          {/* Chat Sub-Header: Language Selector & Health Context Toggle */}
          <div className="px-4 sm:px-6 py-3 bg-white border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
            {/* Language Selector */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-slate-500 mr-1">
                <Languages className="w-3.5 h-3.5 text-brand-600" />
                <span className="hidden sm:inline">Language:</span>
              </span>
              {LANGUAGES.map((lang) => (
                <button
                  key={lang.id}
                  type="button"
                  onClick={() => setPreferredLanguage(lang.id)}
                  disabled={sending}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    preferredLanguage === lang.id
                      ? 'bg-brand-600 text-white shadow-2xs'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200/80'
                  }`}
                >
                  {lang.label}
                </button>
              ))}
            </div>

            {/* Optional Personal Context Toggle */}
            <button
              type="button"
              onClick={() => setIncludeHealthContext((prev) => !prev)}
              disabled={sending}
              title="Optionally let HealBuddy AI reference your saved vitals, symptom checks, and medical reports"
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
                includeHealthContext
                  ? 'bg-teal-50 text-teal-800 border-teal-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              <Database className="w-3 h-3" />
              <span>
                Personal Context: {includeHealthContext ? 'On' : 'Off'}
              </span>
            </button>
          </div>

          {/* Emergency Alert Banner if active conversation triggered red flags */}
          {hasActiveEmergency && (
            <div className="mx-4 sm:mx-6 mt-3 p-3.5 rounded-2xl bg-rose-600 text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <strong className="block text-sm">Immediate Emergency Care Recommended</strong>
                  Potential emergency symptoms were detected. Do not wait—seek urgent hospital care or call <strong>112</strong> (in India) immediately.
                </div>
              </div>
              <a
                href="tel:112"
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-white text-rose-700 font-extrabold text-xs shrink-0 hover:bg-rose-50 transition-colors"
              >
                <PhoneCall className="w-3.5 h-3.5" />
                <span>Call 112</span>
              </a>
            </div>
          )}

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
            {loadingConversation ? (
              <div className="flex flex-col items-center justify-center h-full text-slate-500 gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-brand-600" />
                <p className="text-xs font-semibold">Loading conversation...</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="max-w-2xl mx-auto h-full flex flex-col items-center justify-center text-center py-6 space-y-6">
                <div className="space-y-2">
                  <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-brand-600 to-healTeal-500 text-white flex items-center justify-center mx-auto shadow-md shadow-brand-500/20">
                    <Bot className="w-7 h-7" />
                  </div>
                  <h2 className="text-lg sm:text-xl font-black text-slate-900">
                    How can HealBuddy AI help you today?
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
                    Ask health questions in <strong>English</strong>, <strong>Hindi</strong>, or <strong>Hinglish</strong>. I can explain medical terms, healthy habits, and your saved HealBuddy records.
                  </p>
                </div>

                {/* Suggested Questions Grid */}
                <div className="w-full space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    Suggested Questions
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {SUGGESTED_QUESTIONS.map((question) => (
                      <button
                        key={question}
                        type="button"
                        onClick={() => handleSendMessage(question)}
                        disabled={sending}
                        className="text-left p-3.5 rounded-2xl bg-white border border-slate-200/80 hover:border-brand-300 hover:bg-brand-50/40 shadow-2xs transition-all flex items-start gap-2.5 group"
                      >
                        <MessageSquarePlus className="w-4 h-4 text-brand-600 shrink-0 mt-0.5 group-hover:scale-110 transition-transform" />
                        <span className="text-xs font-semibold text-slate-700 group-hover:text-brand-800">
                          {question}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <>
                {messages.map((msg, idx) => (
                  <MessageBubble key={`${idx}-${msg.timestamp || idx}`} message={msg} />
                ))}

                {/* Loading indicator while AI is responding */}
                {sending && (
                  <div className="flex items-start gap-3">
                    <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-gradient-to-tr from-healTeal-500 to-brand-500 text-white flex items-center justify-center shrink-0">
                      <Bot className="w-4 h-4" />
                    </div>
                    <div className="px-4 py-3 rounded-2xl rounded-tl-sm bg-white border border-slate-200/80 shadow-xs flex items-center gap-2.5 text-xs font-semibold text-slate-600">
                      <Loader2 className="w-4 h-4 animate-spin text-brand-600" />
                      <span>HealBuddy AI is preparing an educational response...</span>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </>
            )}
          </div>

          {/* Optional Client-Side PII Warning & User Choice Banner */}
          {piiPrompt.isOpen && (
            <div className="mx-4 sm:mx-6 mb-2 p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2.5 shadow-sm">
              <div className="flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block">Potential Personal Identifier Detected ({piiPrompt.detectedTypes.join(', ')})</strong>
                  <span>
                    Avoid sending personal identifiers or passwords to external AI services. Your question has not been modified. Choose how to proceed:
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <button
                  type="button"
                  onClick={() => {
                    const redacted = redactPotentialPII(piiPrompt.pendingText);
                    setInputMessage(redacted);
                    handleSendMessage(redacted, true);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition-colors"
                >
                  Redact Identifiers &amp; Send
                </button>
                <button
                  type="button"
                  onClick={() => setPiiPrompt({ isOpen: false, detectedTypes: [], pendingText: '' })}
                  className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 text-amber-900 font-bold hover:bg-amber-100 transition-colors"
                >
                  Edit Message
                </button>
                <button
                  type="button"
                  onClick={() => handleSendMessage(piiPrompt.pendingText, true)}
                  className="px-3 py-1.5 rounded-xl text-slate-600 hover:text-slate-900 font-semibold"
                >
                  Send As Is
                </button>
              </div>
            </div>
          )}

          {/* API Error Banner with Retry */}
          {errorBanner && (
            <div className="mx-4 sm:mx-6 mb-2 p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0" />
                <span className="font-medium">{errorBanner}</span>
              </div>
              {lastFailedPrompt && (
                <button
                  type="button"
                  onClick={() => handleSendMessage(lastFailedPrompt)}
                  disabled={sending}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-lg bg-rose-600 text-white font-bold hover:bg-rose-700 transition-colors"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          )}

          {/* Message Input Area */}
          <div className="p-3 sm:p-4 bg-white border-t border-slate-200/80">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-end gap-2.5"
            >
              <div className="flex-1 relative">
                <textarea
                  ref={textareaRef}
                  rows={1}
                  value={inputMessage}
                  onChange={(e) => setInputMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={sending}
                  maxLength={MAX_MESSAGE_LENGTH}
                  placeholder={
                    preferredLanguage === 'Hindi'
                      ? 'अपना स्वास्थ्य प्रश्न यहाँ लिखें...'
                      : preferredLanguage === 'Hinglish'
                      ? 'Apna health question yahan likhein...'
                      : 'Ask a health question (e.g., What does my blood report mean?)...'
                  }
                  className="w-full resize-none rounded-2xl border border-slate-200 bg-slate-50/70 px-4 py-3 pr-16 text-sm text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500 max-h-32 overflow-y-auto"
                />
                <span className="absolute right-3 bottom-2.5 text-[10px] font-medium text-slate-400">
                  {inputMessage.length}/{MAX_MESSAGE_LENGTH}
                </span>
              </div>

              <button
                type="submit"
                disabled={sending || !inputMessage.trim()}
                className="inline-flex items-center justify-center gap-2 px-4 sm:px-5 py-3 rounded-2xl text-xs sm:text-sm font-bold text-white bg-brand-600 hover:bg-brand-700 shadow-md shadow-brand-500/20 transition-all disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
                aria-label="Send message"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span className="hidden sm:inline">Send</span>
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Confirmation Modal for Clear / Delete Conversation */}
      {confirmModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    {confirmModal.mode === 'clear'
                      ? 'Clear Current Conversation?'
                      : 'Delete Conversation?'}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    This action permanently deletes the saved messages.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() =>
                  setConfirmModal({ isOpen: false, mode: null, targetConversation: null })
                }
                disabled={deleting}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {confirmModal.targetConversation?.title && (
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs font-semibold text-slate-700 truncate">
                "{confirmModal.targetConversation.title}"
              </div>
            )}

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() =>
                  setConfirmModal({ isOpen: false, mode: null, targetConversation: null })
                }
                disabled={deleting}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors disabled:opacity-50"
              >
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{deleting ? 'Deleting...' : 'Confirm Delete'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HealthAssistantPage;
