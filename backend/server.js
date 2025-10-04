const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 5000;

// Simple CORS configuration - this should work without issues
app.use(cors({
  origin: 'http://localhost:3000',
  credentials: true
}));

app.use(express.json());

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/calorie-estimator', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});

mongoose.connection.on('connected', () => {
  console.log('Connected to MongoDB');
});

mongoose.connection.on('error', (err) => {
  console.error('MongoDB connection error:', err);
});

// Auth Middleware
const auth = async (req, res, next) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '');
    
    if (!token) {
      return res.status(401).json({ message: 'No token, authorization denied' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback_secret');
    const user = await User.findById(decoded.userId).select('-password');
    
    if (!user) {
      return res.status(401).json({ message: 'Token is not valid' });
    }

    req.userId = decoded.userId;
    req.user = user;
    next();
  } catch (error) {
    res.status(401).json({ message: 'Token is not valid' });
  }
};

// User Schema and Model
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  weight: { type: Number, required: true },
  height: { type: Number, required: true },
  age: { type: Number, required: true },
  gender: { type: String, enum: ['male', 'female', 'other'], required: true }
}, { timestamps: true });

userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 12);
  next();
});

const User = mongoose.model('User', userSchema);

// Activity Schema and Model
const activitySchema = new mongoose.Schema({
  name: { type: String, required: true },
  metValue: { type: Number, required: true },
  category: { type: String, required: true }
});

const Activity = mongoose.model('Activity', activitySchema);

// CalorieLog Schema and Model
const calorieLogSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  description: { type: String, required: true },
  activity: { type: String, required: true },
  duration: { type: Number, required: true },
  intensity: { type: String },
  caloriesBurned: { type: Number, required: true },
  date: { type: Date, default: Date.now }
});

const CalorieLog = mongoose.model('CalorieLog', calorieLogSchema);

// NLP Processor Service
class NLPProcessor {
  constructor() {
    this.activityPatterns = [
      { pattern: /\b(run|ran|jog|jogging)\b/i, activity: 'running', category: 'cardio' },
      { pattern: /\b(cycle|cycling|bike|biking)\b/i, activity: 'cycling', category: 'cardio' },
      { pattern: /\b(swim|swimming)\b/i, activity: 'swimming', category: 'cardio' },
      { pattern: /\b(walk|walking)\b/i, activity: 'walking', category: 'cardio' },
      { pattern: /\b(yoga)\b/i, activity: 'yoga', category: 'flexibility' },
      { pattern: /\b(weight|lift|weightlifting)\b/i, activity: 'weight training', category: 'strength' },
      { pattern: /\b(dance|dancing)\b/i, activity: 'dancing', category: 'cardio' },
      { pattern: /\b(basketball)\b/i, activity: 'basketball', category: 'sports' },
      { pattern: /\b(soccer|football)\b/i, activity: 'soccer', category: 'sports' },
      { pattern: /\b(tennis)\b/i, activity: 'tennis', category: 'sports' },
      { pattern: /\b(hike|hiking)\b/i, activity: 'hiking', category: 'cardio' },
      { pattern: /\b(pilates)\b/i, activity: 'pilates', category: 'flexibility' },
      { pattern: /\b(aerobics)\b/i, activity: 'aerobics', category: 'cardio' },
      { pattern: /\b(zumba)\b/i, activity: 'zumba', category: 'cardio' },
      { pattern: /\b(rowing)\b/i, activity: 'rowing', category: 'cardio' },
      { pattern: /\b(skating|skateboarding)\b/i, activity: 'skating', category: 'cardio' },
      { pattern: /\b(skiing)\b/i, activity: 'skiing', category: 'sports' },
      { pattern: /\b(golf)\b/i, activity: 'golf', category: 'sports' },
      { pattern: /\b(boxing)\b/i, activity: 'boxing', category: 'cardio' },
      { pattern: /\b(martial arts)\b/i, activity: 'martial arts', category: 'cardio' },
      { pattern: /\b(jump rope|jumping rope)\b/i, activity: 'jump rope', category: 'cardio' },
      { pattern: /\b(elliptical)\b/i, activity: 'elliptical', category: 'cardio' },
      { pattern: /\b(stair climbing|stairs)\b/i, activity: 'stair climbing', category: 'cardio' },
      { pattern: /\b(housework|cleaning)\b/i, activity: 'housework', category: 'general' },
      { pattern: /\b(gardening)\b/i, activity: 'gardening', category: 'general' },
    ];
    
    this.intensityKeywords = {
      low: ['slow', 'leisurely', 'light', 'gentle', 'easy', 'slow-paced', 'relaxed', 'casual'],
      moderate: ['moderate', 'medium', 'normal', 'regular', 'steady', 'moderately', 'average'],
      high: ['fast', 'intense', 'vigorous', 'hard', 'high', 'sprint', 'high-intensity', 'vigorous', 'power', 'challenging']
    };
  }

