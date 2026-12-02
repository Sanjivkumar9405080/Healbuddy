/**
 * Shared Google Gemini API Configuration Helper
 *
 * Centralizes model selection, endpoint construction, and secure header authentication
 * across all HealBuddy AI services without embedding API keys in URLs.
 */

// Verified compatible model for v1beta generateContent (text, JSON, multimodal vision)
// Note: gemini-3.8-flash-lite only exists as a TTS variant (gemini-3.8-flash-lite-tts),
// whereas gemini-3.5-flash-lite is the official general text/multimodal Flash-Lite model.
const DEFAULT_GEMINI_MODEL = 'gemini-3.5-flash-lite';

const getGeminiModel = () => {
  const configured = (process.env.GEMINI_MODEL || '').trim();
  return configured || DEFAULT_GEMINI_MODEL;
};

const getGeminiApiKey = () => {
  return (process.env.GEMINI_API_KEY || '').trim();
};

const isGeminiConfigured = () => {
  const key = getGeminiApiKey();
  return Boolean(key && key !== 'your_gemini_api_key_here');
};

const getGeminiEndpoint = () => {
  const model = getGeminiModel();
  return `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
};

const buildGeminiHeaders = (apiKey = getGeminiApiKey()) => {
  return {
    'Content-Type': 'application/json',
    'x-goog-api-key': apiKey
  };
};

const redactApiKeyInText = (text = '') => {
  if (typeof text !== 'string') return '';
  return text.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[REDACTED_API_KEY]');
};

module.exports = {
  DEFAULT_GEMINI_MODEL,
  getGeminiModel,
  getGeminiApiKey,
  isGeminiConfigured,
  getGeminiEndpoint,
  buildGeminiHeaders,
  redactApiKeyInText
};
