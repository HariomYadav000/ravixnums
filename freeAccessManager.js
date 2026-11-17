import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ActivityType
} from 'discord.js';
import { isSuperAdmin } from './superAdmin.js';
import { grantTemporaryRole, parseDuration } from './tempRoleManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const CONFIG_FILE = path.join(DATA_DIR, 'free_access_config.json');
const BALANCES_FILE = path.join(DATA_DIR, 'free_access_balances.json');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

const DEFAULT_CONFIG = {
  tag: 'NUMSLAND',
  statusLink: '.gg/numsland',
  supporterRoleId: '1563829486443561050', // Auto-granted immediately when criteria met
  buyerRoleId: '1562869890283741214',
  freeAccessChannelId: '1563999176155467777',
  minutesPer24h: 30, // 30 minutes of access earned per 24 hours online
  minClaimMinutes: 120, // Claim in 2-hour blocks (120 minutes)
  requireTag: true,
  requireStatus: true
};

function loadConfig() {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const raw = fs.readFileSync(CONFIG_FILE, 'utf-8');
      return { ...DEFAULT_CONFIG, ...JSON.parse(raw) };
    }
  } catch (err) {
    console.error('[FreeAccess] Error loading config:', err.message);
  }
  return { ...DEFAULT_CONFIG };
}

let config = loadConfig();

function saveConfig(newConfig) {
  try {
    config = { ...config, ...newConfig };
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(config, null, 2), 'utf-8');
  } catch (err) {
    console.error('[FreeAccess] Error saving config:', err.message);
  }
}

function loadBalances() {
  try {
    if (fs.existsSync(BALANCES_FILE)) {
      const raw = fs.readFileSync(BALANCES_FILE, 'utf-8');
      return JSON.parse(raw) || {};
    }
  } catch (err) {
    console.error('[FreeAccess] Error loading balances:', err.message);
  }
  return {};
}

let balances = loadBalances();

function saveBalances() {
  try {
    fs.writeFileSync(BALANCES_FILE, JSON.stringify(balances, null, 2), 'utf-8');
  } catch (err) {
    console.error('[FreeAccess] Error saving balances:', err.message);
  }
}

/**
 * Check whether a guild member satisfies the supporter criteria right now
 */
export function checkUserCriteria(member) {
  if (!member) {
    return { isValid: false, isOnline: false, hasTag: false, hasStatus: false };
  }

  const presence = member.presence;
  const isOnline = Boolean(presence && presence.status && presence.status !== 'offline');

  // 1. Tag Check: Primary Clan Tag or username/nickname
  let hasTag = false;
  if (!config.requireTag) {
    hasTag = true;
  } else {
    const requiredTag = config.tag.toUpperCase();
    const primaryClan = member.user?.primaryGuild?.clan;
    if (primaryClan && primaryClan.tag && primaryClan.tag.toUpperCase().includes(requiredTag)) {
      hasTag = true;
    }
    const displayName = (member.displayName || '').toUpperCase();
    const username = (member.user.username || '').toUpperCase();
    const globalName = (member.user.globalName || '').toUpperCase();

    if (displayName.includes(requiredTag) || username.includes(requiredTag) || globalName.includes(requiredTag)) {
      hasTag = true;
    }
  }

  // 2. Custom Status Check
  let hasStatus = false;
  let customStatusText = '';

  if (!config.requireStatus) {
    hasStatus = true;
  } else {
    const requiredLink = config.statusLink.toLowerCase();
    const activities = presence?.activities || [];
    const customActivity = activities.find(a => a.type === ActivityType.Custom);

    if (customActivity) {
      customStatusText = (customActivity.state || '').trim();
      if (customStatusText.toLowerCase().includes(requiredLink)) {
        hasStatus = true;
      }
    }
  }

  const isValid = Boolean(isOnline && hasTag && hasStatus);

  return {
    isValid,
    isOnline,
    hasTag,
    hasStatus,
    statusText: customStatusText
  };
}