  extractActivityInfo(text) {
    // Extract duration (look for time patterns)
    const durationMatch = text.match(/(\d+)\s*(min|minutes|minute|hr|hour|hours)/i);
    let duration = durationMatch ? parseInt(durationMatch[1]) : 30; // default to 30 minutes
    
    // Convert hours to minutes
    if (durationMatch && (durationMatch[2].toLowerCase().includes('hr') || durationMatch[2].toLowerCase().includes('hour'))) {
      duration *= 60;
    }

    // Extract activity type
    let activity = 'general exercise';
    let category = 'general';
    
    for (const item of this.activityPatterns) {
      if (item.pattern.test(text)) {
        activity = item.activity;
        category = item.category;
        break;
      }
    }

    // Extract intensity
    let intensity = 'moderate'; // default
    const textLower = text.toLowerCase();
    
    for (const [intensityLevel, keywords] of Object.entries(this.intensityKeywords)) {
      if (keywords.some(keyword => textLower.includes(keyword))) {
        intensity = intensityLevel;
        break;
      }
    }

    return { activity, duration, intensity, category };
  }
}

const nlpProcessor = new NLPProcessor();

// Calorie Calculator Service
class CalorieCalculator {
  constructor() {
    // MET values for various activities
    this.metValues = {
      'running': { low: 7, moderate: 8.5, high: 11.5 },
      'cycling': { low: 5, moderate: 7, high: 10 },
      'swimming': { low: 6, moderate: 8, high: 10 },
      'walking': { low: 3, moderate: 4, high: 5.5 },
      'yoga': { low: 2.5, moderate: 3.5, high: 4.5 },
      'weight training': { low: 4, moderate: 6, high: 8 },
      'dancing': { low: 4.5, moderate: 5.5, high: 7.5 },
      'basketball': { low: 6, moderate: 8, high: 10 },
      'soccer': { low: 7, moderate: 8, high: 10 },
      'tennis': { low: 5, moderate: 7, high: 9 },
      'hiking': { low: 5, moderate: 6.5, high: 8 },
      'pilates': { low: 3, moderate: 4, high: 5 },
      'aerobics': { low: 5, moderate: 6.5, high: 8 },
      'zumba': { low: 5.5, moderate: 7, high: 8.5 },
      'rowing': { low: 5, moderate: 7, high: 12 },
      'skating': { low: 5.5, moderate: 7, high: 9 },
      'skiing': { low: 6, moderate: 7, high: 9 },
      'golf': { low: 3.5, moderate: 4.5, high: 6 },
      'boxing': { low: 7, moderate: 9, high: 12 },
      'martial arts': { low: 6, moderate: 8, high: 10 },
      'jump rope': { low: 8, moderate: 10, high: 12 },
      'elliptical': { low: 5, moderate: 6.5, high: 8 },
      'stair climbing': { low: 6, moderate: 8, high: 10 },
      'housework': { low: 2.5, moderate: 3.5, high: 4.5 },
      'gardening': { low: 3, moderate: 4, high: 5 },
      'general exercise': { low: 4, moderate: 5, high: 7 }
    };
  }

