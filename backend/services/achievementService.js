// backend/services/achievementService.js
const Achievement = require('../models/Achievement');

class AchievementService {
  constructor() {
    this.achievements = [
      {
        name: 'First Steps',
        description: 'Logged your first activity',
        type: 'workouts',
        threshold: 1,
        icon: '🚶'
      },
      {
        name: 'Consistency',
        description: '3-day activity streak',
        type: 'streak',
        threshold: 3,
        icon: '🔥'
      },
      {
        name: 'Dedication',
        description: '7-day activity streak',
        type: 'streak',
        threshold: 7,
        icon: '💪'
      },
      {
        name: 'Calorie Crusher',
        description: 'Burned 5000 total calories',
        type: 'calories',
        threshold: 5000,
        icon: '🏆'
      },
      {
        name: 'Variety Pack',
        description: 'Completed 5 different activity types',
        type: 'variety',
        threshold: 5,
        icon: '🎯'
      }
    ];
  }

  async checkAchievements(user, activityLogs) {
    const newAchievements = [];
    const userAchievementNames = user.achievements.map(a => a.name);

    // Check streak achievement
    const streakAchievement = this.achievements.find(a => a.type === 'streak' && a.threshold === user.streak);
    if (streakAchievement && !userAchievementNames.includes(streakAchievement.name)) {
      newAchievements.push(streakAchievement);
    }

    // Check workout count achievement
    const workoutCount = activityLogs.length;
    const workoutAchievement = this.achievements.find(a => a.type === 'workouts' && workoutCount >= a.threshold);
    if (workoutAchievement && !userAchievementNames.includes(workoutAchievement.name)) {
      newAchievements.push(workoutAchievement);
    }

    // Check calorie achievement
    const totalCalories = activityLogs.reduce((sum, log) => sum + log.caloriesBurned, 0);
    const calorieAchievement = this.achievements.find(a => a.type === 'calories' && totalCalories >= a.threshold);
    if (calorieAchievement && !userAchievementNames.includes(calorieAchievement.name)) {
      newAchievements.push(calorieAchievement);
    }

    // Check variety achievement
    const uniqueActivities = new Set(activityLogs.map(log => log.activity));
    const varietyAchievement = this.achievements.find(a => a.type === 'variety' && uniqueActivities.size >= a.threshold);
    if (varietyAchievement && !userAchievementNames.includes(varietyAchievement.name)) {
      newAchievements.push(varietyAchievement);
    }

    return newAchievements;
  }
}

module.exports = new AchievementService();