/**
 * Build the official Supporter Rewards Embed and Buttons
 */
export function buildSupporterRewardsMessage() {
  const embed = new EmbedBuilder()
    .setTitle('✨ Supporter Rewards • Free Access')
    .setDescription(
      `Support Numsland to unlock the <@&${config.buyerRoleId}> role for free and access live numbers!\n\n` +
      '*The system automatically tracks your active time while you fulfill the criteria below.*'
    )
    .setColor(0xFEE75C)
    .addFields(
      {
        name: '📌 Requirements',
        value: [
          `• **Status:** Set your custom status to \`${config.statusLink}\``,
          `• **Server Tag:** Include \`${config.tag}\` in your username or tag`
        ].join('\n'),
        inline: false
      },
      {
        name: '🎁 Rewards',
        value: [
          `• Earn **30 minutes** of free access for every **24 hours** online.`,
          `• Redeemable in **2-hour blocks** (120 min) once your balance allows it.`,
          `• Click **Verify** to validate your profile in real-time.`,
          `• Click **Check Time** to view your balance and claim access.`
        ].join('\n'),
        inline: false
      }
    )
    .setFooter({ text: 'Numsland Supporter Engine • Auto-Tracking Active' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('freeaccess_verify')
      .setLabel('Verify Profile')
      .setStyle(ButtonStyle.Success)
      .setEmoji('✅'),
    new ButtonBuilder()
      .setCustomId('freeaccess_checktime')
      .setLabel('Check Balance')
      .setStyle(ButtonStyle.Primary)
      .setEmoji('⏱️')
  );

  return { embeds: [embed], components: [row] };
}

/**
 * Background loop: increments online time for members who meet the criteria
 */
export function initFreeAccessEngine(client) {
  setInterval(async () => {
    if (!client || !client.isReady()) return;

    for (const guild of client.guilds.cache.values()) {
      try {
        const members = await guild.members.fetch().catch(() => null);
        if (!members) continue;

        let modified = false;

        for (const member of members.values()) {
          if (member.user.bot) continue;

          const criteria = checkUserCriteria(member);
          const uid = member.id;

          // Automatic role assignment/revocation for supporter role
          if (config.supporterRoleId) {
            try {
              if (criteria.isValid) {
                if (!member.roles.cache.has(config.supporterRoleId)) {
                  await member.roles.add(config.supporterRoleId, 'Supporter criteria verified (Numsland tag & status)').catch(() => {});
                }
              } else {
                if (member.roles.cache.has(config.supporterRoleId)) {
                  await member.roles.remove(config.supporterRoleId, 'Supporter criteria lost').catch(() => {});
                }
              }
            } catch (err) {}
          }

          if (criteria.isValid) {
            if (!balances[uid]) {
              balances[uid] = {
                userId: uid,
                userTag: member.user.tag || member.user.username,
                totalOnlineMinutes: 0,
                claimedMinutes: 0,
                lastSeen: Date.now()
              };
            }

            balances[uid].totalOnlineMinutes += 1;
            balances[uid].lastSeen = Date.now();
            balances[uid].userTag = member.user.tag || member.user.username;
            modified = true;
          }
        }

        if (modified) {
          saveBalances();
        }
      } catch (err) {}
    }
  }, 60 * 1000);

  console.log(`[FreeAccess] Engine active. Monitoring supporter requirements for tag "${config.tag}" & link "${config.statusLink}".`);
}

/**
 * Ensure the supporter rewards panel is posted in the configured channel
 */
export async function ensureSupporterPanelDeployed(client) {
  if (!client || !client.isReady() || !config.freeAccessChannelId) return;

  try {
    const channel = await client.channels.fetch(config.freeAccessChannelId).catch(() => null);
    if (!channel || !channel.isTextBased()) {
      console.warn(`[FreeAccess] Target channel ${config.freeAccessChannelId} is not accessible or not text-based.`);
      return;
    }

    const existingMessages = await channel.messages.fetch({ limit: 20 }).catch(() => null);
    const existingPanel = existingMessages?.find(
      m => m.author.id === client.user.id && m.embeds.some(e => e.title?.includes('Supporter Rewards'))
    );

    const payload = buildSupporterRewardsMessage();

    if (existingPanel) {
      await existingPanel.edit(payload);
      console.log(`[FreeAccess] Updated existing Supporter Rewards panel in <#${config.freeAccessChannelId}>.`);
    } else {
      await channel.send(payload);
      console.log(`[FreeAccess] Auto-deployed Supporter Rewards embed to channel <#${config.freeAccessChannelId}>.`);
    }
  } catch (err) {
    console.error('[FreeAccess] Error ensuring supporter panel:', err.message);
  }
}

/**
 * Handle interaction clicks on buttons
 */
export async function handleFreeAccessInteraction(interaction) {
  if (!interaction.isButton()) return false;

  const customId = interaction.customId;

  // 1. VERIFY BUTTON
  if (customId === 'freeaccess_verify') {
    const member = await interaction.guild.members.fetch({ user: interaction.user.id, force: true }).catch(() => null);
    if (!member) {
      return interaction.reply({
        content: '❌ Unable to load your server profile.',
        ephemeral: true
      });
    }

    if (!member.user.primaryGuild) {
      await interaction.client.users.fetch(interaction.user.id, { force: true }).catch(() => null);
    }

    const check = checkUserCriteria(member);

    if (check.isValid && config.supporterRoleId && !member.roles.cache.has(config.supporterRoleId)) {
      await member.roles.add(config.supporterRoleId, 'Supporter criteria verified via button').catch(() => {});
    }

    const embed = new EmbedBuilder()
      .setTitle('🔍 Supporter Verification Result')
      .setColor(check.isValid ? 0x57F287 : 0xED4245)
      .addFields(
        {
          name: '💬 Custom Status',
          value: check.hasStatus
            ? `✅ **Passed**\n• \`${config.statusLink}\` detected.`
            : `❌ **Missing**\n• Set status to: \`${config.statusLink}\`\n*Current: ${check.statusText ? `\`${check.statusText}\`` : '_None_' }*`,
          inline: false
        },
        {
          name: '🏷️ Server Tag',
          value: check.hasTag
            ? `✅ **Passed**\n• \`${config.tag}\` detected.`
            : `❌ **Missing**\n• Include \`${config.tag}\` in your username or nickname.`,
          inline: false
        }
      )
      .setFooter({
        text: check.isValid
          ? '🎉 All criteria met! You are earning free access time.'
          : '⚠️ Adjust your profile to start earning.'
      })
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // 2. CHECK TIME BUTTON
  if (customId === 'freeaccess_checktime') {
    const uid = interaction.user.id;
    const userBalance = balances[uid] || { totalOnlineMinutes: 0, claimedMinutes: 0 };

    const totalMinutes = userBalance.totalOnlineMinutes || 0;
    const claimedMinutes = userBalance.claimedMinutes || 0;

    const totalEarnedMinutes = Math.floor((totalMinutes / 1440) * config.minutesPer24h);
    const availableMinutes = Math.max(0, totalEarnedMinutes - claimedMinutes);

    const daysOnline = Math.floor(totalMinutes / 1440);
    const hoursOnline = Math.floor((totalMinutes % 1440) / 60);
    const minsOnline = totalMinutes % 60;

    const availableHours = (availableMinutes / 60).toFixed(1);
    const minClaimBlock = config.minClaimMinutes || 120; // 2 hours

    const progressPercent = Math.min(100, Math.floor((availableMinutes / minClaimBlock) * 100));
    const fullBlocks = Math.floor(progressPercent / 10);
    const emptyBlocks = 10 - fullBlocks;
    const progressBar = `[${'█'.repeat(fullBlocks)}${'░'.repeat(emptyBlocks)}] ${progressPercent}%`;

    const embed = new EmbedBuilder()
      .setTitle(`⏱️ Supporter Dashboard — @${interaction.user.username}`)
      .setDescription(`Track your supporter online time and claim free access to <@&${config.buyerRoleId}>.`)
      .setColor(availableMinutes >= minClaimBlock ? 0x57F287 : 0x5865F2)
      .addFields(
        {
          name: '⏳ Eligible Online Time',
          value: `**${daysOnline}d ${hoursOnline}h ${minsOnline}m**`,
          inline: true
        },
        {
          name: '🎁 Total Earned',
          value: `**${totalEarnedMinutes} min** (~${(totalEarnedMinutes / 60).toFixed(1)}h)`,
          inline: true
        },
        {
          name: '💎 Available Balance',
          value: `**${availableMinutes} min** (${availableHours}h)`,
          inline: false
        },
        {
          name: `📊 2-Hour Block Progress (${minClaimBlock} min)`,
          value: `\`${progressBar}\`\n*4 days online with tag & status required per 2h block.*`,
          inline: false
        }
      )
      .setFooter({
        text: 'Every 24h online earns 30m Buyer role access'
      })
      .setTimestamp();

    const components = [];
    if (availableMinutes >= minClaimBlock) {
      const claimRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('freeaccess_claim_2h')
          .setLabel('Claim 2h Access')
          .setStyle(ButtonStyle.Success)
          .setEmoji('🔓')
      );
      components.push(claimRow);
    }

    return interaction.reply({ embeds: [embed], components, ephemeral: true });
  }

  // 3. CLAIM 2-HOUR BLOCK BUTTON
  if (customId === 'freeaccess_claim_2h') {
    const uid = interaction.user.id;
    const userBalance = balances[uid];
    if (!userBalance) {
      return interaction.reply({
        content: '❌ No balance record found.',
        ephemeral: true
      });
    }

    const totalEarnedMinutes = Math.floor((userBalance.totalOnlineMinutes / 1440) * config.minutesPer24h);
    const availableMinutes = totalEarnedMinutes - (userBalance.claimedMinutes || 0);

    const minClaimBlock = config.minClaimMinutes || 120;
    if (availableMinutes < minClaimBlock) {
      return interaction.reply({
        content:
          `❌ **Insufficient Balance**\n` +
          `• You have **${availableMinutes}m** available, but **${minClaimBlock}m** (2h) are required.`,
        ephemeral: true
      });
    }

    try {
      const durationMs = minClaimBlock * 60 * 1000;
      const res = await grantTemporaryRole({
        guild: interaction.guild,
        userId: uid,
        roleId: config.buyerRoleId,
        durationMs,
        durationStr: '2h',
        note: 'Supporter Free Access Reward',
        grantedBy: 'Supporter Rewards Engine',
        grantedById: interaction.user.id
      });

      userBalance.claimedMinutes = (userBalance.claimedMinutes || 0) + minClaimBlock;
      saveBalances();

      return interaction.reply({
        content:
          `🎉 **Congratulations!**\n` +
          `Your <@&${config.buyerRoleId}> role is activated for **2 hours**!\n\n` +
          `⏳ **Expires at:** <t:${res.expiresUnix}:F> (<t:${res.expiresUnix}:R>)`,
        ephemeral: true
      });
    } catch (err) {
      console.error('[FreeAccess] Error claiming role:', err.message);
      return interaction.reply({
        content: `❌ An error occurred while granting the role: \`${err.message}\``,
        ephemeral: true
      });
    }
  }

  return false;
}