  calculateCalories(weight, activity, intensity, duration) {
    // Get MET value for the activity and intensity
    const met = this.metValues[activity]?.[intensity] || this.metValues['general exercise'][intensity];
    
    // Calories = MET * weight(kg) * time(hours)
    return Math.round(met * weight * (duration / 60));
  }
}

const calorieCalculator = new CalorieCalculator();

// Routes

// Auth Routes
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password, weight, height, age, gender } = req.body;
    
    const userExists = await User.findOne({ $or: [{ email }, { username }] });
    if (userExists) {
      return res.status(400).json({ message: 'User already exists' });
    }
    
    const user = new User({ username, email, password, weight, height, age, gender });
    await user.save();
    
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '7d' });
    
    res.status(201).json({ 
      token, 
      user: { 
        id: user._id, 
        username: user.username, 
        email: user.email,
        weight: user.weight,
        height: user.height,
        age: user.age,
        gender: user.gender
      } 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    
    const user = await User.findOne({ email });
    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }
    
    const token = jwt.sign({ userId: user._id }, process.env.JWT_SECRET || 'fallback_secret', { expiresIn: '7d' });
    
    res.json({ 
      token, 
      user: { 
        id: user._id, 
        username: user.username, 
        email: user.email,
        weight: user.weight,
        height: user.height,
        age: user.age,
        gender: user.gender
      } 
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Activity Routes
app.post('/api/activities/process', auth, async (req, res) => {
  try {
    const { description } = req.body;
    const userId = req.userId;

    // Extract activity info using NLP
    const { activity, duration, intensity, category } = nlpProcessor.extractActivityInfo(description);
    
    // Get user data for calorie calculation
    const user = await User.findById(userId);
    
    // Calculate calories burned
    const caloriesBurned = calorieCalculator.calculateCalories(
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
      caloriesBurned
    });
    
    await calorieLog.save();
    
    res.json({
      activity,
      duration,
      intensity,
      caloriesBurned,
      message: `You burned approximately ${caloriesBurned} calories during your ${activity} session.`
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

app.get('/api/activities/history', auth, async (req, res) => {
  try {
    const userId = req.userId;
    const { page = 1, limit = 10 } = req.query;
    
    const history = await CalorieLog.find({ userId })
      .sort({ date: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);
    
    const total = await CalorieLog.countDocuments({ userId });
    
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

// Get user profile
app.get('/api/user/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('-password');
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update user profile
app.put('/api/user/profile', auth, async (req, res) => {
  try {
    const { weight, height, age, gender } = req.body;
    const user = await User.findByIdAndUpdate(
      req.userId,
      { weight, height, age, gender },
      { new: true }
    ).select('-password');
    
    res.json(user);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get activity statistics
app.get('/api/activities/stats', auth, async (req, res) => {
  try {
    const userId = req.userId;
    const { days = 30 } = req.query;
    
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));
    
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
    
    res.json({
      summary: stats[0] || { totalCalories: 0, totalActivities: 0, avgCaloriesPerActivity: 0 },
      activitiesByType
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Initialize some sample activities
app.post('/api/activities/init', async (req, res) => {
  try {
    const sampleActivities = [
      { name: 'running', metValue: 8.5, category: 'cardio' },
      { name: 'cycling', metValue: 7, category: 'cardio' },
      { name: 'swimming', metValue: 8, category: 'cardio' },
      { name: 'walking', metValue: 4, category: 'cardio' },
      { name: 'yoga', metValue: 3.5, category: 'flexibility' },
      { name: 'weight training', metValue: 6, category: 'strength' },
      { name: 'dancing', metValue: 5.5, category: 'cardio' },
      { name: 'basketball', metValue: 8, category: 'sports' }
    ];
    
    await Activity.deleteMany({});
    await Activity.insertMany(sampleActivities);
    
    res.json({ message: 'Sample activities initialized' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Default route
app.get('/', (req, res) => {
  res.json({ message: 'Smart Calorie Burn Estimator API' });
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({ 
    status: 'OK', 
    message: 'Server is running',
    timestamp: new Date().toISOString()
  });
});

// Start server
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
  console.log(`Health check available at: http://localhost:${PORT}/health`);
});