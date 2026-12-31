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
 * Format remaining milliseconds into clean human-readable string
 */
export function formatRemainingTime(ms) {
  if (ms <= 0) return '0 minutes';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);

  const parts = [];
  if (days > 0) parts.push(`${days}d`);
  if (hours > 0) parts.push(`${hours}h`);
  if (minutes > 0 || parts.length === 0) parts.push(`${minutes}m`);
  return parts.join(' ');
}

/**
 * Auto-resolve Buyer role from guild if role option was omitted
 */
export function resolveBuyerRole(guild, roleOption) {
  if (roleOption) return roleOption;
  const envRoleId = process.env.DISCORD_BUYER_ROLE_ID || '1562869890283741214';
  if (envRoleId && guild.roles.cache.has(envRoleId)) {
    return guild.roles.cache.get(envRoleId);
  }
  const byName = guild.roles.cache.find(r => /buyer|client/i.test(r.name));
  if (byName) return byName;
  return null;
}

/**
 * Programmatic helper to grant a temporary role with automatic expiration
 */
export async function grantTemporaryRole({ guild, userId, roleId, durationMs, durationStr, note = 'Paid Buyer Access', grantedBy = 'Staff System', grantedById = null }) {
  if (!guild) throw new Error('Guild not found');
  const member = await guild.members.fetch(userId).catch(() => null);
  if (!member) throw new Error('Member not found in guild');

  const role = await guild.roles.fetch(roleId).catch(() => null);
  if (!role) throw new Error(`Role ${roleId} not found in guild`);

  const existingIdx = tempRoles.findIndex(
    r => r.guildId === guild.id && r.userId === userId && r.roleId === roleId
  );

  let expiresAt = null;
  let wasExtended = false;

  if (existingIdx !== -1) {
    const existing = tempRoles[existingIdx];
    wasExtended = true;
    if (existing.isFrozen) {
      existing.frozenRemainingMs = (existing.frozenRemainingMs || 0) + durationMs;
      expiresAt = Date.now() + existing.frozenRemainingMs;
    } else {
      expiresAt = Math.max(existing.expiresAt, Date.now()) + durationMs;
    }
  } else {
    expiresAt = Date.now() + durationMs;
  }

  const expiresUnix = Math.floor(expiresAt / 1000);

  await member.roles.add(role.id, `Temporary role (${durationStr}): ${note}`);

  const record = {
    id: existingIdx !== -1 ? tempRoles[existingIdx].id : `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    guildId: guild.id,
    userId: userId,
    userTag: member.user.tag || member.user.username,
    roleId: role.id,
    roleName: role.name,
    grantedBy: grantedBy,
    grantedById: grantedById || 'system',
    grantedAt: existingIdx !== -1 ? tempRoles[existingIdx].grantedAt : new Date().toISOString(),
    durationInput: wasExtended ? `${tempRoles[existingIdx].durationInput || ''} + ${durationStr}` : durationStr,
    expiresAt,
    note: wasExtended ? `${tempRoles[existingIdx].note || ''} | ${note}` : note
  };

  if (existingIdx !== -1) {
    tempRoles[existingIdx] = record;
  } else {
    tempRoles.push(record);
  }
  persistTempRoles();

  // DM the member
  await member.user.send({
    embeds: [
      new EmbedBuilder()
        .setTitle(`🎉 Buyer Access Activated — ${guild.name}`)
        .setDescription(`Congratulations! Your role **${role.name}** has been ${wasExtended ? 'extended' : 'activated'}.`)
        .setColor(0x00FF88)
        .addFields(
          { name: wasExtended ? '➕ Added Duration' : '⏳ Duration', value: `\`${durationStr}\``, inline: true },
          { name: '⏰ Expiration Date', value: `<t:${expiresUnix}:F>\n(<t:${expiresUnix}:R>)`, inline: true },
          { name: '🎁 Plan / Reason', value: note, inline: false }
        )
        .setFooter({ text: 'Role will be revoked automatically upon expiration.' })
        .setTimestamp()
    ]
  }).catch(() => {});

  return { record, expiresUnix, roleName: role.name, wasExtended };
}

/**
 * Slash command definition for /buyer
 */
