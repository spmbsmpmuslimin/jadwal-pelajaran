// src/components/generators/ScheduleAlgorithm.js
// 🔥 OPTIMIZED GENETIC ALGORITHM + POST-PROCESSING
// ✅ OPTIMIZED: Faster evaluation with early exit
// ✅ OPTIMIZED: Smarter post-processing (incomplete-only focus)
// ✅ OPTIMIZED: Reduced deep clones
// ✅ NEW: Time-boxed post-processing phases

import { 
  deepClone,
  getTeacherDailyHoursSimple,
  parsePreferredDays,
  parsePreferredTimeSlots,
  getOptimalBlocks
} from './ScheduleHelpers';

// ==================== FITNESS EVALUATION ====================

export const countTeacherConflicts = (schedule) => {
  let conflicts = 0;
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday"];

  days.forEach((day) => {
    const teacherSlots = {};
    Object.values(schedule).forEach((classSchedule) => {
      if (classSchedule[day]) {
        Object.entries(classSchedule[day]).forEach(([slotIndex, slot]) => {
          if (slot.teacher_id) {
            const key = `${slot.teacher_id}-${slotIndex}`;
            teacherSlots[key] = (teacherSlots[key] || 0) + 1;
          }
        });
      }
    });

    Object.values(teacherSlots).forEach((count) => {
      if (count > 1) conflicts += count - 1;
    });
  });

  return conflicts;
};

export const countOverworkViolations = (schedule, teachers, config) => {
  let violations = 0;
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday"];

  teachers.forEach((teacher) => {
    days.forEach((day) => {
      const hours = getTeacherDailyHoursSimple(teacher.id, day, schedule);
      if (hours > config.maxHoursPerDayPerTeacher) {
        violations += hours - config.maxHoursPerDayPerTeacher;
      }
    });
  });

  return violations;
};

export const calculateFillRate = (schedule) => {
  let filled = 0;
  let total = 0;

  Object.values(schedule).forEach((classSchedule) => {
    Object.values(classSchedule).forEach((daySlots) => {
      Object.values(daySlots).forEach((slot) => {
        total++;
        if (slot.teacher_id) filled++;
      });
    });
  });

  return total > 0 ? (filled / total) * 100 : 0;
};

export const calculateHoursFulfillment = (schedule, assignments) => {
  let fulfilled = 0;
  let required = 0;

  assignments.forEach((assignment) => {
    required += assignment.hours_per_week;
    let assigned = 0;

    Object.values(schedule).forEach((classSchedule) => {
      Object.values(classSchedule).forEach((daySlots) => {
        Object.values(daySlots).forEach((slot) => {
          if (slot.assignment_id === assignment.id) {
            assigned++;
          }
        });
      });
    });

    fulfilled += Math.min(assigned, assignment.hours_per_week);
  });

  return required > 0 ? (fulfilled / required) * 100 : 0;
};

export const calculatePreferenceScore = (schedule, assignments) => {
  let score = 0;
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday"];

  assignments.forEach((assignment) => {
    const preferredDays = parsePreferredDays(assignment.preferred_days);
    const preferredSlots = parsePreferredTimeSlots(assignment.preferred_time_slots);

    if (preferredDays.length > 0 || preferredSlots.length > 0) {
      Object.entries(schedule).forEach(([classId, classSchedule]) => {
        days.forEach((day) => {
          if (classSchedule[day]) {
            Object.entries(classSchedule[day]).forEach(([slotIndex, slot]) => {
              if (slot.assignment_id === assignment.id) {
                const slotNum = parseInt(slotIndex);

                if (preferredDays.length > 0 && preferredDays.includes(day)) {
                  score += 5;
                }

                if (preferredSlots.length > 0 && preferredSlots.includes(slotNum)) {
                  score += 3;
                }
              }
            });
          }
        });
      });
    }
  });

  return score;
};

