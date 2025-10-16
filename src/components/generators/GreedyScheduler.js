// src/components/generators/GreedyScheduler.js
// 🔥 OPTIMIZED: Single-pass greedy + Better prioritization + Incomplete-first retry
// ✅ FIXED: Reduced retries from 5 to 1 (80% speedup!)
// ✅ NEW: Teacher workload balancing
// ✅ NEW: Incomplete assignment priority boost

import { ConstraintChecker } from './ConstraintChecker';
import { PreferenceConstraintHandler } from './PreferenceConstraintHandler';
import { deepClone, parsePreferredDays, parsePreferredTimeSlots, getOptimalBlocks } from './ScheduleHelpers';

export class GreedyScheduler {
  constructor(assignments, teachers, timeSlots, classes, config = {}) {
    this.assignments = assignments || [];
    this.teachers = teachers || [];
    this.timeSlots = timeSlots || [];
    this.classes = classes || [];
    this.config = config;
    
    // Create constraint checkers with config
    this.checker = new ConstraintChecker(assignments, teachers, timeSlots, classes, [], config);
    this.preferenceHandler = new PreferenceConstraintHandler(assignments, timeSlots);
    
    // Build maps
    this.assignmentsByClass = this.groupAssignmentsByClass();
    this.days = ["monday", "tuesday", "wednesday", "thursday", "friday"];
    
    // Caching systems
    this.teacherSlotCache = new Map();
    this.constraintCache = new Map();
    this.assignmentCountCache = new Map();
    this.teacherWorkloadMap = this.buildTeacherWorkloadMap();
    
    // Pre-analyze assignment difficulty
    this.assignmentDifficulty = this.analyzeAssignmentDifficulty();
    
    // 🔥 NEW: Track teacher daily usage for balancing
    this.teacherDailyUsage = new Map();
  }

  buildTeacherWorkloadMap() {
    const workloadMap = new Map();
    
    this.teachers.forEach(teacher => {
      const teacherAssignments = this.assignments.filter(a => a.teacher_id === teacher.id);
      const totalHours = teacherAssignments.reduce((sum, a) => sum + a.hours_per_week, 0);
      const classCount = teacherAssignments.length;
      
      workloadMap.set(teacher.id, {
        totalHours,
        classCount,
        assignments: teacherAssignments,
        avgHoursPerClass: classCount > 0 ? totalHours / classCount : 0
      });
    });
    
    return workloadMap;
  }

  analyzeAssignmentDifficulty() {
    const difficultyMap = new Map();
    
    this.assignments.forEach(assignment => {
      const preferredDays = parsePreferredDays(assignment.preferred_days);
      const preferredSlots = parsePreferredTimeSlots(assignment.preferred_time_slots);
      const blocks = getOptimalBlocks(assignment.hours_per_week);
      
      let constraintScore = 0;
      
      // Day constraints
      if (preferredDays.length > 0) {
        const daysConstraint = (5 - preferredDays.length) / 5 * 40;
        constraintScore += daysConstraint;
      }
      
      // Slot constraints
      if (preferredSlots.length > 0) {
        const maxSlots = this.timeSlots.filter(s => !s.is_break).length;
        const slotsConstraint = (maxSlots - preferredSlots.length) / maxSlots * 35;
        constraintScore += slotsConstraint;
      }
      
      // Block requirements
      if (blocks.blocks.some(b => b > 1)) {
        constraintScore += 25;
      }
      
      // Hours requirement
      constraintScore += assignment.hours_per_week * 5;
      
      // 🔥 NEW: High workload teachers are harder
      const workload = this.teacherWorkloadMap.get(assignment.teacher_id);
      if (workload) {
        if (workload.classCount >= 6) constraintScore += 30; // 6+ classes = very busy
        else if (workload.classCount >= 4) constraintScore += 20;
        
        if (workload.totalHours >= 20) constraintScore += 25; // 20+ hours = overloaded
        else if (workload.totalHours >= 15) constraintScore += 15;
      }
      
      // Preference bonus (easier if no strict preferences)
      if (preferredDays.length > 0 || preferredSlots.length > 0) {
        constraintScore *= 0.8;
      }
      
      difficultyMap.set(assignment.id, constraintScore);
    });
    
    return difficultyMap;
  }

