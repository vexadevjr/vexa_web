'use strict'
const router = require('express').Router()
const Setting = require('../models/Setting')
const requireDb = require('../middleware/requireDb')
router.get('/config', requireDb, async (req, res, next) => {
  try { const row = await Setting.findOne({ key: 'payment:provider' }).lean(); const v = row && row.value || {}; res.set('Cache-Control', 'no-store'); res.json({ mode: ['manual', 'iyzico', 'paytr'].includes(v.mode) ? v.mode : 'manual', environment: v.environment === 'production' ? 'production' : 'sandbox', merchantPageUrl: v.merchantPageUrl || '' }) } catch (e) { next(e) }
})
module.exports = router
