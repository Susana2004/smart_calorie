// backend/services/calorieCalculator.js - Enhanced version
class CalorieCalculator {
  constructor() {
    // MET values database
    this.metValues = {
      'running': { 
        'light': 6, 'moderate': 8.5, 'vigorous': 11.5, 
        description: 'Running'
      },
      'cycling': { 
        'light': 4, 'moderate': 7, 'vigorous': 10,
        description: 'Cycling'
      },
      'swimming': { 
        'light': 5, 'moderate': 8, 'vigorous': 10,
        description: 'Swimming'
      },
      'walking': { 
        'light': 3, 'moderate': 4, 'vigorous': 5.5,
        description: 'Walking'
      },
      'yoga': { 
        'light': 2.5, 'moderate': 3.5, 'vigorous': 4.5,
        description: 'Yoga'
      },
      'weight training': { 
        'light': 4, 'moderate': 6, 'vigorous': 8,
        description: 'Weight Training'
      },
      // Add more activities...
    };

    // Activity multipliers for TDEE
    this.activityMultipliers = {
      sedentary: 1.2,      // Little or no exercise
      light: 1.375,        // Light exercise 1-3 days/week
      moderate: 1.55,      // Moderate exercise 3-5 days/week
      active: 1.725,       // Hard exercise 6-7 days/week
      very_active: 1.9     // Very hard exercise, physical job
    };

    // Goal adjustments
    this.goalMultipliers = {
      weight_loss: 0.85,   // 15% deficit
      maintenance: 1.0,    // Maintain weight
      muscle_gain: 1.15    // 15% surplus
    };
  }

  // Calculate BMR using Mifflin-St Jeor Equation
  calculateBMR(weight, height, age, gender) {
    if (gender === 'male') {
      return 10 * weight + 6.25 * height - 5 * age + 5;
    } else {
      return 10 * weight + 6.25 * height - 5 * age - 161;
    }
  }

  // Calculate TDEE (Total Daily Energy Expenditure)
  calculateTDEE(bmr, activityLevel) {
    return bmr * this.activityMultipliers[activityLevel];
  }

  // Calculate daily calorie goal based on TDEE and goal
  calculateDailyCalorieGoal(tdee, goal) {
    return Math.round(tdee * this.goalMultipliers[goal]);
  }

  // Calculate calories burned for a specific activity
  calculateActivityCalories(weight, activity, intensity, duration) {
    const met = this.metValues[activity]?.[intensity] || 
                this.metValues['weight training']?.[intensity] || 5;
    
    // Calories = MET * weight(kg) * time(hours)
    return Math.round(met * weight * (duration / 60));
  }

  // Get food equivalents for gamification
  getFoodEquivalent(calories) {
    const equivalents = [
      { food: '🍕 Slice of Pizza', calories: 285 },
      { food: '🍔 Cheeseburger', calories: 303 },
      { food: '🍎 Apple', calories: 95 },
      { food: '🍫 Chocolate Bar', calories: 210 },
      { food: '🥗 Salad', calories: 150 },
      { food: '🍩 Donut', calories: 195 },
      { food: '🥪 Sandwich', calories: 300 },
      { food: '🍦 Ice Cream Scoop', calories: 137 }
    ];

    return equivalents.map(item => ({
      food: item.food,
      amount: (calories / item.calories).toFixed(1)
    }));
  }
}

module.exports = new CalorieCalculator();