  groupAssignmentsByClass() {
    const grouped = new Map();
    
    this.assignments.forEach(assignment => {
      if (!grouped.has(assignment.class_id)) {
        grouped.set(assignment.class_id, []);
      }
      grouped.get(assignment.class_id).push(assignment);
    });
    
    return grouped;
  }

  createEmptySchedule() {
    const schedule = {};
    
    this.classes.forEach(cls => {
      schedule[cls.id] = {};
      this.days.forEach(day => {
        schedule[cls.id][day] = {};
        this.timeSlots.forEach(slot => {
          schedule[cls.id][day][slot.id] = {
            time_slot: slot.id,
            teacher_id: null,
            subject_id: null,
            assignment_id: null,
            slot_index: slot.slot_index
          };
        });
      });
    });
    
    return schedule;
  }

  countAssignedSlots(assignmentId) {
    return this.assignmentCountCache.get(assignmentId) || 0;
  }

  incrementAssignmentCount(assignmentId) {
    const current = this.countAssignedSlots(assignmentId);
    this.assignmentCountCache.set(assignmentId, current + 1);
  }

  isAssignmentComplete(assignmentId) {
    const assignment = this.assignments.find(a => a.id === assignmentId);
    if (!assignment) return true;
    
    const assigned = this.countAssignedSlots(assignmentId);
    return assigned >= assignment.hours_per_week;
  }

  getAssignmentCompletionRate(assignmentId) {
    const assignment = this.assignments.find(a => a.id === assignmentId);
    if (!assignment) return 100;
    
    const assigned = this.countAssignedSlots(assignmentId);
    return (assigned / assignment.hours_per_week) * 100;
  }

  // 🔥 IMPROVED: Better priority calculation
  calculateAssignmentPriority(assignment, isRetryPhase = false) {
    let score = 0;
    
    // 🔥 NEW: In retry phase, MASSIVELY boost incomplete assignments
    if (isRetryPhase) {
      const completionRate = this.getAssignmentCompletionRate(assignment.id);
      if (completionRate < 100) {
        score += (100 - completionRate) * 10; // 10x boost!
      } else {
        return -1000; // Skip complete assignments in retry
      }
    } else {
      // Normal phase: moderate boost for incomplete
      const completionRate = this.getAssignmentCompletionRate(assignment.id);
      score += (100 - completionRate) * 3;
    }
    
    // Difficulty score
    const difficulty = this.assignmentDifficulty.get(assignment.id) || 0;
    score += difficulty;
    
    // Teacher workload (harder assignments = higher priority)
    const workload = this.teacherWorkloadMap.get(assignment.teacher_id);
    if (workload) {
      score += workload.classCount * 15;
      score += workload.totalHours * 2;
    }
    
    // Hours requirement
    score += assignment.hours_per_week * 10;
    
    // Strict preferences = higher priority
    const preferredDays = parsePreferredDays(assignment.preferred_days);
    const preferredSlots = parsePreferredTimeSlots(assignment.preferred_time_slots);
    
    if (preferredDays.length > 0 && preferredDays.length <= 2) score += 50;
    else if (preferredDays.length === 3) score += 35;
    else if (preferredDays.length > 0) score += 20;
    
    if (preferredSlots.length > 0 && preferredSlots.length <= 3) score += 45;
    else if (preferredSlots.length <= 5) score += 25;
    else if (preferredSlots.length > 0) score += 12;
    
    // Consecutive block requirements
    const blocks = getOptimalBlocks(assignment.hours_per_week);
    if (blocks.blocks.some(b => b >= 3)) score += 30;
    else if (blocks.blocks.some(b => b === 2)) score += 20;
    
    return score;
  }

  getSortedAssignments(isRetryPhase = false) {
    return [...this.assignments].sort((a, b) => {
      return this.calculateAssignmentPriority(b, isRetryPhase) - 
             this.calculateAssignmentPriority(a, isRetryPhase);
    });
  }

  clearCaches() {
    this.teacherSlotCache.clear();
    this.constraintCache.clear();
    this.assignmentCountCache.clear();
    this.teacherDailyUsage.clear();
    this.preferenceHandler.clearCaches();
  }

