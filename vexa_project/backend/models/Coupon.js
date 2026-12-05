'use strict'
const mongoose = require('mongoose')

// Promosyon kodu: yüzde indirim. Sipariş başına bir kullanım sayılır.
const couponSchema = new mongoose.Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true, match: /^[A-Z0-9_-]{3,30}$/ },
    percent: { type: Number, required: true, min: 1, max: 90 },
    minTotal: { type: Number, default: 0, min: 0 }, // sipariş (dönem indirimi sonrası) en az bu tutarda olmalı
    maxUses: { type: Number, default: 0, min: 0 }, // 0 = sınırsız
    usedCount: { type: Number, default: 0, min: 0 },
    oncePerUser: { type: Boolean, default: false },
    expiresAt: { type: Date, default: null },
    active: { type: Boolean, default: true },
    note: { type: String, default: '', maxlength: 120 },
  },
  { timestamps: true }
)

module.exports = mongoose.models.Coupon || mongoose.model('Coupon', couponSchema)
