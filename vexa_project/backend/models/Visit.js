'use strict'
const mongoose = require('mongoose')

const visitSchema = new mongoose.Schema(
  {
    ip: { type: String, required: true, index: true, maxlength: 64 },
    path: { type: String, required: true, maxlength: 200 },
    ua: { type: String, default: '', maxlength: 200 },
    createdAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
)

// IP history is retained without a TTL index; administrators can review the full recorded history.

module.exports = mongoose.models.Visit || mongoose.model('Visit', visitSchema)
