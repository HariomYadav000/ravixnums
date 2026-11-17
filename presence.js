import { ActivityType, SlashCommandBuilder, PermissionFlagsBits } from 'discord.js';
import { isSuperAdmin } from './superAdmin.js';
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
    name: 'Numsland #1',
    type: ActivityType.Playing
  },
  {
    name: '.gg/numsland',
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
  .setDescription('Modify Discord bot live status and activity')
  .addSubcommand(sub =>
    sub
      .setName('set')
      .setDescription('Set a persistent custom bot status')
      .addStringOption(opt =>
        opt.setName('text').setDescription('Status activity text (e.g. Numsland #1)').setRequired(true)
      )
      .addStringOption(opt =>
        opt
          .setName('activity')
          .setDescription('Discord activity type')
          .setRequired(false)
          .addChoices(
            { name: '🎮 Playing', value: 'Playing' },
            { name: '📺 Watching', value: 'Watching' },
            { name: '🎧 Listening', value: 'Listening' },
            { name: '🏆 Competing', value: 'Competing' }
          )
      )
      .addStringOption(opt =>
        opt
          .setName('state')
          .setDescription('Online presence state (online, idle, dnd)')
          .setRequired(false)
          .addChoices(
            { name: '🟢 Online', value: 'online' },
            { name: '🟡 Idle', value: 'idle' },
            { name: '🔴 Do Not Disturb (DND)', value: 'dnd' }
          )
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('reset')
      .setDescription('Reset to default automatic rotation (Numsland #1 / .gg/numsland)')
  );

/**
 * Handle /status slash command
 */
export async function handleStatusCommand(interaction) {
  if (!isSuperAdmin(interaction.user?.id) &&
      !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator) &&
      !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    return interaction.reply({
      content: '⛔ You need Administrator permissions to modify bot presence.',
      ephemeral: true
    });
  }

  const subcommand = interaction.options.getSubcommand();

  if (subcommand === 'set') {
    const text = interaction.options.getString('text') || interaction.options.getString('texte');
    const activityChoice = interaction.options.getString('activity') || interaction.options.getString('activite') || 'Playing';
    const statusChoice = interaction.options.getString('state') || interaction.options.getString('etat') || 'online';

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
      content: `✅ Status successfully updated:\n• **Activity:** \`${activityChoice}\` **${text}**\n• **State:** \`${statusChoice}\``,
      ephemeral: true
    });
  }

  if (subcommand === 'reset') {
    customOverride = null;
    savePresence(null);
    applyPresence();

    return interaction.reply({
      content: '🔄 Automatic rotation re-activated: `Numsland #1` ↔ `.gg/numsland` (15s cycle).',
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
