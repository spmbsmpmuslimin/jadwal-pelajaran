// src/components/ScheduleValidation.js

/**
 * 🔥 HELPER: Day mapping untuk consistency
 */
const DAY_MAPPING = {
  'senin': 'monday',
  'selasa': 'tuesday',
  'rabu': 'wednesday',
  'kamis': 'thursday',
  'jumat': 'friday',
  'monday': 'monday',
  'tuesday': 'tuesday',
  'wednesday': 'wednesday',
  'thursday': 'thursday',
  'friday': 'friday'
};

const normalizeDay = (day) => {
  return DAY_MAPPING[day?.toLowerCase()] || day;
};

/**
 * 🔍 Check if teacher has conflict at specific day & slot
 */
export const checkTeacherConflict = (teacherId, day, slotIndex, schedule, excludeClassId = null) => {
  const conflicts = [];
  
  Object.entries(schedule).forEach(([classId, classSchedule]) => {
    // Skip the class we're editing (untuk update scenario)
    if (excludeClassId && classId === excludeClassId) return;
    
    const slot = classSchedule?.[day]?.[slotIndex];
    if (slot?.teacher_id === teacherId) {
      conflicts.push({
        classId,
        day,
        slotIndex,
        teacherId: slot.teacher_id,
        subjectId: slot.subject_id
      });
    }
  });
  
  return conflicts;
};

/**
 * 🔍 Check if class has any schedule at specific day & slot
 */
export const checkClassConflict = (classId, day, slotIndex, schedule) => {
  const slot = schedule?.[classId]?.[day]?.[slotIndex];
  return slot?.teacher_id ? slot : null;
};

/**
 * 🔍 Get available slots for a specific class on a specific day
 */
export const getAvailableSlotsForClass = (classId, day, schedule, timeSlots) => {
  const availableSlots = [];
  
  // 🔥 Normalize day
  const normalizedDay = normalizeDay(day);
  
  console.log(`🔍 getAvailableSlotsForClass: class=${classId}, day=${day} (normalized=${normalizedDay})`);
  console.log(`   Total timeSlots:`, timeSlots.length);
  
  // Get all slots for this day (excluding breaks)
  const daySlots = timeSlots
    .filter(slot => {
      const slotDay = normalizeDay(slot.day);
      const match = slotDay === normalizedDay && !slot.is_break;
      return match;
    })
    .sort((a, b) => a.slot_index - b.slot_index);
  
  console.log(`   Found ${daySlots.length} slots for ${normalizedDay}`);
  
  daySlots.forEach(slot => {
    const existing = schedule?.[classId]?.[day]?.[slot.slot_index];
    if (!existing || !existing.teacher_id) {
      availableSlots.push({
        slotIndex: slot.slot_index,
        startTime: slot.start_time,
        endTime: slot.end_time,
        isBreak: slot.is_break
      });
    }
  });
  
  console.log(`   Available slots:`, availableSlots.length);
  
  return availableSlots;
};

/**
 * 🔍 Get available slots for a specific teacher on a specific day
 */
export const getAvailableSlotsForTeacher = (teacherId, day, schedule, timeSlots) => {
  const availableSlots = [];
  
  // 🔥 Normalize day
  const normalizedDay = normalizeDay(day);
  
  console.log(`🔍 getAvailableSlotsForTeacher: teacher=${teacherId}, day=${day} (normalized=${normalizedDay})`);
  console.log(`   Total timeSlots:`, timeSlots?.length || 0);
  
  // 🔥 SAFETY CHECK
  if (!timeSlots || timeSlots.length === 0) {
    console.warn('⚠️ timeSlots is empty or undefined!');
    return [];
  }
  
  // Get all slots for this day (excluding breaks)
  const daySlots = timeSlots
    .filter(slot => {
      const slotDay = normalizeDay(slot.day);
      const match = slotDay === normalizedDay && !slot.is_break;
      return match;
    })
    .sort((a, b) => a.slot_index - b.slot_index);
  
  console.log(`   Found ${daySlots.length} slots for ${normalizedDay}`);
  
  if (daySlots.length === 0) {
    console.warn(`⚠️ No time slots found for day: ${day} (normalized: ${normalizedDay})`);
    console.log('   Available days in timeSlots:', [...new Set(timeSlots.map(s => s.day))]);
  }
  
  daySlots.forEach(slot => {
    const conflicts = checkTeacherConflict(teacherId, day, slot.slot_index, schedule);
    if (conflicts.length === 0) {
      availableSlots.push({
        slotIndex: slot.slot_index,
        startTime: slot.start_time,
        endTime: slot.end_time
      });
    }
  });
  
  console.log(`   Available slots for teacher:`, availableSlots.length);
  
  return availableSlots;
};

/**
 * 📊 Calculate how many hours each teacher teaches per day
 */
