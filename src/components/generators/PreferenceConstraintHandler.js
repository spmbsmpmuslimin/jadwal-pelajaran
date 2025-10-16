// src/components/generators/PreferenceConstraintHandler.js
// Handler untuk preference constraints (preferred days/time slots)

export class PreferenceConstraintHandler {
  constructor(assignments, timeSlots) {
    this.assignments = assignments || [];
    this.timeSlots = timeSlots || [];
    
    // Build maps
    this.assignmentMap = new Map(assignments.map(a => [a.id, a]));
    this.slotMap = new Map(timeSlots.map(s => [s.id, s]));
    
    // Build preference maps
    this.buildPreferenceMaps();
    
    // Cache
    this.preferenceCache = new Map();
    this.violationCache = new Map();
  }

  /**
   * Build preference maps untuk fast lookup
   */
  buildPreferenceMaps() {
    this.assignmentPreferences = new Map();
    
    this.assignments.forEach(assignment => {
      const preferredDays = Array.isArray(assignment.preferred_days) 
        ? assignment.preferred_days 
        : [];
      
      const preferredSlots = Array.isArray(assignment.preferred_time_slots) 
        ? assignment.preferred_time_slots 
        : [];
      
      if (preferredDays.length > 0 || preferredSlots.length > 0) {
        this.assignmentPreferences.set(assignment.id, {
          days: preferredDays,
          slots: preferredSlots,
          hasPreference: true
        });
      }
    });
  }

  /**
   * Check if assignment has preferences
   */
  hasPreference(assignmentId) {
    return this.assignmentPreferences.has(assignmentId);
  }

  /**
   * Get assignment preferences
   */
  getPreferences(assignmentId) {
    return this.assignmentPreferences.get(assignmentId) || {
      days: [],
      slots: [],
      hasPreference: false
    };
  }

  /**
   * Check if day/slot matches preference
   */
  matchesPreference(assignmentId, day, slotId) {
    const cacheKey = `${assignmentId}-${day}-${slotId}`;
    
    if (this.preferenceCache.has(cacheKey)) {
      return this.preferenceCache.get(cacheKey);
    }
    
    const preferences = this.getPreferences(assignmentId);
    
    if (!preferences.hasPreference) {
      this.preferenceCache.set(cacheKey, { matches: true, reason: 'no_preference' });
      return { matches: true, reason: 'no_preference' };
    }
    
    const dayMatch = preferences.days.length === 0 || preferences.days.includes(day);
    const slotMatch = preferences.slots.length === 0 || preferences.slots.includes(slotId);
    
    const matches = dayMatch && slotMatch;
    const reason = !matches 
      ? (!dayMatch ? 'day_mismatch' : 'slot_mismatch')
      : 'matches';
    
    const result = { matches, reason, dayMatch, slotMatch };
    this.preferenceCache.set(cacheKey, result);
    
    return result;
  }

  /**
   * Calculate preference violations in schedule
   */
  calculateViolations(schedule) {
    const violations = {
      total: 0,
      byAssignment: new Map(),
      byTeacher: new Map(),
      byClass: new Map(),
      details: []
    };
    
    Object.entries(schedule).forEach(([classId, classSchedule]) => {
      Object.entries(classSchedule).forEach(([day, daySlots]) => {
        Object.entries(daySlots).forEach(([slotId, slot]) => {
          if (!slot.assignment_id) return;
          
          const match = this.matchesPreference(slot.assignment_id, day, slotId);
          
          if (!match.matches && match.reason !== 'no_preference') {
            violations.total++;
            
            const assignment = this.assignmentMap.get(slot.assignment_id);
            if (!assignment) return;
            
            // By assignment
            const assignmentCount = violations.byAssignment.get(slot.assignment_id) || 0;
            violations.byAssignment.set(slot.assignment_id, assignmentCount + 1);
            
            // By teacher
            const teacherCount = violations.byTeacher.get(assignment.teacher_id) || 0;
            violations.byTeacher.set(assignment.teacher_id, teacherCount + 1);
            
            // By class
            const classCount = violations.byClass.get(classId) || 0;
            violations.byClass.set(classId, classCount + 1);
            
            // Details
            violations.details.push({
              assignmentId: slot.assignment_id,
              teacherId: assignment.teacher_id,
              classId,
              day,
              slotId,
              reason: match.reason
            });
          }
        });
      });
    });
    
    return violations;
  }

