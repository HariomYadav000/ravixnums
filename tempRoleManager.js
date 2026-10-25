import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder
} from 'discord.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, 'data');
const TEMP_ROLES_FILE = path.join(DATA_DIR, 'temproles.json');

// Ensure data directory exists
if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

/**
 * Load persisted temporary roles from disk
 */
function loadTempRoles() {
  try {
    if (fs.existsSync(TEMP_ROLES_FILE)) {
      const raw = fs.readFileSync(TEMP_ROLES_FILE, 'utf-8');
      const list = JSON.parse(raw);
      if (Array.isArray(list)) return list;
    }
  } catch (err) {
    console.error('[TempRoles] Error loading temproles.json:', err.message);
  }
  return [];
}

let tempRoles = loadTempRoles();

/**
 * Persist temporary roles array to disk
 */
function persistTempRoles() {
  try {
    fs.writeFileSync(TEMP_ROLES_FILE, JSON.stringify(tempRoles, null, 2), 'utf-8');
  } catch (err) {
    console.error('[TempRoles] Error saving temproles.json:', err.message);
  }
}

/**
 * Parse human duration string into milliseconds
 * Supports: 15m, 2h, 1d, 7d, 30d, 1w, 1mo, 1y
 */
export function parseDuration(input) {
  if (!input || typeof input !== 'string') return null;
  const match = input.trim().match(/^(\d+)\s*(m|min|mins|h|hr|hrs|d|day|days|w|week|weeks|mo|month|months|y|year|years)$/i);
  if (!match) return null;

  const count = parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (isNaN(count) || count <= 0) return null;

  const map = {
    m: 60 * 1000,
    min: 60 * 1000,
    mins: 60 * 1000,
    h: 60 * 60 * 1000,
    hr: 60 * 60 * 1000,
    hrs: 60 * 60 * 1000,
    d: 24 * 60 * 60 * 1000,
    day: 24 * 60 * 60 * 1000,
    days: 24 * 60 * 60 * 1000,
    w: 7 * 24 * 60 * 60 * 1000,
    week: 7 * 24 * 60 * 60 * 1000,
    weeks: 7 * 24 * 60 * 60 * 1000,
    mo: 30 * 24 * 60 * 60 * 1000,
    month: 30 * 24 * 60 * 60 * 1000,
    months: 30 * 24 * 60 * 60 * 1000,
    y: 365 * 24 * 60 * 60 * 1000,
    year: 365 * 24 * 60 * 60 * 1000,
    years: 365 * 24 * 60 * 60 * 1000
  };

  const ms = map[unit];
  if (!ms) return null;
  return count * ms;
}

/**
 * Programmatic helper to grant a temporary role with automatic expiration
 */
export async function grantTemporaryRole({ guild, userId, roleId, durationMs, durationStr, note = 'Récompense Accès Gratuit', grantedBy = 'Système Free Access', grantedById = null }) {
  if (!guild) throw new Error('Serveur introuvable');
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) throw new Error('Membre introuvable sur le serveur');

  const role = await guild.roles.fetch(roleId).catch(() => null);
  if (!role) throw new Error(`Rôle ${roleId} introuvable sur le serveur`);

  const expiresAt = Date.now() + durationMs;
  const expiresUnix = Math.floor(expiresAt / 1000);

  await member.roles.add(role.id, `Rôle temporaire (${durationStr}) : ${note}`);

  const existingIdx = tempRoles.findIndex(
    r => r.guildId === guild.id && r.userId === userId && r.roleId === roleId
  );

  const record = {
    id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    guildId: guild.id,
    userId: userId,
    userTag: member.user.tag || member.user.username,
    roleId: role.id,
    roleName: role.name,
    grantedBy: grantedBy,
    grantedById: grantedById || 'system',
    grantedAt: new Date().toISOString(),
    durationInput: durationStr,
    expiresAt,
    note
  };

  if (existingIdx !== -1) {
    tempRoles[existingIdx] = record;
  } else {
    tempRoles.push(record);
  }
  persistTempRoles();

  // Try to DM the member
  await member.user.send({
    embeds: [
      new EmbedBuilder()
        .setTitle(`🎉 Accès Buyer Activé — ${guild.name}`)
        .setDescription(`Félicitations ! Votre rôle **${role.name}** vient d'être activé grâce à vos heures de soutien.`)
        .setColor(0x00FF88)
        .addFields(
          { name: '⏳ Durée', value: `\`${durationStr}\``, inline: true },
          { name: '⏰ Date d\'expiration', value: `<t:${expiresUnix}:F>\n(<t:${expiresUnix}:R>)`, inline: true },
          { name: '🎁 Motif', value: note, inline: false }
        )
        .setFooter({ text: 'Le rôle sera retiré automatiquement à l\'expiration.' })
        .setTimestamp()
    ]
  }).catch(() => {});

  return { record, expiresUnix, roleName: role.name };
}