export const getTeacherDailyHours = (teacherId, day, schedule) => {
  let hours = 0;
  
  Object.values(schedule).forEach(classSchedule => {
    const daySchedule = classSchedule?.[day];
    if (daySchedule) {
      Object.values(daySchedule).forEach(slot => {
        if (slot?.teacher_id === teacherId) {
          hours++;
        }
      });
    }
  });
  
  return hours;
};

/**
 * 📊 Calculate fulfillment rate for a specific assignment
 */
export const calculateAssignmentFulfillment = (assignmentId, schedule) => {
  let assigned = 0;
  
  Object.values(schedule).forEach(classSchedule => {
    Object.values(classSchedule).forEach(daySchedule => {
      Object.values(daySchedule).forEach(slot => {
        if (slot?.assignment_id === assignmentId) {
          assigned++;
        }
      });
    });
  });
  
  return assigned;
};

/**
 * 📊 Calculate overall schedule statistics
 */
export const calculateScheduleStats = (schedule, assignments, timeSlots) => {
  let totalSlots = 0;
  let filledSlots = 0;
  let totalRequiredHours = 0;
  let totalAssignedHours = 0;
  
  // Count filled slots
  Object.values(schedule).forEach(classSchedule => {
    Object.values(classSchedule).forEach(daySchedule => {
      Object.values(daySchedule).forEach(slot => {
        totalSlots++;
        if (slot?.teacher_id) {
          filledSlots++;
        }
      });
    });
  });
  
  // Calculate required vs assigned hours
  assignments.forEach(assignment => {
    totalRequiredHours += assignment.hours_per_week;
    const assigned = calculateAssignmentFulfillment(assignment.id, schedule);
    totalAssignedHours += assigned;
  });
  
  return {
    totalSlots,
    filledSlots,
    fillRate: totalSlots > 0 ? (filledSlots / totalSlots) * 100 : 0,
    totalRequiredHours,
    totalAssignedHours,
    fulfillmentRate: totalRequiredHours > 0 ? (totalAssignedHours / totalRequiredHours) * 100 : 0
  };
};

/**
 * 🔍 Find all conflicts in the schedule
 */
export const findAllConflicts = (schedule) => {
  const conflicts = [];
  const days = ['senin', 'selasa', 'rabu', 'kamis', 'jumat'];
  
  days.forEach(day => {
    const teacherSlots = {};
    
    // Track which teachers are teaching at which slots
    Object.entries(schedule).forEach(([classId, classSchedule]) => {
      const daySchedule = classSchedule?.[day];
      if (daySchedule) {
        Object.entries(daySchedule).forEach(([slotIndex, slot]) => {
          if (slot?.teacher_id) {
            const key = `${slot.teacher_id}-${slotIndex}`;
            if (!teacherSlots[key]) {
              teacherSlots[key] = [];
            }
            teacherSlots[key].push({
              classId,
              day,
              slotIndex: parseInt(slotIndex),
              teacherId: slot.teacher_id,
              subjectId: slot.subject_id
            });
          }
        });
      }
    });
    
    // Find conflicts (teacher teaching multiple classes at same time)
    Object.values(teacherSlots).forEach(slots => {
      if (slots.length > 1) {
        conflicts.push({
          type: 'teacher_conflict',
          teacherId: slots[0].teacherId,
          day: slots[0].day,
          slotIndex: slots[0].slotIndex,
          classes: slots.map(s => s.classId)
        });
      }
    });
  });
  
  return conflicts;
};

/**
 * 💡 Suggest best slot for an assignment
 */
export const suggestBestSlot = (classId, teacherId, day, schedule, timeSlots) => {
  const availableSlots = getAvailableSlotsForClass(classId, day, schedule, timeSlots);
  
  // Filter by teacher availability
  const teacherAvailableSlots = availableSlots.filter(slot => {
    const conflicts = checkTeacherConflict(teacherId, day, slot.slotIndex, schedule);
    return conflicts.length === 0;
  });
  
  if (teacherAvailableSlots.length === 0) return null;
  
  // Prefer morning slots (lower slot_index)
  return teacherAvailableSlots.sort((a, b) => a.slotIndex - b.slotIndex)[0];
};

/**
 * 🔄 Validate slot assignment before saving
 */
export const validateSlotAssignment = (classId, day, slotIndex, teacherId, schedule) => {
  const errors = [];
  
  // Check if class already has schedule at this slot
  const classConflict = checkClassConflict(classId, day, slotIndex, schedule);
  if (classConflict) {
    errors.push({
      type: 'class_conflict',
      message: 'Kelas sudah memiliki jadwal pada slot ini'
    });
  }
  
  // Check if teacher has conflict
  const teacherConflicts = checkTeacherConflict(teacherId, day, slotIndex, schedule);
  if (teacherConflicts.length > 0) {
    errors.push({
      type: 'teacher_conflict',
      message: 'Guru sudah mengajar di kelas lain pada waktu yang sama',
      conflicts: teacherConflicts
    });
  }
  
  return {
    valid: errors.length === 0,
    errors
  };
};