// src/components/generators/ScheduleConfig.js
// 🔥 SCHEDULE CONFIG - Configuration presets for Genetic Algorithm
// ✅ ADDED: HYBRID_OPTIMIZED_CONFIG for better performance

/**
 * Default GA Configuration
 */
export const DEFAULT_CONFIG = {
  // Population settings
  populationSize: 100,
  maxGenerations: 500,
  
  // Genetic operators
  crossoverRate: 0.8,
  mutationRate: 0.15,
  elitismCount: 5,
  tournamentSize: 5,
  
  // Advanced features
  useAdaptiveParameters: true,
  useLocalSearch: true,
  useProgressiveRelaxation: true,
  
  // Constraint weights
  hardConstraintWeight: 10000,
  fulfillmentWeight: 100,
  preferenceWeight: 2,
  distributionWeight: 1,
  consecutiveWeight: 3,
  
  // Limits
  maxHoursPerDayPerTeacher: 8,
  stagnationLimit: 50,
  timeoutMinutes: 10,
  repairRate: 0.3,
};

/**
 * Fast Mode - Quick results, lower quality
 */
export const FAST_CONFIG = {
  populationSize: 50,
  maxGenerations: 200,
  crossoverRate: 0.75,
  mutationRate: 0.2,
  elitismCount: 3,
  tournamentSize: 3,
  useAdaptiveParameters: true,
  useLocalSearch: false,
  useProgressiveRelaxation: true,
  hardConstraintWeight: 10000,
  fulfillmentWeight: 100,
  preferenceWeight: 1,
  distributionWeight: 0.5,
  consecutiveWeight: 2,
  maxHoursPerDayPerTeacher: 8,
  stagnationLimit: 30,
  timeoutMinutes: 5,
  repairRate: 0.4,
};

/**
 * Quality Mode - Slower but better results
 */
export const QUALITY_CONFIG = {
  populationSize: 150,
  maxGenerations: 1000,
  crossoverRate: 0.85,
  mutationRate: 0.1,
  elitismCount: 8,
  tournamentSize: 7,
  useAdaptiveParameters: true,
  useLocalSearch: true,
  useProgressiveRelaxation: true,
  hardConstraintWeight: 15000,
  fulfillmentWeight: 120,
  preferenceWeight: 3,
  distributionWeight: 1.5,
  consecutiveWeight: 4,
  maxHoursPerDayPerTeacher: 8,
  stagnationLimit: 80,
  timeoutMinutes: 20,
  repairRate: 0.2,
};

/**
 * Balanced Mode - Good balance between speed and quality
 */
export const BALANCED_CONFIG = {
  populationSize: 80,
  maxGenerations: 400,
  crossoverRate: 0.8,
  mutationRate: 0.15,
  elitismCount: 5,
  tournamentSize: 5,
  useAdaptiveParameters: true,
  useLocalSearch: true,
  useProgressiveRelaxation: true,
  hardConstraintWeight: 12000,
  fulfillmentWeight: 110,
  preferenceWeight: 2,
  distributionWeight: 1,
  consecutiveWeight: 3,
  maxHoursPerDayPerTeacher: 8,
  stagnationLimit: 50,
  timeoutMinutes: 10,
  repairRate: 0.3,
};

/**
 * Aggressive Mode - High mutation for difficult schedules
 */
export const AGGRESSIVE_CONFIG = {
  populationSize: 120,
  maxGenerations: 600,
  crossoverRate: 0.7,
  mutationRate: 0.25,
  elitismCount: 4,
  tournamentSize: 6,
  useAdaptiveParameters: true,
  useLocalSearch: true,
  useProgressiveRelaxation: true,
  hardConstraintWeight: 20000,
  fulfillmentWeight: 150,
  preferenceWeight: 1,
  distributionWeight: 0.5,
  consecutiveWeight: 2,
  maxHoursPerDayPerTeacher: 8,
  stagnationLimit: 40,
  timeoutMinutes: 15,
  repairRate: 0.5,
};

/**
 * 🔥 NEW: HYBRID OPTIMIZED - Best for medium-large schedules (18+ classes, 200+ assignments)
 * Target: 45-70 seconds with 95%+ completion rate
 */