/**
 * Slash command definition for /buyer
 */
export const buyerSlashCommand = new SlashCommandBuilder()
  .setName('buyer')
  .setDescription('Gestion des rôles clients avec expiration automatique')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageRoles)
  .addSubcommand(sub =>
    sub
      .setName('add')
      .setDescription('Attribuer un rôle temporaire à un acheteur avec retrait automatique')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Client destinataire').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Rôle client à attribuer').setRequired(true)
      )
      .addStringOption(opt =>
        opt.setName('duration').setDescription('Durée avant expiration (ex: 30m, 2h, 1d, 7d, 30d, 1mo)').setRequired(true)
      )
      .addStringOption(opt =>
        opt.setName('note').setDescription('Note / Référence facture (optionnel)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('remove')
      .setDescription('Retirer manuellement un rôle temporaire avant son expiration')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Client concerné').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Rôle à révoquer').setRequired(true)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('list')
      .setDescription('Lister tous les rôles temporaires actifs et leurs temps restants')
  )
  .addSubcommand(sub =>
    sub
      .setName('check')
      .setDescription('Vérifier les rôles temporaires d\'un client spécifique')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Client à inspecter').setRequired(true)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('freeze')
      .setDescription('Mettre en pause (geler) le décompte du temps d\'un acheteur')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Client concerné').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Rôle à geler (optionnel si un seul rôle actif)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('unfreeze')
      .setDescription('Reprendre (dégeler) le décompte du temps d\'un acheteur')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Client concerné').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Rôle à dégeler (optionnel si un seul rôle gelé)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('freeze_all')
      .setDescription('Mettre en pause (geler) le temps de TOUS les acheteurs actifs du serveur')
  )
  .addSubcommand(sub =>
    sub
      .setName('unfreeze_all')
      .setDescription('Reprendre (dégeler) le temps de TOUS les acheteurs du serveur')
  );

/**
 * Handle execution of /buyer slash command
 */