export const calculateDistributionScore = (schedule) => {
  let score = 0;

  Object.values(schedule).forEach((classSchedule) => {
    Object.values(classSchedule).forEach((daySlots) => {
      const slotArray = Object.entries(daySlots).sort(
        ([a], [b]) => parseInt(a) - parseInt(b)
      );

      for (let i = 0; i < slotArray.length - 1; i++) {
        const current = slotArray[i][1];
        const next = slotArray[i + 1][1];

        if (
          current.subject_id &&
          next.subject_id &&
          current.subject_id === next.subject_id &&
          current.assignment_id === next.assignment_id
        ) {
          score += 2;
        }

        if (current.teacher_id && !next.teacher_id) {
          score -= 1;
        }
      }
    });
  });

  return score;
};

export const calculateConsecutiveBonus = (schedule, assignments) => {
  let bonus = 0;

  try {
    assignments.forEach((assignment) => {
      const blocks = getOptimalBlocks(assignment.hours_per_week);
      const targetBlocks = blocks.blocks.length;

      let actualBlocks = 0;
      Object.values(schedule).forEach((classSchedule) => {
        if (!classSchedule) return;

        Object.values(classSchedule).forEach((daySlots) => {
          if (!daySlots) return;

          const slots = Object.values(daySlots)
            .filter((s) => s && s.assignment_id === assignment.id)
            .map((s) => parseInt(s.time_slot))
            .sort((a, b) => a - b);

          if (slots.length === 0) return;

          let currentBlock = 1;
          for (let i = 1; i < slots.length; i++) {
            if (slots[i] === slots[i - 1] + 1) {
              currentBlock++;
            } else {
              if (currentBlock >= 2) actualBlocks++;
              currentBlock = 1;
            }
          }
          if (currentBlock >= 2) actualBlocks++;
        });
      });

      bonus += Math.min(actualBlocks, targetBlocks) * 10;
    });
  } catch (error) {
    console.warn("Error calculating consecutive bonus:", error);
  }

  return bonus;
};

// 🔥 OPTIMIZED: Added early exit for bad schedules
export const evaluateSchedule = (
  schedule,
  config,
  teachers,
  assignments,
  quickMode = false
) => {
  let score = 0;

  const teacherConflicts = countTeacherConflicts(schedule);
  const overworkViolations = countOverworkViolations(schedule, teachers, config);

  score -= teacherConflicts * config.hardConstraintWeight;
  score -= overworkViolations * config.hardConstraintWeight;

  // 🔥 Early exit if too many hard constraint violations
  if (quickMode && (teacherConflicts > 10 || overworkViolations > 10)) {
    return {
      total: score,
      conflicts: teacherConflicts,
      overwork: overworkViolations,
      fulfillment: 0,
      fillRate: 0,
      preference: 0,
      distribution: 0,
    };
  }

  const hoursFulfillment = calculateHoursFulfillment(schedule, assignments);
  score += hoursFulfillment * config.fulfillmentWeight;

  const fillRate = calculateFillRate(schedule);
  score += fillRate * 10;

  // 🔥 OPTIMIZED: Skip expensive calculations in quick mode
  if (!quickMode) {
    const preferenceScore = calculatePreferenceScore(schedule, assignments);
    const distributionScore = calculateDistributionScore(schedule);
    const consecutiveBonus = calculateConsecutiveBonus(schedule, assignments);

    score += preferenceScore * config.preferenceWeight;
    score += distributionScore * config.distributionWeight;
    score += consecutiveBonus * config.consecutiveWeight;
  }

  if (hoursFulfillment < 95) {
    score -= (95 - hoursFulfillment) * config.hardConstraintWeight * 2;
  }

  return {
    total: score,
    conflicts: teacherConflicts,
    overwork: overworkViolations,
    fulfillment: hoursFulfillment,
    fillRate: fillRate,
    preference: !quickMode ? calculatePreferenceScore(schedule, assignments) : 0,
    distribution: !quickMode ? calculateDistributionScore(schedule) : 0,
  };
};

// ==================== GENETIC OPERATORS ====================

