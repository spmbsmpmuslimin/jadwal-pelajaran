// src/components/generators/ConstraintChecker.js
// ULTIMATE CONSTRAINT CHECKER v2.0 - Real-time Conflict Detection + Database Integration

import { PreferenceConstraintHandler } from './PreferenceConstraintHandler';
import { supabase } from '../../lib/supabase';

export class ConstraintChecker {
  constructor(assignments, teachers, timeSlots, classes, constraints = [], config = {}) {
    this.assignments = assignments || [];
    this.teachers = teachers || [];
    this.timeSlots = timeSlots || [];
    this.classes = classes || [];
    this.constraints = constraints || [];
    this.config = config;
    
    // 🔥 RESERVED SLOTS: Flexible system untuk block slot khusus
    this.reservedSlots = config.reservedSlots || [
      { day: 'monday', slotIndex: 1, reason: 'Upacara Bendera' }
    ];
    
    // Build lookup maps for O(1) access
    this.teacherMap = new Map(teachers.map(t => [t.id, t]));
    this.slotMap = new Map(timeSlots.map(s => [s.id, s]));
    this.classMap = new Map(classes.map(c => [c.id, c]));
    this.assignmentMap = new Map(assignments.map(a => [a.id, a]));
    
    // Build constraint maps
    this.buildConstraintMaps();
    
    // Build availability map
    this.buildAvailabilityMap();
    
    // Multi-layer caching system
    this.validationCache = new Map();
    this.teacherSlotIndex = new Map();
    this.teacherDailyHoursCache = new Map();
    this.assignmentCountCache = new Map();
    this.preferenceViolationCache = new Map();
    
    // Pre-compute constraint statistics
    this.constraintStats = this.precomputeConstraintStats();
    
    // Initialize PreferenceConstraintHandler
    this.preferenceHandler = new PreferenceConstraintHandler(assignments, timeSlots);
    
    this.days = ["monday", "tuesday", "wednesday", "thursday", "friday"];
    
    // 🔥 NEW: Conflict tracking untuk real-time updates
    this.activeConflicts = new Map();
    this.healthScore = 100;
  }

  /**
   * 🔥 NEW: Real-time conflict detection untuk drag-drop operations
   */
  validateDragDrop(sourceSession, targetSlot) {
    const { teacherId, classId, assignmentId } = sourceSession;
    const { day: targetDay, slotId: targetSlotId, classId: targetClassId } = targetSlot;

    // 1. Validasi target slot
    const targetValidation = this.validateSlotAssignment(
      teacherId, 
      targetClassId, 
      targetDay, 
      targetSlotId, 
      assignmentId,
      false // no cache untuk real-time
    );

    // 2. Cek apakah source slot akan menyebabkan conflict baru
    const sourceConflictCheck = this.willCreateNewConflict(sourceSession, targetSlot);

    return {
      valid: targetValidation.valid && !sourceConflictCheck.hasConflict,
      reason: targetValidation.valid ? sourceConflictCheck.reason : targetValidation.reason,
      severity: targetValidation.valid ? sourceConflictCheck.severity : targetValidation.severity,
      suggestedSlots: targetValidation.valid ? this.findAlternativeSlots(sourceSession) : [],
      conflictDetails: {
        target: targetValidation,
        source: sourceConflictCheck
      }
    };
  }

  /**
   * 🔥 NEW: Cek apakah pindah session akan bikin conflict baru
   */
  willCreateNewConflict(sourceSession, targetSlot) {
    const { teacherId, classId, day: sourceDay, slotId: sourceSlotId } = sourceSession;
    
    // Simulasikan setelah pindah
    this.removeFromTeacherSlotIndex(teacherId, sourceDay, sourceSlotId);
    
    // Cek apakah ada session lain yang butuh slot source
    const potentialConflicts = this.findPotentialConflictsForSlot(sourceDay, sourceSlotId);
    
    // Restore
    this.updateTeacherSlotIndex(teacherId, sourceDay, sourceSlotId, classId);

    if (potentialConflicts.length > 0) {
      return {
        hasConflict: true,
        reason: `Memindahkan session ini akan menyebabkan conflict di slot asal`,
        severity: 'medium',
        conflicts: potentialConflicts
      };
    }

    return { hasConflict: false, reason: '', severity: 'none', conflicts: [] };
  }