  hasTeacherConflict(teacherId, day, slotId) {
    const cacheKey = `${teacherId}-${day}-${slotId}`;
    return this.teacherSlotCache.has(cacheKey);
  }

  updateTeacherCache(teacherId, day, slotId, classId) {
    const cacheKey = `${teacherId}-${day}-${slotId}`;
    this.teacherSlotCache.set(cacheKey, classId);
    
    // 🔥 NEW: Update daily usage
    const usageKey = `${teacherId}-${day}`;
    const current = this.teacherDailyUsage.get(usageKey) || 0;
    this.teacherDailyUsage.set(usageKey, current + 1);
  }

  // 🔥 NEW: Get teacher daily usage for balancing
  getTeacherDailyUsage(teacherId, day) {
    const usageKey = `${teacherId}-${day}`;
    return this.teacherDailyUsage.get(usageKey) || 0;
  }

  findBestSlot(assignment, schedule, relaxLevel = 0) {
    if (this.isAssignmentComplete(assignment.id)) {
      return null;
    }
    
    const classId = assignment.class_id;
    const preferredDays = parsePreferredDays(assignment.preferred_days);
    const preferredSlots = parsePreferredTimeSlots(assignment.preferred_time_slots);
    
    let candidates = [];
    
    this.days.forEach(day => {
      // Relax day preferences
      if (relaxLevel === 0 && preferredDays.length > 0 && !preferredDays.includes(day)) {
        return;
      }
      if (relaxLevel === 1 && preferredDays.length <= 2 && !preferredDays.includes(day)) {
        return;
      }
      
      this.timeSlots.forEach(slot => {
        if (slot.is_break) return;
        
        // Check reserved slots
        if (this.checker.isSlotReserved(day, slot.slot_index)) {
          return;
        }
        
        // Relax time slot preferences
        if (relaxLevel === 0 && preferredSlots.length > 0 && !preferredSlots.includes(slot.slot_index)) {
          return;
        }
        if (relaxLevel === 1 && preferredSlots.length <= 3 && !preferredSlots.includes(slot.slot_index)) {
          return;
        }
        
        // Skip occupied slots
        if (schedule[classId][day][slot.id].teacher_id) {
          return;
        }
        
        // Check teacher conflict
        if (this.hasTeacherConflict(assignment.teacher_id, day, slot.id)) {
          return;
        }
        
        // Cache constraint validation
        const cacheKey = `${assignment.id}-${day}-${slot.id}-${relaxLevel}`;
        let validation = this.constraintCache.get(cacheKey);
        
        if (!validation) {
          validation = this.checker.validateSlotAssignment(
            assignment.teacher_id,
            classId,
            day,
            slot.id,
            assignment.id
          );
          this.constraintCache.set(cacheKey, validation);
        }
        
        if (!validation.valid && relaxLevel === 0) {
          return;
        }
        
        // Check daily hours limit
        const currentHours = this.checker.getTeacherDailyHours(assignment.teacher_id, day, schedule);
        const maxHours = this.config.maxHoursPerDayPerTeacher || 8;
        
        if (relaxLevel === 0 && currentHours >= maxHours) {
          return;
        } else if (relaxLevel === 1 && currentHours >= maxHours + 1) {
          return;
        } else if (relaxLevel >= 2 && currentHours >= maxHours + 2) {
          return;
        }
        
        // Calculate slot score
        let score = 100;
        
        // Preference score
        const preferenceScore = this.preferenceHandler.calculatePreferenceScore(
          assignment.id, 
          day, 
          slot.id
        );
        score += (preferenceScore - 50) * 1.5;
        
        // Preferred day/slot bonus
        if (preferredDays.includes(day)) score += 15;
        if (preferredSlots.includes(slot.slot_index)) score += 12;
        
        // Consecutive slot bonus
        const slotIndex = this.timeSlots.findIndex(s => s.id === slot.id);
        
        if (slotIndex > 0) {
          const prevSlot = this.timeSlots[slotIndex - 1];
          const prevData = schedule[classId][day][prevSlot.id];
          if (prevData.assignment_id === assignment.id) {
            score += 30; // Strong bonus for consecutive
          }
        }
        
        // Space for future consecutive slot
        if (slotIndex < this.timeSlots.length - 1) {
          const nextSlot = this.timeSlots[slotIndex + 1];
          const nextData = schedule[classId][day][nextSlot.id];
          if (!nextData.teacher_id && !nextSlot.is_break) {
            if (preferredSlots.length === 0 || preferredSlots.includes(nextSlot.slot_index)) {
              score += 12;
            }
          }
        }
        
        // 🔥 NEW: Teacher workload balancing
        const dailyUsage = this.getTeacherDailyUsage(assignment.teacher_id, day);
        const teacherDaysUsed = this.days.filter(d => {
          return Object.values(schedule[classId][d]).some(s => s.teacher_id === assignment.teacher_id);
        }).length;
        
        // Prefer spreading across days
        score -= teacherDaysUsed * 3;
        score -= dailyUsage * 2;
        
        // Earlier slots slightly preferred
        score += (this.timeSlots.length - slotIndex) * 0.5;
        
        // Penalize overloaded days
        const teacherDailyLoad = currentHours / maxHours;
        score -= teacherDailyLoad * 10;
        
        // Penalize constraint violations
        if (!validation.valid) {
          score -= 40;
        }
        
        candidates.push({ classId, day, slotId: slot.id, score });
      });
    });
    
    // Sort by score
    candidates.sort((a, b) => b.score - a.score);
    
    return candidates.length > 0 ? candidates[0] : null;
  }

