// src/components/generators/ScheduleDatabase.js
// 🔥 DATABASE OPERATIONS - Load, Save, Version Management

import { supabase } from "../../lib/supabase";

// ==================== DATA LOADING ====================

export const loadAllData = async (academicYear) => {
  if (!academicYear) return null;

  try {
    console.log("📊 Loading data for academic year:", academicYear.year);

    const [
      { data: assignmentsData },
      { data: timeSlotsData },
      { data: classesData },
      { data: teachersData },
      { data: subjectsData },
      { data: constraintsData },
    ] = await Promise.all([
      supabase
        .from("teacher_assignments")
        .select(
          `
          *,
          teachers(*),
          subjects(*),
          classes(*)
        `
        )
        .eq("academic_year", academicYear.year),
      supabase
        .from("time_slots")
        .select("*")
        .eq("is_active", true)
        .eq("academic_year", academicYear.year)
        .order("day")
        .order("slot_index"),
      supabase
        .from("classes")
        .select("*")
        .eq("is_active", true)
        .eq("academic_year", academicYear.year),
      supabase.from("teachers").select("*").eq("is_active", true),
      supabase.from("subjects").select("*"),
      supabase
        .from("constraints")
        .select("*")
        .eq("academic_year", academicYear.year),
    ]);

    console.log("✅ Data loaded:", {
      assignments: assignmentsData?.length,
      timeSlots: timeSlotsData?.length,
      classes: classesData?.length,
      teachers: teachersData?.length,
      subjects: subjectsData?.length,
      constraints: constraintsData?.length,
    });

    return {
      assignments: assignmentsData || [],
      timeSlots: timeSlotsData || [],
      classes: classesData || [],
      teachers: teachersData || [],
      subjects: subjectsData || [],
      constraints: constraintsData || [],
    };
  } catch (error) {
    console.error("❌ Error loading data:", error);
    throw error;
  }
};

export const loadVersions = async (academicYear) => {
  if (!academicYear) return [];

  try {
    const { data, error } = await supabase
      .from("schedule_versions")
      .select("*")
      .eq("academic_year", academicYear.year)
      .order("created_at", { ascending: false });

    if (error) throw error;
    console.log(`📦 Loaded ${data?.length || 0} versions`);
    return data || [];
  } catch (error) {
    console.error("Error loading versions:", error);
    return [];
  }
};

// ==================== VERSION MANAGEMENT ====================

export const deleteVersion = async (versionId) => {
  try {
    const { error } = await supabase
      .from("schedule_versions")
      .delete()
      .eq("id", versionId);

    if (error) throw error;
    return { success: true };
  } catch (error) {
    console.error("❌ Delete error:", error);
    throw error;
  }
};

export const rollbackToVersion = async (versionId, academicYear) => {
  try {
    const { data: version, error: versionError } = await supabase
      .from("schedule_versions")
      .select("*")
      .eq("id", versionId)
      .single();

    if (versionError) throw versionError;

    console.log(`🔄 Restoring to version ${version.version}...`);

    const { error: deleteError } = await supabase
      .from("schedules")
      .delete()
      .eq("academic_year", version.academic_year)
      .eq("semester", version.semester);

    if (deleteError) throw deleteError;

    const scheduleRows = [];
    const snapshot = version.snapshot_data;

    Object.entries(snapshot).forEach(([classId, classSchedule]) => {
      Object.entries(classSchedule).forEach(([day, daySlots]) => {
        Object.entries(daySlots).forEach(([slotIndex, slot]) => {
          if (slot.teacher_id && slot.subject_id) {
            scheduleRows.push({
              academic_year: version.academic_year,
              semester: version.semester,
              class_id: classId,
              day: day,
              time_slot: slot.start_time + "-" + slot.end_time,
              slot_index: parseInt(slotIndex),
              teacher_id: slot.teacher_id,
              subject_id: slot.subject_id,
              assignment_id: slot.assignment_id,
              is_locked: false,
              version: version.version,
            });
          }
        });
      });
    });

    const { error: insertError } = await supabase
      .from("schedules")
      .insert(scheduleRows);

    if (insertError) throw insertError;

    return { success: true, version: version.version };
  } catch (error) {
    console.error("❌ Rollback error:", error);
    throw error;
  }
};

// ==================== SAVE SCHEDULE ====================

