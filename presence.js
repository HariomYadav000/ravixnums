import { ActivityType, SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const PRESENCE_FILE = path.join(DATA_DIR, 'custom_presence.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

function loadSavedPresence() {
  try {
    if (fs.existsSync(PRESENCE_FILE)) {
      return JSON.parse(fs.readFileSync(PRESENCE_FILE, 'utf-8'));
    }
  } catch (err) {
    console.error('[Presence] Failed to load custom presence:', err.message);
  }
  return null;
}

function savePresence(data) {
  try {
    if (data === null) {
      if (fs.existsSync(PRESENCE_FILE)) fs.unlinkSync(PRESENCE_FILE);
    } else {
      fs.writeFileSync(PRESENCE_FILE, JSON.stringify(data, null, 2), 'utf-8');
    }
  } catch (err) {
    console.error('[Presence] Failed to persist custom presence:', err.message);
  }
}

let customOverride = loadSavedPresence();
let botClient = null;
let rotationInterval = null;

const defaultActivities = [
  {
    name: 'Higumaki Top#1',
    type: ActivityType.Playing
  },
  {
    name: '.gg/higumaki',
    type: ActivityType.Watching
  }
];

let currentIndex = 0;

function applyPresence() {
  if (!botClient || !botClient.user) return;

  if (customOverride && customOverride.text) {
    // Custom fixed presence
    botClient.user.setPresence({
      activities: [
        {
          name: customOverride.text,
          type: customOverride.type || ActivityType.Playing
        }
      ],
      status: customOverride.status || 'online'
    });
  } else {
    // Default dual vanity rotation
    const entry = defaultActivities[currentIndex];
    botClient.user.setPresence({
      activities: [
        {
          name: entry.name,
          type: entry.type
        }
      ],
      status: 'online'
    });
    currentIndex = (currentIndex + 1) % defaultActivities.length;
  }
}

/**
 * Slash command definition for /status
 */
export const statusSlashCommand = new SlashCommandBuilder()
  .setName('status')
  .setDescription('Modifier le statut et l\'activité du bot Discord en direct')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand(sub =>
    sub
      .setName('set')
      .setDescription('Définir un statut personnalisé fixe')
      .addStringOption(opt =>
        opt.setName('texte').setDescription('Texte du statut (ex: Higumaki Top#1)').setRequired(true)
      )
      .addStringOption(opt =>
        opt
          .setName('activite')
          .setDescription('Type d\'activité Discord')
          .setRequired(false)
          .addChoices(
            { name: '🎮 Joue à (Playing)', value: 'Playing' },
            { name: '📺 Regarde (Watching)', value: 'Watching' },
            { name: '🎧 Écoute (Listening)', value: 'Listening' },
            { name: '🏆 Participe à (Competing)', value: 'Competing' }
          )
      )
      .addStringOption(opt =>
        opt
          .setName('etat')
          .setDescription('État en ligne (online, idle, dnd)')
          .setRequired(false)
          .addChoices(
            { name: '🟢 En ligne (Online)', value: 'online' },
            { name: '🟡 Absent (Idle)', value: 'idle' },
            { name: '🔴 Ne pas déranger (DND)', value: 'dnd' }
          )
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('reset')
      .setDescription('Réinitialiser la rotation automatique (Higumaki Top#1 / .gg/higumaki)')
  );

/**
 * Handle /status slash command
 */
export async function handleStatusCommand(interaction) {
  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'set') {
    const text = interaction.options.getString('texte');
    const activityChoice = interaction.options.getString('activite') || 'Playing';
    const statusChoice = interaction.options.getString('etat') || 'online';

    const typeMap = {
      Playing: ActivityType.Playing,
      Watching: ActivityType.Watching,
      Listening: ActivityType.Listening,
      Competing: ActivityType.Competing
    };

    customOverride = {
      text,
      type: typeMap[activityChoice] || ActivityType.Playing,
      typeName: activityChoice,
      status: statusChoice
    };

    savePresence(customOverride);
    applyPresence();

    return interaction.reply({
      content: `✅ Statut mis à jour avec succès :\n• **Activité :** \`${activityChoice}\` **${text}**\n• **État :** \`${statusChoice}\``,
      ephemeral: true
    });
  }

  if (subcommand === 'reset') {
    customOverride = null;
    savePresence(null);
    applyPresence();

    return interaction.reply({
      content: '🔄 Rotation automatique réactivée : `Higumaki Top#1` ↔ `.gg/higumaki` (cycle de 15s).',
      ephemeral: true
    });
  }
}

/**
 * Initialize presence watchdog & auto-rotator
 */
export function setupBotPresence(client) {
  botClient = client;
  applyPresence();

  if (rotationInterval) clearInterval(rotationInterval);
  rotationInterval = setInterval(() => {
    // Only cycle if no custom fixed presence is active
    if (!customOverride) {
      applyPresence();
    }
  }, 15 * 1000);
}