  /**
   * 🔥 NEW: Find alternative slots untuk session yang mau dipindah
   */
  findAlternativeSlots(session, maxSuggestions = 5) {
    const { teacherId, classId, assignmentId } = session;
    const alternatives = [];

    this.days.forEach(day => {
      this.timeSlots.forEach(slot => {
        // Skip jika slot reserved
        if (this.isSlotReserved(day, slot.slot_index)) return;

        const validation = this.validateSlotAssignment(
          teacherId, classId, day, slot.id, assignmentId, false
        );

        if (validation.valid) {
          alternatives.push({
            day,
            slotId: slot.id,
            slotIndex: slot.slot_index,
            startTime: slot.start_time,
            endTime: slot.end_time,
            score: this.calculateSlotScore(day, slot, session)
          });
        }
      });
    });

    // Sort by score (higher better) dan ambil terbaik
    return alternatives
      .sort((a, b) => b.score - a.score)
      .slice(0, maxSuggestions);
  }

  /**
   * 🔥 NEW: Calculate slot score untuk ranking suggestions
   */
  calculateSlotScore(day, slot, session) {
    let score = 100;

    // Preference matching
    const assignment = this.assignmentMap.get(session.assignmentId);
    if (assignment) {
      const preferredDays = Array.isArray(assignment.preferred_days) ? assignment.preferred_days : [];
      const preferredSlots = Array.isArray(assignment.preferred_time_slots) ? assignment.preferred_time_slots : [];

      if (preferredDays.includes(day)) score += 20;
      if (preferredSlots.includes(slot.id)) score += 30;
    }

    // Teacher load balancing
    const teacherDailyHours = this.getTeacherDailyHours(session.teacherId, day, this.getCurrentSchedule());
    if (teacherDailyHours < 4) score += 10; // Kurang dari 4 jam, bagus
    if (teacherDailyHours >= 6) score -= 15; // Sudah 6+ jam, kurang bagus

    // Time of day preference
    if (slot.slot_index <= 3) score += 10; // Pagi lebih disukai
    if (slot.slot_index >= 7) score -= 5;  // Sore kurang disukai

    return score;
  }

  /**
   * 🔥 NEW: Get current schedule state dari database
   */
  async getCurrentSchedule() {
    const { data: schedules, error } = await supabase
      .from('schedules')
      .select('*')
      .eq('academic_year', this.config.academicYear);

    if (error) {
      console.error('Error fetching schedule:', error);
      return {};
    }

    return this.transformSchedulesToObject(schedules);
  }

  /**
   * 🔥 NEW: Transform database schedules ke format internal
   */
  transformSchedulesToObject(schedules) {
    const scheduleObj = {};

    schedules.forEach(schedule => {
      const { class_id, day, teacher_id, subject_id, slot_index, assignment_id } = schedule;

      if (!scheduleObj[class_id]) scheduleObj[class_id] = {};
      if (!scheduleObj[class_id][day]) scheduleObj[class_id][day] = {};

      scheduleObj[class_id][day][slot_index] = {
        teacherId: teacher_id,
        subjectId: subject_id,
        assignmentId: assignment_id,
        slotIndex: slot_index,
        day: day
      };
    });

    return scheduleObj;
  }

  /**
   * 🔥 NEW: Update conflict flags di database berdasarkan current state
   */
  async updateDatabaseConflictFlags() {
    const currentSchedule = await this.getCurrentSchedule();
    const validation = this.validateSchedule(currentSchedule);

    // Reset semua conflict flags
    await supabase
      .from('schedules')
      .update({ 
        conflict_flag: false, 
        conflict_reason: null 
      })
      .eq('academic_year', this.config.academicYear);

    // Set conflict flags untuk yang bermasalah
    for (const conflict of validation.conflicts.details) {
      await supabase
        .from('schedules')
        .update({ 
          conflict_flag: true, 
          conflict_reason: `Guru mengajar di multiple kelas: ${conflict.classes.join(', ')}` 
        })
        .eq('teacher_id', conflict.teacherId)
        .eq('day', conflict.day)
        .eq('slot_index', conflict.slotId)
        .eq('academic_year', this.config.academicYear);
    }

    // Update health score di generation_logs
    await this.updateHealthScore(validation.qualityScore);
  }