export const saveScheduleToDatabase = async (schedule, scoreObj, executionTime, academicYear, config) => {
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const userId = user?.id || null;

    console.log("💾 Saving schedule to database...");

    const { error: deleteError } = await supabase
      .from("schedules")
      .delete()
      .eq("academic_year", academicYear.year)
      .eq("semester", "odd");

    if (deleteError) throw deleteError;

    const scheduleRows = [];
    const seenKeys = new Set();

    Object.entries(schedule).forEach(([classId, classSchedule]) => {
      Object.entries(classSchedule).forEach(([day, daySlots]) => {
        Object.entries(daySlots).forEach(([slotIndex, slot]) => {
          if (slot.teacher_id && slot.subject_id) {
            const uniqueTimeSlot = `${slot.start_time}-${slot.end_time}-slot${slotIndex}`;
            const uniqueKey = `${academicYear.year}_${classId}_${day}_${slot.start_time}_${slot.end_time}_${slotIndex}`;

            if (seenKeys.has(uniqueKey)) {
              console.warn(`⚠️ Duplicate detected, skipping: ${uniqueKey}`);
              return;
            }
            seenKeys.add(uniqueKey);

            scheduleRows.push({
              academic_year: academicYear.year,
              semester: "odd",
              class_id: classId,
              day: day,
              time_slot: uniqueTimeSlot,
              slot_index: parseInt(slotIndex),
              teacher_id: slot.teacher_id,
              subject_id: slot.subject_id,
              assignment_id: slot.assignment_id,
              is_locked: false,
              version: 1,
            });
          }
        });
      });
    });

    console.log(
      `📝 Inserting ${scheduleRows.length} schedule rows (${seenKeys.size} unique)...`
    );

    // 🔥 INSERT dengan batching untuk avoid timeout
    const batchSize = 100;
    for (let i = 0; i < scheduleRows.length; i += batchSize) {
      const batch = scheduleRows.slice(i, i + batchSize);
      const { error: batchError } = await supabase
        .from("schedules")
        .insert(batch);

      if (batchError) {
        console.error(`❌ Batch ${i}-${i + batch.length} error:`, batchError);
        throw batchError;
      }
      console.log(`✓ Inserted batch ${i}-${i + batch.length}`);
    }

    console.log(`✅ All ${scheduleRows.length} schedules inserted`);

    // Save version snapshot
    const { data: existingVersions } = await supabase
      .from("schedule_versions")
      .select("version")
      .eq("academic_year", academicYear.year)
      .eq("semester", "odd")
      .order("version", { ascending: false })
      .limit(1);

    const nextVersion =
      existingVersions && existingVersions.length > 0
        ? existingVersions[0].version + 1
        : 1;

    const { error: versionError } = await supabase
      .from("schedule_versions")
      .insert({
        academic_year: academicYear.year,
        semester: "odd",
        version: nextVersion,
        snapshot_data: schedule,
        notes: `v${nextVersion} | Fulfillment: ${scoreObj.fulfillment.toFixed(
          1
        )}% | Conflicts: ${
          scoreObj.conflicts
        } | Score: ${scoreObj.total.toFixed(0)}`,
        created_by: userId,
      });

    if (versionError) throw versionError;

    // Save generation log
    const logData = {
      academic_year: academicYear.year,
      status: "success",
      algorithm_used: "hybrid_genetic_algorithm",
      total_slots_filled: scheduleRows.length,
      total_slots_required: scheduleRows.length,
      success_rate: parseFloat(scoreObj.fulfillment.toFixed(2)),
      conflicts: { count: scoreObj.conflicts, details: [] },
      unassigned_hours: { count: 0, details: [] },
      warnings: [],
      constraints_violated: [],
      soft_constraints_score: scoreObj.preference + scoreObj.distribution,
      optimization_score: parseFloat(scoreObj.total.toFixed(2)),
      generation_parameters: config,
      execution_time_ms: Math.round(executionTime),
      generated_by: userId,
    };

    const { error: logError } = await supabase
      .from("generation_logs")
      .insert(logData);

    if (logError) {
      console.warn("⚠️ Failed to save generation log:", logError);
    }

    console.log("✅ Schedule saved successfully!");

    return {
      schedule: schedule,
      scheduleRows: scheduleRows,
      version: nextVersion,
      totalSlots: scheduleRows.length,
    };
  } catch (error) {
    console.error("❌ Error saving schedule:", error);
    throw error;
  }
};