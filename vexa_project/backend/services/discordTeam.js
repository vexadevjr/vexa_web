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
  if (cache.at > Date.now() - 60000 && cache.rows.length === team.length && cache.rows.every((x, i) => x.discordId === team[i].discordId && x.role === team[i].role && x.roleColor === team[i].roleColor && x.roleMode === team[i].roleMode && x.roleId === team[i].roleId)) return cache.rows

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
    const assignedRoles = member && Array.isArray(member.roles)
      ? member.roles.map((id) => roleMap.get(String(id))).filter(Boolean).sort((a, b) => (b.position || 0) - (a.position || 0))
      : []
    const selectedRole = entry.roleId ? roleMap.get(String(entry.roleId)) : null
    const memberRole = selectedRole || assignedRoles.find((r) => Number(r.color)) || assignedRoles[0] || null
    const role = entry.roleMode === 'discord' ? (memberRole && memberRole.name || entry.role || 'Ekip Üyesi') : (entry.role || 'Ekip Üyesi')
    const roleColor = entry.roleMode === 'discord' && memberRole ? (colour(memberRole.color) || '#9b7bff') : (entry.roleColor || '#9b7bff')
    const username = String((user && (user.global_name || user.username)) || `Discord üyesi`).slice(0, 64)
    return { discordId: entry.discordId, username, avatar, role, roleColor }
  }))
  cache = { at: Date.now(), rows }
  return rows
}

module.exports = { enrichTeam }