  /**
   * 🔥 NEW: Update health score di database
   */
  async updateHealthScore(score) {
    const { error } = await supabase
      .from('generation_logs')
      .update({ 
        conflict_details: {
          health_score: score,
          last_updated: new Date().toISOString()
        }
      })
      .eq('academic_year', this.config.academicYear)
      .order('created_at', { ascending: false })
      .limit(1);

    if (error) {
      console.error('Error updating health score:', error);
    }
  }

  /**
   * 🔥 NEW: Get schedule health dashboard data
   */
  async getHealthDashboard() {
    const currentSchedule = await this.getCurrentSchedule();
    const validation = this.validateSchedule(currentSchedule);
    const statistics = this.getScheduleStatistics(currentSchedule);

    return {
      healthScore: validation.qualityScore,
      conflicts: {
        total: validation.conflicts.count,
        critical: validation.conflicts.critical,
        details: validation.conflicts.details.slice(0, 10) // Limit details
      },
      fulfillment: {
        rate: validation.fulfillment.rate,
        unfulfilled: validation.fulfillment.unfulfilled,
        worstCases: validation.fulfillment.worstCases
      },
      teachers: {
        total: this.teachers.length,
        overworked: validation.overwork.details.length,
        underworked: statistics.teachers.filter(t => t.fulfillment < 70).length
      },
      suggestions: this.suggestImprovements(currentSchedule)
    };
  }

  /**
   * 🔥 NEW: Find potential conflicts untuk slot tertentu
   */
  findPotentialConflictsForSlot(day, slotId) {
    const conflicts = [];
    const currentSchedule = this.getCurrentSchedule();

    // Cek semua teacher yang available di slot ini
    this.teachers.forEach(teacher => {
      if (this.isTeacherAvailable(teacher.id, day, slotId)) {
        // Cek semua classes yang butuh teacher di slot ini
        this.classes.forEach(classItem => {
          if (this.doesClassNeedTeacherInSlot(classItem.id, day, slotId)) {
            conflicts.push({
              teacherId: teacher.id,
              teacherName: teacher.name,
              classId: classItem.id,
              className: classItem.name,
              reason: 'Kelas butuh guru di slot ini',
              severity: 'low'
            });
          }
        });
      }
    });

    return conflicts;
  }

  /**
   * 🔥 NEW: Cek apakah kelas butuh teacher di slot tertentu
   */
  doesClassNeedTeacherInSlot(classId, day, slotId) {
    // Implementasi berdasarkan assignment yang belum terpenuhi
    const classAssignments = this.assignments.filter(a => a.class_id === classId);
    
    return classAssignments.some(assignment => {
      const fulfillment = this.checkAssignmentFulfillment(assignment.id, this.getCurrentSchedule());
      return !fulfillment.fulfilled && this.isTeacherAvailable(assignment.teacher_id, day, slotId);
    });
  }

  /**
   * 🔥 NEW: Quick health check untuk real-time updates
   */
  quickHealthCheck(schedule) {
    const conflicts = this.countTeacherConflicts(schedule);
    const overwork = this.countOverworkViolations(schedule);
    const fulfillment = this.calculateFulfillmentRate(schedule);

    let status = 'healthy';
    if (conflicts > 0) status = 'conflicted';
    if (overwork > 5) status = 'overworked';
    if (fulfillment < 80) status = 'incomplete';

    return {
      status,
      conflicts,
      overwork,
      fulfillment: Math.round(fulfillment),
      timestamp: new Date().toISOString()
    };
  }

  // ========== METHOD YANG SUDAH ADA (DIPERTAHANKAN) ==========

  buildConstraintMaps() {
    this.hardConstraints = [];
    this.softConstraints = [];
    this.teacherUnavailability = new Map();
    this.classUnavailability = new Map();
    this.subjectConstraints = new Map();
    
    this.constraints.forEach(constraint => {
      if (constraint.constraint_type === 'unavailable') {
        const days = Array.isArray(constraint.days) ? constraint.days : [constraint.days];
        const slots = Array.isArray(constraint.time_slots) ? constraint.time_slots : [constraint.time_slots];
        
        if (constraint.teacher_id) {
          if (!this.teacherUnavailability.has(constraint.teacher_id)) {
            this.teacherUnavailability.set(constraint.teacher_id, []);
          }
          days.forEach(day => {
            slots.forEach(slot => {
              this.teacherUnavailability.get(constraint.teacher_id).push({ day, slot });
            });
          });
        }
        
        if (constraint.class_id) {
          if (!this.classUnavailability.has(constraint.class_id)) {
            this.classUnavailability.set(constraint.class_id, []);
          }
          days.forEach(day => {
            slots.forEach(slot => {
              this.classUnavailability.get(constraint.class_id).push({ day, slot });
            });
          });
        }
        
        if (constraint.is_hard_constraint) {
          this.hardConstraints.push(constraint);
        } else {
          this.softConstraints.push(constraint);
        }
      } else if (constraint.constraint_type === 'preferred') {
        if (constraint.is_hard_constraint) {
          this.hardConstraints.push(constraint);
        } else {
          this.softConstraints.push(constraint);
        }
      } else {
        if (constraint.is_hard_constraint) {
          this.hardConstraints.push(constraint);
        } else {
          this.softConstraints.push(constraint);
        }
      }
    });
  }

