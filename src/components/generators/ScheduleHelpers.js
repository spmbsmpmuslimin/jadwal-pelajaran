// src/components/generators/ScheduleHelpers.js
// 🔥 UTILITY FUNCTIONS - Validation, Parsing, Cache Management, Slot Operations
// 🎯 ULTIMATE VERSION with Smart Block Constraints
// ✅ FIXED: Added safety checks for cacheRef and non-cached versions

// ==================== UTILITY FUNCTIONS ====================

export const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

export const validateData = (assignments, timeSlots, classes) => {
  const errors = [];

  if (assignments.length === 0) errors.push("Tidak ada teacher assignments");
  if (timeSlots.length === 0) errors.push("Tidak ada time slots");
  if (classes.length === 0) errors.push("Tidak ada kelas");

  const totalRequiredHours = assignments.reduce(
    (sum, a) => sum + a.hours_per_week,
    0
  );
  const totalAvailableSlots =
    classes.length * timeSlots.filter((s) => !s.is_break).length;

  if (totalRequiredHours > totalAvailableSlots) {
    console.warn(
      `⚠️ Warning: Required hours (${totalRequiredHours}) > available slots (${totalAvailableSlots})`
    );
  }

  assignments.forEach((assignment) => {
    if (!assignment.teachers?.is_active)
      errors.push(`Guru ${assignment.teachers?.name} tidak aktif`);
    if (!assignment.classes?.is_active)
      errors.push(`Kelas ${assignment.classes?.name} tidak aktif`);
  });

  return { valid: errors.length === 0, errors };
};

export const parsePreferredDays = (preferredDays) => {
  if (!preferredDays || !Array.isArray(preferredDays)) return [];
  return preferredDays;
};

export const parsePreferredTimeSlots = (preferredTimeSlots) => {
  if (!preferredTimeSlots || !Array.isArray(preferredTimeSlots)) return [];
  return preferredTimeSlots.map((s) => parseInt(s));
};

export const isSlotInPreferred = (slotIndex, preferredSlots) => {
  if (preferredSlots.length === 0) return true;
  return preferredSlots.includes(slotIndex);
};

export const isDayInPreferred = (day, preferredDays) => {
  if (preferredDays.length === 0) return true;
  return preferredDays.includes(day);
};

export const isSlotBlocked = (day, slotIndex, excludedSlotsPerDay) => {
  if (!excludedSlotsPerDay || !excludedSlotsPerDay[day]) return false;
  return excludedSlotsPerDay[day].includes(slotIndex);
};

// 🔥 ULTIMATE OPTIMAL BLOCK PATTERNS with CONSTRAINTS
export const getOptimalBlocks = (totalHours) => {
  const patterns = {
    1: {
      blocks: [1],
      constraints: {},
      description: "1x pertemuan 1 jam",
    },
    2: {
      blocks: [2],
      constraints: {},
      description: "1x pertemuan 2 jam",
    },
    3: {
      blocks: [3],
      constraints: {},
      description: "1x pertemuan 3 jam",
    },
    4: {
      blocks: [2, 2],
      constraints: { differentDays: true },
      description: "2x pertemuan @2 jam (different days)",
    },
    5: {
      blocks: [3, 2],
      constraints: { differentDays: true },
      description: "2x pertemuan 3+2 jam (ideal)",
      alternative: {
        blocks: [2, 2, 1],
        constraints: {
          sameDay: [[1, 2]],
          differentDays: [[0, 1]],
        },
        description: "3x pertemuan: 2JP + (2+1)JP same day",
      },
    },
    6: {
      blocks: [3, 3],
      constraints: { differentDays: true },
      description: "2x pertemuan @3 jam (different days)",
    },
    7: {
      blocks: [3, 2, 2],
      constraints: { differentDays: true },
      description: "3x pertemuan",
    },
    8: {
      blocks: [3, 3, 2],
      constraints: { differentDays: true },
      description: "3x pertemuan",
    },
    9: {
      blocks: [3, 3, 3],
      constraints: { differentDays: true },
      description: "3x pertemuan @3 jam",
    },
    10: {
      blocks: [3, 3, 2, 2],
      constraints: { differentDays: true },
      description: "4x pertemuan",
    },
    11: {
      blocks: [3, 3, 3, 2],
      constraints: { differentDays: true },
      description: "4x pertemuan",
    },
    12: {
      blocks: [3, 3, 3, 3],
      constraints: { differentDays: true },
      description: "4x pertemuan @3 jam",
    },
  };

  if (totalHours > 12) {
    const blockCount = Math.ceil(totalHours / 3);
    const blocks = Array(blockCount).fill(3);
    const remainder = totalHours % 3;
    if (remainder > 0) {
      blocks[blocks.length - 1] = remainder;
    }
    return {
      blocks,
      constraints: { differentDays: true },
      description: `${blockCount}x pertemuan`,
    };
  }

  return (
    patterns[totalHours] || {
      blocks: [totalHours],
      constraints: {},
      description: `1x pertemuan ${totalHours} jam`,
    }
  );
};