  /**
   * Get preference summary for schedule
   */
  getPreferenceSummary(schedule) {
    const violations = this.calculateViolations(schedule);
    
    let totalSlots = 0;
    let slotsWithPreference = 0;
    
    Object.values(schedule).forEach(classSchedule => {
      Object.values(classSchedule).forEach(daySlots => {
        Object.values(daySlots).forEach(slot => {
          if (slot.assignment_id) {
            totalSlots++;
            if (this.hasPreference(slot.assignment_id)) {
              slotsWithPreference++;
            }
          }
        });
      });
    });
    
    const violationRate = slotsWithPreference > 0 
      ? (violations.total / slotsWithPreference) * 100 
      : 0;
    
    return {
      totalSlots,
      slotsWithPreference,
      violations: violations.total,
      violationRate,
      satisfactionRate: 100 - violationRate,
      details: violations.details,
      byAssignment: Array.from(violations.byAssignment.entries()).map(([id, count]) => ({
        assignmentId: id,
        violations: count
      })),
      byTeacher: Array.from(violations.byTeacher.entries()).map(([id, count]) => ({
        teacherId: id,
        violations: count
      })),
      byClass: Array.from(violations.byClass.entries()).map(([id, count]) => ({
        classId: id,
        violations: count
      }))
    };
  }

  /**
   * Get preference score for a slot (0-100)
   */
  getSlotPreferenceScore(assignmentId, day, slotId) {
    const match = this.matchesPreference(assignmentId, day, slotId);
    
    if (match.reason === 'no_preference') {
      return 50; // Neutral
    }
    
    if (match.matches) {
      return 100; // Perfect match
    }
    
    if (match.dayMatch && !match.slotMatch) {
      return 25; // Day matches but not slot
    }
    
    if (!match.dayMatch && match.slotMatch) {
      return 25; // Slot matches but not day
    }
    
    return 0; // No match
  }

  /**
   * Find best slots for assignment based on preferences
   */
  findPreferredSlots(assignmentId, availableSlots) {
    const preferences = this.getPreferences(assignmentId);
    
    if (!preferences.hasPreference) {
      return availableSlots; // No preference, all slots equal
    }
    
    const scored = availableSlots.map(slot => ({
      ...slot,
      preferenceScore: this.getSlotPreferenceScore(
        assignmentId, 
        slot.day, 
        slot.slotId
      )
    }));
    
    // Sort by preference score (highest first)
    return scored.sort((a, b) => b.preferenceScore - a.preferenceScore);
  }

  /**
   * Check if slot is preferred
   */
  isPreferredSlot(assignmentId, day, slotId) {
    const match = this.matchesPreference(assignmentId, day, slotId);
    return match.matches && match.reason !== 'no_preference';
  }

  /**
   * Get preference statistics
   */
  getPreferenceStatistics() {
    const stats = {
      totalAssignments: this.assignments.length,
      assignmentsWithPreference: this.assignmentPreferences.size,
      assignmentsWithoutPreference: this.assignments.length - this.assignmentPreferences.size,
      preferenceRate: this.assignments.length > 0 
        ? (this.assignmentPreferences.size / this.assignments.length) * 100 
        : 0
    };
    
    return stats;
  }

  /**
   * Clear caches
   */
  clearCaches() {
    this.preferenceCache.clear();
    this.violationCache.clear();
  }
}

export const createPreferenceConstraintHandler = (assignments, timeSlots) => {
  return new PreferenceConstraintHandler(assignments, timeSlots);
};

export default PreferenceConstraintHandler;