  buildAvailabilityMap() {
    this.availabilityMap = new Map();
    
    this.teachers.forEach(teacher => {
      const availability = teacher.availability || {};
      
      Object.entries(availability).forEach(([day, slots]) => {
        if (Array.isArray(slots)) {
          slots.forEach(slotId => {
            const key = `${teacher.id}-${day}-${slotId}`;
            this.availabilityMap.set(key, true);
          });
        }
      });
    });
  }

  precomputeConstraintStats() {
    const stats = {
      totalHoursRequired: 0,
      teacherLoads: new Map(),
      classLoads: new Map(),
      avgHoursPerAssignment: 0,
      assignmentsWithPreference: 0,
      assignmentsWithoutPreference: 0
    };
    
    this.assignments.forEach(assignment => {
      stats.totalHoursRequired += assignment.hours_per_week;
      
      const teacherLoad = stats.teacherLoads.get(assignment.teacher_id) || 0;
      stats.teacherLoads.set(assignment.teacher_id, teacherLoad + assignment.hours_per_week);
      
      const classLoad = stats.classLoads.get(assignment.class_id) || 0;
      stats.classLoads.set(assignment.class_id, classLoad + assignment.hours_per_week);
      
      const preferredDays = Array.isArray(assignment.preferred_days) ? assignment.preferred_days : [];
      const preferredSlots = Array.isArray(assignment.preferred_time_slots) ? assignment.preferred_time_slots : [];
      
      if (preferredDays.length > 0 || preferredSlots.length > 0) {
        stats.assignmentsWithPreference++;
      } else {
        stats.assignmentsWithoutPreference++;
      }
    });
    
    stats.avgHoursPerAssignment = this.assignments.length > 0 
      ? stats.totalHoursRequired / this.assignments.length 
      : 0;
    
    return stats;
  }

  isSlotReserved(day, slotIndex) {
    return this.reservedSlots.some(rs => 
      rs.day === day && rs.slotIndex === slotIndex
    );
  }

  getReservedSlotReason(day, slotIndex) {
    const reserved = this.reservedSlots.find(rs => 
      rs.day === day && rs.slotIndex === slotIndex
    );
    return reserved ? reserved.reason : null;
  }

  isTeacherUnavailable(teacherId, day, slotId) {
    const unavailable = this.teacherUnavailability.get(teacherId) || [];
    return unavailable.some(u => u.day === day && u.slot === slotId);
  }

  isClassUnavailable(classId, day, slotId) {
    const unavailable = this.classUnavailability.get(classId) || [];
    return unavailable.some(u => u.day === day && u.slot === slotId);
  }

  isTeacherAvailable(teacherId, day, slotId) {
    const teacher = this.teacherMap.get(teacherId);
    if (!teacher) return false;
    
    if (!teacher.availability || Object.keys(teacher.availability).length === 0) {
      return true;
    }
    
    const key = `${teacherId}-${day}-${slotId}`;
    return this.availabilityMap.has(key);
  }

  hasTeacherConflict(teacherId, day, slotId) {
    const key = `${teacherId}-${day}-${slotId}`;
    return this.teacherSlotIndex.has(key);
  }

  getTeacherConflictClass(teacherId, day, slotId) {
    const key = `${teacherId}-${day}-${slotId}`;
    return this.teacherSlotIndex.get(key) || null;
  }

  updateTeacherSlotIndex(teacherId, day, slotId, classId) {
    const key = `${teacherId}-${day}-${slotId}`;
    this.teacherSlotIndex.set(key, classId);
    
    const dailyKey = `${teacherId}-${day}`;
    this.teacherDailyHoursCache.delete(dailyKey);
  }

