// backend/routes/users.js - Enhanced version
const express = require('express');
const auth = require('../middleware/auth');
const User = require('../models/User');
const calorieCalculator = require('../services/calorieCalculator');

const router = express.Router();

// Get user profile with calculated goals
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    
    // Calculate BMR and TDEE if not already set
    if (!user.bmr) {
      user.bmr = calorieCalculator.calculateBMR(user.weight, user.height, user.age, user.gender);
    }
    
    if (!user.tdee) {
      user.tdee = calorieCalculator.calculateTDEE(user.bmr, user.activityLevel);
    }
    
    if (!user.dailyCalorieGoal) {
      user.dailyCalorieGoal = calorieCalculator.calculateDailyCalorieGoal(user.tdee, user.goal);
    }
    
    await user.save();
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update user profile and recalculate goals
router.put('/profile', auth, async (req, res) => {
  try {
    const { weight, height, age, gender, activityLevel, goal } = req.body;
    const user = await User.findById(req.userId);
    
    // Update basic info
    if (weight) user.weight = weight;
    if (height) user.height = height;
    if (age) user.age = age;
    if (gender) user.gender = gender;
    if (activityLevel) user.activityLevel = activityLevel;
    if (goal) user.goal = goal;
    
    // Recalculate all metrics
    user.bmr = calorieCalculator.calculateBMR(user.weight, user.height, user.age, user.gender);
    user.tdee = calorieCalculator.calculateTDEE(user.bmr, user.activityLevel);
    user.dailyCalorieGoal = calorieCalculator.calculateDailyCalorieGoal(user.tdee, user.goal);
    
    await user.save();
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get user dashboard data
router.get('/dashboard', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    const CalorieLog = require('../models/CalorieLog');
    
    // Get today's activities
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);
    
    const todayActivities = await CalorieLog.find({
      userId: req.userId,
      date: { $gte: todayStart, $lte: todayEnd }
    });
    
    const todayCalories = todayActivities.reduce((sum, activity) => sum + activity.caloriesBurned, 0);
    
    res.json({
      user,
      todayCalories,
      remainingCalories: Math.max(0, user.dailyCalorieGoal - todayCalories),
      todayActivities
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;