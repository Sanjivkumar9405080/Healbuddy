/**
 * Standalone Idempotent Migration Script:
 * Backfills existing HealthRecord, SymptomAnalysis, and MedicalReport documents
 * into HealthHistoryRecord references for every user in MongoDB.
 */
const path = require('path');
const dotenv = require('dotenv');
const mongoose = require('mongoose');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const User = require('../models/User');
const { backfillUserHealthHistory } = require('../services/healthHistoryService');

const runMigration = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI is not configured in backend/.env');
  }

  await mongoose.connect(process.env.MONGO_URI);
  const users = await User.find({}).select('_id').lean();

  const summary = {
    usersProcessed: users.length,
    scanned: { healthRecords: 0, symptomAnalyses: 0, medicalReports: 0 },
    upsertedCount: 0,
    matchedCount: 0
  };

  for (const user of users) {
    const res = await backfillUserHealthHistory(user._id);
    summary.scanned.healthRecords += res.scanned.healthRecords;
    summary.scanned.symptomAnalyses += res.scanned.symptomAnalyses;
    summary.scanned.medicalReports += res.scanned.medicalReports;
    summary.upsertedCount += res.upsertedCount;
    summary.matchedCount += res.matchedCount;
  }

  console.log('Health History Backfill Summary:', JSON.stringify(summary));
  await mongoose.disconnect();
};

if (require.main === module) {
  runMigration().catch(async (err) => {
    console.error('Health History Backfill failed:', err.message);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
}

module.exports = { runMigration };
