'use strict'

const mongoose = require('mongoose')
const config = require('../config/appConfig')

async function logSiteAuth({ type, user, method = 'E-posta' }) {
  try {
    if (!user) return false

    // Müşteri kartındaki "Son Aktivite" bilgisini güncelle
    if (user._id) {
      await mongoose.connection
        .collection('users')
        .updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } })
        .catch(() => {})
    }

    const siteBase = (config.siteUrl || 'https://vexstar.com.tr').replace(/\/+$/, '')

    await mongoose.connection.collection('discord_auth_queue').insertOne({
      status: 'pending',
      type, // 'register' veya 'login'
      method, // 'E-posta', 'Google', 'Discord', vb.
      userId: String(user._id || ''),
      name: String(user.name || 'Kullanıcı').slice(0, 80),
      email: String(user.email || '').slice(0, 120),
      discordId: String(user.discordId || ''),
      avatar: String(user.avatar || ''),
      logoUrl: `${siteBase}/vexstar-logo.png`,
      createdAt: new Date(),
    })

    return true
  } catch (err) {
    console.error('[discordAuthLog] Hata:', err.message)
    return false
  }
}

module.exports = { logSiteAuth }
