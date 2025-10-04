// backend/models/Activity.js
const mongoose = require('mongoose');

const ActivitySchema = new mongoose.Schema({
  name: { type: String, required: true },
  metValue: { type: Number, required: true }, // Metabolic Equivalent of Task
  category: { type: String, required: true }
});

module.exports = mongoose.model('Activity', ActivitySchema);