export const getOptimalBlocksSimple = (totalHours) => {
  const pattern = getOptimalBlocks(totalHours);
  return pattern.blocks;
};

export const validateBlockConstraints = (assignedBlocks, pattern) => {
  if (!pattern.constraints) return true;

  const { sameDay, differentDays } = pattern.constraints;

  if (sameDay && Array.isArray(sameDay)) {
    for (const [idx1, idx2] of sameDay) {
      if (assignedBlocks[idx1] && assignedBlocks[idx2]) {
        if (assignedBlocks[idx1].day !== assignedBlocks[idx2].day) {
          return false;
        }
      }
    }
  }

  if (differentDays === true) {
    const days = assignedBlocks.map((b) => b.day).filter((d) => d);
    const uniqueDays = new Set(days);
    if (days.length > 0 && uniqueDays.size < Math.min(days.length, 5)) {
      // Soft constraint
    }
  }

  if (differentDays && Array.isArray(differentDays)) {
    for (const [idx1, idx2] of differentDays) {
      if (assignedBlocks[idx1] && assignedBlocks[idx2]) {
        if (assignedBlocks[idx1].day === assignedBlocks[idx2].day) {
          return false;
        }
      }
    }
  }

  return true;
};

// ==================== SCHEDULE STRUCTURE ====================

export const initializeScheduleStructure = (classes, timeSlots) => {
  const schedule = {};
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday"];

  classes.forEach((classItem) => {
    schedule[classItem.id] = {};
    days.forEach((day) => {
      schedule[classItem.id][day] = {};
      const daySlots = timeSlots.filter(
        (slot) => slot.day === day && !slot.is_break
      );
      daySlots.forEach((slot) => {
        schedule[classItem.id][day][slot.slot_index] = {
          teacher_id: null,
          subject_id: null,
          assignment_id: null,
          time_slot: slot.slot_index,
          start_time: slot.start_time,
          end_time: slot.end_time,
          class_id: classItem.id,
          day: day,
        };
      });
    });
  });

  return schedule;
};

// ==================== CACHE MANAGEMENT ====================

export const createCacheRef = () => ({
  current: {
    teacherAvailability: {},
    teacherDailyHours: {},
    classAvailableSlots: {},
  },
});

export const clearCache = (cacheRef) => {
  if (!cacheRef || !cacheRef.current) return;
  cacheRef.current = {
    teacherAvailability: {},
    teacherDailyHours: {},
    classAvailableSlots: {},
  };
};

export const getCacheKey = (prefix, ...args) => {
  return `${prefix}_${args.join("_")}`;
};

// ==================== CACHED FUNCTIONS ====================

// 🔥 CACHED: Get available slots for a class on a day
export const getAvailableSlots = (classId, day, schedule, cacheRef) => {
  // ✅ Guard: If no cache, calculate directly
  if (!cacheRef || !cacheRef.current) {
    const slots = [];
    if (schedule[classId] && schedule[classId][day]) {
      Object.entries(schedule[classId][day]).forEach(([slotIndex, slotData]) => {
        if (!slotData.teacher_id) {
          slots.push(parseInt(slotIndex));
        }
      });
    }
    return slots.sort((a, b) => a - b);
  }

  const cacheKey = getCacheKey("slots", classId, day);

  if (cacheRef.current.classAvailableSlots[cacheKey]) {
    const cached = cacheRef.current.classAvailableSlots[cacheKey];
    const isValid = cached.every(
      (slotIndex) =>
        schedule[classId]?.[day]?.[slotIndex] &&
        !schedule[classId][day][slotIndex].teacher_id
    );
    if (isValid) return cached;
  }

  const slots = [];
  if (schedule[classId] && schedule[classId][day]) {
    Object.entries(schedule[classId][day]).forEach(([slotIndex, slotData]) => {
      if (!slotData.teacher_id) {
        slots.push(parseInt(slotIndex));
      }
    });
  }

  const sorted = slots.sort((a, b) => a - b);
  cacheRef.current.classAvailableSlots[cacheKey] = sorted;
  return sorted;
};

