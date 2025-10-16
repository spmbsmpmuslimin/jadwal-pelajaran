// src/components/schedule/ScheduleManagement.js
import React, { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
// ✅ Update paths sesuai struktur:
import ScheduleGenerator from "../generators/ScheduleGenerator"; // Dari folder generators/
import ScheduleEditor from "./ScheduleEditor";  
import ScheduleExporter from "./ScheduleExporter";
import ScheduleViewer from "./ScheduleViewer";
import ScheduleValidator from "./ScheduleValidator";
import { FileSearch } from "lucide-react";
import {
  AlertCircle,
  Calendar,
  Loader2,
  RefreshCw,
  Grid,
  Download,
  Eye,
  Edit3,
} from "lucide-react";

const ScheduleManagement = () => {
  const [academicYear, setAcademicYear] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeTab, setActiveTab] = useState("generate");
  const [generatedSchedule, setGeneratedSchedule] = useState(null);
  const [scheduleData, setScheduleData] = useState({
    classes: [],
    teachers: [],
    subjects: [],
    timeSlots: [],
  });

  const transformScheduleToNested = (scheduleArray, timeSlots) => {
    if (!scheduleArray) {
      console.log("⚠️ scheduleArray is undefined - returning empty schedule");
      return {};
    }
    console.log("📄 Transforming schedule...", scheduleArray.length, "items");

    const dayMapping = {
      monday: "senin",
      tuesday: "selasa",
      wednesday: "rabu",
      thursday: "kamis",
      friday: "jumat",
    };

    const nested = {};
    let processedCount = 0;
    let skippedCount = 0;

    let itemsToProcess = [];

    if (Array.isArray(scheduleArray)) {
      itemsToProcess = scheduleArray;
    } else if (typeof scheduleArray === "object" && scheduleArray !== null) {
      console.log("🔧 Converting generator object to array...");
      itemsToProcess = Object.values(scheduleArray)
        .flatMap((classSchedule) =>
          Object.values(classSchedule).flatMap((daySchedule) =>
            Object.values(daySchedule)
          )
        )
        .filter((item) => item.teacher_id);
    } else {
      console.log("❌ Invalid schedule data type:", typeof scheduleArray);
      return {};
    }

    itemsToProcess.forEach((item) => {
      const slotIndex = item.slot_index;
      const dayEnglish = item.day?.toLowerCase();
      const dayIndo = dayMapping[dayEnglish];

      if (!slotIndex && slotIndex !== 0) {
        console.warn("⚠️ Missing slot_index for:", item);
        skippedCount++;
        return;
      }

      if (!dayIndo) {
        console.warn("⚠️ Invalid day:", dayEnglish, "in item:", item);
        skippedCount++;
        return;
      }

      if (!item.class_id) {
        console.warn("⚠️ Missing class_id for:", item);
        skippedCount++;
        return;
      }

      if (!nested[item.class_id]) {
        nested[item.class_id] = {
          senin: {},
          selasa: {},
          rabu: {},
          kamis: {},
          jumat: {},
        };
      }

      nested[item.class_id][dayIndo][slotIndex] = {
        teacher_id: item.teacher_id,
        subject_id: item.subject_id,
        assignment_id: item.assignment_id,
        time_slot: item.time_slot,
        is_locked: item.is_locked || false,
        id: item.id,
      };

      processedCount++;
    });

    console.log(
      "✅ Transform complete:",
      processedCount,
      "processed,",
      skippedCount,
      "skipped"
    );
    console.log("📦 Classes with schedules:", Object.keys(nested).length);

    return nested;
  };

  useEffect(() => {
    loadAcademicYear();
  }, []);

  useEffect(() => {
    if (academicYear) {
      loadScheduleData();
    }
  }, [academicYear]);

  const loadAcademicYear = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data, error: fetchError } = await supabase
        .from("academic_years")
        .select("*")
        .eq("is_active", true)
        .single();

      if (fetchError) {
        if (fetchError.code === "PGRST116") {
          setError(
            "Tidak ada tahun ajaran aktif. Silakan aktivkan tahun ajaran terlebih dahulu."
          );
        } else {
          throw fetchError;
        }
        return;
      }

      setAcademicYear(data);
    } catch (err) {
      console.error("Error loading academic year:", err);
      setError("Gagal memuat data tahun ajaran. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  };

  const loadScheduleData = async () => {
    try {
      if (!academicYear) return;

      const [classesRes, teachersRes, subjectsRes, timeSlotsRes] =
        await Promise.all([
          supabase
            .from("classes")
            .select("*")
            .eq("is_active", true)
            .eq("academic_year", academicYear.year),
          supabase.from("teachers").select("*").eq("is_active", true),
          supabase.from("subjects").select("*"),
          supabase
            .from("time_slots")
            .select("*")
            .eq("is_active", true)
            .eq("academic_year", academicYear.year),
        ]);

      setScheduleData({
        classes: classesRes.data || [],
        teachers: teachersRes.data || [],
        subjects: subjectsRes.data || [],
        timeSlots: timeSlotsRes.data || [],
      });
    } catch (error) {
      console.error("Error loading schedule data:", error);
    }
  };

  // 🔥 UPDATED: Handle both savedData object AND redirectToView flag
  const handleScheduleGenerated = (savedData) => {
    console.log("🔥 Schedule generated callback:", savedData);

    // 🔥 Case 1: redirectToView flag dari modal "View Schedule" button
    if (savedData?.redirectToView) {
      console.log("📍 Redirecting to view tab...");
      setActiveTab("view");
      loadScheduleData(); // Refresh data
      return;
    }

    // 🔥 Case 2: scheduleRows data dari generation complete
    if (savedData?.scheduleRows) {
      console.log("📊 Processing schedule data:", savedData.scheduleRows.length, "rows");
      
      const transformedSchedule = transformScheduleToNested(
        savedData.scheduleRows,
        scheduleData.timeSlots
      );

      console.log("📤 Schedule transformed:", transformedSchedule);
      setGeneratedSchedule(transformedSchedule);
      loadScheduleData(); // Refresh data
      
      // DON'T auto-switch tab here, let modal handle it
      console.log("✓ Schedule data processed, staying on current tab");
    }
  };

  const handleRefresh = () => {
    loadAcademicYear();
    loadScheduleData();
  };

  const tabs = [
    { id: "generate", name: "Generate Jadwal", icon: Grid },
    { id: "edit", name: "Edit Manual", icon: Edit3 },
    { id: "validate", name: "Validate", icon: FileSearch },
    { id: "view", name: "Lihat Jadwal", icon: Eye },
    { id: "export", name: "Export Jadwal", icon: Download },
  ];

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="w-8 h-8 animate-spin text-blue-600 mx-auto mb-3" />
          <p className="text-gray-600">Memuat data tahun ajaran...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-red-900 mb-1">Error</h3>
              <p className="text-red-700 mb-4">{error}</p>
              <button
                onClick={handleRefresh}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors">
                Coba Lagi
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!academicYear) {
    return (
      <div className="min-h-screen bg-gray-50 p-6">
        <div className="max-w-7xl mx-auto">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-yellow-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <h3 className="font-semibold text-yellow-900 mb-1">
                Tidak Ada Tahun Ajaran Aktif
              </h3>
              <p className="text-yellow-700 mb-4">
                Silakan aktivkan tahun ajaran terlebih dahulu untuk dapat
                mengelola jadwal.
              </p>
              <button
                onClick={handleRefresh}
                className="px-4 py-2 bg-yellow-600 text-white rounded-lg hover:bg-yellow-700 transition-colors">
                Refresh
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Calendar className="w-6 h-6 text-blue-600" />
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Manajemen Jadwal
                </h1>
                <p className="text-sm text-gray-600">
                  Tahun Ajaran:{" "}
                  {academicYear.label ||
                    `${academicYear.year_start}/${academicYear.year_end}`}
                </p>
              </div>
            </div>
            <button
              onClick={handleRefresh}
              className="flex items-center gap-2 px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors">
              <RefreshCw size={16} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-6">
          <nav className="flex space-x-8">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                    activeTab === tab.id
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}>
                  <Icon size={18} />
                  {tab.name}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      {/* Tab Content */}
      <div className="max-w-7xl mx-auto p-6">
        {activeTab === "generate" && (
          <ScheduleGenerator
            academicYear={academicYear}
            onScheduleGenerated={handleScheduleGenerated}
          />
        )}

        {activeTab === "edit" && <ScheduleEditor academicYear={academicYear} />}

        {activeTab === "view" && <ScheduleViewer academicYear={academicYear} />}

        {activeTab === "validate" && (
          <ScheduleValidator academicYear={academicYear} />
        )}

        {activeTab === "export" && (
          <>
            {generatedSchedule ? (
              <ScheduleExporter
                schedule={generatedSchedule}
                academicYear={academicYear}
                classes={scheduleData.classes}
                teachers={scheduleData.teachers}
                subjects={scheduleData.subjects}
                timeSlots={scheduleData.timeSlots}
              />
            ) : (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-8 text-center">
                <Download className="w-12 h-12 text-blue-400 mx-auto mb-4" />
                <h3 className="text-lg font-semibold text-blue-800 mb-2">
                  Belum Ada Jadwal untuk Diexport
                </h3>
                <p className="text-blue-700 mb-4">
                  Generate jadwal terlebih dahulu untuk dapat mengexportnya.
                </p>
                <button
                  onClick={() => setActiveTab("generate")}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium">
                  Generate Jadwal
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default ScheduleManagement;