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
  tag: 'HIGUMAKI',
  statusLink: '.gg/higumaki',
  buyerRoleId: '1562869890283741214',
  freeAccessChannelId: '1563779382311395428',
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

  // 2. Tag check (username, displayName, or nickname)
  let hasTag = true;
  if (config.requireTag && config.tag) {
    const targetTag = config.tag.toLowerCase();
    const username = (member.user.username || '').toLowerCase();
    const globalName = (member.user.globalName || '').toLowerCase();
    const nickname = (member.nickname || '').toLowerCase();
    hasTag = username.includes(targetTag) || globalName.includes(targetTag) || nickname.includes(targetTag);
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
 * Build the official Supporter Rewards Embed and Buttons
 */
export function buildSupporterRewardsMessage() {
  const embed = new EmbedBuilder()
    .setTitle('✨ Supporter Rewards • Accès Gratuit')
    .setDescription(
      `Soutenez le serveur pour débloquer gratuitement le rôle <@&${config.buyerRoleId}> et accéder aux numéros soumis en direct !\n\nLe bot suit automatiquement votre temps d'activité lorsque vous remplissez les conditions requises.`
    )
    .setColor(0xFEE75C)
    .addFields(
      {
        name: '📌 Conditions Requises',
        value: [
          `• Ajoutez le tag **${config.tag}** dans votre pseudo Discord.`,
          `• Définissez votre statut personnalisé avec **${config.statusLink}**.`,
          `• Restez connecté (En ligne, Absent ou Ne pas déranger) avec ces critères.`
        ].join('\n'),
        inline: false
      },
      {
        name: '🎁 Récompenses',
        value: [
          `• Gagnez **30 minutes** d'accès gratuit pour chaque **24 heures** de présence éligible.`,
          `• Réclamez vos accès par blocs de **2 heures** dès que votre solde le permet (4 jours éligibles par bloc).`,
          `• Cliquez sur **Vérifier** pour valider votre profil en temps réel.`,
          `• Cliquez sur **Vérifier le Temps** pour consulter votre progression et réclamer votre rôle.`
        ].join('\n'),
        inline: false
      }
    )
    .setFooter({ text: 'MakeCenter Free Access • Mise à jour automatique' })
    .setTimestamp();

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setCustomId('freeaccess_verify')
      .setLabel('Vérifier')
      .setStyle(ButtonStyle.Success)
      .setEmoji('✅'),
    new ButtonBuilder()
      .setCustomId('freeaccess_checktime')
      .setLabel('Vérifier le Temps')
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
        // Fetch guild members with presences
        const members = await guild.members.fetch().catch(() => null);
        if (!members) continue;

        let modified = false;

        for (const member of members.values()) {
          if (member.user.bot) continue;

          const criteria = checkUserCriteria(member);
          if (criteria.isValid) {
            const uid = member.id;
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

    // Inspect recent messages to prevent duplicate embed posts
    const existingMessages = await channel.messages.fetch({ limit: 20 }).catch(() => null);
    const alreadyExists = existingMessages?.some(
      m => m.author.id === client.user.id && m.embeds.some(e => e.title?.includes('Supporter Rewards'))
    );

    if (!alreadyExists) {
      const payload = buildSupporterRewardsMessage();
      await channel.send(payload);
      console.log(`[FreeAccess] Auto-deployed Supporter Rewards embed to channel <#${config.freeAccessChannelId}>.`);
    }
  } catch (err) {
    console.error('[FreeAccess] Error ensuring supporter panel:', err.message);
  }
}

/**
 * Handle interaction clicks on [Vérifier] and [Vérifier le Temps]
 */
export async function handleFreeAccessInteraction(interaction) {
  if (!interaction.isButton()) return false;

  const customId = interaction.customId;

  // 1. VERIFY BUTTON
  if (customId === 'freeaccess_verify') {
    const member = await interaction.guild.members.fetch(interaction.user.id).catch(() => null);
    if (!member) {
      return interaction.reply({ content: '❌ Impossible de charger votre profil.', ephemeral: true });
    }

    const check = checkUserCriteria(member);

    const embed = new EmbedBuilder()
      .setTitle('🔍 Résultat de la Vérification')
      .setColor(check.isValid ? 0x57F287 : 0xED4245)
      .addFields(
        {
          name: '🏷️ Tag du Serveur',
          value: check.hasTag
            ? `✅ Présent (**${config.tag}** trouvé dans votre nom)`
            : `❌ Manquant (Veuillez ajouter **${config.tag}** dans votre pseudo)`,
          inline: false
        },
        {
          name: '💬 Statut Personnalisé',
          value: check.hasStatus
            ? `✅ Présent (**${config.statusLink}** détecté)`
            : `❌ Manquant (Votre statut doit contenir **${config.statusLink}**)\n*Statut actuel : ${check.statusText ? `\`${check.statusText}\`` : '_aucun statut_' }*`,
          inline: false
        },
        {
          name: '🟢 Statut en Ligne',
          value: check.isOnline
            ? '✅ En ligne / Actif'
            : '❌ Détecté hors ligne (Assurez-vous de ne pas être en statut invisible)',
          inline: false
        }
      )
      .setFooter({ text: check.isValid ? '🎉 Vos critères sont 100% validés ! Vous accumulez du temps.' : 'Ajustez votre profil Discord pour commencer à accumuler.' })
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
      .setTitle(`⏱️ Tableau de Bord — @${interaction.user.username}`)
      .setDescription(`Suivi de vos heures de soutien pour l'accès gratuit au rôle <@&${config.buyerRoleId}>.`)
      .setColor(availableMinutes >= minClaimBlock ? 0x57F287 : 0x5865F2)
      .addFields(
        {
          name: '⏳ Temps éligible en ligne',
          value: `**${daysOnline} jour(s), ${hoursOnline}h ${minsOnline}m**`,
          inline: true
        },
        {
          name: '🎁 Total temps gagné',
          value: `**${totalEarnedMinutes} minutes** (~${(totalEarnedMinutes / 60).toFixed(1)}h)`,
          inline: true
        },
        {
          name: '💎 Solde disponible à réclamer',
          value: `**${availableMinutes} minute(s)** (${availableHours}h)`,
          inline: false
        },
        {
          name: `📊 Progression vers le palier 2h (${minClaimBlock} min requises)`,
          value: `\`${progressBar}\`\n*(4 jours de présence en ligne avec tag et statut par bloc de 2h)*`,
          inline: false
        }
      )
      .setFooter({ text: 'Chaque 24h en ligne vous rapporte 30 minutes de rôle Buyer' })
      .setTimestamp();

    const components = [];
    if (availableMinutes >= minClaimBlock) {
      const claimRow = new ActionRowBuilder().addComponents(
        new ButtonBuilder()
          .setCustomId('freeaccess_claim_2h')
          .setLabel('🎁 Réclamer 2h d\'Accès Buyer')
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
      return interaction.reply({ content: '❌ Aucun solde disponible trouvé.', ephemeral: true });
    }

    const totalEarnedMinutes = Math.floor((userBalance.totalOnlineMinutes / 1440) * config.minutesPer24h);
    const availableMinutes = totalEarnedMinutes - (userBalance.claimedMinutes || 0);

    const minClaimBlock = config.minClaimMinutes || 120;
    if (availableMinutes < minClaimBlock) {
      return interaction.reply({
        content: `❌ Solde insuffisant. Vous avez **${availableMinutes}m** disponibles, mais **${minClaimBlock}m** (2h) sont requises.`,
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
        note: 'Récompense Free Access Supporter (Palier 2h)',
        grantedBy: 'Supporter Rewards Engine',
        grantedById: interaction.user.id
      });

      // Deduct claimed time
      userBalance.claimedMinutes = (userBalance.claimedMinutes || 0) + minClaimBlock;
      saveBalances();

      return interaction.reply({
        content: `🎉 **Félicitations !** Votre rôle <@&${config.buyerRoleId}> a été activé pour **2 heures**.\nIl expirera automatiquement à <t:${res.expiresUnix}:F> (<t:${res.expiresUnix}:R>). Profitez de votre accès !`,
        ephemeral: true
      });
    } catch (err) {
      console.error('[FreeAccess] Error claiming role:', err.message);
      return interaction.reply({
        content: `❌ Une erreur est survenue lors de l'attribution du rôle: \`${err.message}\``,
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
  .setDescription('Configuration et gestion du système de récompenses Free Access')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand(sub =>
    sub
      .setName('setup')
      .setDescription('Envoyer le message interactif Supporter Rewards dans un salon')
      .addChannelOption(opt =>
        opt.setName('channel').setDescription('Salon cible où envoyer le message').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('config')
      .setDescription('Modifier la configuration du système Free Access')
      .addStringOption(opt =>
        opt.setName('tag').setDescription('Tag requis dans le pseudo (ex: HIGUMAKI)').setRequired(false)
      )
      .addStringOption(opt =>
        opt.setName('status').setDescription('Lien requis dans le statut (ex: .gg/higumaki)').setRequired(false)
      )
      .addRoleOption(opt =>
        opt.setName('buyer_role').setDescription('Rôle Buyer attribué (ex: @Buyer)').setRequired(false)
      )
      .addIntegerOption(opt =>
        opt.setName('minutes_per_24h').setDescription('Minutes gagnées par 24h en ligne (défaut: 30)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('addtime')
      .setDescription('Ajouter manuellement des heures de présence à un utilisateur')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Utilisateur à créditer').setRequired(true)
      )
      .addIntegerOption(opt =>
        opt.setName('hours').setDescription('Nombre d\'heures à ajouter').setRequired(true)
      )
  );

/**
 * Handle execution of /freeaccess slash command
 */
export async function handleFreeAccessCommand(interaction) {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({
      content: '⛔ Vous devez être Administrateur pour utiliser cette commande.',
      ephemeral: true
    });
  }

  const sub = interaction.options.getSubcommand();

  // 1. SETUP SUBCOMMAND
  if (sub === 'setup') {
    const targetChannel = interaction.options.getChannel('channel') || interaction.channel;
    if (!targetChannel.isTextBased()) {
      return interaction.reply({ content: '❌ Le salon sélectionné n\'est pas textuel.', ephemeral: true });
    }

    const payload = buildSupporterRewardsMessage();
    await targetChannel.send(payload);

    return interaction.reply({
      content: `✅ Le panneau **Supporter Rewards** a été envoyé avec succès dans <#${targetChannel.id}> !`,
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
      content: `✅ **Configuration mise à jour :**\n• Tag requis : \`${config.tag}\`\n• Statut requis : \`${config.statusLink}\`\n• Rôle Buyer : <@&${config.buyerRoleId}>\n• Récompense : \`${config.minutesPer24h} min par 24h en ligne\`\n• Paliers de claim : \`${config.minClaimMinutes} min (2h)\``,
      ephemeral: true
    });
  }

  // 3. ADDTIME SUBCOMMAND
  if (sub === 'addtime') {
    const targetUser = interaction.options.getUser('user');
    const hours = interaction.options.getInteger('hours');

    if (!targetUser || !hours || hours <= 0) {
      return interaction.reply({ content: '❌ Paramètres invalides.', ephemeral: true });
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
      content: `✅ **${hours} heure(s)** de présence créditée(s) à <@${uid}>.\nNouveau solde disponible : **${available} minute(s)** (~${(available / 60).toFixed(1)}h d'accès).`,
      ephemeral: true
    });
  }
}
