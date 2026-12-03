'use strict'

const config = require('../config/appConfig')

let cache = { at: 0, rows: [] }
const cleanHash = (v) => typeof v === 'string' && /^[a-zA-Z0-9_]{2,100}$/.test(v) ? v : ''
const colour = (n) => {
  const v = Number(n) || 0
  return v ? `#${v.toString(16).padStart(6, '0').slice(-6)}` : ''
}

async function discordGet(path) {
  if (!config.discordBot.token) return null
  const r = await fetch(`https://discord.com/api/v10${path}`, {
    headers: { Authorization: `Bot ${config.discordBot.token}`, Accept: 'application/json' },
    signal: AbortSignal.timeout(6000),
  })
  if (!r.ok) return null
  return r.json()
}

async function enrichTeam(input) {
  const team = Array.isArray(input) ? input.filter((x) => x && x.enabled !== false).slice(0, 20) : []
  if (!team.length) return []
  if (cache.at > Date.now() - 60000 && cache.rows.length === team.length && cache.rows.every((x, i) => x.discordId === team[i].discordId && x.role === team[i].role && x.roleId === team[i].roleId && x.roleColor === team[i].roleColor && x.roleMode === team[i].roleMode)) return cache.rows

  let roles = []
  if (config.discordGuildId && config.discordBot.token) {
    const guildRoles = await discordGet(`/guilds/${encodeURIComponent(config.discordGuildId)}/roles`).catch(() => null)
    if (Array.isArray(guildRoles)) roles = guildRoles.filter((r) => r && r.id)
  }
  const roleMap = new Map(roles.map((r) => [String(r.id), r]))
  const rows = await Promise.all(team.map(async (entry) => {
    let member = null
    if (config.discordGuildId && config.discordBot.token) {
      member = await discordGet(`/guilds/${encodeURIComponent(config.discordGuildId)}/members/${encodeURIComponent(entry.discordId)}`).catch(() => null)
    }
    let user = member && member.user
    if (!user && config.discordBot.token) user = await discordGet(`/users/${encodeURIComponent(entry.discordId)}`).catch(() => null)
    const hash = cleanHash(user && user.avatar)
    const avatar = hash ? `https://cdn.discordapp.com/avatars/${entry.discordId}/${hash}.${hash.startsWith('a_') ? 'gif' : 'png'}?size=256` : ''
    const memberRoles = member && Array.isArray(member.roles)
      ? member.roles.map((id) => roleMap.get(String(id))).filter(Boolean).sort((a, b) => (b.position || 0) - (a.position || 0))
      : []
    const memberRole = (entry.roleId && memberRoles.find((r) => String(r.id) === String(entry.roleId))) || memberRoles[0] || null
    const role = entry.roleMode === 'discord' ? (memberRole && memberRole.name || entry.role || 'Ekip Üyesi') : (entry.role || 'Ekip Üyesi')
    const roleColor = entry.roleColor || (entry.roleMode === 'discord' && memberRole ? colour(memberRole.color) : '') || '#9b7bff'
    const username = String((user && (user.global_name || user.username)) || `Discord üyesi`).slice(0, 64)
    return { discordId: entry.discordId, username, avatar, role, roleColor }
  }))
  cache = { at: Date.now(), rows }
  return rows
}

async function getTeamEditorData(discordId) {
  if (!/^\d{17,20}$/.test(String(discordId || ''))) throw new Error('Geçerli bir Discord kullanıcı ID’si girin.')
  if (!config.discordBot.token || !config.discordGuildId) throw new Error('Discord otomatik çekme için DISCORD_BOT_TOKEN ve DISCORD_GUILD_ID ayarlanmalıdır.')
  const [member, roles] = await Promise.all([
    discordGet(`/guilds/${encodeURIComponent(config.discordGuildId)}/members/${encodeURIComponent(discordId)}`),
    discordGet(`/guilds/${encodeURIComponent(config.discordGuildId)}/roles`),
  ])
  if (!Array.isArray(roles)) throw new Error('Discord rolleri alınamadı. Botun sunucuya erişimini kontrol edin.')
  let user = member && member.user
  if (!user) user = await discordGet(`/users/${encodeURIComponent(discordId)}`)
  if (!user) throw new Error('Discord kullanıcısı bulunamadı. ID ve bot erişimini kontrol edin.')
  const hash = cleanHash(user.avatar)
  const avatar = hash ? `https://cdn.discordapp.com/avatars/${discordId}/${hash}.${hash.startsWith('a_') ? 'gif' : 'png'}?size=256` : ''
  const memberRoleIds = member && Array.isArray(member.roles) ? member.roles.map(String) : []
  return {
    profile: { discordId: String(discordId), username: String(user.global_name || user.username || 'Discord üyesi').slice(0, 64), avatar },
    roles: roles.filter((r) => r && r.id)
      .sort((a, b) => (b.position || 0) - (a.position || 0))
      .map((r) => ({ id: String(r.id), name: String(r.name || '').slice(0, 100), color: colour(r.color), assigned: memberRoleIds.includes(String(r.id)) })),
  }
}

module.exports = { enrichTeam, getTeamEditorData }