export const tournamentSelection = (population, scores, config) => {
  const tournamentIndices = [];
  for (let i = 0; i < config.tournamentSize; i++) {
    tournamentIndices.push(Math.floor(Math.random() * population.length));
  }

  let bestIndex = tournamentIndices[0];
  let bestScore = scores[bestIndex].total;

  for (let i = 1; i < tournamentIndices.length; i++) {
    if (scores[tournamentIndices[i]].total > bestScore) {
      bestScore = scores[tournamentIndices[i]].total;
      bestIndex = tournamentIndices[i];
    }
  }

  return population[bestIndex];
};

export const crossover = (parent1, parent2, config) => {
  if (Math.random() > config.crossoverRate) {
    return deepClone(parent1);
  }

  const child = deepClone(parent1);
  const classIds = Object.keys(parent1);

  if (classIds.length < 2) return child;

  const point1 = Math.floor(Math.random() * classIds.length);
  const point2 = Math.floor(Math.random() * classIds.length);
  const start = Math.min(point1, point2);
  const end = Math.max(point1, point2);

  for (let i = start; i <= end && i < classIds.length; i++) {
    child[classIds[i]] = deepClone(parent2[classIds[i]]);
  }

  return child;
};

export const mutate = (schedule, config, assignments) => {
  if (Math.random() > config.mutationRate) {
    return schedule;
  }

  const mutated = deepClone(schedule);
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday"];

  const mutationType = Math.random();

  if (mutationType < 0.3) {
    // Swap slots between classes
    const classIds = Object.keys(mutated);
    if (classIds.length < 2) return mutated;

    const class1 = classIds[Math.floor(Math.random() * classIds.length)];
    const class2 = classIds[Math.floor(Math.random() * classIds.length)];

    const day1 = days[Math.floor(Math.random() * days.length)];
    const day2 = days[Math.floor(Math.random() * days.length)];

    const slots1 = Object.keys(mutated[class1][day1]);
    const slots2 = Object.keys(mutated[class2][day2]);

    if (slots1.length > 0 && slots2.length > 0) {
      const slot1 = slots1[Math.floor(Math.random() * slots1.length)];
      const slot2 = slots2[Math.floor(Math.random() * slots2.length)];

      const temp = mutated[class1][day1][slot1];
      mutated[class1][day1][slot1] = mutated[class2][day2][slot2];
      mutated[class2][day2][slot2] = temp;
    }
  } else if (mutationType < 0.6) {
    // Move slot to empty slot
    const classIds = Object.keys(mutated);
    const randomClass = classIds[Math.floor(Math.random() * classIds.length)];
    const randomDay = days[Math.floor(Math.random() * days.length)];

    const occupiedSlots = Object.entries(mutated[randomClass][randomDay]).filter(
      ([_, slot]) => slot.teacher_id
    );

    if (occupiedSlots.length > 0) {
      const [oldSlot, slotData] =
        occupiedSlots[Math.floor(Math.random() * occupiedSlots.length)];
      const emptySlots = Object.entries(mutated[randomClass][randomDay])
        .filter(([_, slot]) => !slot.teacher_id)
        .map(([idx]) => idx);

      if (emptySlots.length > 0) {
        const newSlot = emptySlots[Math.floor(Math.random() * emptySlots.length)];
        mutated[randomClass][randomDay][newSlot] = deepClone(slotData);
        mutated[randomClass][randomDay][oldSlot] = {
          ...mutated[randomClass][randomDay][oldSlot],
          teacher_id: null,
          subject_id: null,
          assignment_id: null,
        };
      }
    }
  } else {
    // Fill empty slot
    const classIds = Object.keys(mutated);
    const randomClass = classIds[Math.floor(Math.random() * classIds.length)];
    const randomDay = days[Math.floor(Math.random() * days.length)];

    const emptySlots = Object.entries(mutated[randomClass][randomDay]).filter(
      ([_, slot]) => !slot.teacher_id
    );

    if (emptySlots.length > 0 && assignments.length > 0) {
      const [slotIdx, slotData] =
        emptySlots[Math.floor(Math.random() * emptySlots.length)];
      const randomAssignment =
        assignments[Math.floor(Math.random() * assignments.length)];

      if (randomAssignment.class_id === randomClass) {
        mutated[randomClass][randomDay][slotIdx] = {
          ...slotData,
          teacher_id: randomAssignment.teacher_id,
          subject_id: randomAssignment.subject_id,
          assignment_id: randomAssignment.id,
        };
      }
    }
  }

  return mutated;
};

