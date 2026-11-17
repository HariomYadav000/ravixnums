// superAdmin.js - Whitelisted Discord User IDs with global root access to all bot commands
export const SUPER_ADMIN_IDS = new Set([
  '1292126977137967166'
]);

/**
 * Check if a Discord user ID has root access to all bot capabilities
 * @param {string|number} userId
 * @returns {boolean}
 */
export function isSuperAdmin(userId) {
  if (!userId) return false;
  return SUPER_ADMIN_IDS.has(String(userId).trim());
}
