// backend/routes/activities.js - Enhanced version
const express = require('express');
const auth = require('../middleware/auth');
const CalorieLog = require('../models/CalorieLog');
const User = require('../models/User');
const nlpProcessor = require('../services/nlpProcessor');
const calorieCalculator = require('../services/calorieCalculator');
const achievementService = require('../services/achievementService');

const router = express.Router();

// Process activity description and calculate calories
router.post('/process', auth, async (req, res) => {
  try {
    const { description } = req.body;
    const userId = req.userId;

    // Extract activity info using NLP
    const { activity, duration, intensity, category } = nlpProcessor.extractActivityInfo(description);
    
    // Get user data for calorie calculation
    const user = await User.findById(userId);
    
    // Calculate calories burned
    const caloriesBurned = calorieCalculator.calculateActivityCalories(
      user.weight, 
      activity, 
      intensity, 
      duration
    );
    
    // Save to log
    const calorieLog = new CalorieLog({
      userId,
      description,
      activity,
      duration,
      intensity,
      caloriesBurned,
      category
    });
    
    await calorieLog.save();
    
    // Update user streak
    const today = new Date().toDateString();
    const lastActivityDate = user.lastActivityDate ? new Date(user.lastActivityDate).toDateString() : null;
    
    if (lastActivityDate !== today) {
      const yesterday = new Date();
      yesterday.setDate(yesterday.getDate() - 1);
      
      if (lastActivityDate === yesterday.toDateString()) {
        user.streak += 1;
      } else {
        user.streak = 1;
      }
      
      user.lastActivityDate = new Date();
      await user.save();
    }
    
    // Check for new achievements
    const activityLogs = await CalorieLog.find({ userId });
    const newAchievements = await achievementService.checkAchievements(user, activityLogs);
    
    if (newAchievements.length > 0) {
      user.achievements.push(...newAchievements);
      await user.save();
    }
    
    // Get food equivalents for gamification
    const foodEquivalents = calorieCalculator.getFoodEquivalent(caloriesBurned);
    
    res.json({
      activity,
      duration,
      intensity,
      caloriesBurned,
      category,
      streak: user.streak,
      newAchievements,
      foodEquivalents,
      message: `You burned approximately ${caloriesBurned} calories during your ${activity} session.`
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Chatbot endpoint
router.post('/chat', auth, async (req, res) => {
  try {
    const { message } = req.body;
    const userId = req.userId;
    
    const response = nlpProcessor.processChatMessage(message);
    
    // Handle different response types
    if (response.type === 'log_activity') {
      // Simulate processing the log request
      const user = await User.findById(userId);
      const caloriesBurned = calorieCalculator.calculateActivityCalories(
        user.weight, 
        response.activity, 
        'moderate', 
        response.duration
      );
      
      response.caloriesBurned = caloriesBurned;
      response.foodEquivalents = calorieCalculator.getFoodEquivalent(caloriesBurned);
    }
    
    res.json(response);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get user's activity history with filters
router.get('/history', auth, async (req, res) => {
  try {
    const userId = req.userId;
    const { page = 1, limit = 10, category, startDate, endDate } = req.query;
    
    let query = { userId };
    
    if (category) {
      query.category = category;
    }
    
    if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = new Date(startDate);
      if (endDate) query.date.$lte = new Date(endDate);
    }
    
    const history = await CalorieLog.find(query)
      .sort({ date: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await CalorieLog.countDocuments(query);
    
    res.json({
      history,
      totalPages: Math.ceil(total / limit),
      currentPage: page,
      total
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get activity statistics with charts data
router.get('/stats', auth, async (req, res) => {
  try {
    const userId = req.userId;
    const { days = 30 } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));
    
    // Total summary
    const stats = await CalorieLog.aggregate([
      {
        $match: {
          userId: mongoose.Types.ObjectId(userId),
          date: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: null,
          totalCalories: { $sum: '$caloriesBurned' },
          totalActivities: { $sum: 1 },
          avgCaloriesPerActivity: { $avg: '$caloriesBurned' }
        }
      }
    ]);
    
    // Activities by type
    const activitiesByType = await CalorieLog.aggregate([
      {
        $match: {
          userId: mongoose.Types.ObjectId(userId),
          date: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: '$activity',
          count: { $sum: 1 },
          totalCalories: { $sum: '$caloriesBurned' }
        }
      },
      { $sort: { count: -1 } }
    ]);
    
    // Daily calories for line chart
    const dailyCalories = await CalorieLog.aggregate([
      {
        $match: {
          userId: mongoose.Types.ObjectId(userId),
          date: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
          calories: { $sum: '$caloriesBurned' }
        }
      },
      { $sort: { _id: 1 } }
    ]);
    
    res.json({
      summary: stats[0] || { totalCalories: 0, totalActivities: 0, avgCaloriesPerActivity: 0 },
      activitiesByType,
      dailyCalories
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get activity suggestions
router.get('/suggestions', auth, async (req, res) => {
  try {
    const { query } = req.query;
    const suggestions = [];
    
    // Simple search through activity patterns
    for (const pattern of nlpProcessor.activityPatterns) {
      if (pattern.activity.toLowerCase().includes(query.toLowerCase())) {
        const metValues = calorieCalculator.metValues[pattern.activity];
        if (metValues) {
          suggestions.push({
            activity: pattern.activity,
            description: metValues.description,
            metValues
          });
        }
      }
    }
    
    res.json({ suggestions });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;