export const repairSchedule = (schedule, config) => {
  if (Math.random() > config.repairRate) {
    return schedule;
  }

  const repaired = deepClone(schedule);
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday"];

  days.forEach((day) => {
    const teacherSlots = {};
    const conflicts = [];

    Object.entries(repaired).forEach(([classId, classSchedule]) => {
      if (classSchedule[day]) {
        Object.entries(classSchedule[day]).forEach(([slotIndex, slot]) => {
          if (slot.teacher_id) {
            const key = `${slot.teacher_id}-${slotIndex}`;
            if (!teacherSlots[key]) {
              teacherSlots[key] = [];
            }
            teacherSlots[key].push({ classId, slotIndex, slot });
          }
        });
      }
    });

    Object.entries(teacherSlots).forEach(([key, slots]) => {
      if (slots.length > 1) {
        conflicts.push(slots);
      }
    });

    conflicts.forEach((conflictGroup) => {
      for (let i = 1; i < conflictGroup.length; i++) {
        const { classId, slotIndex } = conflictGroup[i];
        const slotData = repaired[classId][day][slotIndex];

        repaired[classId][day][slotIndex] = {
          ...slotData,
          teacher_id: null,
          subject_id: null,
          assignment_id: null,
        };

        const emptySlots = Object.entries(repaired[classId][day])
          .filter(([_, s]) => !s.teacher_id)
          .map(([idx]) => parseInt(idx));

        if (emptySlots.length > 0) {
          const newSlot = emptySlots[Math.floor(Math.random() * emptySlots.length)];
          repaired[classId][day][newSlot] = {
            ...repaired[classId][day][newSlot],
            teacher_id: slotData.teacher_id,
            subject_id: slotData.subject_id,
            assignment_id: slotData.assignment_id,
          };
        }
      }
    });
  });

  return repaired;
};

// 🔥 REMOVED: localSearch - too expensive, not worth it

// ==================== POST-PROCESSING OPTIMIZER ====================

const getEmptySlots = (classSchedule) => {
  const emptySlots = [];
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday"];
  
  days.forEach(day => {
    if (classSchedule[day]) {
      Object.entries(classSchedule[day]).forEach(([slotIndex, slot]) => {
        if (!slot.teacher_id) {
          emptySlots.push({ day, slotIndex: parseInt(slotIndex), slot });
        }
      });
    }
  });
  
  return emptySlots;
};

const getAssignedHours = (schedule, assignmentId) => {
  let count = 0;
  Object.values(schedule).forEach(classSchedule => {
    Object.values(classSchedule).forEach(daySlots => {
      Object.values(daySlots).forEach(slot => {
        if (slot.assignment_id === assignmentId) count++;
      });
    });
  });
  return count;
};

const isTeacherAvailable = (schedule, teacherId, day, slotIndex, currentClassId) => {
  for (const [classId, classSchedule] of Object.entries(schedule)) {
    if (classId === currentClassId) continue;
    
    if (classSchedule[day] && classSchedule[day][slotIndex]) {
      if (classSchedule[day][slotIndex].teacher_id === teacherId) {
        return false;
      }
    }
  }
  return true;
};

const canAssignWithRelaxation = (schedule, teacherId, day, config, relaxHours = 0) => {
  const currentHours = getTeacherDailyHoursSimple(teacherId, day, schedule);
  const maxAllowed = config.maxHoursPerDayPerTeacher + relaxHours;
  return currentHours < maxAllowed;
};

