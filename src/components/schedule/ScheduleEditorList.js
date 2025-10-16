// ScheduleEditorList.js - List & Display Component untuk semua view modes
import React, { useMemo, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import {
  ChevronDown,
  ChevronRight,
  Plus,
  Trash2,
  Edit3,
  Wand2,
  Clock,
  Users,
  GripVertical,
} from "lucide-react";
import {
  checkTeacherConflict,
  getAvailableSlotsForTeacher,
  calculateAssignmentFulfillment,
} from "./ScheduleValidation";

const ScheduleEditorList = ({
  activeMode,
  data,
  state,
  hariList,
  academicYear,
  reverseDayMapping,
  onStateChange,
  onDataChange,
  onShowSnackbar,
  onLoadSchedule,
  isReservedSlot,
  getTimeSlotInfo,
  onOpenManualEdit,
}) => {
  // --- START OF HOOKS (TOP LEVEL) ---

  // Memoized unique time slots
  const uniqueTimeSlots = useMemo(
    () =>
      data.timeSlots
        .filter(
          (ts, idx, self) =>
            self.findIndex((t) => t.slot_index === ts.slot_index) === idx
        )
        .sort((a, b) => a.slot_index - b.slot_index),
    [data.timeSlots]
  );

  // Filtered Assignments
  const filteredAssignments = useMemo(
    () =>
      data.assignments.filter((a) => {
        const matchGuru =
          !state.filterGuru || a.teacher_id === state.filterGuru;
        const matchKelas =
          !state.filterKelas || a.class_id === state.filterKelas;

        if (state.filterStatus === "incomplete") {
          const filled = calculateAssignmentFulfillment(a.id, data.schedule);
          return matchGuru && matchKelas && filled < a.hours_per_week;
        } else if (state.filterStatus === "complete") {
          const filled = calculateAssignmentFulfillment(a.id, data.schedule);
          return matchGuru && matchKelas && filled >= a.hours_per_week;
        }

        return matchGuru && matchKelas;
      }),
    [
      data.assignments,
      data.schedule,
      state.filterGuru,
      state.filterKelas,
      state.filterStatus,
    ]
  );

  // Group classes by grade (MOVED OUT OF CONDITIONAL IF)
  const gradeGroups = useMemo(() => {
    const groups = { 7: [], 8: [], 9: [] };
    data.classes.forEach((cls) => {
      // Extract grade from class name
      const match = cls.name.match(/(\d+|VII?I?)/i);
      if (match) {
        const gradeStr = match[1];
        let grade;
        
        // Handle Roman numerals
        if (gradeStr.toUpperCase() === 'VII') grade = 7;
        else if (gradeStr.toUpperCase() === 'VIII') grade = 8;
        else if (gradeStr.toUpperCase() === 'IX') grade = 9;
        else grade = parseInt(gradeStr);

        if (groups[grade]) {
          groups[grade].push(cls);
        }
      }
    });
    
    // Sort classes within each grade
    Object.keys(groups).forEach(grade => {
      groups[grade].sort((a, b) => a.name.localeCompare(b.name));
    });
    
    return groups;
  }, [data.classes]);
  
  // --- END OF HOOKS (TOP LEVEL) ---


  // Get Assignment Schedules
  const getAssignmentSchedules = useCallback(
    (assignmentId, classId) => {
      const schedules = [];
      hariList.forEach((day) => {
        const daySchedule = data.schedule[classId]?.[day];
        if (daySchedule) {
          Object.entries(daySchedule).forEach(([slotIndex, slot]) => {
            if (slot?.assignment_id === assignmentId) {
              const timeSlot = getTimeSlotInfo(parseInt(slotIndex), day);
              schedules.push({
                day,
                slotIndex: parseInt(slotIndex),
                startTime: timeSlot?.start_time || "-",
                endTime: timeSlot?.end_time || "-",
                id: slot.id,
              });
            }
          });
        }
      });

      return schedules.sort((a, b) => {
        const dayOrder = { senin: 0, selasa: 1, rabu: 2, kamis: 3, jumat: 4 };
        if (dayOrder[a.day] !== dayOrder[b.day]) {
          return dayOrder[a.day] - dayOrder[b.day];
        }
        return a.slotIndex - b.slotIndex;
      });
    },
    [data.schedule, getTimeSlotInfo, hariList]
  );

  // Auto Fill Assignment
  const autoFillAssignment = useCallback(
    async (assignment) => {
      if (
        !window.confirm(
          `Auto-fill jadwal untuk ${assignment.teachers?.name} - ${assignment.subjects?.name} di ${assignment.classes?.name}?`
        )
      )
        return;

      try {
        onStateChange({ processing: true });

        const currentFilled = calculateAssignmentFulfillment(
          assignment.id,
          data.schedule
        );
        const needed = assignment.hours_per_week - currentFilled;

        if (needed <= 0) {
          onShowSnackbar("Assignment ini sudah terpenuhi!", "info");
          return;
        }

        const newSlots = [];

        for (const day of hariList) {
          if (newSlots.length >= needed) break;

          const availableSlots = getAvailableSlotsForTeacher(
            assignment.teacher_id,
            day,
            data.schedule,
            data.timeSlots
          );

          for (const slot of availableSlots) {
            if (newSlots.length >= needed) break;

            const reservedCheck = isReservedSlot(day, slot.slotIndex);
            if (reservedCheck.reserved) continue;

            const classSlot =
              data.schedule[assignment.class_id]?.[day]?.[slot.slotIndex];
            if (!classSlot || !classSlot.teacher_id) {
              newSlots.push({
                day,
                slotIndex: slot.slotIndex,
                startTime: slot.startTime,
                endTime: slot.endTime,
              });
            }
          }
        }

        if (newSlots.length === 0) {
          onShowSnackbar(
            "Tidak ada slot yang tersedia untuk assignment ini!",
            "warning"
          );
          return;
        }

        const insertData = newSlots.map((slot) => ({
          academic_year: academicYear.year,
          semester: "odd",
          class_id: assignment.class_id,
          day: reverseDayMapping[slot.day],
          time_slot: `${slot.startTime}-${slot.endTime}`,
          slot_index: slot.slotIndex,
          teacher_id: assignment.teacher_id,
          subject_id: assignment.subject_id,
          assignment_id: assignment.id,
          is_locked: false,
        }));

        const { error } = await supabase.from("schedules").insert(insertData);

        if (error) throw error;

        onShowSnackbar(
          `Berhasil menambahkan ${newSlots.length} slot!`,
          "success"
        );
        await onLoadSchedule();
      } catch (error) {
        console.error("Error auto-filling:", error);
        onShowSnackbar("Gagal auto-fill: " + error.message, "error");
      } finally {
        onStateChange({ processing: false });
      }
    },
    [
      data.schedule,
      data.timeSlots,
      academicYear,
      reverseDayMapping,
      hariList,
      isReservedSlot,
      onStateChange,
      onShowSnackbar,
      onLoadSchedule,
    ]
  );

  // Delete Assignment Slot
  const deleteAssignmentSlot = useCallback(
    async (slotId) => {
      if (!window.confirm("Hapus slot ini dari jadwal?")) return;

      try {
        const { error } = await supabase
          .from("schedules")
          .delete()
          .eq("id", slotId);
        if (error) throw error;

        onShowSnackbar("Slot berhasil dihapus", "success");
        await onLoadSchedule();
      } catch (error) {
        console.error("Error deleting slot:", error);
        onShowSnackbar("Gagal menghapus slot: " + error.message, "error");
      }
    },
    [onShowSnackbar, onLoadSchedule]
  );

  // Drag & Drop Handlers
  const handleDragStart = useCallback(
    (e, classId, day, slotIndex, slot) => {
      onStateChange({
        draggedSlot: { classId, day, slotIndex, slot },
      });
      e.dataTransfer.effectAllowed = "move";
      e.target.style.opacity = "0.5";
    },
    [onStateChange]
  );

  const handleDragEnd = useCallback(
    (e) => {
      e.target.style.opacity = "1";
      onStateChange({ draggedSlot: null, dragOverSlot: null });
    },
    [onStateChange]
  );

  const handleDragOver = useCallback(
    (e, classId, day, slotIndex) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      onStateChange({
        dragOverSlot: { classId, day, slotIndex },
      });
    },
    [onStateChange]
  );

  const handleDragLeave = useCallback(() => {
    onStateChange({ dragOverSlot: null });
  }, [onStateChange]);

  const handleDrop = useCallback(
    async (e, targetClassId, targetDay, targetSlotIndex) => {
      e.preventDefault();
      const { draggedSlot } = state;
      if (!draggedSlot) return;

      const {
        classId: srcClassId,
        day: srcDay,
        slotIndex: srcSlotIndex,
        slot: srcSlot,
      } = draggedSlot;

      if (
        srcClassId === targetClassId &&
        srcDay === targetDay &&
        srcSlotIndex === targetSlotIndex
      ) {
        onStateChange({ draggedSlot: null, dragOverSlot: null });
        return;
      }

      const reservedCheck = isReservedSlot(targetDay, targetSlotIndex);
      if (reservedCheck.reserved) {
        onShowSnackbar(
          `${reservedCheck.reason} - Slot tidak bisa digunakan`,
          "warning"
        );
        onStateChange({ draggedSlot: null, dragOverSlot: null });
        return;
      }

      const conflict = checkTeacherConflict(
        srcSlot.teacher_id,
        targetDay,
        targetSlotIndex,
        data.schedule,
        targetClassId
      );

      if (conflict) {
        const teacher = data.teachers.find((t) => t.id === srcSlot.teacher_id);
        const confirmMove = window.confirm(
          `⚠️ CONFLICT DETECTED!\n\n${
            teacher?.name
          } sudah mengajar di kelas lain\npada ${targetDay.toUpperCase()} jam ${targetSlotIndex}\n\nTetap pindahkan?`
        );

        if (!confirmMove) {
          onStateChange({ draggedSlot: null, dragOverSlot: null });
          return;
        }
      }

      try {
        onStateChange({ processing: true });

        const targetSlot =
          data.schedule[targetClassId]?.[targetDay]?.[targetSlotIndex];

        if (targetSlot && targetSlot.teacher_id) {
          const doSwap = window.confirm(
            `Slot tujuan sudah terisi!\n\nKlik OK untuk SWAP (tukar posisi)\nKlik CANCEL untuk REPLACE (timpa)`
          );

          if (doSwap) {
            await Promise.all([
              supabase
                .from("schedules")
                .update({
                  teacher_id: targetSlot.teacher_id,
                  subject_id: targetSlot.subject_id,
                  assignment_id: targetSlot.assignment_id,
                })
                .eq("id", srcSlot.id),
              supabase
                .from("schedules")
                .update({
                  teacher_id: srcSlot.teacher_id,
                  subject_id: srcSlot.subject_id,
                  assignment_id: srcSlot.assignment_id,
                })
                .eq("id", targetSlot.id),
            ]);

            onShowSnackbar("Jadwal berhasil di-SWAP!", "success");
          } else {
            await supabase.from("schedules").delete().eq("id", srcSlot.id);
            await supabase
              .from("schedules")
              .update({
                teacher_id: srcSlot.teacher_id,
                subject_id: srcSlot.subject_id,
                assignment_id: srcSlot.assignment_id,
              })
              .eq("id", targetSlot.id);

            onShowSnackbar("Jadwal berhasil dipindahkan (replaced)!", "success");
          }
        } else {
          const timeSlotTgt = getTimeSlotInfo(targetSlotIndex, targetDay);

          if (srcClassId === targetClassId) {
            await supabase
              .from("schedules")
              .update({
                day: reverseDayMapping[targetDay],
                slot_index: targetSlotIndex,
                time_slot: `${timeSlotTgt.start_time}-${timeSlotTgt.end_time}`,
              })
              .eq("id", srcSlot.id);
          } else {
            await supabase.from("schedules").delete().eq("id", srcSlot.id);
            await supabase.from("schedules").insert({
              academic_year: academicYear.year,
              semester: "odd",
              class_id: targetClassId,
              day: reverseDayMapping[targetDay],
              time_slot: `${timeSlotTgt.start_time}-${timeSlotTgt.end_time}`,
              slot_index: targetSlotIndex,
              teacher_id: srcSlot.teacher_id,
              subject_id: srcSlot.subject_id,
              assignment_id: srcSlot.assignment_id,
              is_locked: false,
            });
          }

          onShowSnackbar("Jadwal berhasil dipindahkan!", "success");
        }

        await onLoadSchedule();
      } catch (error) {
        console.error("Error moving schedule:", error);
        onShowSnackbar("Gagal memindahkan jadwal: " + error.message, "error");
      } finally {
        onStateChange({
          processing: false,
          draggedSlot: null,
          dragOverSlot: null,
        });
      }
    },
    [
      state.draggedSlot,
      data.schedule,
      data.teachers,
      academicYear,
      reverseDayMapping,
      isReservedSlot,
      getTimeSlotInfo,
      onStateChange,
      onShowSnackbar,
      onLoadSchedule,
    ]
  );

  // Schedule Card Component
  const ScheduleCard = useCallback(
    ({ slot, classId, day, slotIndex, isDragging = false }) => {
      if (!slot || !slot.teacher_id) return null;

      const teacher = data.teachers.find((t) => t.id === slot.teacher_id);
      const subject = data.subjects.find((s) => s.id === slot.subject_id);
      const hasConflict = checkTeacherConflict(
        slot.teacher_id,
        day,
        slotIndex,
        data.schedule,
        classId
      );

      return (
        <div
          className={`bg-white border-2 rounded-lg p-2 cursor-move hover:shadow-lg transition-all ${
            hasConflict
              ? "border-red-400 bg-red-50"
              : "border-indigo-300 bg-indigo-50"
          } ${isDragging ? "opacity-50" : ""}`}
          draggable
          onDragStart={(e) => handleDragStart(e, classId, day, slotIndex, slot)}
          onDragEnd={handleDragEnd}>
          <div className="flex items-start justify-between gap-2">
            <GripVertical className="w-4 h-4 text-gray-400 flex-shrink-0 mt-1" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-sm text-gray-900 truncate">
                {subject?.name || "N/A"}
              </div>
              <div className="text-xs text-gray-600 truncate">
                {teacher?.name || "N/A"}
              </div>
              {hasConflict && (
                <div className="text-[10px] text-red-600 font-medium mt-1">
                  ⚠️ Conflict
                </div>
              )}
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onOpenManualEdit(slot, classId, day, slotIndex);
              }}
              className="p-1 hover:bg-indigo-100 rounded flex-shrink-0 transition-colors">
              <Edit3 className="w-3 h-3 text-indigo-600" />
            </button>
          </div>
        </div>
      );
    },
    [
      data.teachers,
      data.subjects,
      data.schedule,
      handleDragStart,
      handleDragEnd,
      onOpenManualEdit,
    ]
  );

  // ASSIGNMENTS VIEW
  if (activeMode === "assignments") {
    return (
      <div className="space-y-4">
        {/* Filters */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Filter Guru
              </label>
              <select
                value={state.filterGuru}
                onChange={(e) =>
                  onStateChange({ filterGuru: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500">
                <option value="">Semua Guru</option>
                {data.teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Filter Kelas
              </label>
              <select
                value={state.filterKelas}
                onChange={(e) =>
                  onStateChange({ filterKelas: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500">
                <option value="">Semua Kelas</option>
                {data.classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Status
              </label>
              <select
                value={state.filterStatus}
                onChange={(e) =>
                  onStateChange({ filterStatus: e.target.value })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500">
                <option value="">Semua</option>
                <option value="incomplete">Belum Lengkap</option>
                <option value="complete">Sudah Lengkap</option>
              </select>
            </div>
          </div>
        </div>

        {/* Assignments List */}
        <div className="space-y-3">
          {filteredAssignments.map((assignment) => {
            const filled = calculateAssignmentFulfillment(
              assignment.id,
              data.schedule
            );
            const needed = assignment.hours_per_week;
            const percentage = Math.min((filled / needed) * 100, 100);
            const isComplete = filled >= needed;
            const isExpanded = state.expandedAssignments[assignment.id];
            const assignmentSchedules = getAssignmentSchedules(
              assignment.id,
              assignment.class_id
            );

            return (
              <div
                key={assignment.id}
                className={`bg-white border-2 rounded-lg overflow-hidden transition-all ${
                  isComplete
                    ? "border-green-300 bg-green-50"
                    : "border-yellow-300 bg-yellow-50"
                }`}>
                <div className="p-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <button
                          onClick={() =>
                            onStateChange({
                              expandedAssignments: {
                                ...state.expandedAssignments,
                                [assignment.id]:
                                  !state.expandedAssignments[assignment.id],
                              },
                            })
                          }
                          className="hover:bg-gray-100 p-1 rounded transition-colors">
                          {isExpanded ? (
                            <ChevronDown className="w-5 h-5 text-gray-600" />
                          ) : (
                            <ChevronRight className="w-5 h-5 text-gray-600" />
                          )}
                        </button>

                        <div>
                          <h3 className="font-bold text-gray-900">
                            {assignment.teachers?.name}
                          </h3>
                          <p className="text-sm text-gray-600">
                            {assignment.subjects?.name} •{" "}
                            {assignment.classes?.name}
                          </p>
                        </div>
                      </div>

                      <div className="ml-12 space-y-2">
                        <div className="flex items-center gap-3">
                          <div className="flex-1">
                            <div className="flex justify-between text-sm mb-1">
                              <span className="font-medium text-gray-700">
                                {filled} / {needed} jam
                              </span>
                              <span
                                className={`font-bold ${
                                  isComplete
                                    ? "text-green-600"
                                    : "text-yellow-600"
                                }`}>
                                {percentage.toFixed(0)}%
                              </span>
                            </div>
                            <div className="w-full bg-gray-200 rounded-full h-2">
                              <div
                                className={`h-2 rounded-full transition-all duration-300 ${
                                  isComplete
                                    ? "bg-green-500"
                                    : "bg-yellow-500"
                                }`}
                                style={{ width: `${percentage}%` }}
                              />
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      {!isComplete && (
                        <button
                          onClick={() => autoFillAssignment(assignment)}
                          disabled={state.processing}
                          className="px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 text-sm flex items-center gap-2 font-medium">
                          <Wand2 className="w-4 h-4" />
                          Auto-Fill
                        </button>
                      )}
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="mt-4 ml-12 space-y-2">
                      <h4 className="font-semibold text-sm text-gray-700 mb-2">
                        Jadwal Terdaftar ({assignmentSchedules.length}):
                      </h4>
                      {assignmentSchedules.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                          {assignmentSchedules.map((sched, idx) => (
                            <div
                              key={idx}
                              className="flex items-center justify-between bg-white p-3 rounded-lg border border-gray-200">
                              <div className="flex items-center gap-3">
                                <Clock className="w-4 h-4 text-gray-500" />
                                <div>
                                  <p className="font-medium text-sm text-gray-900 capitalize">
                                    {sched.day}
                                  </p>
                                  <p className="text-xs text-gray-600">
                                    Jam {sched.slotIndex} • {sched.startTime}-
                                    {sched.endTime}
                                  </p>
                                </div>
                              </div>
                              <button
                                onClick={() => deleteAssignmentSlot(sched.id)}
                                className="p-2 hover:bg-red-100 rounded-lg transition-colors">
                                <Trash2 className="w-4 h-4 text-red-600" />
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500 italic">
                          Belum ada jadwal terdaftar
                        </p>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {filteredAssignments.length === 0 && (
            <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
              <p className="text-gray-600">Tidak ada assignment ditemukan</p>
            </div>
          )}
        </div>
      </div>
    );
  }

  // BY GRADE VIEW (PER JENJANG) - *** FIXED TO USE TABLE LAYOUT AND BIGGER FONT ***
  if (activeMode === "by-grade") {
    // gradeGroups is now defined outside the if block (top-level)
    const selectedGrade = state.selectedGrade || 7;
    const classesInGrade = gradeGroups[selectedGrade] || [];
    const selectedDay = state.selectedDayForGrade || "senin";

    return (
      <div className="space-y-4">
        {/* Grade Selector */}
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <label className="block text-sm font-medium text-gray-700 mb-3">
            Pilih Jenjang
          </label>
          <div className="flex gap-2">
            {[7, 8, 9].map((grade) => (
              <button
                key={grade}
                onClick={() => onStateChange({ selectedGrade: grade })}
                className={`px-6 py-3 rounded-lg font-bold transition-all ${
                  selectedGrade === grade
                    ? "bg-indigo-600 text-white shadow-lg scale-105"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}>
                Kelas {grade}
                <span className="ml-2 text-xs opacity-75">
                  ({gradeGroups[grade].length} kelas)
                </span>
              </button>
            ))}
          </div>
        </div>

        {classesInGrade.length === 0 ? (
          <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-8 text-center">
            <Users className="w-12 h-12 text-gray-400 mx-auto mb-3" />
            <p className="text-gray-600">Tidak ada kelas untuk Kelas {selectedGrade}</p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Day Tabs (Day filter) */}
            <div className="bg-white p-3 rounded-lg border border-gray-200">
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Pilih Hari
              </label>
              <div className="flex gap-2 overflow-x-auto">
                {hariList.map((day) => (
                  <button
                    key={day}
                    onClick={() => onStateChange({ selectedDayForGrade: day })}
                    className={`px-4 py-2 rounded-lg font-medium capitalize transition-colors whitespace-nowrap ${
                      selectedDay === day
                        ? "bg-indigo-600 text-white"
                        : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                    }`}>
                    {day}
                  </button>
                ))}
              </div>
            </div>

            {/* Grid Layout (Now using Table like Weekly View) */}
            <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-indigo-50">
                    <tr>
                      <th className="px-3 py-3 text-left font-semibold text-indigo-900 border-r border-indigo-200 w-16">
                        Jam
                      </th>
                      {/* Class Headers */}
                      {classesInGrade.map((cls) => (
                        <th
                          key={cls.id}
                          className="px-2 py-3 text-center font-semibold text-indigo-900 border-r border-indigo-200 last:border-r-0"
                          style={{ minWidth: "150px" }}>
                          {cls.name}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {uniqueTimeSlots.map((timeSlot) => (
                      <tr
                        key={timeSlot.slot_index}
                        className="border-t border-gray-200 hover:bg-gray-50">
                        {/* Time Column */}
                        <td className="px-3 py-2 border-r border-gray-200 bg-gray-50 align-top">
                          <div className="font-bold text-gray-800 text-base">
                            {timeSlot.slot_index}
                          </div>
                          <div className="text-xs text-gray-600 mt-1">
                            {timeSlot.start_time}
                          </div>
                        </td>

                        {/* Schedule Slots for Each Class */}
                        {classesInGrade.map((cls) => {
                          const slot = data.schedule[cls.id]?.[selectedDay]?.[timeSlot.slot_index];
                          const reserved = isReservedSlot(selectedDay, timeSlot.slot_index);
                          const isDragOver =
                            state.dragOverSlot?.classId === cls.id &&
                            state.dragOverSlot?.day === selectedDay &&
                            state.dragOverSlot?.slotIndex === timeSlot.slot_index;
                          const hasConflict = slot
                            ? checkTeacherConflict(
                                slot.teacher_id,
                                selectedDay,
                                timeSlot.slot_index,
                                data.schedule,
                                cls.id
                              )
                            : false;

                          return (
                            <td
                              key={cls.id}
                              className={`p-1 border-r border-gray-200 last:border-r-0 align-top ${
                                isDragOver ? "bg-indigo-100" : ""
                              }`}
                              style={{ minWidth: "150px", height: "100px" }}
                              onDragOver={(e) =>
                                handleDragOver(e, cls.id, selectedDay, timeSlot.slot_index)
                              }
                              onDragLeave={handleDragLeave}
                              onDrop={(e) =>
                                handleDrop(e, cls.id, selectedDay, timeSlot.slot_index)
                              }>
                              {reserved.reserved ? (
                                <div className="h-full bg-purple-100 border border-purple-300 flex items-center justify-center p-2 rounded">
                                  <div className="text-center">
                                    <div className="text-sm font-bold text-purple-900">
                                      {reserved.reason.includes("Upacara") ? "🚩 UPACARA" : "⏸️ ISTIRAHAT"}
                                    </div>
                                  </div>
                                </div>
                              ) : slot && slot.teacher_id ? (
                                <div
                                  className={`h-full border-2 rounded cursor-move transition-all relative p-2 ${
                                    hasConflict
                                      ? "bg-red-100 border-red-400 hover:bg-red-200"
                                      : "bg-green-100 border-green-300 hover:bg-green-200"
                                  } ${isDragOver ? "opacity-50" : ""}`}
                                  draggable
                                  onDragStart={(e) =>
                                    handleDragStart(e, cls.id, selectedDay, timeSlot.slot_index, slot)
                                  }
                                  onDragEnd={handleDragEnd}>
                                  {hasConflict && (
                                    <div className="absolute top-1 right-1 w-3 h-3 bg-red-500 rounded-full"></div>
                                  )}
                                  
                                  <div className="text-center h-full flex flex-col justify-center">
                                    <div className="font-bold text-gray-900 text-sm mb-1 leading-tight">
                                      {data.teachers.find((t) => t.id === slot.teacher_id)?.name || "?"}
                                    </div>
                                    <div className="text-xs text-gray-700 leading-tight">
                                      {data.subjects.find((s) => s.id === slot.subject_id)?.name || "?"}
                                    </div>
                                  </div>

                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOpenManualEdit(slot, cls.id, selectedDay, timeSlot.slot_index);
                                    }}
                                    className="absolute bottom-1 right-1 p-1 bg-white rounded border text-gray-500 hover:text-indigo-600">
                                    <Edit3 className="w-3 h-3" />
                                  </button>
                                </div>
                              ) : (
                                <button
                                  onClick={() =>
                                    onOpenManualEdit(null, cls.id, selectedDay, timeSlot.slot_index)
                                  }
                                  className="w-full h-full border-2 border-dashed border-gray-300 rounded hover:border-indigo-400 hover:bg-indigo-50 transition-colors flex items-center justify-center">
                                  <Plus className="w-4 h-4 text-gray-400" />
                                </button>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Legend */}
              <div className="bg-gray-50 border-t border-gray-200 px-4 py-3">
                <div className="flex flex-wrap gap-4 text-xs items-center">
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-green-100 border-2 border-green-300 rounded"></div>
                    <span>Terisi</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-red-100 border-2 border-red-400 rounded relative">
                      <div className="absolute top-0 right-0 w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                    </div>
                    <span>Conflict</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-purple-100 border-2 border-purple-300 rounded"></div>
                    <span>Reserved</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <div className="w-3 h-3 bg-gray-100 border-2 border-gray-300 rounded"></div>
                    <span>Kosong</span>
                  </div>
                  <div className="ml-auto text-gray-600">
                    💡 Tip: Drag & drop antar kelas untuk memindahkan jadwal
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // WEEKLY VIEW
  if (activeMode === "weekly") {
    return (
      <div className="space-y-3">
        {/* Class Selector */}
        <div className="bg-white p-3 rounded-lg border border-gray-200">
          <div className="flex items-center gap-3">
            <label className="text-sm font-medium text-gray-700 whitespace-nowrap">
              Pilih Kelas:
            </label>
            <select
              value={state.selectedClassForWeekly}
              onChange={(e) =>
                onStateChange({ selectedClassForWeekly: e.target.value })
              }
              className="flex-1 px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500">
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {state.selectedClassForWeekly && (
          <div className="bg-white rounded-lg border border-gray-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-indigo-50">
                  <tr>
                    <th className="px-3 py-3 text-left font-semibold text-indigo-900 border-r border-indigo-200 w-16">
                      Jam
                    </th>
                    {hariList.map((day) => (
                      <th
                        key={day}
                        className="px-2 py-3 text-center font-semibold text-indigo-900 border-r border-indigo-200 last:border-r-0"
                        style={{ minWidth: "150px" }}>
                        {day.toUpperCase()}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {uniqueTimeSlots.map((timeSlot) => (
                    <tr
                      key={timeSlot.slot_index}
                      className="border-t border-gray-200 hover:bg-gray-50">
                      <td className="px-3 py-2 border-r border-gray-200 bg-gray-50 align-top">
                        <div className="font-bold text-gray-800 text-base">
                          {timeSlot.slot_index}
                        </div>
                        <div className="text-xs text-gray-600 mt-1">
                          {timeSlot.start_time}
                        </div>
                      </td>

                      {hariList.map((day) => {
                        const slot =
                          data.schedule[state.selectedClassForWeekly]?.[day]?.[
                            timeSlot.slot_index
                          ];
                        const reserved = isReservedSlot(day, timeSlot.slot_index);
                        const isDragOver =
                          state.dragOverSlot?.classId ===
                            state.selectedClassForWeekly &&
                          state.dragOverSlot?.day === day &&
                          state.dragOverSlot?.slotIndex === timeSlot.slot_index;
                        const hasConflict = slot
                          ? checkTeacherConflict(
                              slot.teacher_id,
                              day,
                              timeSlot.slot_index,
                              data.schedule,
                              state.selectedClassForWeekly
                            )
                          : false;

                        return (
                          <td
                            key={day}
                            className={`p-1 border-r border-gray-200 last:border-r-0 align-top ${
                              isDragOver ? "bg-indigo-100" : ""
                            }`}
                            style={{ minWidth: "150px", height: "100px" }}
                            onDragOver={(e) =>
                              handleDragOver(
                                e,
                                state.selectedClassForWeekly,
                                day,
                                timeSlot.slot_index
                              )
                            }
                            onDragLeave={handleDragLeave}
                            onDrop={(e) =>
                              handleDrop(
                                e,
                                state.selectedClassForWeekly,
                                day,
                                timeSlot.slot_index
                              )
                            }>
                            {reserved.reserved ? (
                              <div className="h-full bg-purple-100 border border-purple-300 flex items-center justify-center p-2 rounded">
                                <div className="text-center">
                                  <div className="text-sm font-bold text-purple-900">
                                    {reserved.reason.includes("Upacara")
                                      ? "🚩 UPACARA"
                                      : "⏸️ ISTIRAHAT"}
                                  </div>
                                </div>
                              </div>
                            ) : slot && slot.teacher_id ? (
                              <div
                                className={`h-full border-2 rounded cursor-move transition-all relative p-2 ${
                                  hasConflict
                                    ? "bg-red-100 border-red-400 hover:bg-red-200"
                                    : "bg-green-100 border-green-300 hover:bg-green-200"
                                } ${isDragOver ? "opacity-50" : ""}`}
                                draggable
                                onDragStart={(e) =>
                                  handleDragStart(
                                    e,
                                    state.selectedClassForWeekly,
                                    day,
                                    timeSlot.slot_index,
                                    slot
                                  )
                                }
                                onDragEnd={handleDragEnd}>
                                {hasConflict && (
                                  <div className="absolute top-1 right-1 w-3 h-3 bg-red-500 rounded-full"></div>
                                )}

                                <div className="text-center h-full flex flex-col justify-center">
                                  <div className="font-bold text-gray-900 text-sm mb-1 leading-tight">
                                    {data.teachers.find(
                                      (t) => t.id === slot.teacher_id
                                    )?.name || "Unknown"}
                                  </div>
                                  <div className="text-xs text-gray-700 leading-tight">
                                    {data.subjects.find(
                                      (s) => s.id === slot.subject_id
                                    )?.name || "Unknown"}
                                  </div>
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onOpenManualEdit(
                                      slot,
                                      state.selectedClassForWeekly,
                                      day,
                                      timeSlot.slot_index
                                    );
                                  }}
                                  className="absolute bottom-1 right-1 p-1 bg-white rounded border text-gray-500 hover:text-indigo-600">
                                  <Edit3 className="w-3 h-3" />
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() =>
                                  onOpenManualEdit(
                                    null,
                                    state.selectedClassForWeekly,
                                    day,
                                    timeSlot.slot_index
                                  )
                                }
                                className="w-full h-full border-2 border-dashed border-gray-300 rounded hover:border-indigo-400 hover:bg-indigo-50 transition-colors flex items-center justify-center">
                                <Plus className="w-4 h-4 text-gray-400" />
                              </button>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Legend */}
            <div className="bg-gray-50 border-t border-gray-200 px-4 py-3">
              <div className="flex flex-wrap gap-4 text-xs items-center">
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-green-100 border-2 border-green-300 rounded"></div>
                  <span>Terisi</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-red-100 border-2 border-red-400 rounded relative">
                    <div className="absolute top-0 right-0 w-1.5 h-1.5 bg-red-500 rounded-full"></div>
                  </div>
                  <span>Conflict</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-purple-100 border-2 border-purple-300 rounded"></div>
                  <span>Reserved</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className="w-3 h-3 bg-gray-100 border-2 border-gray-300 rounded"></div>
                  <span>Kosong</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  // DAILY VIEW
  if (activeMode === "daily") {
    return (
      <div className="space-y-4">
        <div className="bg-white p-4 rounded-lg border border-gray-200">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Pilih Hari
          </label>
          <div className="flex gap-2">
            {hariList.map((day) => (
              <button
                key={day}
                onClick={() =>
                  onStateChange({ selectedDayForDaily: day })
                }
                className={`px-4 py-2 rounded-lg font-medium capitalize transition-colors ${
                  state.selectedDayForDaily === day
                    ? "bg-indigo-600 text-white"
                    : "bg-gray-100 text-gray-700 hover:bg-gray-200"
                }`}>
                {day}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {data.classes.map((cls) => (
            <div
              key={cls.id}
              className="bg-white rounded-lg border border-gray-200 overflow-hidden">
              <div className="bg-indigo-600 px-4 py-3">
                <h3 className="font-bold text-white text-sm">{cls.name}</h3>
              </div>
              <div className="p-4 space-y-2">
                {uniqueTimeSlots.map((timeSlot) => {
                  const slot =
                    data.schedule[cls.id]?.[state.selectedDayForDaily]?.[
                      timeSlot.slot_index
                    ];
                  const reserved = isReservedSlot(
                    state.selectedDayForDaily,
                    timeSlot.slot_index
                  );
                  const isDragOver =
                    state.dragOverSlot?.classId === cls.id &&
                    state.dragOverSlot?.day === state.selectedDayForDaily &&
                    state.dragOverSlot?.slotIndex === timeSlot.slot_index;

                  return (
                    <div
                      key={timeSlot.slot_index}
                      className={`border border-gray-200 rounded-lg p-2 ${
                        isDragOver ? "bg-indigo-100" : "bg-gray-50"
                      }`}
                      onDragOver={(e) =>
                        handleDragOver(
                          e,
                          cls.id,
                          state.selectedDayForDaily,
                          timeSlot.slot_index
                        )
                      }
                      onDragLeave={handleDragLeave}
                      onDrop={(e) =>
                        handleDrop(
                          e,
                          cls.id,
                          state.selectedDayForDaily,
                          timeSlot.slot_index
                        )
                      }>
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-xs font-semibold text-gray-600">
                          Jam {timeSlot.slot_index}
                        </span>
                        <span className="text-xs text-gray-500">
                          {timeSlot.start_time}-{timeSlot.end_time}
                        </span>
                      </div>
                      {reserved.reserved ? (
                        <div className="bg-purple-100 border border-purple-300 rounded p-2 text-center">
                          <p className="text-xs font-semibold text-purple-900">
                            {reserved.reason}
                          </p>
                        </div>
                      ) : slot && slot.teacher_id ? (
                        <ScheduleCard
                          slot={slot}
                          classId={cls.id}
                          day={state.selectedDayForDaily}
                          slotIndex={timeSlot.slot_index}
                          isDragging={
                            state.draggedSlot?.classId === cls.id &&
                            state.draggedSlot?.day ===
                              state.selectedDayForDaily &&
                            state.draggedSlot?.slotIndex ===
                              timeSlot.slot_index
                          }
                        />
                      ) : (
                        <button
                          onClick={() =>
                            onOpenManualEdit(
                              null,
                              cls.id,
                              state.selectedDayForDaily,
                              timeSlot.slot_index
                            )
                          }
                          className="w-full border-2 border-dashed border-gray-300 rounded-lg py-3 hover:border-indigo-400 hover:bg-indigo-50 transition-colors flex items-center justify-center">
                          <Plus className="w-4 h-4 text-gray-400" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return null;
};

export default ScheduleEditorList;