export async function handleBuyerCommand(interaction, fallbackLogChannelId) {
  if (!interaction.guild) {
    return interaction.reply({
      content: '❌ Cette commande doit être exécutée dans un serveur Discord.',
      ephemeral: true
    });
  }

  // Permission verification
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles) &&
      !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({
      content: '⛔ Vous devez disposer de la permission **Gérer les rôles** pour utiliser cette commande.',
      ephemeral: true
    });
  }

  const subcommand = interaction.options.getSubcommand();

  // 1. ADD SUBCOMMAND
  if (subcommand === 'add') {
    const targetUser = interaction.options.getUser('user');
    const targetRole = interaction.options.getRole('role');
    const durationRaw = interaction.options.getString('duration');
    const note = interaction.options.getString('note') || 'Achat client';

    const durationMs = parseDuration(durationRaw);
    if (!durationMs) {
      return interaction.reply({
        content: `❌ Format de durée invalide: \`${durationRaw}\`.\nUtilisez par exemple: \`30m\`, \`2h\`, \`1d\`, \`7d\`, \`30d\`, \`1mo\`.`,
        ephemeral: true
      });
    }

    // Verify bot hierarchy
    const botMember = await interaction.guild.members.fetchMe().catch(() => null);
    if (!botMember || !botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({
        content: '❌ Le bot n\'a pas la permission **Gérer les rôles** (`MANAGE_ROLES`) sur ce serveur.',
        ephemeral: true
      });
    }

    if (targetRole.position >= botMember.roles.highest.position) {
      return interaction.reply({
        content: `❌ Hiérarchie insuffisante: Le rôle <@&${targetRole.id}> est supérieur ou égal au rôle le plus haut du bot.\nVeuillez monter le rôle du bot au-dessus de <@&${targetRole.id}> dans les **Paramètres du serveur > Rôles**.`,
        ephemeral: true
      });
    }

    // Fetch target guild member
    const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!member) {
      return interaction.reply({
        content: `❌ Impossible de trouver l'utilisateur <@${targetUser.id}> sur ce serveur.`,
        ephemeral: true
      });
    }

    const expiresAt = Date.now() + durationMs;
    const expiresUnix = Math.floor(expiresAt / 1000);

    try {
      // Add role to member
      await member.roles.add(targetRole.id, `Rôle temporaire attribué par ${interaction.user.tag} (expire dans ${durationRaw})`);

      // Update or add entry to temproles store
      const existingIdx = tempRoles.findIndex(
        r => r.guildId === interaction.guildId && r.userId === targetUser.id && r.roleId === targetRole.id
      );

      const record = {
        id: `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        guildId: interaction.guildId,
        userId: targetUser.id,
        userTag: targetUser.tag || targetUser.username,
        roleId: targetRole.id,
        roleName: targetRole.name,
        grantedBy: interaction.user.tag || interaction.user.username,
        grantedById: interaction.user.id,
        grantedAt: new Date().toISOString(),
        durationInput: durationRaw,
        expiresAt,
        note
      };

      if (existingIdx !== -1) {
        tempRoles[existingIdx] = record;
      } else {
        tempRoles.push(record);
      }
      persistTempRoles();

      // DM recipient notification
      await targetUser.send({
        embeds: [
          new EmbedBuilder()
            .setTitle(`🎉 Rôle attribué — ${interaction.guild.name}`)
            .setDescription(`Félicitations ! Vous venez de recevoir le rôle **${targetRole.name}**.`)
            .setColor(0x00FF88)
            .addFields(
              { name: '⏳ Durée', value: `\`${durationRaw}\``, inline: true },
              { name: '⏰ Date d\'expiration', value: `<t:${expiresUnix}:F>\n(<t:${expiresUnix}:R>)`, inline: true },
              { name: '📝 Note', value: note, inline: false }
            )
            .setFooter({ text: 'Le rôle sera retiré automatiquement à l\'expiration.' })
            .setTimestamp()
        ]
      }).catch(() => {
        // Direct messages may be blocked by user privacy settings
      });

      const confirmEmbed = new EmbedBuilder()
        .setTitle('✅ Rôle client attribué avec succès')
        .setColor(0x00FF88)
        .addFields(
          { name: '👤 Client', value: `<@${targetUser.id}> (\`${targetUser.id}\`)`, inline: true },
          { name: '🏷️ Rôle', value: `<@&${targetRole.id}>`, inline: true },
          { name: '⏳ Durée', value: `\`${durationRaw}\``, inline: true },
          { name: '⏰ Expiration', value: `<t:${expiresUnix}:F> (<t:${expiresUnix}:R>)`, inline: false },
          { name: '📋 Note', value: note, inline: false }
        )
        .setFooter({ text: `Attribué par @${interaction.user.tag}` })
        .setTimestamp();

      return interaction.reply({ embeds: [confirmEmbed] });
    } catch (err) {
      console.error('[TempRoles] Error granting role:', err);
      return interaction.reply({
        content: `❌ Échec lors de l'attribution du rôle: \`${err.message}\``,
        ephemeral: true
      });
    }
  }

  // 2. REMOVE SUBCOMMAND
  if (subcommand === 'remove') {
    const targetUser = interaction.options.getUser('user');
    const targetRole = interaction.options.getRole('role');

    const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (member && member.roles.cache.has(targetRole.id)) {
      await member.roles.remove(targetRole.id, `Révocation anticipée par ${interaction.user.tag}`).catch(() => {});
    }

    const initialLen = tempRoles.length;
    tempRoles = tempRoles.filter(
      r => !(r.guildId === interaction.guildId && r.userId === targetUser.id && r.roleId === targetRole.id)
    );

    if (tempRoles.length !== initialLen) {
      persistTempRoles();
    }

    return interaction.reply({
      content: `✅ Le rôle <@&${targetRole.id}> a été retiré de <@${targetUser.id}> et supprimé du registre d'expiration.`,
      ephemeral: true
    });
  }

  // 3. LIST SUBCOMMAND
  if (subcommand === 'list') {
    const serverRoles = tempRoles.filter(r => r.guildId === interaction.guildId);

    if (serverRoles.length === 0) {
      return interaction.reply({
        content: 'ℹ️ Aucun rôle temporaire actif n\'est enregistré sur ce serveur.',
        ephemeral: true
      });
    }

    const lines = serverRoles.map((r, i) => {
      if (r.isFrozen) {
        const remainingMs = Math.max(0, r.frozenRemainingMs || 0);
        const mins = Math.floor(remainingMs / 60000);
        const hours = (mins / 60).toFixed(1);
        return `**${i + 1}.** <@${r.userId}> → <@&${r.roleId}>\n   └ 🧊 **GELÉ (EN PAUSE)** | Temps restant préservé: \`${hours}h\` (\`${mins}m\`)`;
      }
      const expiresUnix = Math.floor(r.expiresAt / 1000);
      return `**${i + 1}.** <@${r.userId}> → <@&${r.roleId}>\n   └ Expire: <t:${expiresUnix}:R> (<t:${expiresUnix}:f>) | Attribué par: \`${r.grantedBy}\``;
    });

    const embed = new EmbedBuilder()
      .setTitle(`📋 Rôles temporaires actifs (${serverRoles.length})`)
      .setDescription(lines.join('\n\n').substring(0, 4000))
      .setColor(0xFF7700)
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // 4. CHECK SUBCOMMAND
  if (subcommand === 'check') {
    const targetUser = interaction.options.getUser('user');
    const userRoles = tempRoles.filter(r => r.guildId === interaction.guildId && r.userId === targetUser.id);

    if (userRoles.length === 0) {
      return interaction.reply({
        content: `ℹ️ Aucun rôle temporaire actif trouvé pour <@${targetUser.id}>.`,
        ephemeral: true
      });
    }

    const lines = userRoles.map((r, i) => {
      if (r.isFrozen) {
        const remainingMs = Math.max(0, r.frozenRemainingMs || 0);
        const mins = Math.floor(remainingMs / 60000);
        const hours = (mins / 60).toFixed(1);
        return `**${i + 1}.** <@&${r.roleId}>\n   └ 🧊 **STATUT: GELÉ (PAUSE)**\n   └ Temps restant préservé: \`${hours}h\` (\`${mins}m\`)\n   └ Note: \`${r.note || 'N/A'}\``;
      }
      const expiresUnix = Math.floor(r.expiresAt / 1000);
      return `**${i + 1}.** <@&${r.roleId}>\n   └ Expire: <t:${expiresUnix}:R> (<t:${expiresUnix}:f>)\n   └ Note: \`${r.note || 'N/A'}\``;
    });

    const embed = new EmbedBuilder()
      .setTitle(`🔍 Rôles temporaires de @${targetUser.tag || targetUser.username}`)
      .setDescription(lines.join('\n\n'))
      .setColor(0x00A2FF)
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // 5. FREEZE SUBCOMMAND
  if (subcommand === 'freeze') {
    const targetUser = interaction.options.getUser('user');
    const targetRole = interaction.options.getRole('role');

    const matches = tempRoles.filter(
      r => r.guildId === interaction.guildId && r.userId === targetUser.id && (!targetRole || r.roleId === targetRole.id)
    );

    if (matches.length === 0) {
      return interaction.reply({
        content: `❌ Aucun rôle temporaire actif trouvé pour <@${targetUser.id}>${targetRole ? ` avec le rôle <@&${targetRole.id}>` : ''}.`,
        ephemeral: true
      });
    }

    const now = Date.now();
    let frozenCount = 0;

    for (const r of matches) {
      if (!r.isFrozen) {
        // Calculate exact remaining milliseconds from this instant
        const remaining = Math.max(0, r.expiresAt - now);
        r.isFrozen = true;
        r.frozenRemainingMs = remaining;
        r.frozenAt = new Date().toISOString();
        r.frozenBy = interaction.user.tag || interaction.user.username;
        frozenCount++;
      }
    }

    if (frozenCount === 0) {
      return interaction.reply({
        content: `ℹ️ Le(s) rôle(s) de <@${targetUser.id}> sont déjà tous en état gelé (en pause).`,
        ephemeral: true
      });
    }

    persistTempRoles();

    const roleMentions = matches.map(m => `<@&${m.roleId}>`).join(', ');
    const firstRemaining = matches[0].frozenRemainingMs;
    const minsLeft = Math.floor(firstRemaining / 60000);
    const hoursLeft = (minsLeft / 60).toFixed(1);

    return interaction.reply({
      content: `🧊 **Rôle(s) gelé(s) avec succès pour <@${targetUser.id}> !**\n• Rôle(s) : ${roleMentions}\n• Temps restant mis en pause : **${hoursLeft}h** (\`${minsLeft} minutes\`)\n• Le décompte du temps d'expiration est arrêté. Utilisez \`/buyer unfreeze\` pour le relancer.`,
      ephemeral: false
    });
  }

  // 6. UNFREEZE SUBCOMMAND
  if (subcommand === 'unfreeze') {
    const targetUser = interaction.options.getUser('user');
    const targetRole = interaction.options.getRole('role');

    const matches = tempRoles.filter(
      r => r.guildId === interaction.guildId && r.userId === targetUser.id && (!targetRole || r.roleId === targetRole.id) && r.isFrozen
    );

    if (matches.length === 0) {
      return interaction.reply({
        content: `❌ Aucun rôle temporaire gelé trouvé pour <@${targetUser.id}>${targetRole ? ` avec le rôle <@&${targetRole.id}>` : ''}.`,
        ephemeral: true
      });
    }

    const now = Date.now();
    for (const r of matches) {
      const remaining = r.frozenRemainingMs || 60000;
      r.expiresAt = now + remaining;
      r.isFrozen = false;
      delete r.frozenRemainingMs;
      delete r.frozenAt;
      delete r.frozenBy;
    }

    persistTempRoles();

    const roleMentions = matches.map(m => `<@&${m.roleId}>`).join(', ');
    const newExpiresUnix = Math.floor(matches[0].expiresAt / 1000);

    return interaction.reply({
      content: `🔥 **Rôle(s) dégelé(s) pour <@${targetUser.id}> !**\n• Rôle(s) : ${roleMentions}\n• Le décompte a repris.\n• Nouvelle date d'expiration : <t:${newExpiresUnix}:F> (<t:${newExpiresUnix}:R>)`,
      ephemeral: false
    });
  }

  // 7. FREEZE ALL SUBCOMMAND
  if (subcommand === 'freeze_all') {
    const serverRoles = tempRoles.filter(r => r.guildId === interaction.guildId);

    if (serverRoles.length === 0) {
      return interaction.reply({
        content: 'ℹ️ Aucun rôle temporaire actif trouvé sur ce serveur à geler.',
        ephemeral: true
      });
    }

    const now = Date.now();
    let newlyFrozenCount = 0;

    for (const r of serverRoles) {
      if (!r.isFrozen) {
        const remaining = Math.max(0, r.expiresAt - now);
        r.isFrozen = true;
        r.frozenRemainingMs = remaining;
        r.frozenAt = new Date().toISOString();
        r.frozenBy = interaction.user.tag || interaction.user.username;
        newlyFrozenCount++;
      }
    }

    if (newlyFrozenCount === 0) {
      return interaction.reply({
        content: 'ℹ️ Tous les rôles temporaires de ce serveur sont déjà gelés.',
        ephemeral: true
      });
    }

    persistTempRoles();

    return interaction.reply({
      content: `🧊 **SUCCÈS : ${newlyFrozenCount} rôle(s) temporaire(s) ont été gelés (en pause) sur l'ensemble du serveur !**\n• Le temps restant de tous les clients a été sauvegardé.\n• Les décomptes d'expiration sont arrêtés.\n• Utilisez \`/buyer unfreeze_all\` lorsque vous souhaitez relancer les timers de tout le monde.`,
      ephemeral: false
    });
  }

  // 8. UNFREEZE ALL SUBCOMMAND
  if (subcommand === 'unfreeze_all') {
    const frozenRoles = tempRoles.filter(r => r.guildId === interaction.guildId && r.isFrozen);

    if (frozenRoles.length === 0) {
      return interaction.reply({
        content: 'ℹ️ Aucun rôle temporaire gelé n\'est actuellement en pause sur ce serveur.',
        ephemeral: true
      });
    }

    const now = Date.now();
    for (const r of frozenRoles) {
      const remaining = r.frozenRemainingMs || 60000;
      r.expiresAt = now + remaining;
      r.isFrozen = false;
      delete r.frozenRemainingMs;
      delete r.frozenAt;
      delete r.frozenBy;
    }

    persistTempRoles();

    return interaction.reply({
      content: `🔥 **SUCCÈS : ${frozenRoles.length} rôle(s) temporaire(s) ont été dégelés sur le serveur !**\n• Les décomptes de tous les acheteurs ont repris avec leur temps préservé restant.`,
      ephemeral: false
    });
  }
}

/**
 * Scan and revoke expired temporary roles
 */
export async function checkExpiredRoles(client, fallbackLogChannelId) {
  if (!client || !client.isReady()) return;

  const now = Date.now();
  // Filter only expired roles that are NOT frozen
  const expired = tempRoles.filter(r => !r.isFrozen && r.expiresAt <= now);
  if (expired.length === 0) return;

  for (const entry of expired) {
    try {
      const guild = await client.guilds.fetch(entry.guildId).catch(() => null);
      if (!guild) {
        // Guild inaccessible, remove entry
        tempRoles = tempRoles.filter(r => r.id !== entry.id);
        continue;
      }

      const member = await guild.members.fetch(entry.userId).catch(() => null);
      if (member && member.roles.cache.has(entry.roleId)) {
        await member.roles.remove(entry.roleId, 'Rôle temporaire expiré').catch(err => {
          console.error(`[TempRoles] Failed to remove expired role ${entry.roleId} from user ${entry.userId}:`, err.message);
        });

        // Notify user via DM
        await member.user.send({
          embeds: [
            new EmbedBuilder()
              .setTitle(`⌛ Expiration de rôle — ${guild.name}`)
              .setDescription(`Votre rôle temporaire **${entry.roleName || 'Client'}** a expiré et a été automatiquement retiré.`)
              .setColor(0xFF3333)
              .setFooter({ text: 'Merci pour votre confiance. Contactez le staff pour renouveler.' })
              .setTimestamp()
          ]
        }).catch(() => {});
      }

      // Log expiration in staff/log channel if available
      if (fallbackLogChannelId) {
        const logChannel = await client.channels.fetch(fallbackLogChannelId).catch(() => null);
        if (logChannel && logChannel.isTextBased()) {
          const logEmbed = new EmbedBuilder()
            .setTitle('⌛ Rôle client expiré & retiré')
            .setColor(0xAA0000)
            .addFields(
              { name: '👤 Utilisateur', value: `<@${entry.userId}> (\`${entry.userId}\`)`, inline: true },
              { name: '🏷️ Rôle', value: `<@&${entry.roleId}>`, inline: true },
              { name: '⏳ Durée initiale', value: `\`${entry.durationInput || 'N/A'}\``, inline: true },
              { name: '📋 Note', value: entry.note || 'N/A', inline: false }
            )
            .setTimestamp();
          await logChannel.send({ embeds: [logEmbed] }).catch(() => {});
        }
      }

      // Clean from memory
      tempRoles = tempRoles.filter(r => r.id !== entry.id);
      console.log(`[TempRoles] Removed expired role ${entry.roleName} (${entry.roleId}) from user ${entry.userId}`);
    } catch (err) {
      console.error(`[TempRoles] Error processing expired role for ${entry.userId}:`, err.message);
      // Remove anyway to avoid infinite stuck loop on corrupt records
      tempRoles = tempRoles.filter(r => r.id !== entry.id);
    }
  }

  persistTempRoles();
}

/**
 * Initialize temporary roles background watchdog loop
 */
export function initTempRoleEngine(client, fallbackLogChannelId) {
  // Check immediately upon startup
  checkExpiredRoles(client, fallbackLogChannelId);

  // Run periodic sweep every 30 seconds
  setInterval(() => {
    checkExpiredRoles(client, fallbackLogChannelId);
  }, 30 * 1000);

  console.log(`[TempRoles] Watchdog engine active. Monitoring ${tempRoles.length} temporary role assignment(s).`);
}