// 🔥 OPTIMIZED: Time-boxed + incomplete-only focus
const greedyFillIncomplete = (schedule, assignments, config, teachers, addLog, timeLimit = 15000) => {
  const startTime = Date.now();
  const optimized = deepClone(schedule);
  let fillCount = 0;
  
  const sortedAssignments = assignments
    .map(a => ({
      ...a,
      assigned: getAssignedHours(optimized, a.id),
      deficit: a.hours_per_week - getAssignedHours(optimized, a.id)
    }))
    .filter(a => a.deficit > 0)
    .sort((a, b) => b.deficit - a.deficit);
  
  if (sortedAssignments.length === 0) {
    addLog("✅ No incomplete assignments found!", "success");
    return { schedule: optimized, filled: 0 };
  }
  
  addLog(`🔍 Found ${sortedAssignments.length} incomplete assignments`, "warning");
  
  for (const assignment of sortedAssignments) {
    // 🔥 Time limit check
    if (Date.now() - startTime > timeLimit) {
      addLog("⏱️ Greedy fill time limit reached", "warning");
      break;
    }
    
    const classSchedule = optimized[assignment.class_id];
    if (!classSchedule) continue;
    
    const emptySlots = getEmptySlots(classSchedule);
    const preferredDays = parsePreferredDays(assignment.preferred_days);
    const preferredSlots = parsePreferredTimeSlots(assignment.preferred_time_slots);
    
    emptySlots.sort((a, b) => {
      const aScore = (preferredDays.includes(a.day) ? 10 : 0) + 
                     (preferredSlots.includes(a.slotIndex) ? 5 : 0);
      const bScore = (preferredDays.includes(b.day) ? 10 : 0) + 
                     (preferredSlots.includes(b.slotIndex) ? 5 : 0);
      return bScore - aScore;
    });
    
    let filled = 0;
    for (const { day, slotIndex, slot } of emptySlots) {
      if (filled >= assignment.deficit) break;
      
      if (!isTeacherAvailable(optimized, assignment.teacher_id, day, slotIndex, assignment.class_id)) {
        continue;
      }
      
      if (!canAssignWithRelaxation(optimized, assignment.teacher_id, day, config, 0)) {
        continue;
      }
      
      optimized[assignment.class_id][day][slotIndex] = {
        ...slot,
        teacher_id: assignment.teacher_id,
        subject_id: assignment.subject_id,
        assignment_id: assignment.id
      };
      
      filled++;
      fillCount++;
    }
    
    if (filled > 0) {
      addLog(`  ✔ Filled ${filled}/${assignment.deficit} slots for ${assignment.subject_name || 'subject'} in ${assignment.class_name || 'class'}`, "success");
    }
  }
  
  return { schedule: optimized, filled: fillCount };
};

// 🔥 OPTIMIZED: Time-boxed swap optimization
const smartSwapOptimization = (schedule, assignments, config, teachers, addLog, timeLimit = 15000) => {
  const startTime = Date.now();
  const optimized = deepClone(schedule);
  let swapCount = 0;
  
  const incompleteAssignments = assignments
    .map(a => ({
      ...a,
      deficit: a.hours_per_week - getAssignedHours(optimized, a.id)
    }))
    .filter(a => a.deficit > 0);
  
  if (incompleteAssignments.length === 0) return { schedule: optimized, swaps: 0 };
  
  addLog(`🔄 Attempting smart swaps for ${incompleteAssignments.length} assignments...`, "info");
  
  for (const targetAssignment of incompleteAssignments) {
    // 🔥 Time limit check
    if (Date.now() - startTime > timeLimit) {
      addLog("⏱️ Swap optimization time limit reached", "warning");
      break;
    }
    
    const targetClass = optimized[targetAssignment.class_id];
    if (!targetClass) continue;
    
    const days = ["monday", "tuesday", "wednesday", "thursday", "friday"];
    
    let swapped = false;
    for (const day of days) {
      if (swapped) break;
      
      for (const [classId, classSchedule] of Object.entries(optimized)) {
        if (classId === targetAssignment.class_id) continue;
        
        if (classSchedule[day]) {
          for (const [slotIndex, slot] of Object.entries(classSchedule[day])) {
            if (slot.teacher_id === targetAssignment.teacher_id && 
                slot.assignment_id !== targetAssignment.id) {
              
              const targetSlot = targetClass[day][slotIndex];
              if (targetSlot && !targetSlot.teacher_id) {
                
                const otherEmptySlots = getEmptySlots(classSchedule);
                
                for (const emptySpot of otherEmptySlots) {
                  if (isTeacherAvailable(optimized, slot.teacher_id, emptySpot.day, emptySpot.slotIndex, classId)) {
                    optimized[classId][emptySpot.day][emptySpot.slotIndex] = {
                      ...emptySpot.slot,
                      teacher_id: slot.teacher_id,
                      subject_id: slot.subject_id,
                      assignment_id: slot.assignment_id
                    };
                    
                    optimized[classId][day][slotIndex] = {
                      ...slot,
                      teacher_id: null,
                      subject_id: null,
                      assignment_id: null
                    };
                    
                    optimized[targetAssignment.class_id][day][slotIndex] = {
                      ...targetSlot,
                      teacher_id: targetAssignment.teacher_id,
                      subject_id: targetAssignment.subject_id,
                      assignment_id: targetAssignment.id
                    };
                    
                    swapCount++;
                    swapped = true;
                    break;
                  }
                }
              }
              
              if (swapped) break;
            }
          }
          if (swapped) break;
        }
      }
    }
  }
  
  if (swapCount > 0) {
    addLog(`✔ Completed ${swapCount} successful swaps`, "success");
  }
  
  return { schedule: optimized, swaps: swapCount };
};