export const buyerSlashCommand = new SlashCommandBuilder()
  .setName('buyer')
  .setDescription('Manage client temporary roles with auto-expiration')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addSubcommand(sub =>
    sub
      .setName('add')
      .setDescription('Grant or renew a buyer temporary role (auto-extends if active)')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Target user').setRequired(true)
      )
      .addStringOption(opt =>
        opt.setName('duration').setDescription('Duration before expiration (e.g. 30m, 2h, 1d, 7d, 30d, 1mo)').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Role to grant (optional: defaults to @Buyer)').setRequired(false)
      )
      .addStringOption(opt =>
        opt.setName('note').setDescription('Note / Invoice reference (optional)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('extend')
      .setDescription('Add additional time to an active paid buyer subscription')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Target paid buyer').setRequired(true)
      )
      .addStringOption(opt =>
        opt.setName('duration').setDescription('Additional duration to add (e.g. 7d, 30d, 2h)').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Role to extend (optional if only one active)').setRequired(false)
      )
      .addStringOption(opt =>
        opt.setName('note').setDescription('Note / Invoice reference (optional)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('remove')
      .setDescription('Manually revoke a temporary role before expiration')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Target user').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Role to revoke').setRequired(true)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('list')
      .setDescription('List all active temporary roles and remaining times')
  )
  .addSubcommand(sub =>
    sub
      .setName('check')
      .setDescription('Check temporary roles for a specific user')
      .addUserOption(opt =>
        opt.setName('user').setDescription('User to inspect').setRequired(true)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('freeze')
      .setDescription('Pause (freeze) countdown for a user')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Target user').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Role to freeze (optional if only one active)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('unfreeze')
      .setDescription('Resume (unfreeze) countdown for a user')
      .addUserOption(opt =>
        opt.setName('user').setDescription('Target user').setRequired(true)
      )
      .addRoleOption(opt =>
        opt.setName('role').setDescription('Role to unfreeze (optional if only one frozen)').setRequired(false)
      )
  )
  .addSubcommand(sub =>
    sub
      .setName('freeze_all')
      .setDescription('Pause (freeze) temporary timers for ALL active buyers in the guild')
  )
  .addSubcommand(sub =>
    sub
      .setName('unfreeze_all')
      .setDescription('Resume (unfreeze) temporary timers for ALL active buyers in the guild')
  );

/**
 * Slash command definition for /check-time (Accessible to all buyers)
 */
export const checkTimeSlashCommand = new SlashCommandBuilder()
  .setName('check-time')
  .setDescription('Check your remaining buyer subscription time')
  .setDefaultMemberPermissions(PermissionFlagsBits.Administrator)
  .addUserOption(opt =>
    opt.setName('user').setDescription('Inspect user subscription (Staff only)').setRequired(false)
  );

/**
 * Handle execution of /check-time slash command
 */
export async function handleCheckTimeCommand(interaction) {
  if (!interaction.guild) {
    return interaction.reply({
      content: '❌ This command must be executed inside a Discord server.',
      ephemeral: true
    });
  }

  const userOption = interaction.options.getUser('user');
  let targetUser = interaction.user;

  if (userOption && userOption.id !== interaction.user.id) {
    const isStaff =
      interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles) ||
      interaction.memberPermissions?.has(PermissionFlagsBits.Administrator);
    if (!isStaff) {
      return interaction.reply({
        content: '⛔ You can only check your own subscription time.',
        ephemeral: true
      });
    }
    targetUser = userOption;
  }

  const userRoles = tempRoles.filter(
    r => r.guildId === interaction.guildId && r.userId === targetUser.id
  );

  if (userRoles.length === 0) {
    const isSelf = targetUser.id === interaction.user.id;
    return interaction.reply({
      content: isSelf
        ? '❌ You do not have an active buyer subscription in this server.\nIf you recently purchased or believe this is an error, please contact staff.'
        : `ℹ️ No active temporary roles found for <@${targetUser.id}>.`,
      ephemeral: true
    });
  }

  const now = Date.now();
  const embed = new EmbedBuilder()
    .setTitle(`👑 Buyer Subscription Status — ${interaction.guild.name}`)
    .setColor(0x00FF88)
    .setThumbnail(targetUser.displayAvatarURL({ dynamic: true }))
    .setDescription(`Subscription status for <@${targetUser.id}>:`)
    .setTimestamp();

  for (const r of userRoles) {
    if (r.isFrozen) {
      const remainingMs = Math.max(0, r.frozenRemainingMs || 0);
      embed.addFields({
        name: `🏷️ ${r.roleName || 'Buyer'} (<@&${r.roleId}>)`,
        value: [
          `• **Status:** 🧊 **FROZEN (Paused)**`,
          `• **Preserved Time:** \`${formatRemainingTime(remainingMs)}\``,
          `• **Plan / Note:** \`${r.note || 'Paid Subscription'}\``,
          `• **Note:** Expiry countdown is paused by staff.`
        ].join('\n'),
        inline: false
      });
    } else {
      const remainingMs = Math.max(0, r.expiresAt - now);
      const expiresUnix = Math.floor(r.expiresAt / 1000);
      const grantedUnix = Math.floor(new Date(r.grantedAt || now).getTime() / 1000);
      embed.addFields({
        name: `🏷️ ${r.roleName || 'Buyer'} (<@&${r.roleId}>)`,
        value: [
          `• **Status:** 🟢 **Active**`,
          `• **Remaining Time:** \`${formatRemainingTime(remainingMs)}\` (<t:${expiresUnix}:R>)`,
          `• **Expiration Date:** <t:${expiresUnix}:F>`,
          `• **Activated:** <t:${grantedUnix}:d>`,
          `• **Plan / Note:** \`${r.note || 'Paid Subscription'}\``
        ].join('\n'),
        inline: false
      });
    }
  }

  embed.setFooter({ text: 'Ravix Buyer Engine • Automated Expiration System' });

  return interaction.reply({
    embeds: [embed],
    ephemeral: true
  });
}

/**
 * Handle execution of /buyer slash command
 */
export async function handleBuyerCommand(interaction, fallbackLogChannelId) {
  if (!interaction.guild) {
    return interaction.reply({
      content: '❌ This command must be executed inside a Discord server.',
      ephemeral: true
    });
  }

  // Permission verification
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageRoles) &&
      !interaction.memberPermissions?.has(PermissionFlagsBits.Administrator)) {
    return interaction.reply({
      content: '⛔ You need the **Manage Roles** permission to use this command.',
      ephemeral: true
    });
  }

  const subcommand = interaction.options.getSubcommand();

  // 1. ADD SUBCOMMAND (Improved: auto-resolves Buyer role and preserves/extends existing time)
  if (subcommand === 'add') {
    const targetUser = interaction.options.getUser('user');
    const roleOpt = interaction.options.getRole('role');
    const durationRaw = interaction.options.getString('duration');
    const note = interaction.options.getString('note') || 'Client Purchase';

    const targetRole = resolveBuyerRole(interaction.guild, roleOpt);
    if (!targetRole) {
      return interaction.reply({
        content: '❌ No role was specified and default Buyer role could not be resolved.\nPlease specify the role using the `role` parameter.',
        ephemeral: true
      });
    }

    const durationMs = parseDuration(durationRaw);
    if (!durationMs) {
      return interaction.reply({
        content: `❌ Invalid duration format: \`${durationRaw}\`.\nExamples: \`30m\`, \`2h\`, \`1d\`, \`7d\`, \`30d\`, \`1mo\`.`,
        ephemeral: true
      });
    }

    // Verify bot hierarchy
    const botMember = await interaction.guild.members.fetchMe().catch(() => null);
    if (!botMember || !botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
      return interaction.reply({
        content: '❌ Bot lacks **Manage Roles** (`MANAGE_ROLES`) permission in this server.',
        ephemeral: true
      });
    }

    if (targetRole.position >= botMember.roles.highest.position) {
      return interaction.reply({
        content: `❌ Role hierarchy error: Role <@&${targetRole.id}> is higher than or equal to bot's highest role.\nPlease move bot's role above <@&${targetRole.id}> in **Server Settings > Roles**.`,
        ephemeral: true
      });
    }

    // Fetch target guild member
    const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (!member) {
      return interaction.reply({
        content: `❌ Could not find user <@${targetUser.id}> in this server.`,
        ephemeral: true
      });
    }

    const existingIdx = tempRoles.findIndex(
      r => r.guildId === interaction.guildId && r.userId === targetUser.id && r.roleId === targetRole.id
    );

    let wasExtended = false;
    let oldExpiresUnix = null;
    let expiresAt = null;

    if (existingIdx !== -1) {
      const existing = tempRoles[existingIdx];
      wasExtended = true;
      if (existing.isFrozen) {
        existing.frozenRemainingMs = (existing.frozenRemainingMs || 0) + durationMs;
        expiresAt = Date.now() + existing.frozenRemainingMs;
      } else {
        oldExpiresUnix = Math.floor(existing.expiresAt / 1000);
        // Add additional duration onto their existing time so nothing is lost
        expiresAt = Math.max(existing.expiresAt, Date.now()) + durationMs;
      }
    } else {
      expiresAt = Date.now() + durationMs;
    }

    const expiresUnix = Math.floor(expiresAt / 1000);

    try {
      // Add role to member
      await member.roles.add(targetRole.id, `Temporary role granted by ${interaction.user.tag} (duration: ${durationRaw})`);

      const record = {
        id: existingIdx !== -1 ? tempRoles[existingIdx].id : `${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
        guildId: interaction.guildId,
        userId: targetUser.id,
        userTag: targetUser.tag || targetUser.username,
        roleId: targetRole.id,
        roleName: targetRole.name,
        grantedBy: interaction.user.tag || interaction.user.username,
        grantedById: interaction.user.id,
        grantedAt: existingIdx !== -1 ? tempRoles[existingIdx].grantedAt : new Date().toISOString(),
        durationInput: wasExtended ? `${tempRoles[existingIdx].durationInput || ''} + ${durationRaw}` : durationRaw,
        expiresAt,
        note: wasExtended && note !== 'Client Purchase' ? `${tempRoles[existingIdx].note || ''} | ${note}` : note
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
            .setTitle(`🎉 ${wasExtended ? 'Buyer Subscription Extended' : 'Buyer Access Activated'} — ${interaction.guild.name}`)
            .setDescription(wasExtended
              ? `Your role **${targetRole.name}** has been extended by **${durationRaw}**!`
              : `Congratulations! Your role **${targetRole.name}** has been activated.`
            )
            .setColor(0x00FF88)
            .addFields(
              { name: wasExtended ? '➕ Added Duration' : '⏳ Duration', value: `\`${durationRaw}\``, inline: true },
              { name: '⏰ Expiration Date', value: `<t:${expiresUnix}:F>\n(<t:${expiresUnix}:R>)`, inline: true },
              { name: '📝 Note', value: note, inline: false }
            )
            .setFooter({ text: 'Role will be revoked automatically upon expiration.' })
            .setTimestamp()
        ]
      }).catch(() => {});

      const confirmEmbed = new EmbedBuilder()
        .setTitle(wasExtended ? '✅ Buyer Subscription Successfully Extended' : '✅ Temporary Role Successfully Granted')
        .setColor(0x00FF88)
        .addFields(
          { name: '👤 Buyer', value: `<@${targetUser.id}> (\`${targetUser.id}\`)`, inline: true },
          { name: '🏷️ Role', value: `<@&${targetRole.id}>`, inline: true },
          { name: wasExtended ? '➕ Added Time' : '⏳ Duration', value: `\`${durationRaw}\``, inline: true }
        );

      if (wasExtended && oldExpiresUnix) {
        confirmEmbed.addFields(
          { name: '⏮️ Previous Expiry', value: `<t:${oldExpiresUnix}:F>`, inline: true }
        );
      }

      confirmEmbed.addFields(
        { name: '⏰ New Expiration', value: `<t:${expiresUnix}:F> (<t:${expiresUnix}:R>)`, inline: false },
        { name: '📋 Note', value: note, inline: false }
      )
      .setFooter({ text: `Processed by @${interaction.user.tag}` })
      .setTimestamp();

      return interaction.reply({ embeds: [confirmEmbed] });
    } catch (err) {
      console.error('[TempRoles] Error granting/extending role:', err);
      return interaction.reply({
        content: `❌ Failed to grant role: \`${err.message}\``,
        ephemeral: true
      });
    }
  }

  // 2. EXTEND SUBCOMMAND (Dedicated: strictly for active paid buyers)
  if (subcommand === 'extend') {
    const targetUser = interaction.options.getUser('user');
    const durationRaw = interaction.options.getString('duration');
    const roleOpt = interaction.options.getRole('role');
    const note = interaction.options.getString('note') || 'Subscription Extension';

    const durationMs = parseDuration(durationRaw);
    if (!durationMs) {
      return interaction.reply({
        content: `❌ Invalid duration format: \`${durationRaw}\`.\nExamples: \`30m\`, \`2h\`, \`1d\`, \`7d\`, \`30d\`, \`1mo\`.`,
        ephemeral: true
      });
    }

    // Filter active buyer roles for target
    const matches = tempRoles.filter(
      r => r.guildId === interaction.guildId && r.userId === targetUser.id && (!roleOpt || r.roleId === roleOpt.id)
    );

    if (matches.length === 0) {
      return interaction.reply({
        content: `❌ **Cannot extend:** <@${targetUser.id}> does not have an active paid buyer subscription${roleOpt ? ` for <@&${roleOpt.id}>` : ''}.\nThis command is exclusively for active paid buyers. Use \`/buyer add\` to create a new subscription.`,
        ephemeral: true
      });
    }

    const record = matches[0];
    const oldExpiresUnix = record.isFrozen ? null : Math.floor(record.expiresAt / 1000);

    if (record.isFrozen) {
      record.frozenRemainingMs = (record.frozenRemainingMs || 0) + durationMs;
      record.expiresAt = Date.now() + record.frozenRemainingMs;
    } else {
      record.expiresAt = Math.max(record.expiresAt, Date.now()) + durationMs;
    }

    record.durationInput = `${record.durationInput || ''} + ${durationRaw}`;
    if (note) {
      record.note = record.note ? `${record.note} | ${note}` : note;
    }

    persistTempRoles();

    const newExpiresUnix = Math.floor(record.expiresAt / 1000);

    // DM notification
    await targetUser.send({
      embeds: [
        new EmbedBuilder()
          .setTitle(`🎉 Buyer Subscription Extended — ${interaction.guild.name}`)
          .setDescription(`Your subscription for **${record.roleName || 'Buyer'}** has been extended by **${durationRaw}**!`)
          .setColor(0x00FF88)
          .addFields(
            { name: '➕ Added Time', value: `\`+${durationRaw}\``, inline: true },
            { name: '⏰ New Expiration Date', value: `<t:${newExpiresUnix}:F>\n(<t:${newExpiresUnix}:R>)`, inline: true },
            { name: '📝 Note', value: note, inline: false }
          )
          .setFooter({ text: 'Thank you for your continued business!' })
          .setTimestamp()
      ]
    }).catch(() => {});

    const confirmEmbed = new EmbedBuilder()
      .setTitle('✅ Additional Time Successfully Added')
      .setColor(0x00FF88)
      .addFields(
        { name: '👤 Buyer', value: `<@${targetUser.id}> (\`${targetUser.id}\`)`, inline: true },
        { name: '🏷️ Role', value: `<@&${record.roleId}>`, inline: true },
        { name: '➕ Added Time', value: `\`+${durationRaw}\``, inline: true }
      );

    if (oldExpiresUnix) {
      confirmEmbed.addFields(
        { name: '⏮️ Previous Expiry', value: `<t:${oldExpiresUnix}:F>`, inline: true }
      );
    }

    confirmEmbed.addFields(
      { name: '⏰ New Expiration', value: `<t:${newExpiresUnix}:F> (<t:${newExpiresUnix}:R>)`, inline: false },
      { name: '📋 Note', value: note, inline: false }
    )
    .setFooter({ text: `Extended by @${interaction.user.tag}` })
    .setTimestamp();

    return interaction.reply({ embeds: [confirmEmbed] });
  }

  // 3. REMOVE SUBCOMMAND
  if (subcommand === 'remove') {
    const targetUser = interaction.options.getUser('user');
    const targetRole = interaction.options.getRole('role');

    const member = await interaction.guild.members.fetch(targetUser.id).catch(() => null);
    if (member && member.roles.cache.has(targetRole.id)) {
      await member.roles.remove(targetRole.id, `Early revocation by ${interaction.user.tag}`).catch(() => {});
    }

    const initialLen = tempRoles.length;
    tempRoles = tempRoles.filter(
      r => !(r.guildId === interaction.guildId && r.userId === targetUser.id && r.roleId === targetRole.id)
    );

    if (tempRoles.length !== initialLen) {
      persistTempRoles();
    }

    return interaction.reply({
      content: `✅ Role <@&${targetRole.id}> removed from <@${targetUser.id}> and cleaned from expiry register.`,
      ephemeral: true
    });
  }

  // 4. LIST SUBCOMMAND
  if (subcommand === 'list') {
    const serverRoles = tempRoles.filter(r => r.guildId === interaction.guildId);

    if (serverRoles.length === 0) {
      return interaction.reply({
        content: 'ℹ️ No active temporary roles registered in this server.',
        ephemeral: true
      });
    }

    const lines = serverRoles.map((r, i) => {
      if (r.isFrozen) {
        const remainingMs = Math.max(0, r.frozenRemainingMs || 0);
        return `**${i + 1}.** <@${r.userId}> → <@&${r.roleId}>\n   └ 🧊 **FROZEN (PAUSED)** | Preserved time: \`${formatRemainingTime(remainingMs)}\``;
      }
      const expiresUnix = Math.floor(r.expiresAt / 1000);
      return `**${i + 1}.** <@${r.userId}> → <@&${r.roleId}>\n   └ Expires: <t:${expiresUnix}:R> (<t:${expiresUnix}:f>) | Granted by: \`${r.grantedBy}\``;
    });

    const embed = new EmbedBuilder()
      .setTitle(`📋 Active Temporary Roles (${serverRoles.length})`)
      .setDescription(lines.join('\n\n').substring(0, 4000))
      .setColor(0xFF7700)
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // 5. CHECK SUBCOMMAND
  if (subcommand === 'check') {
    const targetUser = interaction.options.getUser('user');
    const userRoles = tempRoles.filter(r => r.guildId === interaction.guildId && r.userId === targetUser.id);

    if (userRoles.length === 0) {
      return interaction.reply({
        content: `ℹ️ No active temporary roles found for <@${targetUser.id}>.`,
        ephemeral: true
      });
    }

    const lines = userRoles.map((r, i) => {
      if (r.isFrozen) {
        const remainingMs = Math.max(0, r.frozenRemainingMs || 0);
        return `**${i + 1}.** <@&${r.roleId}>\n   └ 🧊 **STATUS: FROZEN (PAUSED)**\n   └ Preserved time: \`${formatRemainingTime(remainingMs)}\`\n   └ Note: \`${r.note || 'N/A'}\``;
      }
      const expiresUnix = Math.floor(r.expiresAt / 1000);
      return `**${i + 1}.** <@&${r.roleId}>\n   └ Expires: <t:${expiresUnix}:R> (<t:${expiresUnix}:f>)\n   └ Note: \`${r.note || 'N/A'}\``;
    });

    const embed = new EmbedBuilder()
      .setTitle(`🔍 Temporary Roles for @${targetUser.tag || targetUser.username}`)
      .setDescription(lines.join('\n\n'))
      .setColor(0x00A2FF)
      .setTimestamp();

    return interaction.reply({ embeds: [embed], ephemeral: true });
  }

  // 6. FREEZE SUBCOMMAND
  if (subcommand === 'freeze') {
    const targetUser = interaction.options.getUser('user');
    const targetRole = interaction.options.getRole('role');

    const matches = tempRoles.filter(
      r => r.guildId === interaction.guildId && r.userId === targetUser.id && (!targetRole || r.roleId === targetRole.id)
    );

    if (matches.length === 0) {
      return interaction.reply({
        content: `❌ No active temporary roles found for <@${targetUser.id}>${targetRole ? ` with role <@&${targetRole.id}>` : ''}.`,
        ephemeral: true
      });
    }

    const now = Date.now();
    let frozenCount = 0;

    for (const r of matches) {
      if (!r.isFrozen) {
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
        content: `ℹ️ Role(s) for <@${targetUser.id}> are already frozen.`,
        ephemeral: true
      });
    }

    persistTempRoles();

    const roleMentions = matches.map(m => `<@&${m.roleId}>`).join(', ');
    const firstRemaining = matches[0].frozenRemainingMs;

    return interaction.reply({
      content: `🧊 **Role(s) successfully frozen for <@${targetUser.id}>!**\n• Role(s): ${roleMentions}\n• Preserved remaining time: **${formatRemainingTime(firstRemaining)}**\n• Expiry countdown is paused. Use \`/buyer unfreeze\` to resume.`,
      ephemeral: false
    });
  }

  // 7. UNFREEZE SUBCOMMAND
  if (subcommand === 'unfreeze') {
    const targetUser = interaction.options.getUser('user');
    const targetRole = interaction.options.getRole('role');

    const matches = tempRoles.filter(
      r => r.guildId === interaction.guildId && r.userId === targetUser.id && (!targetRole || r.roleId === targetRole.id) && r.isFrozen
    );

    if (matches.length === 0) {
      return interaction.reply({
        content: `❌ No frozen temporary roles found for <@${targetUser.id}>${targetRole ? ` with role <@&${targetRole.id}>` : ''}.`,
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
      content: `🔥 **Role(s) unfrozen for <@${targetUser.id}>!**\n• Role(s): ${roleMentions}\n• Expiry countdown resumed.\n• New expiration date: <t:${newExpiresUnix}:F> (<t:${newExpiresUnix}:R>)`,
      ephemeral: false
    });
  }

  // 8. FREEZE ALL SUBCOMMAND
  if (subcommand === 'freeze_all') {
    const serverRoles = tempRoles.filter(r => r.guildId === interaction.guildId);

    if (serverRoles.length === 0) {
      return interaction.reply({
        content: 'ℹ️ No active temporary roles found on this server to freeze.',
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
        content: 'ℹ️ All temporary roles in this server are already frozen.',
        ephemeral: true
      });
    }

    persistTempRoles();

    return interaction.reply({
      content: `🧊 **SUCCESS: ${newlyFrozenCount} temporary role(s) frozen across the server!**\n• Preserved remaining time for all buyers.\n• Expiry countdowns are stopped.\n• Use \`/buyer unfreeze_all\` when ready to resume timers.`,
      ephemeral: false
    });
  }

  // 9. UNFREEZE ALL SUBCOMMAND
  if (subcommand === 'unfreeze_all') {
    const frozenRoles = tempRoles.filter(r => r.guildId === interaction.guildId && r.isFrozen);

    if (frozenRoles.length === 0) {
      return interaction.reply({
        content: 'ℹ️ No frozen temporary roles are currently paused in this server.',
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
      content: `🔥 **SUCCESS: ${frozenRoles.length} temporary role(s) unfrozen!**\n• Timers resumed for all buyers with preserved remaining time.`,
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
        tempRoles = tempRoles.filter(r => r.id !== entry.id);
        continue;
      }

      const member = await guild.members.fetch(entry.userId).catch(() => null);
      if (member && member.roles.cache.has(entry.roleId)) {
        await member.roles.remove(entry.roleId, 'Temporary role expired').catch(err => {
          console.error(`[TempRoles] Failed to remove expired role ${entry.roleId} from user ${entry.userId}:`, err.message);
        });

        // Notify user via DM
        await member.user.send({
          embeds: [
            new EmbedBuilder()
              .setTitle(`⌛ Role Expired — ${guild.name}`)
              .setDescription(`Your temporary role **${entry.roleName || 'Client'}** has expired and has been automatically revoked.`)
              .setColor(0xFF3333)
              .setFooter({ text: 'Thank you for your business. Contact staff to renew.' })
              .setTimestamp()
          ]
        }).catch(() => {});
      }

      // Log expiration in staff/log channel if available
      if (fallbackLogChannelId) {
        const logChannel = await client.channels.fetch(fallbackLogChannelId).catch(() => null);
        if (logChannel && logChannel.isTextBased()) {
          const logEmbed = new EmbedBuilder()
            .setTitle('⌛ Temporary Role Expired & Revoked')
            .setColor(0xAA0000)
            .addFields(
              { name: '👤 User', value: `<@${entry.userId}> (\`${entry.userId}\`)`, inline: true },
              { name: '🏷️ Role', value: `<@&${entry.roleId}>`, inline: true },
              { name: '⏳ Initial Duration', value: `\`${entry.durationInput || 'N/A'}\``, inline: true },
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
      tempRoles = tempRoles.filter(r => r.id !== entry.id);
    }
  }

  persistTempRoles();
}

/**
 * Initialize temporary roles background watchdog loop
 */
export function initTempRoleEngine(client, fallbackLogChannelId) {
  checkExpiredRoles(client, fallbackLogChannelId);

  setInterval(() => {
    checkExpiredRoles(client, fallbackLogChannelId);
  }, 30 * 1000);

  console.log(`[TempRoles] Watchdog engine active. Monitoring ${tempRoles.length} temporary role assignment(s).`);
}
