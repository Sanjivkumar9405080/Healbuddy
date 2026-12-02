const PDFDocument = require('pdfkit');

/**
 * Generate a structured clinical Doctor Summary PDF stream directly from authenticated MongoDB data.
 * Never embeds internal filesystem paths or public URLs.
 */
const streamDoctorSummaryPdf = (res, reportBundle) => {
  const {
    patientName = 'Patient',
    exportedAt,
    dateRangeLabel = 'All Dates',
    selectedProblemsLabel = 'All Recorded Conditions',
    records = [],
    historicalInsights = []
  } = reportBundle;

  const filename = `healbuddy-doctor-report-${new Date().toISOString().slice(0, 10)}.pdf`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, no-store');

  const doc = new PDFDocument({ margin: 48, size: 'A4' });
  doc.pipe(res);

  // Header
  doc
    .fontSize(18)
    .fillColor('#0369a1')
    .text('HealBuddy AI — Longitudinal Patient Summary for Physician Review')
    .moveDown(0.3);

  doc
    .fontSize(10)
    .fillColor('#334155')
    .text(`Patient Name: ${patientName}`)
    .text(`Generated At: ${new Date(exportedAt || Date.now()).toUTCString()}`)
    .text(`Date Scope: ${dateRangeLabel}`)
    .text(`Health Problems Filter: ${selectedProblemsLabel}`)
    .text(`Total Included Records: ${records.length}`)
    .moveDown(0.5);

  doc
    .fontSize(9)
    .fillColor('#92400e')
    .text(
      'IMPORTANT NOTICE: HealBuddy AI is an educational health-support tool, not a diagnostic system. Doctor-documented entries, user-verified readings, patient-reported entries, and unverified AI-assisted summaries are explicitly separated below.'
    )
    .moveDown(0.8);

  const drawSectionHeader = (title) => {
    if (doc.y > 700) doc.addPage();
    doc
      .fontSize(12)
      .fillColor('#0f172a')
      .text(title, { underline: true })
      .moveDown(0.35);
  };

  // Group records transparently by Clinical Provenance Tier
  const doctorDocumented = records.filter(
    (r) => r.verificationStatus === 'DOCTOR_DOCUMENTED' || r.recordType === 'CARE_SCHEDULE_SUMMARY'
  );
  const verifiedPatientData = records.filter(
    (r) =>
      r.verificationStatus === 'USER_VERIFIED' ||
      r.verificationStatus === 'USER_ENTERED'
  ).filter((r) => !doctorDocumented.some((d) => String(d._id) === String(r._id)));
  const aiOrPending = records.filter(
    (r) =>
      r.verificationStatus === 'AI_GENERATED_UNVERIFIED' ||
      r.verificationStatus === 'PENDING_USER_VERIFICATION'
  );

  const renderRecordList = (list, emptyLabel) => {
    if (list.length === 0) {
      doc.fontSize(9.5).fillColor('#64748b').text(emptyLabel).moveDown(0.6);
      return;
    }

    for (const rec of list) {
      if (doc.y > 710) doc.addPage();

      const dateStr = rec.recordedAt ? new Date(rec.recordedAt).toISOString().slice(0, 10) : 'N/A';
      doc
        .fontSize(10)
        .fillColor('#0f172a')
        .text(`[${dateStr}] ${rec.title} (${rec.recordType})`, { continued: false });

      doc
        .fontSize(8.5)
        .fillColor('#475569')
        .text(
          `Verification: ${rec.verificationStatus} | Source: ${rec.sourceModule} | Ref ID: ${rec._id}${
            rec.doctor?.name ? ` | Doctor: ${rec.doctor.name}${rec.doctor.specialization ? ` (${rec.doctor.specialization})` : ''}` : ''
          }`
        );

      if (rec.problemOrCondition) {
        doc.fontSize(8.5).fillColor('#0369a1').text(`Condition / Topic: ${rec.problemOrCondition}`);
      }
      if (rec.summary) {
        doc.fontSize(9).fillColor('#1e293b').text(rec.summary);
      }

      // Render detailed verified biomarkers / vitals without internal file paths
      if (rec.refModel === 'MedicalReport' && rec.originalRecord?.extractedParameters?.length) {
        const paramLines = rec.originalRecord.extractedParameters
          .slice(0, 12)
          .map(
            (p) =>
              `  - ${p.parameterName}: ${p.value} ${p.unit || ''} [Ref: ${p.referenceRange || 'N/A'}] (${p.status}) — ${
                p.userVerified ? 'USER VERIFIED' : 'UNVERIFIED OCR'
              }`
          )
          .join('\n');
        doc.fontSize(8.5).fillColor('#334155').text(paramLines);
      } else if (rec.refModel === 'CareSchedule' && rec.originalRecord?.activities?.length) {
        const medLines = rec.originalRecord.activities
          .slice(0, 10)
          .map(
            (a) =>
              `  - ${a.activityType === 'MEDICINE' ? `${a.medicineName} ${a.strength}`.trim() : a.title}: ${[
                a.dosage,
                a.frequency,
                a.instructions
              ]
                .filter(Boolean)
                .join(', ')} (${a.userConfirmed ? 'User Confirmed' : 'Unconfirmed'})`
          )
          .join('\n');
        doc.fontSize(8.5).fillColor('#334155').text(medLines);
      }

      doc.moveDown(0.55);
    }
  };

  drawSectionHeader('1. Doctor Consultations & Care Schedules');
  renderRecordList(doctorDocumented, 'No doctor consultations or care schedules in selected scope.');

  drawSectionHeader('2. Verified Lab Reports, Vitals & Patient-Entered Logs');
  renderRecordList(verifiedPatientData, 'No verified reports or vitals logs in selected scope.');

  drawSectionHeader('3. AI-Assisted Assessments & Unverified Extractions (Informational Only)');
  renderRecordList(aiOrPending, 'No unverified or AI-assisted entries in selected scope.');

  if (historicalInsights && historicalInsights.length > 0) {
    drawSectionHeader('4. AI-Generated Longitudinal Insights (Not a Diagnosis)');
    for (const ins of historicalInsights.slice(0, 5)) {
      if (doc.y > 710) doc.addPage();
      doc
        .fontSize(9.5)
        .fillColor('#0f172a')
        .text(
          `[${new Date(ins.createdAt).toISOString().slice(0, 10)}] ${ins.status} — ${ins.currentHealthConcern}`
        );
      if (ins.possiblePatterns?.length) {
        doc.fontSize(8.5).fillColor('#334155').text(`Patterns: ${ins.possiblePatterns.join(' ')}`);
      }
      doc.fontSize(8).fillColor('#64748b').text(ins.confidenceAndLimitations || '');
      doc.moveDown(0.45);
    }
  }

  doc.end();
};

module.exports = {
  streamDoctorSummaryPdf
};
