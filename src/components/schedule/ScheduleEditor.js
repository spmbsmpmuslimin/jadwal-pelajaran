// ScheduleEditor.js - Main Orchestrator Component
import React, { useState, useEffect, useCallback, useMemo } from "react";
import { supabase } from "../../lib/supabase";
import {
  ListChecks,
  AlertTriangle,
  Zap,
  RefreshCw,
  CheckCircle,
  XCircle,
  TrendingUp,
  Clock,
  Target,
  Users,
  BookOpen,
  Calendar,
  Trash2,
  Layers,
  Filter,
} from "lucide-react";
import {
  checkTeacherConflict,
  getAvailableSlotsForTeacher,
  calculateScheduleStats,
  findAllConflicts,
  calculateAssignmentFulfillment,
} from "./ScheduleValidation";
import ScheduleEditorForm from "./ScheduleEditorForm";
import ScheduleEditorList from "./ScheduleEditorList";

const ScheduleEditor = ({ academicYear }) => {
  // State Management
  const [state, setState] = useState({
    activeMode: "weekly",
    loading: true,
    processing: false,
    filterGuru: "",
    filterKelas: "",
    filterStatus: "incomplete",
    selectedClassForWeekly: "",
    selectedDayForDaily: "senin",
    selectedGrade: 7,
    selectedDayForGrade: "senin",
    draggedSlot: null,
    dragOverSlot: null,
    showManualEdit: false,
    editingSlot: null,
    expandedAssignments: {},
    snackbar: { open: false, message: "", type: "success" },
  });

  const [data, setData] = useState({
    schedule: {},
    classes: [],
    teachers: [],
    subjects: [],
    timeSlots: [],
    assignments: [],
    stats: null,
    conflicts: [],
  });

  const [manualEditForm, setManualEditForm] = useState({
    class_id: "",
    day: "",
    slot_index: "",
    teacher_id: "",
    subject_id: "",
    assignment_id: "",
  });

  // Constants
  const hariList = ["senin", "selasa", "rabu", "kamis", "jumat"];
  const dayMapping = {
    monday: "senin",
    tuesday: "selasa",
    wednesday: "rabu",
    thursday: "kamis",
    friday: "jumat",
  };
  const reverseDayMapping = {
    senin: "monday",
    selasa: "tuesday",
    rabu: "wednesday",
    kamis: "thursday",
    jumat: "friday",
  };

  // Helper Functions
  const showSnackbar = useCallback((message, type = "success") => {
    setState((prev) => ({ ...prev, snackbar: { open: true, message, type } }));
    setTimeout(() => {
      setState((prev) => ({
        ...prev,
        snackbar: { ...prev.snackbar, open: false },
      }));
    }, 3000);
  }, []);

  const isReservedSlot = useCallback((day, slotIndex) => {
    if (day === "senin" && slotIndex === 1) {
      return { reserved: true, reason: "🎌 Upacara Bendera" };
    }
    return { reserved: false, reason: "" };
  }, []);

  const getTimeSlotInfo = useCallback(
    (slotIndex, day) => {
      const englishDay = reverseDayMapping[day] || day;
      return (
        data.timeSlots.find(
          (s) => s.slot_index === slotIndex && s.day === englishDay
        ) || null
      );
    },
    [data.timeSlots]
  );

  // Data Loading
  const loadScheduleData = useCallback(async () => {
    try {
      setState((prev) => ({ ...prev, loading: true }));

      const [
        schedulesRes,
        classesRes,
        teachersRes,
        subjectsRes,
        timeSlotsRes,
        assignmentsRes,
      ] = await Promise.all([
        supabase
          .from("schedules")
          .select("*")
          .eq("academic_year", academicYear.year)
          .eq("semester", "odd"),
        supabase
          .from("classes")
          .select("*")
          .eq("academic_year", academicYear.year)
          .eq("is_active", true),
        supabase.from("teachers").select("*").eq("is_active", true),
        supabase.from("subjects").select("*"),
        supabase
          .from("time_slots")
          .select("*")
          .eq("academic_year", academicYear.year)
          .eq("is_active", true)
          .order("slot_index"),
        supabase
          .from("teacher_assignments")
          .select("*, teachers(*), subjects(*), classes(*)")
          .eq("academic_year", academicYear.year),
      ]);

      const classesData = classesRes.data || [];
      const scheduleData = transformScheduleData(
        schedulesRes.data || [],
        classesData
      );

      setData((prev) => ({
        ...prev,
        classes: classesData,
        teachers: teachersRes.data || [],
        subjects: subjectsRes.data || [],
        timeSlots: timeSlotsRes.data || [],
        assignments: assignmentsRes.data || [],
        schedule: scheduleData,
      }));

      if (classesData.length > 0 && !state.selectedClassForWeekly) {
        setState((prev) => ({
          ...prev,
          selectedClassForWeekly: classesData[0].id,
        }));
      }

      showSnackbar("Data jadwal berhasil dimuat", "success");
    } catch (error) {
      console.error("Error loading schedule:", error);
      showSnackbar("Gagal memuat data jadwal: " + error.message, "error");
    } finally {
      setState((prev) => ({ ...prev, loading: false }));
    }
  }, [academicYear, state.selectedClassForWeekly]);

  const transformScheduleData = useCallback((flatData, classList) => {
    const schedule = {};
    classList.forEach((cls) => {
      schedule[cls.id] = {};
      hariList.forEach((day) => {
        schedule[cls.id][day] = {};
      });
    });

    flatData.forEach((item) => {
      const classId = item.class_id;
      const day = dayMapping[item.day] || item.day;
      const slotIndex = item.slot_index;

      if (!schedule[classId]) schedule[classId] = {};
      if (!schedule[classId][day]) schedule[classId][day] = {};

      schedule[classId][day][slotIndex] = {
        id: item.id,
        teacher_id: item.teacher_id,
        subject_id: item.subject_id,
        assignment_id: item.assignment_id,
        time_slot: item.time_slot,
        is_locked: item.is_locked,
      };
    });

    return schedule;
  }, []);

  // Effects
  useEffect(() => {
    if (academicYear) loadScheduleData();
  }, [academicYear, loadScheduleData]);

  useEffect(() => {
    if (
      data.schedule &&
      Object.keys(data.schedule).length > 0 &&
      data.assignments.length > 0
    ) {
      const newStats = calculateScheduleStats(
        data.schedule,
        data.assignments,
        data.timeSlots
      );
      const newConflicts = findAllConflicts(data.schedule);
      setData((prev) => ({
        ...prev,
        stats: newStats,
        conflicts: newConflicts,
      }));
    }
  }, [data.schedule, data.assignments, data.timeSlots]);

  // Bulk Operations
  const fixAllConflicts = useCallback(async () => {
    if (data.conflicts.length === 0) {
      showSnackbar("Tidak ada conflicts yang perlu diperbaiki!", "info");
      return;
    }

    if (
      !window.confirm(
        `Perbaiki ${data.conflicts.length} conflicts secara otomatis?`
      )
    ) {
      return;
    }

    try {
      setState((prev) => ({ ...prev, processing: true }));
      let fixedCount = 0;

      for (const conflict of data.conflicts) {
        const conflictedSchedules = [];
        conflict.classes.forEach((classId) => {
          const slot =
            data.schedule[classId]?.[conflict.day]?.[conflict.slotIndex];
          if (slot?.id) {
            conflictedSchedules.push({ classId, slot });
          }
        });

        for (let i = 1; i < conflictedSchedules.length; i++) {
          const { classId, slot } = conflictedSchedules[i];
          let moved = false;

          for (const day of hariList) {
            if (moved) break;
            const availableSlots = getAvailableSlotsForTeacher(
              slot.teacher_id,
              day,
              data.schedule,
              data.timeSlots
            );

            for (const availSlot of availableSlots) {
              const classSlot =
                data.schedule[classId]?.[day]?.[availSlot.slotIndex];
              if (!classSlot || !classSlot.teacher_id) {
                await supabase
                  .from("schedules")
                  .update({
                    day: reverseDayMapping[day],
                    slot_index: availSlot.slotIndex,
                    time_slot: `${availSlot.startTime}-${availSlot.endTime}`,
                  })
                  .eq("id", slot.id);

                moved = true;
                fixedCount++;
                break;
              }
            }
          }

          if (!moved) {
            await supabase.from("schedules").delete().eq("id", slot.id);
            fixedCount++;
          }
        }
      }

      showSnackbar(`Berhasil memperbaiki ${fixedCount} conflicts!`, "success");
      await loadScheduleData();
    } catch (error) {
      console.error("Error fixing conflicts:", error);
      showSnackbar("Gagal memperbaiki conflicts: " + error.message, "error");
    } finally {
      setState((prev) => ({ ...prev, processing: false }));
    }
  }, [data.conflicts, data.schedule, data.timeSlots, loadScheduleData]);

  const fillAllMissingSlots = useCallback(async () => {
    if (!window.confirm("Auto-fill semua assignment yang belum terpenuhi?")) {
      return;
    }

    try {
      setState((prev) => ({ ...prev, processing: true }));
      let totalAdded = 0;

      for (const assignment of data.assignments) {
        const currentFilled = calculateAssignmentFulfillment(
          assignment.id,
          data.schedule
        );
        const needed = assignment.hours_per_week - currentFilled;

        if (needed <= 0) continue;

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

        if (newSlots.length > 0) {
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
          if (!error) {
            totalAdded += newSlots.length;
          }
        }
      }

      showSnackbar(`Berhasil menambahkan ${totalAdded} slot!`, "success");
      await loadScheduleData();
    } catch (error) {
      console.error("Error filling slots:", error);
      showSnackbar("Gagal mengisi slot: " + error.message, "error");
    } finally {
      setState((prev) => ({ ...prev, processing: false }));
    }
  }, [
    data.assignments,
    data.schedule,
    data.timeSlots,
    academicYear,
    loadScheduleData,
  ]);

  const clearAllSchedules = useCallback(async () => {
    if (
      !window.confirm("⚠️ HAPUS SEMUA JADWAL? Action ini tidak dapat di-undo!")
    )
      return;
    if (!window.confirm("Yakin? Semua jadwal akan dihapus permanen!")) return;

    try {
      setState((prev) => ({ ...prev, processing: true }));

      const { error } = await supabase
        .from("schedules")
        .delete()
        .eq("academic_year", academicYear.year)
        .eq("semester", "odd");

      if (error) throw error;

      showSnackbar("Semua jadwal berhasil dihapus", "success");
      await loadScheduleData();
    } catch (error) {
      console.error("Error clearing schedules:", error);
      showSnackbar("Gagal menghapus jadwal: " + error.message, "error");
    } finally {
      setState((prev) => ({ ...prev, processing: false }));
    }
  }, [academicYear, loadScheduleData]);

  // Loading State
  if (state.loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center">
          <RefreshCw className="w-8 h-8 animate-spin text-indigo-600 mx-auto mb-2" />
          <p className="text-gray-600">Memuat data jadwal...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Action Buttons */}
      <div className="flex flex-wrap gap-2">
        <button
          onClick={fillAllMissingSlots}
          disabled={state.processing}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 text-sm font-medium">
          <Zap className="w-4 h-4" />
          Auto-Fill Semua
        </button>

        <button
          onClick={fixAllConflicts}
          disabled={state.processing || data.conflicts.length === 0}
          className="px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 flex items-center gap-2 text-sm font-medium">
          <AlertTriangle className="w-4 h-4" />
          Fix Conflicts ({data.conflicts.length})
        </button>

        <button
          onClick={loadScheduleData}
          disabled={state.processing}
          className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 flex items-center gap-2 text-sm font-medium">
          <RefreshCw
            className={`w-4 h-4 ${state.processing ? "animate-spin" : ""}`}
          />
          Refresh
        </button>

        <button
          onClick={clearAllSchedules}
          disabled={state.processing}
          className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2 text-sm font-medium">
          <Trash2 className="w-4 h-4" />
          Hapus Semua
        </button>
      </div>

      {/* Mode Selector */}
      <div className="bg-white p-4 rounded-lg border border-gray-200">
        <div className="flex gap-2">
          {[
            { mode: "assignments", label: "Assignments", icon: Target },
            { mode: "by-grade", label: "Per Jenjang", icon: Layers },
            { mode: "weekly", label: "Weekly View", icon: Calendar },
            { mode: "daily", label: "Daily View", icon: BookOpen },
          ].map((item) => (
            <button
              key={item.mode}
              onClick={() =>
                setState((prev) => ({ ...prev, activeMode: item.mode }))
              }
              className={`px-4 py-2 rounded-lg font-medium transition-colors flex items-center gap-2 ${
                state.activeMode === item.mode
                  ? "bg-indigo-600 text-white"
                  : "bg-gray-100 text-gray-700 hover:bg-gray-200"
              }`}>
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pass all necessary props to child components */}
      <ScheduleEditorForm
        show={state.showManualEdit}
        editingSlot={state.editingSlot}
        form={manualEditForm}
        data={data}
        processing={state.processing}
        hariList={hariList}
        onClose={() => {
          setState((prev) => ({ ...prev, showManualEdit: false, editingSlot: null }));
          setManualEditForm({
            class_id: "",
            day: "",
            slot_index: "",
            teacher_id: "",
            subject_id: "",
            assignment_id: "",
          });
        }}
        onChange={(field, value) => {
          setManualEditForm((prev) => {
            const newForm = { ...prev, [field]: value };
            if (
              (field === "teacher_id" || field === "subject_id") &&
              newForm.class_id
            ) {
              const teacherId = field === "teacher_id" ? value : prev.teacher_id;
              const subjectId = field === "subject_id" ? value : prev.subject_id;

              if (teacherId && subjectId) {
                const matchingAssignment = data.assignments.find(
                  (a) =>
                    a.teacher_id === teacherId &&
                    a.subject_id === subjectId &&
                    a.class_id === newForm.class_id
                );

                if (matchingAssignment) {
                  newForm.assignment_id = matchingAssignment.id;
                } else {
                  newForm.assignment_id = "";
                }
              }
            }
            return newForm;
          });
        }}
        onSave={async () => {
          try {
            if (
              !manualEditForm.class_id ||
              !manualEditForm.day ||
              manualEditForm.slot_index === ""
            ) {
              showSnackbar("Class, Day, dan Slot harus diisi!", "warning");
              return;
            }

            if (!manualEditForm.teacher_id || !manualEditForm.subject_id) {
              showSnackbar("Guru dan Mata Pelajaran harus dipilih!", "warning");
              return;
            }

            const reservedCheck = isReservedSlot(
              manualEditForm.day,
              parseInt(manualEditForm.slot_index)
            );
            if (reservedCheck.reserved) {
              showSnackbar(`${reservedCheck.reason} - Pilih slot lain`, "warning");
              return;
            }

            setState((prev) => ({ ...prev, processing: true }));

            const hasConflict = checkTeacherConflict(
              manualEditForm.teacher_id,
              manualEditForm.day,
              parseInt(manualEditForm.slot_index),
              data.schedule,
              manualEditForm.class_id
            );

            if (hasConflict && !state.editingSlot) {
              const teacher = data.teachers.find(
                (t) => t.id === manualEditForm.teacher_id
              );
              const conflictMessage = `⚠️ CONFLICT DETECTED!\n\nGuru: ${
                teacher?.name
              }\nSudah mengajar di kelas lain pada:\n${manualEditForm.day.toUpperCase()} - Jam ${
                manualEditForm.slot_index
              }\n\nTetap lanjutkan?`;

              if (!window.confirm(conflictMessage)) {
                setState((prev) => ({ ...prev, processing: false }));
                return;
              }
            }

            const timeSlot = getTimeSlotInfo(
              parseInt(manualEditForm.slot_index),
              manualEditForm.day
            );
            const timeSlotString = timeSlot
              ? `${timeSlot.start_time}-${timeSlot.end_time}`
              : "00:00-00:00";

            const scheduleData = {
              academic_year: academicYear.year,
              semester: "odd",
              class_id: manualEditForm.class_id,
              day: reverseDayMapping[manualEditForm.day],
              time_slot: timeSlotString,
              slot_index: parseInt(manualEditForm.slot_index),
              teacher_id: manualEditForm.teacher_id,
              subject_id: manualEditForm.subject_id,
              assignment_id: manualEditForm.assignment_id || null,
              is_locked: false,
            };

            if (state.editingSlot && state.editingSlot.id) {
              const { error } = await supabase
                .from("schedules")
                .update(scheduleData)
                .eq("id", state.editingSlot.id);

              if (error) throw error;
              showSnackbar("Slot berhasil diupdate!", "success");
            } else {
              const { error } = await supabase.from("schedules").insert(scheduleData);
              if (error) throw error;
              showSnackbar("Slot berhasil ditambahkan!", "success");
            }

            setState((prev) => ({ ...prev, showManualEdit: false, editingSlot: null }));
            setManualEditForm({
              class_id: "",
              day: "",
              slot_index: "",
              teacher_id: "",
              subject_id: "",
              assignment_id: "",
            });
            await loadScheduleData();
          } catch (error) {
            console.error("Error saving manual edit:", error);
            showSnackbar("Gagal menyimpan: " + error.message, "error");
          } finally {
            setState((prev) => ({ ...prev, processing: false }));
          }
        }}
        onDelete={async () => {
          if (!state.editingSlot?.id) return;
          if (!window.confirm("Hapus slot ini dari jadwal?")) return;

          try {
            setState((prev) => ({ ...prev, processing: true }));
            const { error } = await supabase
              .from("schedules")
              .delete()
              .eq("id", state.editingSlot.id);
            if (error) throw error;

            showSnackbar("Slot berhasil dihapus", "success");
            setState((prev) => ({ ...prev, showManualEdit: false, editingSlot: null }));
            setManualEditForm({
              class_id: "",
              day: "",
              slot_index: "",
              teacher_id: "",
              subject_id: "",
              assignment_id: "",
            });
            await loadScheduleData();
          } catch (error) {
            console.error("Error deleting slot:", error);
            showSnackbar("Gagal menghapus slot: " + error.message, "error");
          } finally {
            setState((prev) => ({ ...prev, processing: false }));
          }
        }}
      />

      <ScheduleEditorList
        activeMode={state.activeMode}
        data={data}
        state={state}
        hariList={hariList}
        academicYear={academicYear}
        reverseDayMapping={reverseDayMapping}
        onStateChange={(updates) => setState((prev) => ({ ...prev, ...updates }))}
        onDataChange={(updates) => setData((prev) => ({ ...prev, ...updates }))}
        onShowSnackbar={showSnackbar}
        onLoadSchedule={loadScheduleData}
        isReservedSlot={isReservedSlot}
        getTimeSlotInfo={getTimeSlotInfo}
        onOpenManualEdit={(slot, classId, day, slotIndex) => {
          if (slot && slot.id) {
            setState((prev) => ({
              ...prev,
              editingSlot: slot,
              showManualEdit: true,
            }));
            setManualEditForm({
              class_id: classId,
              day: day,
              slot_index: slotIndex.toString(),
              teacher_id: slot.teacher_id || "",
              subject_id: slot.subject_id || "",
              assignment_id: slot.assignment_id || "",
            });
          } else {
            setState((prev) => ({
              ...prev,
              editingSlot: null,
              showManualEdit: true,
            }));
            setManualEditForm({
              class_id: classId,
              day: day,
              slot_index: slotIndex.toString(),
              teacher_id: "",
              subject_id: "",
              assignment_id: "",
            });
          }
        }}
      />

      {/* Conflicts Display */}
      {data.conflicts.length > 0 && (
        <div className="bg-red-50 border-2 border-red-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-6 h-6 text-red-600 flex-shrink-0 mt-1" />
            <div className="flex-1">
              <h3 className="font-bold text-red-900 mb-2">
                ⚠️ {data.conflicts.length} Conflict(s) Terdeteksi
              </h3>
              <div className="space-y-2">
                {data.conflicts.slice(0, 5).map((conflict, idx) => (
                  <div
                    key={idx}
                    className="bg-white rounded-lg p-3 border border-red-200">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="font-semibold text-gray-900">
                          {data.teachers.find(
                            (t) => t.id === conflict.teacher_id
                          )?.name || "Unknown"}
                        </p>
                        <p className="text-sm text-gray-600 capitalize">
                          {conflict.day} - Jam {conflict.slotIndex}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">
                          Mengajar di {conflict.classes.length} kelas sekaligus:{" "}
                          {conflict.classes
                            .map(
                              (cId) =>
                                data.classes.find((c) => c.id === cId)?.name
                            )
                            .join(", ")}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
                {data.conflicts.length > 5 && (
                  <p className="text-sm text-red-700 italic">
                    ... dan {data.conflicts.length - 5} conflict lainnya
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Snackbar */}
      {state.snackbar.open && (
        <div className="fixed bottom-4 right-4 z-50">
          <div
            className={`px-4 py-3 rounded-lg shadow-lg ${
              state.snackbar.type === "error"
                ? "bg-red-500 text-white"
                : state.snackbar.type === "warning"
                ? "bg-yellow-500 text-white"
                : state.snackbar.type === "info"
                ? "bg-blue-500 text-white"
                : "bg-green-500 text-white"
            }`}>
            <div className="flex items-center gap-2">
              {state.snackbar.type === "error" && (
                <AlertTriangle className="w-4 h-4" />
              )}
              {state.snackbar.type === "success" && (
                <CheckCircle className="w-4 h-4" />
              )}
              {state.snackbar.type === "warning" && (
                <AlertTriangle className="w-4 h-4" />
              )}
              {state.snackbar.type === "info" && <Clock className="w-4 h-4" />}
              <span className="text-sm font-medium">
                {state.snackbar.message}
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScheduleEditor;