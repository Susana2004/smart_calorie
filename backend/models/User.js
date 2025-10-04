// backend/models/User.js - Updated with additional fields
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  weight: { type: Number, required: true },
  height: { type: Number, required: true },
  age: { type: Number, required: true },
  gender: { type: String, enum: ['male', 'female', 'other'], required: true },
  activityLevel: { 
    type: String, 
    enum: ['sedentary', 'light', 'moderate', 'active', 'very_active'], 
    default: 'moderate' 
  },
  goal: { 
    type: String, 
    enum: ['weight_loss', 'maintenance', 'muscle_gain'], 
    default: 'maintenance' 
  },
  bmr: { type: Number },
  tdee: { type: Number },
  dailyCalorieGoal: { type: Number },
  streak: { type: Number, default: 0 },
  lastActivityDate: { type: Date },
  achievements: [{
    name: String,
    description: String,
    earnedAt: { type: Date, default: Date.now }
  }]
}, { timestamps: true });

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

module.exports = mongoose.model('User', userSchema);