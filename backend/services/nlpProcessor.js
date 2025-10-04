// backend/services/nlpProcessor.js - Enhanced version
class NLPProcessor {
  constructor() {
    this.activityPatterns = [
      { pattern: /\b(run|ran|jog|jogging)\b/i, activity: 'running', category: 'cardio' },
      { pattern: /\b(cycle|cycling|bike|biking)\b/i, activity: 'cycling', category: 'cardio' },
      { pattern: /\b(swim|swimming)\b/i, activity: 'swimming', category: 'cardio' },
      { pattern: /\b(walk|walking)\b/i, activity: 'walking', category: 'cardio' },
      { pattern: /\b(yoga)\b/i, activity: 'yoga', category: 'flexibility' },
      { pattern: /\b(weight|lift|weightlifting|gym)\b/i, activity: 'weight training', category: 'strength' },
      // Add more patterns...
    ];
    
    this.intensityKeywords = {
      light: ['slow', 'leisurely', 'light', 'gentle', 'easy', 'slow-paced', 'relaxed', 'casual'],
      moderate: ['moderate', 'medium', 'normal', 'regular', 'steady', 'moderately', 'average'],
      vigorous: ['fast', 'intense', 'vigorous', 'hard', 'high', 'sprint', 'high-intensity', 'vigorous', 'power', 'challenging']
    };

    this.chatPatterns = [
      {
        pattern: /(log|record|add)\s+(.+?)\s+for\s+(\d+)\s*(min|minutes|minute|hr|hour|hours)/i,
        handler: (matches) => this.handleLogActivity(matches)
      },
      {
        pattern: /(show|view|see)\s+(my\s+)?progress/i,
        handler: () => this.handleShowProgress()
      },
      {
        pattern: /(what'?s|what is)\s+(my\s+)?goal/i,
        handler: () => this.handleShowGoal()
      },
      {
        pattern: /(help|commands|what can i do)/i,
        handler: () => this.handleHelp()
      }
    ];
  }

  extractActivityInfo(text) {
    const durationMatch = text.match(/(\d+)\s*(min|minutes|minute|hr|hour|hours)/i);
    let duration = durationMatch ? parseInt(durationMatch[1]) : 30;
    
    if (durationMatch && (durationMatch[2].toLowerCase().includes('hr') || durationMatch[2].toLowerCase().includes('hour'))) {
      duration *= 60;
    }

    let activity = 'weight training';
    let category = 'strength';
    let intensity = 'moderate';
    
    for (const item of this.activityPatterns) {
      if (item.pattern.test(text)) {
        activity = item.activity;
        category = item.category;
        break;
      }
    }

    const textLower = text.toLowerCase();
    for (const [intensityLevel, keywords] of Object.entries(this.intensityKeywords)) {
      if (keywords.some(keyword => textLower.includes(keyword))) {
        intensity = intensityLevel;
        break;
      }
    }

    return { activity, duration, intensity, category };
  }

  processChatMessage(text) {
    for (const { pattern, handler } of this.chatPatterns) {
      const matches = text.match(pattern);
      if (matches) {
        return handler(matches);
      }
    }
    
    return {
      type: 'unknown',
      message: "I'm not sure how to help with that. Try saying something like 'log running for 30 minutes' or 'show my progress'."
    };
  }

  handleLogActivity(matches) {
    const activity = matches[2];
    const duration = parseInt(matches[3]);
    const unit = matches[4];
    
    return {
      type: 'log_activity',
      activity,
      duration: unit.toLowerCase().includes('hr') || unit.toLowerCase().includes('hour') ? duration * 60 : duration,
      message: `Got it! I'll log ${activity} for ${duration} ${unit}.`
    };
  }

  handleShowProgress() {
    return {
      type: 'show_progress',
      message: "Here's your progress overview."
    };
  }

  handleShowGoal() {
    return {
      type: 'show_goal',
      message: "Let me show you your current goals."
    };
  }

  handleHelp() {
    return {
      type: 'help',
      message: "I can help you with: • Log activities (e.g., 'log running for 30 minutes') • Show your progress • View your goals • Track your achievements"
    };
  }
}

module.exports = new NLPProcessor();