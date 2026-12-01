'use strict'
const router = require('express').Router()
const { requireAuth } = require('../middleware/auth')
const live = require('../utils/live')

// Müşteri canlı akışı: yalnızca oturum açmış kullanıcının kendi sipariş / destek olayları.
// (Tarayıcı EventSource başlık gönderemediği için istemci fetch ile Bearer token kullanarak bağlanır.)
router.get('/', requireAuth, (req, res) => live.open(req, res, { kind: 'user', uid: String(req.auth.sub) }))

module.exports = router