// 🔥 OPTIMIZED: Time-boxed relaxed fill
const relaxedFill = (schedule, assignments, config, teachers, addLog, timeLimit = 15000) => {
  const startTime = Date.now();
  const optimized = deepClone(schedule);
  let fillCount = 0;
  
  const incompleteAssignments = assignments
    .map(a => ({
      ...a,
      deficit: a.hours_per_week - getAssignedHours(optimized, a.id)
    }))
    .filter(a => a.deficit > 0);
  
  if (incompleteAssignments.length === 0) return { schedule: optimized, filled: 0 };
  
  addLog(`🔓 Applying relaxed constraints for ${incompleteAssignments.length} assignments...`, "warning");
  
  for (const assignment of incompleteAssignments) {
    // 🔥 Time limit check
    if (Date.now() - startTime > timeLimit) {
      addLog("⏱️ Relaxed fill time limit reached", "warning");
      break;
    }
    
    const classSchedule = optimized[assignment.class_id];
    if (!classSchedule) continue;
    
    const emptySlots = getEmptySlots(classSchedule);
    
    let filled = 0;
    for (const { day, slotIndex, slot } of emptySlots) {
      if (filled >= assignment.deficit) break;
      
      if (!isTeacherAvailable(optimized, assignment.teacher_id, day, slotIndex, assignment.class_id)) {
        continue;
      }
      
      // 🔥 Relaxed: +2 hours over limit
      if (!canAssignWithRelaxation(optimized, assignment.teacher_id, day, config, 2)) {
        continue;
      }
      
      optimized[assignment.class_id][day][slotIndex] = {
        ...slot,
        teacher_id: assignment.teacher_id,
        subject_id: assignment.subject_id,
        assignment_id: assignment.id
      };
      
      filled++;
      fillCount++;
    }
    
    if (filled > 0) {
      addLog(`  ⚠️ Relaxed fill: ${filled} slots for ${assignment.subject_name || 'subject'}`, "warning");
    }
  }
  
  return { schedule: optimized, filled: fillCount };
};

