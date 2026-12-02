import React, { useEffect, useState } from 'react';
import {
  X,
  Calendar,
  ShieldCheck,
  AlertCircle,
  Stethoscope,
  FileText,
  Activity,
  HeartPulse,
  ExternalLink,
  Download,
  Loader2,
  Database,
  CalendarClock,
  HeartHandshake
} from 'lucide-react';
import reportService from '../../services/reportService';
import PrivateDocumentPreviewModal from '../common/PrivateDocumentPreviewModal';

const VERIFICATION_STYLES = {
  USER_VERIFIED: {
    label: 'User Verified',
    cls: 'bg-teal-50 text-teal-800 border-teal-200'
  },
  DOCTOR_DOCUMENTED: {
    label: 'Doctor Documented',
    cls: 'bg-indigo-50 text-indigo-800 border-indigo-200'
  },
  USER_ENTERED: {
    label: 'User Entered',
    cls: 'bg-slate-100 text-slate-700 border-slate-200'
  },
  PENDING_USER_VERIFICATION: {
    label: 'Pending User Verification',
    cls: 'bg-amber-50 text-amber-800 border-amber-200'
  },
  AI_GENERATED_UNVERIFIED: {
    label: 'AI Assisted (Unverified)',
    cls: 'bg-purple-50 text-purple-800 border-purple-200'
  }
};