export const HYBRID_OPTIMIZED_CONFIG = {
  // === GREEDY PHASE CONFIG ===
  greedy: {
    enabled: true,
    maxRetries: 1,                    // 🔥 Single pass only (was 5)
    relaxLevels: 2,                   // 2 levels enough
    prioritizeIncomplete: true,       // 🔥 Focus on hard assignments first
    teacherBalancing: true,           // 🔥 Balance teacher workload
    incompleteFirstPass: true,        // 🔥 Retry incomplete only
  },
  
  // === MINI GA CONFIG ===
  populationSize: 30,                 // 🔥 Small (was 100)
  maxGenerations: 150,                // 🔥 Short (was 500)
  
  crossoverRate: 0.8,
  mutationRate: 0.25,                 // 🔥 Higher for exploration
  elitismCount: 3,                    // 🔥 Less elitism
  tournamentSize: 3,
  
  useAdaptiveParameters: true,
  useLocalSearch: false,              // 🔥 OFF! (Major speedup)
  useProgressiveRelaxation: true,
  
  // === WEIGHTS (Prioritize fulfillment) ===
  hardConstraintWeight: 8000,         // 🔥 Slightly relaxed
  fulfillmentWeight: 300,             // 🔥 SUPER HIGH! (was 100)
  preferenceWeight: 0.2,              // 🔥 Very low (not priority)
  distributionWeight: 0.1,            // 🔥 Very low
  consecutiveWeight: 0.5,             // 🔥 Low
  
  // === CONSTRAINTS (Relaxed for completion) ===
  maxHoursPerDayPerTeacher: 9,        // 🔥 +1 hour flexibility (was 8)
  stagnationLimit: 25,                // 🔥 Shorter (was 50)
  timeoutMinutes: 2,                  // 🔥 Short timeout
  repairRate: 0.6,                    // 🔥 More aggressive repair
  
  // === POST-PROCESSING CONFIG ===
  postProcess: {
    enabled: true,
    phaseTimeout: 15000,              // 15 seconds max per phase
    greedyFill: {
      enabled: true,
      maxIterations: 3,
    },
    smartSwap: {
      enabled: true,
      maxSwaps: 50,                   // Limit swap attempts
    },
    relaxedFill: {
      enabled: true,
      maxExtraHours: 2,               // Allow +2 hours over limit
    },
    targetIncompleteOnly: true,       // 🔥 Only fix incomplete
  }
};

/**
 * 🔥 NEW: ULTRA FAST - When speed is critical (< 30 seconds)
 */
export const ULTRA_FAST_CONFIG = {
  greedy: {
    enabled: true,
    maxRetries: 1,
    relaxLevels: 1,
    prioritizeIncomplete: true,
    teacherBalancing: true,
    incompleteFirstPass: true,
  },
  
  populationSize: 20,
  maxGenerations: 100,
  
  crossoverRate: 0.75,
  mutationRate: 0.3,
  elitismCount: 2,
  tournamentSize: 3,
  
  useAdaptiveParameters: false,       // 🔥 OFF for speed
  useLocalSearch: false,
  useProgressiveRelaxation: false,    // 🔥 OFF for speed
  
  hardConstraintWeight: 5000,
  fulfillmentWeight: 400,
  preferenceWeight: 0,
  distributionWeight: 0,
  consecutiveWeight: 0,
  
  maxHoursPerDayPerTeacher: 10,       // 🔥 Very relaxed
  stagnationLimit: 20,
  timeoutMinutes: 1,
  repairRate: 0.7,
  
  postProcess: {
    enabled: true,
    phaseTimeout: 10000,
    greedyFill: { enabled: true, maxIterations: 2 },
    smartSwap: { enabled: true, maxSwaps: 30 },
    relaxedFill: { enabled: true, maxExtraHours: 3 },
    targetIncompleteOnly: true,
  }
};

/**
 * All config presets
 */
export const CONFIG_PRESETS = {
  default: DEFAULT_CONFIG,
  fast: FAST_CONFIG,
  quality: QUALITY_CONFIG,
  balanced: BALANCED_CONFIG,
  aggressive: AGGRESSIVE_CONFIG,
  hybrid: HYBRID_OPTIMIZED_CONFIG,        // 🔥 NEW
  ultrafast: ULTRA_FAST_CONFIG,           // 🔥 NEW
};

/**
 * Config preset descriptions
 */
export const CONFIG_DESCRIPTIONS = {
  default: {
    name: 'Default',
    description: 'Standard configuration for most cases',
    estimatedTime: '5-10 minutes',
    quality: 'Good',
    icon: '⚙️'
  },
  fast: {
    name: 'Fast',
    description: 'Quick results with acceptable quality',
    estimatedTime: '2-5 minutes',
    quality: 'Acceptable',
    icon: '⚡'
  },
  quality: {
    name: 'Quality',
    description: 'Best quality, takes longer to compute',
    estimatedTime: '10-20 minutes',
    quality: 'Excellent',
    icon: '💎'
  },
  balanced: {
    name: 'Balanced',
    description: 'Good balance between speed and quality',
    estimatedTime: '5-10 minutes',
    quality: 'Very Good',
    icon: '⚖️'
  },
  aggressive: {
    name: 'Aggressive',
    description: 'High exploration for difficult schedules',
    estimatedTime: '10-15 minutes',
    quality: 'Very Good',
    icon: '🔥'
  },
  hybrid: {
    name: 'Hybrid Optimized',
    description: '🔥 RECOMMENDED: Fast + High completion rate',
    estimatedTime: '45-70 seconds',
    quality: 'Excellent',
    icon: '🚀'
  },
  ultrafast: {
    name: 'Ultra Fast',
    description: 'Maximum speed, good enough quality',
    estimatedTime: '20-30 seconds',
    quality: 'Good',
    icon: '⚡🚀'
  }
};

