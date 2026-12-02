import React, { useEffect } from 'react';
import { X, Download, Printer, FileCheck } from 'lucide-react';

const DoctorExportPreviewModal = ({ exportData, onClose }) => {
  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  if (!exportData) return null;

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(exportData, null, 2)], {
      type: 'application/json'
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `healbuddy-doctor-history-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => window.URL.revokeObjectURL(url), 10000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-preview-modal-title"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <FileCheck className="w-5 h-5 text-brand-600" />
            <div>
              <h3 id="export-preview-modal-title" className="text-lg font-bold text-slate-900">
                Selected Records Export for Doctor
              </h3>
              <p className="text-xs text-slate-500">
                {exportData.totalRecords} record(s) prepared • Patient: {exportData.patientName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto flex-1 text-xs">
          <p className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 leading-relaxed">
            {exportData.disclaimer}
          </p>

          <div className="space-y-3">
            {(exportData.records || []).map((rec) => (
              <div key={rec._id} className="p-4 rounded-2xl border border-slate-200 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 text-sm">{rec.title}</span>
                  <span className="text-slate-500">
                    {new Date(rec.recordedAt).toLocaleDateString()}
                  </span>
                </div>
                <div className="text-slate-600">
                  Type: <strong>{rec.recordType.replace(/_/g, ' ')}</strong> • Verification:{' '}
                  <strong>{rec.verificationStatus.replace(/_/g, ' ')}</strong>
                  {rec.doctor?.name ? ` • Doctor: ${rec.doctor.name}` : ''}
                </div>
                {rec.summary && <p className="text-slate-700 leading-relaxed">{rec.summary}</p>}
              </div>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-white flex flex-wrap items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print Summary</span>
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-brand-600 hover:bg-brand-700"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Structured Bundle (.json)</span>
          </button>
        </div>
      </div>
    </div>
  );
};

export default DoctorExportPreviewModal;