// 🔥 CACHED: Check if teacher is available at specific slot
// ✅ NON-CACHED: Simple version for checking teacher availability
export const isTeacherAvailableSimple = (teacherId, day, slotIndex, schedule) => {
  for (const classId in schedule) {
    if (schedule[classId][day] && schedule[classId][day][slotIndex]) {
      if (schedule[classId][day][slotIndex].teacher_id === teacherId) {
        return false;
      }
    }
  }
  return true;
};

export const isTeacherAvailable = (teacherId, day, slotIndex, schedule, cacheRef) => {
  // ✅ Guard: If no cache, use simple version
  if (!cacheRef || !cacheRef.current) {
    return isTeacherAvailableSimple(teacherId, day, slotIndex, schedule);
  }

  const cacheKey = getCacheKey("avail", teacherId, day, slotIndex);

  if (cacheRef.current.teacherAvailability[cacheKey] !== undefined) {
    return cacheRef.current.teacherAvailability[cacheKey];
  }

  for (const classId in schedule) {
    if (schedule[classId][day] && schedule[classId][day][slotIndex]) {
      if (schedule[classId][day][slotIndex].teacher_id === teacherId) {
        cacheRef.current.teacherAvailability[cacheKey] = false;
        return false;
      }
    }
  }

  cacheRef.current.teacherAvailability[cacheKey] = true;
  return true;
};

// 🔥 CACHED: Get teacher's daily hours
export const getTeacherDailyHours = (teacherId, day, schedule, cacheRef) => {
  // ✅ Guard: If no cache, use simple version
  if (!cacheRef || !cacheRef.current) {
    return getTeacherDailyHoursSimple(teacherId, day, schedule);
  }

  const cacheKey = getCacheKey("hours", teacherId, day);

  if (cacheRef.current.teacherDailyHours[cacheKey] !== undefined) {
    return cacheRef.current.teacherDailyHours[cacheKey];
  }

  let hours = 0;
  for (const classId in schedule) {
    if (schedule[classId][day]) {
      Object.values(schedule[classId][day]).forEach((slot) => {
        if (slot.teacher_id === teacherId) hours++;
      });
    }
  }

  cacheRef.current.teacherDailyHours[cacheKey] = hours;
  return hours;
};

// ✅ NON-CACHED: Simple version for genetic algorithm
export const getTeacherDailyHoursSimple = (teacherId, day, schedule) => {
  let hours = 0;
  for (const classId in schedule) {
    if (schedule[classId]?.[day]) {
      Object.values(schedule[classId][day]).forEach((slot) => {
        if (slot.teacher_id === teacherId) {
          hours++;
        }
      });
    }
  }
  return hours;
};

// ✅ NON-CACHED: Check if teacher can take block (no cache needed)
export const canTeacherTakeBlockSimple = (teacherId, day, blockSize, schedule, maxHours) => {
  const currentHours = getTeacherDailyHoursSimple(teacherId, day, schedule);
  return currentHours + blockSize <= maxHours;
};

// ✅ NON-CACHED: Check if teacher available for block (no cache needed)  
export const isTeacherAvailableForBlockSimple = (teacherId, day, startSlot, blockSize, schedule) => {
  for (let i = 0; i < blockSize; i++) {
    if (!isTeacherAvailableSimple(teacherId, day, startSlot + i, schedule)) {
      return false;
    }
  }
  return true;
};

// Invalidate cache when schedule changes
export const invalidateCache = (cacheRef) => {
  clearCache(cacheRef);
};

// ==================== SLOT OPERATIONS ====================

