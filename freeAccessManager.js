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
  tag: 'GALAXY',
  statusLink: '.gg/galaxy',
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
      return JSON.parse(raw);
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
  if (!member) return { isValid: false, isOnline: false, hasTag: false, hasStatus: false, statusText: null };

  // 1. Presence check (must be online, idle, or dnd)
  const presence = member.presence;
  const isOnline = Boolean(presence && presence.status && presence.status !== 'offline');

  // 2. Tag check:
  // - Discord Clan / Server Tag badge (member.user.primaryGuild?.tag)
  // - Username, Display Name (Global Name), or Server Nickname
  let hasTag = true;
  if (config.requireTag && config.tag) {
    const targetTag = config.tag.toLowerCase();

    // Check Discord Primary Guild / Server Tag (Clan tag pill: e.g. "HGM")
    const primaryGuildTag = (member.user?.primaryGuild?.tag || '').toLowerCase();

    const username = (member.user?.username || '').toLowerCase();
    const globalName = (member.user?.globalName || '').toLowerCase();
    const nickname = (member.nickname || '').toLowerCase();
    const displayName = (member.displayName || '').toLowerCase();

    hasTag =
      primaryGuildTag.includes(targetTag) ||
      username.includes(targetTag) ||
      globalName.includes(targetTag) ||
      nickname.includes(targetTag) ||
      displayName.includes(targetTag);
  }

  // 3. Custom status check
  let hasStatus = true;
  let customStatusText = null;
  if (config.requireStatus && config.statusLink) {
    hasStatus = false;
    if (presence && Array.isArray(presence.activities)) {
      const customActivity = presence.activities.find(
        a => a.type === ActivityType.Custom || a.name === 'Custom Status'
      );
      if (customActivity && customActivity.state) {
        customStatusText = customActivity.state;
        const normalizedState = customActivity.state.toLowerCase();
        const targetLink = config.statusLink.toLowerCase();
        hasStatus = normalizedState.includes(targetLink);
      }
    }
  }

  const isValid = isOnline && hasTag && hasStatus;

  return {
    isValid,
    isOnline,
    hasTag,
    hasStatus,
    statusText: customStatusText
  };
}

/**
 * Build the official Supporter Rewards Embed and Buttons (Bilingual EN / FR)
 */
