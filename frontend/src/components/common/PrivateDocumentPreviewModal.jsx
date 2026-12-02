import React, { useEffect } from 'react';
import { X, Download, FileText } from 'lucide-react';

const PrivateDocumentPreviewModal = ({
  isOpen,
  url,
  mimeType = '',
  fileName = 'document',
  onClose
}) => {
  useEffect(() => {
    if (!isOpen) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  if (!isOpen || !url) return null;

  const isPdf = mimeType.toLowerCase().includes('pdf') || fileName.toLowerCase().endsWith('.pdf');

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="private-doc-preview-title"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-4xl w-full h-[85vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <FileText className="w-5 h-5 text-brand-600 shrink-0" />
            <h3 id="private-doc-preview-title" className="text-sm font-bold text-slate-900 truncate">
              {fileName}
            </h3>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={url}
              download={fileName}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-brand-700 bg-brand-50 hover:bg-brand-100 border border-brand-200"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Download</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close document preview"
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        <div className="flex-1 bg-slate-100 overflow-auto flex items-center justify-center p-3">
          {isPdf ? (
            <iframe
              title={fileName}
              src={url}
              className="w-full h-full rounded-xl bg-white border border-slate-200"
            />
          ) : (
            <img
              src={url}
              alt={fileName}
              className="max-w-full max-h-full object-contain rounded-xl shadow-sm"
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default PrivateDocumentPreviewModal;