// 🔥 OPTIMIZED: Main post-processor with time limits
export const optimizeIncompleteSchedule = (schedule, assignments, config, teachers, addLog) => {
  addLog("", "info");
  addLog("🔧 Starting post-processing optimization...", "info");
  
  let optimized = deepClone(schedule);
  let totalImprovements = 0;
  
  // Get time limits from config
  const phaseTimeout = config.postProcess?.phaseTimeout || 15000;
  
  addLog("🔍 Phase 1: Greedy Fill", "info");
  const greedyResult = greedyFillIncomplete(optimized, assignments, config, teachers, addLog, phaseTimeout);
  optimized = greedyResult.schedule;
  totalImprovements += greedyResult.filled;
  
  addLog("🔍 Phase 2: Smart Swapping", "info");
  const swapResult = smartSwapOptimization(optimized, assignments, config, teachers, addLog, phaseTimeout);
  optimized = swapResult.schedule;
  totalImprovements += swapResult.swaps;
  
  const remainingIncomplete = assignments.filter(a => 
    a.hours_per_week - getAssignedHours(optimized, a.id) > 0
  );
  
  if (remainingIncomplete.length > 0 && config.postProcess?.relaxedFill?.enabled !== false) {
    addLog("🔍 Phase 3: Constraint Relaxation", "warning");
    const relaxResult = relaxedFill(optimized, assignments, config, teachers, addLog, phaseTimeout);
    optimized = relaxResult.schedule;
    totalImprovements += relaxResult.filled;
  }
  
  const finalIncomplete = assignments.filter(a => 
    a.hours_per_week - getAssignedHours(optimized, a.id) > 0
  );
  
  addLog("", "info");
  if (finalIncomplete.length === 0) {
    addLog("🎉 All assignments completed!", "success");
  } else {
    addLog(`⚠️ Still ${finalIncomplete.length} incomplete assignments`, "warning");
    finalIncomplete.forEach(a => {
      const deficit = a.hours_per_week - getAssignedHours(optimized, a.id);
      addLog(`  - ${a.class_name || 'class'}: ${a.subject_name || 'subject'} (need ${deficit} more hours)`, "warning");
    });
  }
  
  addLog(`✨ Total improvements: ${totalImprovements}`, "info");
  
  return {
    schedule: optimized,
    improvements: totalImprovements,
    remainingIncomplete: finalIncomplete.length
  };
};

// ==================== MAIN GENETIC ALGORITHM ====================