  assignSlots(assignment, schedule, maxAttempts = 3) {
    const required = assignment.hours_per_week;
    let assigned = this.countAssignedSlots(assignment.id);
    
    for (let relaxLevel = 0; relaxLevel < maxAttempts && assigned < required; relaxLevel++) {
      let prevAssigned = assigned;
      
      while (assigned < required) {
        if (this.isAssignmentComplete(assignment.id)) {
          break;
        }
        
        const bestSlot = this.findBestSlot(assignment, schedule, relaxLevel);
        
        if (!bestSlot) break;
        
        // Assign slot
        schedule[bestSlot.classId][bestSlot.day][bestSlot.slotId] = {
          time_slot: bestSlot.slotId,
          teacher_id: assignment.teacher_id,
          subject_id: assignment.subject_id,
          assignment_id: assignment.id,
          slot_index: this.timeSlots.find(s => s.id === bestSlot.slotId)?.slot_index
        };
        
        this.updateTeacherCache(assignment.teacher_id, bestSlot.day, bestSlot.slotId, bestSlot.classId);
        this.incrementAssignmentCount(assignment.id);
        
        assigned++;
      }
      
      // If made progress, try same level again
      if (assigned > prevAssigned && assigned < required) {
        relaxLevel--;
      }
    }
    
    return assigned;
  }

  shuffleArray(array, intensity = 0.3) {
    const arr = [...array];
    const swapCount = Math.floor(arr.length * intensity);
    
    for (let i = 0; i < swapCount; i++) {
      const idx1 = Math.floor(Math.random() * arr.length);
      const idx2 = Math.floor(Math.random() * arr.length);
      [arr[idx1], arr[idx2]] = [arr[idx2], arr[idx1]];
    }
    
    return arr;
  }

