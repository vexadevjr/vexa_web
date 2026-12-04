'use strict'
const router = require('express').Router()
const Setting = require('../models/Setting')
const requireDb = require('../middleware/requireDb')
router.get('/config', requireDb, async (req, res, next) => {
  try { const row = await Setting.findOne({ key: 'payment:provider' }).lean(); const v = row && row.value || {}; res.set('Cache-Control', 'no-store'); res.json({ mode: v.mode === 'iyzico' && v.apiKeyBox && v.secretKeyBox ? 'iyzico' : 'manual', merchantPageUrl: v.merchantPageUrl || '' }) } catch (e) { next(e) }
})
module.exports = router