  removeFromTeacherSlotIndex(teacherId, day, slotId) {
    const key = `${teacherId}-${day}-${slotId}`;
    this.teacherSlotIndex.delete(key);
    
    const dailyKey = `${teacherId}-${day}`;
    this.teacherDailyHoursCache.delete(dailyKey);
  }

  validateSlotAssignment(teacherId, classId, day, slotId, assignmentId, useCache = true) {
    const cacheKey = `${teacherId}-${classId}-${day}-${slotId}-${assignmentId}`;
    
    if (useCache && this.validationCache.has(cacheKey)) {
      return this.validationCache.get(cacheKey);
    }
    
    let result;
    
    // Check reserved slots FIRST (highest priority)
    const slot = this.slotMap.get(slotId);
    if (slot && this.isSlotReserved(day, slot.slot_index)) {
      const reason = this.getReservedSlotReason(day, slot.slot_index);
      result = { 
        valid: false, 
        reason: `Slot reserved: ${reason}`, 
        severity: 'critical' 
      };
      this.validationCache.set(cacheKey, result);
      return result;
    }
    
    // Check entities exist
    if (!this.teacherMap.has(teacherId)) {
      result = { valid: false, reason: 'Teacher not found', severity: 'critical' };
      this.validationCache.set(cacheKey, result);
      return result;
    }

    if (!this.classMap.has(classId)) {
      result = { valid: false, reason: 'Class not found', severity: 'critical' };
      this.validationCache.set(cacheKey, result);
      return result;
    }

    if (!this.slotMap.has(slotId)) {
      result = { valid: false, reason: 'Time slot not found', severity: 'critical' };
      this.validationCache.set(cacheKey, result);
      return result;
    }

    if (assignmentId && !this.assignmentMap.has(assignmentId)) {
      result = { valid: false, reason: 'Assignment not found', severity: 'critical' };
      this.validationCache.set(cacheKey, result);
      return result;
    }

    // Check hard constraints: teacher unavailability
    if (this.isTeacherUnavailable(teacherId, day, slotId)) {
      result = { valid: false, reason: 'Teacher unavailable (hard constraint)', severity: 'critical' };
      this.validationCache.set(cacheKey, result);
      return result;
    }

    // Check hard constraints: class unavailability
    if (this.isClassUnavailable(classId, day, slotId)) {
      result = { valid: false, reason: 'Class unavailable (hard constraint)', severity: 'critical' };
      this.validationCache.set(cacheKey, result);
      return result;
    }

    // Check teacher availability (soft)
    if (!this.isTeacherAvailable(teacherId, day, slotId)) {
      result = { valid: false, reason: 'Teacher not available', severity: 'high' };
      this.validationCache.set(cacheKey, result);
      return result;
    }

    // Check teacher conflict
    if (this.hasTeacherConflict(teacherId, day, slotId)) {
      const conflictClass = this.getTeacherConflictClass(teacherId, day, slotId);
      result = { 
        valid: false, 
        reason: 'Teacher already teaching another class', 
        severity: 'critical',
        conflictClass 
      };
      this.validationCache.set(cacheKey, result);
      return result;
    }

    // Check assignment matches
    if (assignmentId) {
      const assignment = this.assignmentMap.get(assignmentId);
      if (assignment.class_id !== classId) {
        result = { valid: false, reason: 'Assignment does not match class', severity: 'critical' };
        this.validationCache.set(cacheKey, result);
        return result;
      }
      if (assignment.teacher_id !== teacherId) {
        result = { valid: false, reason: 'Assignment does not match teacher', severity: 'critical' };
        this.validationCache.set(cacheKey, result);
        return result;
      }
    }

    result = { valid: true, reason: '', severity: 'none' };
    this.validationCache.set(cacheKey, result);
    return result;
  }

  // ... (method-method lainnya yang sudah ada tetap dipertahankan)

  clearCaches() {
    this.validationCache.clear();
    this.teacherSlotIndex.clear();
    this.teacherDailyHoursCache.clear();
    this.assignmentCountCache.clear();
    this.preferenceViolationCache.clear();
    this.preferenceHandler.clearCaches();
  }
}

export const createConstraintChecker = (assignments, teachers, timeSlots, classes, constraints = [], config = {}) => {
  return new ConstraintChecker(assignments, teachers, timeSlots, classes, constraints, config);
};

export default ConstraintChecker;