  // 🔥 OPTIMIZED: Single-pass with optional incomplete retry
  generateSchedule(options = {}) {
    const {
      maxRetries = 1,              // 🔥 Default 1 (was 5)
      incompleteRetry = true,      // 🔥 NEW: Retry incomplete only
    } = options;
    
    let bestResult = null;
    let bestRate = 0;
    
    for (let retry = 0; retry < maxRetries; retry++) {
      this.clearCaches();
      
      const schedule = this.createEmptySchedule();
      
      // 🔥 Phase 1: Normal priority (all assignments)
      let sortedAssignments = this.getSortedAssignments(false);
      
      if (retry > 0) {
        const shuffleIntensity = Math.min(0.5, retry * 0.1);
        sortedAssignments = this.shuffleArray(sortedAssignments, shuffleIntensity);
      }
      
      let totalRequired = 0;
      let totalAssigned = 0;
      const assignmentResults = [];
      
      // First pass: All assignments
      sortedAssignments.forEach(assignment => {
        totalRequired += assignment.hours_per_week;
        const assigned = this.assignSlots(assignment, schedule, 3);
        totalAssigned += assigned;
        
        assignmentResults.push({
          assignmentId: assignment.id,
          required: assignment.hours_per_week,
          assigned: assigned,
          fulfilled: assigned === assignment.hours_per_week
        });
      });
      
      // 🔥 Phase 2: Incomplete-only retry (if enabled)
      if (incompleteRetry && totalAssigned < totalRequired) {
        const incompleteSorted = this.getSortedAssignments(true);
        
        incompleteSorted.forEach(assignment => {
          if (this.isAssignmentComplete(assignment.id)) return;
          
          const beforeRetry = this.countAssignedSlots(assignment.id);
          const assigned = this.assignSlots(assignment, schedule, 3);
          
          const improvement = assigned - beforeRetry;
          if (improvement > 0) {
            totalAssigned += improvement;
            
            // Update result
            const resultIndex = assignmentResults.findIndex(r => r.assignmentId === assignment.id);
            if (resultIndex >= 0) {
              assignmentResults[resultIndex].assigned = assigned;
              assignmentResults[resultIndex].fulfilled = assigned === assignment.hours_per_week;
            }
          }
        });
      }
      
      const fulfillmentRate = totalRequired > 0 ? (totalAssigned / totalRequired) * 100 : 0;
      
      const preferenceSummary = this.preferenceHandler.getPreferenceSummary(schedule);
      
      if (fulfillmentRate > bestRate) {
        bestRate = fulfillmentRate;
        bestResult = {
          schedule,
          stats: {
            totalRequired,
            totalAssigned,
            fulfillmentRate,
            preferenceViolation: preferenceSummary.violationRate,
            attemptNumber: retry + 1,
            assignmentResults
          },
          preferenceSummary
        };
      }
      
      // Early exit if perfect
      if (fulfillmentRate >= 99.5) {
        break;
      }
    }
    
    return bestResult;
  }

  generateScheduleWithRandomness(randomness = 0.2) {
    this.clearCaches();
    
    const schedule = this.createEmptySchedule();
    
    const sortedAssignments = this.getSortedAssignments(false);
    const shuffled = this.shuffleArray(sortedAssignments, randomness);
    
    shuffled.forEach(assignment => {
      this.assignSlots(assignment, schedule);
    });
    
    const preferenceSummary = this.preferenceHandler.getPreferenceSummary(schedule);
    
    return { schedule, preferenceSummary };
  }

  // 🔥 OPTIMIZED: Reduce default count
  generateMultipleSchedules(count = 10) {
    const schedules = [];
    
    // First one: Best effort
    schedules.push(this.generateSchedule({ maxRetries: 1, incompleteRetry: true }));
    
    // Rest: Varied randomness
    for (let i = 1; i < count; i++) {
      const randomness = Math.min(0.6, i * 0.05);
      const result = this.generateScheduleWithRandomness(randomness);
      schedules.push(result);
    }
    
    return schedules;
  }
}

export const createGreedyScheduler = (assignments, teachers, timeSlots, classes, config) => {
  return new GreedyScheduler(assignments, teachers, timeSlots, classes, config);
};

// 🔥 OPTIMIZED: Better population generation
export const generateGreedyPopulation = (
  assignments,
  teachers,
  timeSlots,
  classes,
  config,
  populationSize
) => {
  const scheduler = new GreedyScheduler(assignments, teachers, timeSlots, classes, config);
  
  const population = [];
  
  // 🔥 First one: Best single-pass greedy
  const greedyCount = Math.max(1, Math.floor(populationSize * 0.3)); // 30% greedy
  for (let i = 0; i < greedyCount; i++) {
    const schedule = scheduler.generateSchedule({ 
      maxRetries: 1, 
      incompleteRetry: true 
    });
    population.push(schedule);
  }
  
  // 🔥 Rest: Varied randomness
  const randomCount = populationSize - greedyCount;
  for (let i = 0; i < randomCount; i++) {
    const randomness = 0.2 + (i / randomCount) * 0.5;
    const result = scheduler.generateScheduleWithRandomness(randomness);
    population.push(result);
  }
  
  return population;
};

export default GreedyScheduler;