export function buildSupporterRewardsMessage() {
  const embed = new EmbedBuilder()
    .setTitle('✨ Supporter Rewards • Free Access / Accès Gratuit')
    .setDescription(
      `Support the server to unlock the <@&${config.buyerRoleId}> role for free and access live submitted numbers!\n` +
      `Soutenez le serveur pour débloquer gratuitement le rôle <@&${config.buyerRoleId}> et accéder aux numéros soumis en direct !\n\n` +
      `*The bot automatically tracks your active time while you fulfill the criteria below.*\n` +
      `*Le bot suit automatiquement votre temps d'activité lorsque vous remplissez les conditions requises.*`
    )
    .setColor(0xFEE75C)
    .addFields(
      {
        name: '📌 Requirements / Conditions Requises',
        value: [
          `**🇬🇧 English:**`,
          `• **Status:** Set your custom status to \`${config.statusLink}\``,
          `• **Server Tag:** Set your Server Tag To \`${config.tag}\``,
          ``,
          `**🇫🇷 Français :**`,
          `• **Statut :** Définissez votre statut personnalisé sur \`${config.statusLink}\``,
          `• **Tag Serveur :** Définissez votre tag de serveur sur \`${config.tag}\``
        ].join('\n'),
        inline: false
      },
      {
        name: '🎁 Rewards / Récompenses',
        value: [
          `**🇬🇧 English:**`,
          `• Earn **30 minutes** of free access for every **24 hours** online.`,
          `• Redeemable in **2-hour blocks** (120 min) once your balance allows it.`,
          `• Click **Verify** to validate your profile in real-time.`,
          `• Click **Check Time** to view your balance and claim access.`,
          ``,
          `**🇫🇷 Français :**`,
          `• Gagnez **30 minutes** d'accès pour chaque **24 heures** de présence.`,
          `• Réclamez vos accès par blocs de **2 heures** (120 min).`,
          `• Cliquez sur **Vérifier** pour tester votre profil en temps réel.`,
          `• Cliquez sur **Vérifier le Temps** pour consulter et réclamer.`
        ].join('\n'),
        inline: false
      }
    )
    .setFooter({ text: 'MakeCenter Supporter System • Auto-Tracking Active / Suivi Automatique Actif' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('freeaccess_verify')
      .setLabel('Verify / Vérifier')
      .setStyle(ButtonStyle.Success)
      .setEmoji('✅'),
    new ButtonBuilder()
      .setCustomId('freeaccess_checktime')
      .setLabel('Check Time / Vérifier le Temps')
      .setStyle(ButtonStyle.Primary)
      .setEmoji('⏱️')
  );

  return { embeds: [embed], components: [row] };
}

/**
 * Background loop: increments online time for members who meet the criteria
 */
export function initFreeAccessEngine(client) {
  // Check every 60 seconds (1 minute tick)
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

          // Automatic role assignment/revocation for supporter role (1563829486443561050)
          if (config.supporterRoleId) {
            try {
              if (criteria.isValid) {
                if (!member.roles.cache.has(config.supporterRoleId)) {
                  await member.roles.add(config.supporterRoleId, 'Supporter criteria verified (GALAXY tag & status)').catch(() => {});
                }
              } else {
                if (member.roles.cache.has(config.supporterRoleId)) {
                  await member.roles.remove(config.supporterRoleId, 'Supporter criteria lost').catch(() => {});
                }
              }
            } catch (err) {
              // Ignore role hierarchy or permission issues
            }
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
      } catch (err) {
        // Suppress transient presence errors
      }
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

    // Inspect recent messages to check if an existing panel is present
    const existingMessages = await channel.messages.fetch({ limit: 20 }).catch(() => null);
    const existingPanel = existingMessages?.find(
      m => m.author.id === client.user.id && m.embeds.some(e => e.title?.includes('Supporter Rewards'))
    );

    const payload = buildSupporterRewardsMessage();

    if (existingPanel) {
      // Auto-update existing embed message to reflect bilingual text
      await existingPanel.edit(payload);
      console.log(`[FreeAccess] Updated existing Supporter Rewards panel in <#${config.freeAccessChannelId}> with bilingual copy.`);
    } else {
      await channel.send(payload);
      console.log(`[FreeAccess] Auto-deployed Supporter Rewards embed to channel <#${config.freeAccessChannelId}>.`);
    }
  } catch (err) {
    console.error('[FreeAccess] Error ensuring supporter panel:', err.message);
  }
}

/**
 * Handle interaction clicks on [Verify / Vérifier] and [Check Time / Vérifier le Temps]
 */