/**
 * Slash Command definition for /freeaccess
 */
export const freeAccessSlashCommand = new SlashCommandBuilder()
  .setName('freeaccess')
  .setDescription('Configuration and management of Free Access rewards')
  .addSubcommand(sub =>
    sub
      .setName('setup')
      .setDescription('Deploy the interactive Supporter Rewards panel to a channel')
      .addChannelOption(opt =>
        opt.setName('channel').setDescription('Target channel to deploy embed').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('config')
      .setDescription('Update Free Access requirements and rewards')
      .addStringOption(opt =>
        opt.setName('tag').setDescription('Required server tag (e.g. NUMSLAND)').setRequired(false)
      )
      .addStringOption(opt =>
        opt.setName('status').setDescription('Required status link (e.g. .gg/numsland)').setRequired(false)
      )
      .addRoleOption(opt =>
        opt.setName('buyer_role').setDescription('Buyer role awarded (e.g. @Buyer)').setRequired(false)
      )
      .addIntegerOption(opt =>
        opt.setName('minutes_per_24h').setDescription('Access minutes earned per 24h online (default: 30)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('addtime')
      .setDescription('Manually grant online hours to a user')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Target user to credit').setRequired(true)
      )
      .addIntegerOption(opt =>
        opt.setName('hours').setDescription('Number of hours to add').setRequired(true)
      )
  );

/**
 * Handle execution of /freeaccess slash command
 */
export async function handleFreeAccessCommand(interaction) {
  if (!isSuperAdmin(interaction.user?.id) && !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({
      content: '⛔ You must be an Administrator to use this command.',
      ephemeral: true
    });
  }

  const sub = interaction.options.getSubcommand();

  // 1. SETUP SUBCOMMAND
  if (sub === 'setup') {
    const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
    if (!targetChannel.isTextBased()) {
      return interaction.reply({
        content: '❌ Selected channel is not text-based.',
        ephemeral: true
      });
    }

    const payload = buildSupporterRewardsMessage();
    await targetChannel.send(payload);

    return interaction.reply({
      content: `✅ Supporter Rewards panel deployed to <#${targetChannel.id}>!`,
      ephemeral: true
    });
  }

  // 2. CONFIG SUBCOMMAND
  if (sub === 'config') {
    const tag = interaction.options.getString('tag');
    const status = interaction.options.getString('status');
    const role = interaction.options.getRole('buyer_role');
    const rate = interaction.options.getInteger('minutes_per_24h');

    const updates = {};
    if (tag) updates.tag = tag;
    if (status) updates.statusLink = status;
    if (role) updates.buyerRoleId = role.id;
    if (rate && rate > 0) updates.minutesPer24h = rate;

    saveConfig(updates);

    return interaction.reply({
      content: `✅ **Configuration updated:**\n• Tag: \`${config.tag}\`\n• Status: \`${config.statusLink}\`\n• Buyer Role: <@&${config.buyerRoleId}>\n• Rate: \`${config.minutesPer24h} min / 24h\`\n• Min Claim: \`${config.minClaimMinutes} min (2h)\``,
      ephemeral: true
    });
  }

  // 3. ADDTIME SUBCOMMAND
  if (sub === 'addtime') {
    const targetUser = interaction.options.getUser('user');
    const hours = interaction.options.getInteger('hours');

    if (!targetUser || !hours || hours <= 0) {
      return interaction.reply({
        content: '❌ Invalid parameters.',
        ephemeral: true
      });
    }

    const uid = targetUser.id;
    if (!balances[uid]) {
      balances[uid] = {
        userId: uid,
        userTag: targetUser.tag || targetUser.username,
        totalOnlineMinutes: 0,
        claimedMinutes: 0,
        lastSeen: Date.now()
      };
    }

    const addedMinutes = hours * 60;
    balances[uid].totalOnlineMinutes += addedMinutes;
    saveBalances();

    const earnedMinutes = Math.floor((balances[uid].totalOnlineMinutes / 1440) * config.minutesPer24h);
    const available = Math.max(0, earnedMinutes - (balances[uid].claimedMinutes || 0));

    return interaction.reply({
      content: `✅ **${hours} hour(s)** credited to <@${uid}>.\nNew available balance: **${available} min** (~${(available / 60).toFixed(1)}h).`,
      ephemeral: true
    });
  }
}