const HistoryDetailModal = ({ detail, loading, error, onClose }) => {
  const [fileLoading, setFileLoading] = useState(false);
  const [fileError, setFileError] = useState('');
  const [previewDoc, setPreviewDoc] = useState({ open: false, url: '', mimeType: '', fileName: '' });

  useEffect(() => {
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [onClose]);

  useEffect(() => {
    setFileError('');
  }, [detail?._id]);

  const handleOpenOriginalReportFile = async (reportId, fileOriginalName, { download = false } = {}) => {
    setFileLoading(true);
    setFileError('');
    try {
      const { blob, contentType } = await reportService.fetchReportFileBlob(reportId, { download });
      const blobUrl = window.URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a');
        a.href = blobUrl;
        a.download = fileOriginalName || `medical-report-${reportId}`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        window.setTimeout(() => window.URL.revokeObjectURL(blobUrl), 10000);
      } else {
        setPreviewDoc({
          open: true,
          url: blobUrl,
          mimeType: contentType,
          fileName: fileOriginalName || `medical-report-${reportId}`
        });
      }
    } catch (err) {
      setFileError(err.message || 'Original report file is unavailable.');
    } finally {
      setFileLoading(false);
    }
  };

  const badge = VERIFICATION_STYLES[detail?.verificationStatus] || VERIFICATION_STYLES.USER_ENTERED;
  const orig = detail?.originalRecord;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="history-detail-modal-title"
      className="fixed inset-0 !mt-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl max-w-2xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-slate-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/70 shrink-0">
          <div className="min-w-0 pr-3">
            <h3 id="history-detail-modal-title" className="text-lg font-bold text-slate-900 truncate">
              {detail?.title || 'Health History Record'}
            </h3>
            {detail?.recordedAt && (
              <p className="text-xs text-slate-500 flex items-center gap-1.5 mt-0.5">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span>{new Date(detail.recordedAt).toLocaleString()}</span>
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close history detail modal"
            className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 overflow-y-auto flex-1 text-sm">
          {loading ? (
            <div className="py-12 flex flex-col items-center justify-center text-slate-500 gap-2">
              <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
              <span className="text-xs font-medium">Loading longitudinal record details...</span>
            </div>
          ) : error ? (
            <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : detail ? (
            <>
              {/* Badges & Provenance */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-brand-50 text-brand-700 border border-brand-200">
                  {detail.recordType.replace(/_/g, ' ')}
                </span>
                <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold border ${badge.cls}`}>
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{badge.label}</span>
                </span>
                {detail.problemOrCondition && (
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700">
                    Condition: {detail.problemOrCondition}
                  </span>
                )}
              </div>

              {/* Summary */}
              {detail.summary && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 text-slate-700 text-xs leading-relaxed">
                  {detail.summary}
                </div>
              )}

              {/* Doctor Info */}
              {detail.doctorId && (
                <div className="p-4 rounded-2xl bg-indigo-50/50 border border-indigo-100 space-y-1">
                  <div className="text-xs font-bold text-indigo-950 flex items-center gap-1.5">
                    <Stethoscope className="w-4 h-4 text-indigo-600" />
                    <span>{detail.doctorId.name}</span>
                  </div>
                  <div className="text-xs text-indigo-800">
                    {[detail.doctorId.specialization, detail.doctorId.clinicOrHospital, detail.doctorId.phone]
                      .filter(Boolean)
                      .join(' • ') || 'Linked clinician reference'}
                  </div>
                </div>
              )}

              {/* Provenance Metadata */}
              <div className="p-4 rounded-2xl bg-slate-50/80 border border-slate-200/70 space-y-1.5 text-xs text-slate-600">
                <div className="font-bold text-slate-800 flex items-center gap-1.5">
                  <Database className="w-3.5 h-3.5 text-slate-500" />
                  <span>Record Provenance & Integrity</span>
                </div>
                <div>Source Module: <strong className="text-slate-800">{detail.sourceModule}</strong></div>
                <div>Source Type: <strong className="text-slate-800">{detail.provenance?.sourceType || 'USER_INPUT'}</strong></div>
                {detail.provenance?.note && <div>Note: {detail.provenance.note}</div>}
                {detail.provenance?.sourceDeleted && (
                  <div className="text-amber-700 font-semibold">
                    Note: This entry was removed from its original working view, but its permanent historical summary is preserved here.
                  </div>
                )}
              </div>

              {/* Referenced Original HealthRecord */}
              {detail.refModel === 'HealthRecord' && orig && (
                <div className="p-4 rounded-2xl border border-slate-200 space-y-3">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    <HeartPulse className="w-4 h-4 text-rose-500" />
                    <span>Referenced Vitals Measurement</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                    {orig.systolicBP != null && (
                      <div className="p-2.5 rounded-xl bg-slate-50">BP: <strong>{orig.systolicBP}/{orig.diastolicBP} mmHg</strong></div>
                    )}
                    {orig.heartRate != null && (
                      <div className="p-2.5 rounded-xl bg-slate-50">Heart Rate: <strong>{orig.heartRate} bpm</strong></div>
                    )}
                    {orig.bloodSugar != null && (
                      <div className="p-2.5 rounded-xl bg-slate-50">Blood Sugar: <strong>{orig.bloodSugar} mg/dL</strong></div>
                    )}
                    {orig.weight != null && (
                      <div className="p-2.5 rounded-xl bg-slate-50">Weight: <strong>{orig.weight} kg</strong></div>
                    )}
                    {orig.height != null && (
                      <div className="p-2.5 rounded-xl bg-slate-50">Height: <strong>{orig.height} cm</strong></div>
                    )}
                    {orig.bmi != null && (
                      <div className="p-2.5 rounded-xl bg-slate-50">BMI: <strong>{orig.bmi} kg/m²</strong></div>
                    )}
                    {orig.bodyTemperature != null && (
                      <div className="p-2.5 rounded-xl bg-slate-50">Temp: <strong>{orig.bodyTemperature} °C</strong></div>
                    )}
                  </div>
                  {orig.notes && <p className="text-xs text-slate-600">Notes: {orig.notes}</p>}
                </div>
              )}

              {/* Referenced Original SymptomAnalysis */}
              {detail.refModel === 'SymptomAnalysis' && orig && (
                <div className="p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <Activity className="w-4 h-4 text-brand-600" />
                    <span>Referenced Symptom Analysis ({orig.preferredLanguage || 'English'})</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(orig.symptoms || []).map((s, idx) => (
                      <span key={idx} className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-semibold">
                        {s}
                      </span>
                    ))}
                  </div>
                  <div>Severity: <strong>{orig.severity}</strong> • Duration: <strong>{orig.duration}</strong></div>
                  {orig.isEmergency && (
                    <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 font-semibold">
                      Emergency Flagged: {(orig.emergencyFlags || []).join('; ')}
                    </div>
                  )}
                  {orig.analysisResult?.recommendedNextSteps && (
                    <p className="text-slate-600 leading-relaxed">
                      <strong>Recommended Next Steps:</strong> {orig.analysisResult.recommendedNextSteps}
                    </p>
                  )}
                </div>
              )}

              {/* Referenced Original MedicalReport */}
              {detail.refModel === 'MedicalReport' && orig && (
                <div className="p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-slate-800 flex items-center gap-1.5">
                      <FileText className="w-4 h-4 text-teal-600" />
                      <span>Referenced Medical Report ({orig.reportType})</span>
                    </div>
                    {orig.hasOriginalFile && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenOriginalReportFile(orig._id, orig.fileOriginalName, { download: false })
                          }
                          disabled={fileLoading}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-brand-50 text-brand-700 font-bold border border-brand-200 hover:bg-brand-100 disabled:opacity-50"
                        >
                          <ExternalLink className="w-3 h-3" />
                          <span>View File</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleOpenOriginalReportFile(orig._id, orig.fileOriginalName, { download: true })
                          }
                          disabled={fileLoading}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 font-bold border border-slate-200 hover:bg-slate-200 disabled:opacity-50"
                        >
                          <Download className="w-3 h-3" />
                          <span>Download</span>
                        </button>
                      </div>
                    )}
                  </div>
                  {fileError && <p className="text-rose-600 font-medium">{fileError}</p>}
                  {(orig.extractedParameters || []).length > 0 && (
                    <div className="overflow-x-auto border border-slate-100 rounded-xl">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-slate-50 text-slate-600 border-b border-slate-100">
                            <th className="py-2 px-3">Parameter</th>
                            <th className="py-2 px-3">Value</th>
                            <th className="py-2 px-3">Range</th>
                            <th className="py-2 px-3">Verification</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {orig.extractedParameters.map((p, idx) => (
                            <tr key={idx}>
                              <td className="py-2 px-3 font-semibold text-slate-800">{p.parameterName}</td>
                              <td className="py-2 px-3">{p.value} {p.unit}</td>
                              <td className="py-2 px-3 text-slate-500">{p.referenceRange}</td>
                              <td className="py-2 px-3">
                                {p.userVerified ? (
                                  <span className="text-teal-700 font-semibold">Verified</span>
                                ) : (
                                  <span className="text-amber-700 font-semibold">Pending</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Referenced CareSchedule (Archived / Completed) */}
              {detail.refModel === 'CareSchedule' && orig && (
                <div className="p-4 rounded-2xl border border-slate-200 space-y-3 text-xs">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <CalendarClock className="w-4 h-4 text-teal-600" />
                    <span>Archived Care Schedule ({orig.status})</span>
                  </div>
                  <div>
                    Period: <strong>{new Date(orig.startDate).toLocaleDateString()} – {new Date(orig.endDate).toLocaleDateString()}</strong>
                    {orig.completedOrStoppedAt ? ` • Closed: ${new Date(orig.completedOrStoppedAt).toLocaleDateString()}` : ''}
                    {orig.durationDays ? ` (${orig.durationDays} day(s))` : ''}
                  </div>
                  {(orig.activities || []).length > 0 && (
                    <ul className="list-disc pl-5 space-y-1 text-slate-700">
                      {orig.activities.map((a) => (
                        <li key={a._id}>
                          <strong>{a.activityType === 'MEDICINE' ? `${a.medicineName} ${a.strength}`.trim() : a.title}</strong>
                          {a.dosage || a.frequency ? ` — ${[a.dosage, a.frequency].filter(Boolean).join(', ')}` : ''}
                        </li>
                      ))}
                    </ul>
                  )}
                  <div className="text-slate-500">
                    Preserved logs: {(orig.reminderLogs || []).length} • Recovery check-ins: {(orig.checkIns || []).length}
                  </div>
                </div>
              )}

              {/* Referenced RecoveryCheckIn */}
              {detail.refModel === 'RecoveryCheckIn' && orig && (
                <div className="p-4 rounded-2xl border border-slate-200 space-y-2 text-xs">
                  <div className="font-bold text-slate-800 flex items-center gap-1.5">
                    <HeartHandshake className="w-4 h-4 text-brand-600" />
                    <span>Recovery Check-In Snapshot</span>
                  </div>
                  <div>
                    Trend: <strong>{orig.feelingTrend}</strong> • Intensity: <strong>{orig.intensityChange}</strong> • Symptom present: <strong>{orig.symptomStillPresent ? 'Yes' : 'No'}</strong>
                  </div>
                  {orig.doctorNote && <p className="text-slate-700">Note: {orig.doctorNote}</p>}
                  {orig.clinicalGuidance && <p className="text-slate-600">{orig.clinicalGuidance}</p>}
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-slate-100 bg-white flex justify-end shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
          >
            Close
          </button>
        </div>
      </div>

      <PrivateDocumentPreviewModal
        isOpen={previewDoc.open}
        url={previewDoc.url}
        mimeType={previewDoc.mimeType}
        fileName={previewDoc.fileName}
        onClose={() => {
          if (previewDoc.url) window.URL.revokeObjectURL(previewDoc.url);
          setPreviewDoc({ open: false, url: '', mimeType: '', fileName: '' });
        }}
      />
    </div>
  );
};

export default HistoryDetailModal;