/**
 * Get config by preset name
 */
export const getConfig = (presetName = 'default') => {
  return CONFIG_PRESETS[presetName] || DEFAULT_CONFIG;
};

/**
 * Validate config object
 */
export const validateConfig = (config) => {
  const errors = [];
  
  if (config.populationSize < 10) {
    errors.push('Population size must be at least 10');
  }
  
  if (config.maxGenerations < 50) {
    errors.push('Max generations must be at least 50');
  }
  
  if (config.crossoverRate < 0 || config.crossoverRate > 1) {
    errors.push('Crossover rate must be between 0 and 1');
  }
  
  if (config.mutationRate < 0 || config.mutationRate > 1) {
    errors.push('Mutation rate must be between 0 and 1');
  }
  
  if (config.elitismCount >= config.populationSize) {
    errors.push('Elitism count must be less than population size');
  }
  
  if (config.tournamentSize > config.populationSize) {
    errors.push('Tournament size must not exceed population size');
  }
  
  if (config.maxHoursPerDayPerTeacher < 1) {
    errors.push('Max hours per day must be at least 1');
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
};

/**
 * Create custom config from base preset
 */
export const createCustomConfig = (basePreset = 'default', overrides = {}) => {
  const base = getConfig(basePreset);
  const custom = { ...base, ...overrides };
  
  const validation = validateConfig(custom);
  
  if (!validation.valid) {
    console.warn('Custom config has validation errors:', validation.errors);
  }
  
  return custom;
};

/**
 * 🔥 IMPROVED: Auto-select with hybrid option
 */
export const autoSelectConfig = (assignments, classes, teachers) => {
  const totalSlots = assignments.reduce((sum, a) => sum + a.hours_per_week, 0);
  const numClasses = classes.length;
  const numTeachers = teachers.length;
  
  // Calculate complexity score
  const complexity = (totalSlots * numClasses) / numTeachers;
  
  // 🔥 NEW: For medium-large schedules, recommend hybrid
  if (complexity >= 150 && complexity <= 500) {
    return { preset: 'hybrid', config: HYBRID_OPTIMIZED_CONFIG };
  }
  
  if (complexity < 50) {
    return { preset: 'ultrafast', config: ULTRA_FAST_CONFIG };
  } else if (complexity < 150) {
    return { preset: 'fast', config: FAST_CONFIG };
  } else if (complexity < 500) {
    return { preset: 'balanced', config: BALANCED_CONFIG };
  } else {
    return { preset: 'quality', config: QUALITY_CONFIG };
  }
};

/**
 * Get config recommendation message
 */
export const getConfigRecommendation = (assignments, classes, teachers) => {
  const { preset, config } = autoSelectConfig(assignments, classes, teachers);
  const desc = CONFIG_DESCRIPTIONS[preset];
  
  return {
    preset,
    config,
    message: `${desc.icon} Recommended: ${desc.name} - ${desc.description}`,
    estimatedTime: desc.estimatedTime,
    quality: desc.quality
  };
};

/**
 * Export config to JSON
 */
export const exportConfig = (config, filename = 'schedule_config.json') => {
  const json = JSON.stringify(config, null, 2);
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  
  URL.revokeObjectURL(url);
};

/**
 * Import config from JSON
 */
export const importConfig = (jsonString) => {
  try {
    const config = JSON.parse(jsonString);
    const validation = validateConfig(config);
    
    if (!validation.valid) {
      return {
        success: false,
        errors: validation.errors,
        config: null
      };
    }
    
    return {
      success: true,
      errors: [],
      config
    };
  } catch (error) {
    return {
      success: false,
      errors: ['Invalid JSON format'],
      config: null
    };
  }
};

export default {
  DEFAULT_CONFIG,
  FAST_CONFIG,
  QUALITY_CONFIG,
  BALANCED_CONFIG,
  AGGRESSIVE_CONFIG,
  HYBRID_OPTIMIZED_CONFIG,
  ULTRA_FAST_CONFIG,
  CONFIG_PRESETS,
  CONFIG_DESCRIPTIONS,
  getConfig,
  validateConfig,
  createCustomConfig,
  autoSelectConfig,
  getConfigRecommendation,
  exportConfig,
  importConfig
};