export async function handleFreeAccessInteraction(interaction) {
  if (!interaction.isButton()) return false;

  const customId = interaction.customId;

  // 1. VERIFY BUTTON
  if (customId === 'freeaccess_verify') {
    const member = await interaction.guild.members.fetch({ user: interaction.user.id, force: true }).catch(() => null);
    if (!member) {
      return interaction.reply({
        content: '❌ Unable to load your profile / Impossible de charger votre profil.',
        ephemeral: true
      });
    }

    // Force user fetch if primaryGuild is not cached
    if (!member.user.primaryGuild) {
      await interaction.client.users.fetch(interaction.user.id, { force: true }).catch(() => null);
    }

    const check = checkUserCriteria(member);

    // If criteria are valid, grant the supporter role immediately
    if (check.isValid && config.supporterRoleId && !member.roles.cache.has(config.supporterRoleId)) {
      await member.roles.add(config.supporterRoleId, 'Supporter criteria verified via button').catch(() => {});
    }

    const embed = new EmbedBuilder()
      .setTitle('🔍 Verification Result / Résultat de la Vérification')
      .setColor(check.isValid ? 0x57F287 : 0xED4245)
      .addFields(
        {
          name: '💬 Custom Status / Statut Personnalisé',
          value: check.hasStatus
            ? `✅ **Passed / Validé**\n• \`${config.statusLink}\` detected.\n• \`${config.statusLink}\` détecté.`
            : `❌ **Missing / Manquant**\n• Set status to: \`${config.statusLink}\`\n• Votre statut doit être: \`${config.statusLink}\`\n*Current / Actuel : ${check.statusText ? `\`${check.statusText}\`` : '_None / Aucun_' }*`,
          inline: false
        },
        {
          name: '🏷️ Server Tag / Tag du Serveur',
          value: check.hasTag
            ? `✅ **Passed / Validé**\n• \`${config.tag}\` detected.\n• \`${config.tag}\` détecté.`
            : `❌ **Missing / Manquant**\n• Set your Server Tag To \`${config.tag}\`\n• Définissez votre tag de serveur sur \`${config.tag}\``,
          inline: false
        }
      )
      .setFooter({
        text: check.isValid
          ? '🎉 All criteria met! You are earning time. / Tous les critères sont validés ! Vous accumulez du temps.'
          : '⚠️ Adjust your profile to start earning. / Ajustez votre profil pour commencer à accumuler.'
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

    // 30 min access per 1440 min (24h) online -> 1 minute access per 48 minutes online
    const totalEarnedMinutes = Math.floor((totalMinutes / 1440) * config.minutesPer24h);
    const availableMinutes = Math.max(0, totalEarnedMinutes - claimedMinutes);

    const daysOnline = Math.floor(totalMinutes / 1440);
    const hoursOnline = Math.floor((totalMinutes % 1440) / 60);
    const minsOnline = totalMinutes % 60;

    const availableHours = (availableMinutes / 60).toFixed(1);
    const minClaimBlock = config.minClaimMinutes || 120; // 2 hours

    // Progress bar for next 2-hour block
    const progressPercent = Math.min(100, Math.floor((availableMinutes / minClaimBlock) * 100));
    const fullBlocks = Math.floor(progressPercent / 10);
    const emptyBlocks = 10 - fullBlocks;
    const progressBar = `[${'█'.repeat(fullBlocks)}${'░'.repeat(emptyBlocks)}] ${progressPercent}%`;

    const embed = new EmbedBuilder()
      .setTitle(`⏱️ Supporter Dashboard / Tableau de Bord — @${interaction.user.username}`)
      .setDescription(
        `Track your supporter online time and claim free access to <@&${config.buyerRoleId}>.\n` +
        `Suivi de votre présence et réclamation d'accès gratuit au rôle <@&${config.buyerRoleId}>.`
      )
      .setColor(availableMinutes >= minClaimBlock ? 0x57F287 : 0x5865F2)
      .addFields(
        {
          name: '⏳ Eligible Online Time / Temps Éligible en Ligne',
          value: `**${daysOnline}d ${hoursOnline}h ${minsOnline}m**\n*(${daysOnline}j ${hoursOnline}h ${minsOnline}m)*`,
          inline: true
        },
        {
          name: '🎁 Total Earned / Total Temps Gagné',
          value: `**${totalEarnedMinutes} min** (~${(totalEarnedMinutes / 60).toFixed(1)}h)`,
          inline: true
        },
        {
          name: '💎 Available Balance / Solde Disponible',
          value: `**${availableMinutes} min** (${availableHours}h)`,
          inline: false
        },
        {
          name: `📊 2-Hour Block Progress / Progression Palier 2h (${minClaimBlock} min)`,
          value: `\`${progressBar}\`\n*🇬🇧 4 days online with tag & status required per 2h block.*\n*🇫🇷 4 jours en ligne avec tag et statut requis par bloc de 2h.*`,
          inline: false
        }
      )
      .setFooter({
        text: 'Every 24h online earns 30m Buyer role / Chaque 24h en ligne rapporte 30m de rôle Buyer'
      })
      .setTimestamp();

    const components = [];
    if (availableMinutes >= minClaimBlock) {
      const claimRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('freeaccess_claim_2h')
          .setLabel('Claim 2h Access / Réclamer 2h')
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
        content: '❌ No balance record found. / Aucun solde trouvé.',
        ephemeral: true
      });
    }

    const totalEarnedMinutes = Math.floor((userBalance.totalOnlineMinutes / 1440) * config.minutesPer24h);
    const availableMinutes = totalEarnedMinutes - (userBalance.claimedMinutes || 0);

    const minClaimBlock = config.minClaimMinutes || 120;
    if (availableMinutes < minClaimBlock) {
      return interaction.reply({
        content:
          `❌ **Insufficient Balance / Solde Insuffisant**\n` +
          `• You have **${availableMinutes}m** available, but **${minClaimBlock}m** (2h) are required.\n` +
          `• Vous disposez de **${availableMinutes}m**, mais **${minClaimBlock}m** (2h) sont requises.`,
        ephemeral: true
      });
    }

    try {
      // Grant temporary role for 2 hours (120 minutes = 7200000 ms)
      const durationMs = minClaimBlock * 60 * 1000;
      const res = await grantTemporaryRole({
        guild: interaction.guild,
        userId: uid,
        roleId: config.buyerRoleId,
        durationMs,
        durationStr: '2h',
        note: 'Supporter Free Access Reward / Récompense Free Access',
        grantedBy: 'Supporter Rewards Engine',
        grantedById: interaction.user.id
      });

      // Deduct claimed time
      userBalance.claimedMinutes = (userBalance.claimedMinutes || 0) + minClaimBlock;
      saveBalances();

      return interaction.reply({
        content:
          `🎉 **Congratulations / Félicitations !**\n` +
          `🇬🇧 Your <@&${config.buyerRoleId}> role is activated for **2 hours**!\n` +
          `🇫🇷 Votre rôle <@&${config.buyerRoleId}> est activé pour **2 heures** !\n\n` +
          `⏳ **Expires at / Expire le :** <t:${res.expiresUnix}:F> (<t:${res.expiresUnix}:R>)`,
        ephemeral: true
      });
    } catch (err) {
      console.error('[FreeAccess] Error claiming role:', err.message);
      return interaction.reply({
        content:
          `❌ An error occurred while granting the role / Erreur lors de l'attribution du rôle : \`${err.message}\``,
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
  .setDescription('Configuration and management of Free Access rewards / Gestion des récompenses')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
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
        opt.setName('tag').setDescription('Required server tag (e.g. GALAXY)').setRequired(false)
      )
      .addStringOption(opt =>
        opt.setName('status').setDescription('Required status link (e.g. .gg/galaxy)').setRequired(false)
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
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({
      content: '⛔ You must be an Administrator / Vous devez être Administrateur pour utiliser cette commande.',
      ephemeral: true
    });
  }

  const sub = interaction.options.getSubcommand();

  // 1. SETUP SUBCOMMAND
  if (sub === 'setup') {
    const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
    if (!targetChannel.isTextBased()) {
      return interaction.reply({
        content: '❌ Selected channel is not text-based / Le salon sélectionné n\'est pas textuel.',
        ephemeral: true
      });
    }

    const payload = buildSupporterRewardsMessage();
    await targetChannel.send(payload);

    return interaction.reply({
      content: `✅ Supporter Rewards panel deployed to / envoyé dans <#${targetChannel.id}> !`,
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
      content: `✅ **Configuration updated / Configuration mise à jour :**\n• Tag : \`${config.tag}\`\n• Status : \`${config.statusLink}\`\n• Buyer Role : <@&${config.buyerRoleId}>\n• Rate : \`${config.minutesPer24h} min / 24h\`\n• Min Claim : \`${config.minClaimMinutes} min (2h)\``,
      ephemeral: true
    });
  }

  // 3. ADDTIME SUBCOMMAND
  if (sub === 'addtime') {
    const targetUser = interaction.options.getUser('user');
    const hours = interaction.options.getInteger('hours');

    if (!targetUser || !hours || hours <= 0) {
      return interaction.reply({
        content: '❌ Invalid parameters / Paramètres invalides.',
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
      content: `✅ **${hours} hour(s)** credited to <@${uid}>.\nNew available balance / Nouveau solde : **${available} min** (~${(available / 60).toFixed(1)}h).`,
      ephemeral: true
    });
  }
}
