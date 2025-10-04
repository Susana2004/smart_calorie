// backend/models/Achievement.js
const mongoose = require('mongoose');

const achievementSchema = new mongoose.Schema({
  name: { type: String, required: true },
  description: { type: String, required: true },
  type: { type: String, enum: ['streak', 'calories', 'workouts', 'variety'] },
  threshold: { type: Number, required: true },
  icon: { type: String } // URL or emoji
});

module.exports = mongoose.model('Achievement', achievementSchema);