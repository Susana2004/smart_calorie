// backend/models/CalorieLog.js
const mongoose = require('mongoose');

const CalorieLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  description: { type: String, required: true }, // User's natural language input
  activity: { type: String, required: true }, // Extracted activity name
  duration: { type: Number, required: true }, // in minutes
  intensity: { type: String }, // low, moderate, high
  caloriesBurned: { type: Number, required: true },
  date: { type: Date, default: Date.now }
});

module.exports = mongoose.model('CalorieLog', CalorieLogSchema);