export const findConsecutiveSlots = (
  classId,
  day,
  schedule,
  cacheRef,
  minBlock = 2,
  preferredSlots = [],
  excludedSlots = []
) => {
  const availableSlots = getAvailableSlots(classId, day, schedule, cacheRef)
    .filter((slot) => isSlotInPreferred(slot, preferredSlots))
    .filter((slot) => !excludedSlots.includes(slot));

  const blocks = [];
  let i = 0;

  while (i < availableSlots.length) {
    let blockSize = 1;
    let startSlot = availableSlots[i];

    while (
      i + blockSize < availableSlots.length &&
      availableSlots[i + blockSize] === startSlot + blockSize
    ) {
      blockSize++;
    }

    if (blockSize >= minBlock) {
      blocks.push({ startSlot, blockSize });
    }

    i += blockSize;
  }

  return blocks;
};

export const findCombinedBlockSlots = (
  classId,
  day,
  schedule,
  cacheRef,
  blockSizes = [2, 1],
  preferredSlots = [],
  excludedSlots = []
) => {
  const availableSlots = getAvailableSlots(classId, day, schedule, cacheRef)
    .filter((slot) => isSlotInPreferred(slot, preferredSlots))
    .filter((slot) => !excludedSlots.includes(slot));

  const combinations = [];

  for (let i = 0; i < availableSlots.length; i++) {
    const attempt = [];
    let currentIndex = i;
    let allFound = true;

    for (const blockSize of blockSizes) {
      let found = false;
      for (let j = currentIndex; j < availableSlots.length; j++) {
        let isConsecutive = true;
        for (let k = 0; k < blockSize; k++) {
          if (
            j + k >= availableSlots.length ||
            availableSlots[j + k] !== availableSlots[j] + k
          ) {
            isConsecutive = false;
            break;
          }
        }

        if (isConsecutive) {
          attempt.push({ startSlot: availableSlots[j], blockSize });
          currentIndex = j + blockSize;
          found = true;
          break;
        }
      }

      if (!found) {
        allFound = false;
        break;
      }
    }

    if (allFound && attempt.length === blockSizes.length) {
      combinations.push({ day, blocks: attempt });
    }
  }

  return combinations;
};

export const isTeacherAvailableForBlock = (
  teacherId,
  day,
  startSlot,
  blockSize,
  schedule,
  cacheRef
) => {
  for (let i = 0; i < blockSize; i++) {
    if (
      !isTeacherAvailable(teacherId, day, startSlot + i, schedule, cacheRef)
    ) {
      return false;
    }
  }
  return true;
};

export const isTeacherAvailableForCombinedBlocks = (
  teacherId,
  day,
  blocks,
  schedule,
  cacheRef
) => {
  for (const block of blocks) {
    if (
      !isTeacherAvailableForBlock(
        teacherId,
        day,
        block.startSlot,
        block.blockSize,
        schedule,
        cacheRef
      )
    ) {
      return false;
    }
  }
  return true;
};

export const canTeacherTakeBlock = (
  teacherId,
  day,
  blockSize,
  schedule,
  cacheRef,
  maxHours
) => {
  const currentHours = getTeacherDailyHours(teacherId, day, schedule, cacheRef);
  return currentHours + blockSize <= maxHours;
};

export const canTeacherTakeCombinedBlocks = (
  teacherId,
  day,
  blocks,
  schedule,
  cacheRef,
  maxHours
) => {
  const totalHours = blocks.reduce((sum, block) => sum + block.blockSize, 0);
  return canTeacherTakeBlock(
    teacherId,
    day,
    totalHours,
    schedule,
    cacheRef,
    maxHours
  );
};

export const assignBlock = (
  schedule,
  classId,
  day,
  startSlot,
  blockSize,
  assignment,
  cacheRef
) => {
  const { teacher_id, subject_id, id } = assignment;

  for (let i = 0; i < blockSize; i++) {
    const slotIndex = startSlot + i;
    schedule[classId][day][slotIndex] = {
      ...schedule[classId][day][slotIndex],
      teacher_id,
      subject_id,
      assignment_id: id,
    };
  }
  invalidateCache(cacheRef);
};

export const assignCombinedBlocks = (
  schedule,
  classId,
  day,
  blocks,
  assignment,
  cacheRef
) => {
  for (const block of blocks) {
    assignBlock(
      schedule,
      classId,
      day,
      block.startSlot,
      block.blockSize,
      assignment,
      cacheRef
    );
  }
};

export const calculateTotalRequiredSlots = (assignments) => {
  return assignments.reduce((total, a) => total + a.hours_per_week, 0);
};