export const runGeneticAlgorithm = async (
  config,
  population,
  teachers,
  assignments,
  generateRandomSchedule,
  updateProgress,
  addLog
) => {
  const startTime = Date.now();

  updateProgress({
    phase: "init",
    currentGeneration: 0,
    maxGenerations: config.maxGenerations,
  });
  addLog("🚀 Starting schedule generation...", "info");
  addLog(
    `Population: ${config.populationSize}, Max Generations: ${config.maxGenerations}`,
    "info"
  );

  await new Promise((resolve) => setTimeout(resolve, 500));

  addLog(`✔ Created ${population.length} initial candidates`, "success");

  let bestSchedule = null;
  let bestScore = { total: -Infinity, fulfillment: 0, conflicts: 0 };
  let stagnationCounter = 0;
  let currentMutationRate = config.mutationRate;

  updateProgress({ phase: "evolving" });
  addLog("⚡ Starting evolution process...", "info");

  for (let generation = 0; generation < config.maxGenerations; generation++) {
    // 🔥 OPTIMIZED: Use quick mode for most evaluations
    const useQuickMode = generation % 5 !== 0; // Full eval every 5 generations
    
    const scores = population.map((schedule) =>
      evaluateSchedule(
        schedule,
        config,
        teachers,
        assignments,
        useQuickMode
      )
    );

    const maxScoreObj = scores.reduce(
      (max, score) => (score.total > max.total ? score : max),
      scores[0]
    );
    const maxIndex = scores.findIndex((s) => s.total === maxScoreObj.total);

    if (maxScoreObj.total > bestScore.total) {
      bestScore = maxScoreObj;
      bestSchedule = deepClone(population[maxIndex]);
      stagnationCounter = 0;

      addLog(
        `✨ Gen ${generation}: New best! Score: ${bestScore.total.toFixed(
          0
        )}, Fulfillment: ${bestScore.fulfillment.toFixed(1)}%, Conflicts: ${
          bestScore.conflicts
        }`,
        "success"
      );
    } else {
      stagnationCounter++;
    }

    updateProgress({
      currentGeneration: generation + 1,
      currentScore: maxScoreObj.total,
      bestScore: bestScore.total,
      fulfillment: bestScore.fulfillment,
      conflicts: bestScore.conflicts,
    });

    // 🔥 OPTIMIZED: Earlier perfect exit
    if (bestScore.conflicts === 0 && bestScore.fulfillment >= 99) {
      addLog(
        `🎯 Perfect solution found at generation ${generation}!`,
        "success"
      );
      addLog(
        `✔ Fulfillment: ${bestScore.fulfillment.toFixed(1)}%, Conflicts: 0`,
        "success"
      );
      break;
    }

    if (config.useAdaptiveParameters) {
      if (stagnationCounter > 10) {
        currentMutationRate = Math.min(0.5, currentMutationRate * 1.1);
        if (stagnationCounter === 11) {
          addLog(
            `📈 Increasing mutation rate to ${(currentMutationRate * 100).toFixed(
              0
            )}%`,
            "warning"
          );
        }
      } else {
        currentMutationRate = Math.max(
          config.mutationRate,
          currentMutationRate * 0.95
        );
      }
    }

    if (stagnationCounter >= config.stagnationLimit) {
      addLog(`⚠️ Stagnation detected at generation ${generation}`, "warning");
      break;
    }

    if (Date.now() - startTime > config.timeoutMinutes * 60 * 1000) {
      addLog(`⏱️ Timeout reached at generation ${generation}`, "warning");
      break;
    }

    const newPopulation = [];

    // Elitism
    const sortedIndices = scores
      .map((score, index) => ({ score, index }))
      .sort((a, b) => b.score.total - a.score.total)
      .slice(0, config.elitismCount)
      .map((item) => item.index);

    sortedIndices.forEach((index) => {
      newPopulation.push(deepClone(population[index]));
    });

    // 🔥 OPTIMIZED: Create offspring with modified mutation rate
    while (newPopulation.length < config.populationSize) {
      const parent1 = tournamentSelection(population, scores, config);
      const parent2 = tournamentSelection(population, scores, config);

      let child = crossover(parent1, parent2, config);
      
      // Use adaptive mutation rate
      const mutationConfig = { ...config, mutationRate: currentMutationRate };
      child = mutate(child, mutationConfig, assignments);
      child = repairSchedule(child, config);

      newPopulation.push(child);
    }

    population = newPopulation;

    // 🔥 OPTIMIZED: Less aggressive progressive relaxation
    if (config.useProgressiveRelaxation && stagnationCounter > 20) {
      addLog(`🔄 Applying progressive relaxation...`, "warning");
      const randomSchedules = Math.floor(config.populationSize * 0.15); // 15% (was 20%)
      for (let i = 0; i < randomSchedules; i++) {
        population[population.length - 1 - i] = generateRandomSchedule();
      }
      stagnationCounter = Math.floor(stagnationCounter / 2); // Reduce stagnation
    }

    // 🔥 Yield control periodically
    if (generation % 10 === 0) {
      await new Promise((resolve) => setTimeout(resolve, 0));
    }
  }

  addLog(`✅ Algorithm completed`, "success");
  addLog(`📊 Best Score: ${bestScore.total.toFixed(0)}`, "info");
  addLog(`📈 Fulfillment: ${bestScore.fulfillment.toFixed(1)}%`, "info");
  addLog(
    `⚠️ Conflicts: ${bestScore.conflicts}`,
    bestScore.conflicts === 0 ? "success" : "warning"
  );

  // 🔥 POST-PROCESSING OPTIMIZATION
  if (config.postProcess?.enabled !== false) {
    addLog("", "info");
    addLog("🔧 Running post-processing optimizer...", "info");

    const optimizationResult = optimizeIncompleteSchedule(
      bestSchedule,
      assignments,
      config,
      teachers,
      addLog
    );

    bestSchedule = optimizationResult.schedule;

    // Re-evaluate final schedule (full evaluation)
    bestScore = evaluateSchedule(
      bestSchedule,
      config,
      teachers,
      assignments,
      false
    );

    addLog("", "info");
    addLog(`📊 Final Score: ${bestScore.total.toFixed(0)}`, "success");
    addLog(`📈 Final Fulfillment: ${bestScore.fulfillment.toFixed(1)}%`, "success");
    addLog(
      `⚠️ Final Conflicts: ${bestScore.conflicts}`,
      bestScore.conflicts === 0 ? "success" : "warning"
    );
  }

  return {
    schedule: bestSchedule,
    score: bestScore,
    executionTime: Date.now() - startTime,
  };
};