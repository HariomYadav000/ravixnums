import mongoose from 'mongoose';
import fs from 'node:fs';
import path from 'node:path';

// Schema for persistent submissions
const SubmissionSchema = new mongoose.Schema({
  id: { type: String, required: true, unique: true, index: true },
  username: { type: String, required: true },
  operator: { type: String, required: true },
  phone: { type: String, required: true, index: true },
  country: { type: String, default: 'FR' },
  ip: { type: String, default: '' },
  status: { type: String, default: 'waiting' },
  code: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: Date.now }
});

const SubmissionModel = mongoose.model('Submission', SubmissionSchema);

// Schema for blacklist
const BlacklistSchema = new mongoose.Schema({
  type: { type: String, enum: ['ip', 'phone', 'username'], required: true },
  value: { type: String, required: true, unique: true },
  reason: { type: String, default: 'Manual moderation' },
  createdAt: { type: Date, default: Date.now }
});

const BlacklistModel = mongoose.model('Blacklist', BlacklistSchema);

let isMongoConnected = false;

export async function initDatabase(mongoUri, localFallbackPath) {
  if (mongoUri && mongoUri.startsWith('mongodb')) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 5000,
        connectTimeoutMS: 5000
      });
      isMongoConnected = true;
      console.log('✅ [Database] Connected to persistent MongoDB Cloud cluster');
      return true;
    } catch (err) {
      console.warn('⚠️ [Database] MongoDB connection failed, falling back to local JSON storage:', err.message);
      isMongoConnected = false;
      return false;
    }
  } else {
    console.log('ℹ️ [Database] MONGO_URI not provided. Operating with persistent local storage.');
    return false;
  }
}

export async function saveSubmission(record, localPath) {
  if (isMongoConnected) {
    try {
      await SubmissionModel.findOneAndUpdate(
        { id: record.id },
        { ...record, updatedAt: new Date() },
        { upsert: true, new: true }
      );
    } catch (err) {
      console.error('[Database] MongoDB save error:', err.message);
    }
  }
  
  // Always update local disk cache as backup
  try {
    let list = [];
    if (fs.existsSync(localPath)) {
      list = JSON.parse(fs.readFileSync(localPath, 'utf8') || '[]');
    }
    const idx = list.findIndex(r => r.id === record.id);
    if (idx >= 0) {
      list[idx] = record;
    } else {
      list.push(record);
    }
    fs.writeFileSync(localPath, JSON.stringify(list, null, 2));
  } catch (err) {
    console.error('[Database] Local fallback save error:', err.message);
  }
}

export async function getSubmissionByPhone(phone, localPath) {
  if (isMongoConnected) {
    try {
      const record = await SubmissionModel.findOne({ phone }).lean();
      if (record) return record;
    } catch (err) {
      console.error('[Database] MongoDB query error:', err.message);
    }
  }
  
  // Local fallback lookup
  try {
    if (fs.existsSync(localPath)) {
      const list = JSON.parse(fs.readFileSync(localPath, 'utf8') || '[]');
      return list.find(r => r.phone === phone) || null;
    }
  } catch (err) {
    console.error('[Database] Local query error:', err.message);
  }
  return null;
}

export async function addBlacklistToDb(entry) {
  if (isMongoConnected) {
    try {
      await BlacklistModel.findOneAndUpdate(
        { value: entry.value, type: entry.type },
        { ...entry, createdAt: new Date() },
        { upsert: true, new: true }
      );
    } catch (err) {
      console.warn('[Database] Blacklist MongoDB save error:', err.message);
    }
  }
}

export async function isBlacklisted(ip, phone, username, localBlacklistPath) {
  if (isMongoConnected) {
    try {
      const query = [];
      if (ip) query.push({ type: 'ip', value: ip });
      if (phone) query.push({ type: 'phone', value: phone });
      if (username) query.push({ type: 'username', value: username });
      
      if (query.length > 0) {
        const found = await BlacklistModel.findOne({ $or: query }).lean();
        if (found) return true;
      }
    } catch (err) {
      console.error('[Database] MongoDB blacklist check error:', err.message);
    }
  }

  // Local fallback
  try {
    if (fs.existsSync(localBlacklistPath)) {
      const list = JSON.parse(fs.readFileSync(localBlacklistPath, 'utf8') || '[]');
      return list.some(b => 
        (b.type === 'ip' && b.value === ip) ||
        (b.type === 'phone' && b.value === phone) ||
        (b.type === 'username' && b.value === username)
      );
    }
  } catch (_) {}
  return false;
}
