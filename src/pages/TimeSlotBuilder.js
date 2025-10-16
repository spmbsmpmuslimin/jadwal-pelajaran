// TimeSlotBuilder.js
import React, { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  Clock,
  Plus,
  Trash2,
  Save,
  AlertCircle,
  Check,
  Settings,
  Edit,
  ArrowLeft,
  Play,
  RefreshCw
} from "lucide-react";
import { supabase } from "../lib/supabase";

const DAYS = [
  { id: "monday", label: "Senin" },
  { id: "tuesday", label: "Selasa" },
  { id: "wednesday", label: "Rabu" },
  { id: "thursday", label: "Kamis" },
  { id: "friday", label: "Jumat" },
  { id: "saturday", label: "Sabtu" },
];

const TimeSlotBuilder = () => {
  const navigate = useNavigate();
  const [academicYear, setAcademicYear] = useState(null);
  const [activeDays, setActiveDays] = useState([
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
  ]);
  const [dayConfigs, setDayConfigs] = useState({});
  const [startTime, setStartTime] = useState("07:00");
  const [generatedSlots, setGeneratedSlots] = useState([]);
  const [previewSlots, setPreviewSlots] = useState([]);
  const [isSaving, setIsSaving] = useState(false);
  const [saveStatus, setSaveStatus] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingDay, setEditingDay] = useState(null);

  // Initialize default config
  const initializeDayConfig = (dayId) => {
    return {
      totalSlots: 9,
      slotDurations: Array(9).fill(40),
      breaks: [
        { afterSlot: 4, duration: 30, label: "Istirahat 1" },
        { afterSlot: 7, duration: 50, label: "Istirahat 2" },
      ],
    };
  };

  useEffect(() => {
    loadAcademicYear();
  }, []);

  useEffect(() => {
    // Initialize config for active days
    const initialConfigs = {};
    activeDays.forEach((dayId) => {
      if (!dayConfigs[dayId]) {
        initialConfigs[dayId] = initializeDayConfig(dayId);
      }
    });
    if (Object.keys(initialConfigs).length > 0) {
      setDayConfigs((prev) => ({ ...prev, ...initialConfigs }));
    }
  }, [activeDays]);

  // ✅ REAL-TIME PREVIEW: Update preview ketika config berubah
  useEffect(() => {
    if (Object.keys(dayConfigs).length > 0 && academicYear) {
      generatePreview();
    }
  }, [dayConfigs, startTime, activeDays, academicYear]);

  const loadAcademicYear = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from("academic_years")
        .select("*")
        .eq("is_active", true)
        .single();

      if (error) throw error;

      if (data) {
        setAcademicYear(data);
        await loadExistingSlots(data.year);
      }
    } catch (error) {
      console.error("Error loading academic year:", error);
      setSaveStatus({ type: "error", message: "Failed to load academic year" });
    } finally {
      setLoading(false);
    }
  };

  const loadExistingSlots = async (year) => {
    try {
      const { data, error } = await supabase
        .from("time_slots")
        .select("*")
        .eq("academic_year", year)
        .order("day")
        .order("slot_index");

      if (error) throw error;

      if (data && data.length > 0) {
        setGeneratedSlots(data);
        setPreviewSlots(data);
      }
    } catch (error) {
      console.error("Error loading time slots:", error);
    }
  };

  const toggleDay = (dayId) => {
    if (activeDays.includes(dayId)) {
      setActiveDays(activeDays.filter((d) => d !== dayId));
    } else {
      setActiveDays([...activeDays, dayId]);
    }
  };

  const updateDayConfig = (dayId, field, value) => {
    setDayConfigs((prev) => ({
      ...prev,
      [dayId]: {
        ...prev[dayId],
        [field]: value,
      },
    }));
  };

  const updateSlotDuration = (dayId, slotIndex, duration) => {
    setDayConfigs((prev) => {
      const newDurations = [...prev[dayId].slotDurations];
      newDurations[slotIndex] = parseInt(duration) || 0;
      return {
        ...prev,
        [dayId]: {
          ...prev[dayId],
          slotDurations: newDurations,
        },
      };
    });
  };

  const addBreak = (dayId) => {
    setDayConfigs((prev) => ({
      ...prev,
      [dayId]: {
        ...prev[dayId],
        breaks: [
          ...prev[dayId].breaks,
          {
            afterSlot: 1,
            duration: 30,
            label: `Istirahat ${prev[dayId].breaks.length + 1}`,
          },
        ],
      },
    }));
  };

  const removeBreak = (dayId, breakIndex) => {
    setDayConfigs((prev) => ({
      ...prev,
      [dayId]: {
        ...prev[dayId],
        breaks: prev[dayId].breaks.filter((_, i) => i !== breakIndex),
      },
    }));
  };

  const updateBreak = (dayId, breakIndex, field, value) => {
    setDayConfigs((prev) => {
      const updatedBreaks = [...prev[dayId].breaks];
      updatedBreaks[breakIndex] = {
        ...updatedBreaks[breakIndex],
        [field]:
          field === "afterSlot" || field === "duration"
            ? parseInt(value) || 0
            : value,
      };
      return {
        ...prev,
        [dayId]: {
          ...prev[dayId],
          breaks: updatedBreaks,
        },
      };
    });
  };

  const timeToMinutes = (time) => {
    const [hours, minutes] = time.split(":").map(Number);
    return hours * 60 + minutes;
  };

  // ✅ FIX: Format waktu dengan seconds untuk database
  const minutesToTimeWithSeconds = (minutes) => {
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:00`;
  };

  // ✅ FIX: Format waktu untuk display (tanpa seconds)
  const formatTimeForDisplay = (timeStr) => {
    if (timeStr.includes(':') && timeStr.split(':').length === 3) {
      return timeStr.split(':').slice(0, 2).join(':');
    }
    return timeStr;
  };

  // ✅ REAL-TIME PREVIEW: Generate preview tanpa simpan ke state utama
  const generatePreview = useCallback(() => {
    const slots = [];
    let displayOrder = 1;

    activeDays.forEach((dayId) => {
      const config = dayConfigs[dayId];
      if (!config) return;

      let currentTime = timeToMinutes(startTime);

      for (let i = 1; i <= config.totalSlots; i++) {
        const duration = config.slotDurations[i - 1] || 40;
        
        const startTimeStr = minutesToTimeWithSeconds(currentTime);
        const endTimeStr = minutesToTimeWithSeconds(currentTime + duration);

        // Regular slot
        slots.push({
          academic_year: academicYear?.year,
          day: dayId,
          slot_index: i,
          start_time: startTimeStr,
          end_time: endTimeStr,
          is_break: false,
          break_duration_minutes: null,
          display_order: displayOrder++,
          is_active: true,
        });

        currentTime += duration;

        // Check for breaks
        const breakAfterThisSlot = config.breaks.find((b) => b.afterSlot === i);
        if (breakAfterThisSlot) {
          const breakStartTime = minutesToTimeWithSeconds(currentTime);
          const breakEndTime = minutesToTimeWithSeconds(
            currentTime + breakAfterThisSlot.duration
          );

          slots.push({
            academic_year: academicYear?.year,
            day: dayId,
            slot_index: i + 0.5,
            start_time: breakStartTime,
            end_time: breakEndTime,
            is_break: true,
            break_duration_minutes: breakAfterThisSlot.duration,
            display_order: displayOrder++,
            is_active: true,
          });

          currentTime += breakAfterThisSlot.duration;
        }
      }
    });

    setPreviewSlots(slots);
  }, [dayConfigs, startTime, activeDays, academicYear]);

  // ✅ FUNCTION BARU: Apply config standar sesuai request
  const applyStandardConfig = () => {
    // SENIN: JP1=60m, JP2-9=40m, breaks after JP4(30m), JP7(45m)
    updateDayConfig("monday", "totalSlots", 9);
    updateDayConfig("monday", "slotDurations", [60, 40, 40, 40, 35, 35, 35, 35, 35]);
    setDayConfigs(prev => ({
      ...prev,
      monday: {
        ...prev.monday,
        breaks: [
          { afterSlot: 4, duration: 30, label: "Istirahat Pagi" },
          { afterSlot: 7, duration: 45, label: "Istirahat Siang" },
        ]
      }
    }));

    // SELASA, RABU, KAMIS: semua 40m, breaks after JP4(30m), JP7(50m)
    ["tuesday", "wednesday", "thursday"].forEach(day => {
      updateDayConfig(day, "totalSlots", 9);
      updateDayConfig(day, "slotDurations", [40, 40, 40, 40, 40, 40, 40, 35, 35]);
      setDayConfigs(prev => ({
        ...prev,
        [day]: {
          ...prev[day],
          breaks: [
            { afterSlot: 4, duration: 30, label: "Istirahat Pagi" },
            { afterSlot: 7, duration: 50, label: "Istirahat Siang" },
          ]
        }
      }));
    });

    // JUMAT: semua 30m, breaks after JP4(30m)
    updateDayConfig("friday", "totalSlots", 6);
    updateDayConfig("friday", "slotDurations", [30, 30, 30, 30, 30, 30]);
    setDayConfigs(prev => ({
      ...prev,
      friday: {
        ...prev.friday,
        breaks: [
          { afterSlot: 4, duration: 30, label: "Istirahat" },
        ]
      }
    }));

    setSaveStatus({ type: "success", message: "Standard config applied! Preview updated automatically." });
  };

  // ✅ Generate untuk simpan ke database (tetap manual)
  const generateTimeSlots = () => {
    generatePreview();
    setGeneratedSlots(previewSlots);
    setSaveStatus({ type: "success", message: "Time slots ready to save! Click 'Save to Database'" });
  };

  const saveToDatabase = async () => {
    if (!academicYear) {
      setSaveStatus({
        type: "error",
        message: "No active academic year found!",
      });
      return;
    }

    setIsSaving(true);
    setSaveStatus(null);

    try {
      // Delete existing slots
      const { error: deleteError } = await supabase
        .from("time_slots")
        .delete()
        .eq("academic_year", academicYear.year);

      if (deleteError) throw deleteError;

      // Insert new slots
      const { error: insertError } = await supabase
        .from("time_slots")
        .insert(generatedSlots);

      if (insertError) throw insertError;

      setSaveStatus({
        type: "success",
        message: "Time slots saved successfully!",
      });
      setTimeout(() => setSaveStatus(null), 5000);
    } catch (error) {
      console.error("Save error:", error);
      setSaveStatus({ type: "error", message: `Error: ${error.message}` });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600 mx-auto"></div>
          <p className="mt-4 text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 p-6">
      <div className="max-w-7xl mx-auto">
        
        {/* HEADER */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                <Calendar className="text-indigo-600" />
                Time Slots Builder
              </h1>
              <p className="text-gray-600 mt-2">
                Setup Jam Pelajaran Untuk Tahun Ajaran {academicYear?.year}
              </p>
            </div>
          </div>
        </div>

        {saveStatus && (
          <div
            className={`flex items-center gap-2 px-4 py-2 rounded-lg mb-6 ${
              saveStatus.type === "success"
                ? "bg-green-100 text-green-700 border border-green-200"
                : "bg-red-100 text-red-700 border border-red-200"
            }`}>
            {saveStatus.type === "success" ? (
              <Check size={20} />
            ) : (
              <AlertCircle size={20} />
            )}
            <span>{saveStatus.message}</span>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-6">
            {/* WAKTU MULAI - DIPINDAHIN KE ATAS */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-800">
                  ⏰ Waktu Mulai
                </h2>
                <div className="flex gap-2">
                  <button
                    onClick={applyStandardConfig}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors">
                    <Play size={16} />
                    Apply Standard Config
                  </button>
                  <button
                    onClick={generatePreview}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors">
                    <RefreshCw size={16} />
                    Refresh Preview
                  </button>
                </div>
              </div>
              <p className="text-gray-600 mb-4">
                Set jam mulai untuk semua hari aktif
              </p>
              <div className="max-w-xs">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Jam Mulai Semua Hari
                </label>
                <input
                  type="time"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
              <p className="text-sm text-gray-500 mt-2">
                💡 Preview akan update otomatis ketika mengubah config
              </p>
            </div>

            {/* Active Days */}
            <div className="bg-white rounded-lg shadow-lg p-6">
              <h2 className="text-xl font-bold text-gray-800 mb-4">
                1. Pilih Hari Aktif
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {DAYS.map((day) => (
                  <button
                    key={day.id}
                    onClick={() => toggleDay(day.id)}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      activeDays.includes(day.id)
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-gray-200 bg-gray-50 text-gray-500"
                    }`}>
                    <div className="font-semibold">{day.label}</div>
                    {activeDays.includes(day.id) && dayConfigs[day.id] && (
                      <div className="text-sm mt-1">
                        {dayConfigs[day.id].totalSlots} JP
                      </div>
                    )}
                  </button>
                ))}
              </div>
            </div>

            {/* Day Configurations */}
            {activeDays.map((dayId) => {
              const day = DAYS.find((d) => d.id === dayId);
              const config = dayConfigs[dayId];
              if (!config) return null;

              return (
                <div key={dayId} className="bg-white rounded-lg shadow-lg p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="text-xl font-bold text-gray-800">
                      Konfigurasi {day.label}
                    </h2>
                    <button
                      onClick={() =>
                        setEditingDay(editingDay === dayId ? null : dayId)
                      }
                      className="flex items-center gap-2 px-3 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                      <Edit size={16} />
                      {editingDay === dayId ? "Sembunyikan" : "Edit"}
                    </button>
                  </div>

                  {editingDay === dayId && (
                    <div className="space-y-4">
                      {/* Total Slots */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Total JP
                        </label>
                        <input
                          type="number"
                          min="1"
                          max="15"
                          value={config.totalSlots}
                          onChange={(e) =>
                            updateDayConfig(
                              dayId,
                              "totalSlots",
                              parseInt(e.target.value) || 1
                            )
                          }
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                        />
                      </div>

                      {/* Slot Durations */}
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-2">
                          Durasi per JP (menit)
                        </label>
                        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
                          {config.slotDurations
                            .slice(0, config.totalSlots)
                            .map((duration, index) => (
                              <div
                                key={index}
                                className="flex items-center gap-2">
                                <span className="text-sm text-gray-600 w-8">
                                  JP {index + 1}:
                                </span>
                                <input
                                  type="number"
                                  min="5"
                                  max="120"
                                  value={duration}
                                  onChange={(e) =>
                                    updateSlotDuration(
                                      dayId,
                                      index,
                                      e.target.value
                                    )
                                  }
                                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                />
                              </div>
                            ))}
                        </div>
                      </div>

                      {/* Breaks */}
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <label className="block text-sm font-medium text-gray-700">
                            Istirahat
                          </label>
                          <button
                            onClick={() => addBreak(dayId)}
                            className="flex items-center gap-1 px-3 py-1 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm">
                            <Plus size={14} />
                            Tambah
                          </button>
                        </div>
                        <div className="space-y-2">
                          {config.breaks.map((brk, index) => (
                            <div
                              key={index}
                              className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg">
                              <input
                                type="text"
                                value={brk.label}
                                onChange={(e) =>
                                  updateBreak(
                                    dayId,
                                    index,
                                    "label",
                                    e.target.value
                                  )
                                }
                                placeholder="Label"
                                className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                              />
                              <div className="flex items-center gap-1">
                                <span className="text-sm text-gray-600">
                                  Setelah JP
                                </span>
                                <input
                                  type="number"
                                  min="1"
                                  max={config.totalSlots}
                                  value={brk.afterSlot}
                                  onChange={(e) =>
                                    updateBreak(
                                      dayId,
                                      index,
                                      "afterSlot",
                                      e.target.value
                                    )
                                  }
                                  className="w-16 px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                />
                              </div>
                              <div className="flex items-center gap-1">
                                <input
                                  type="number"
                                  min="5"
                                  max="120"
                                  value={brk.duration}
                                  onChange={(e) =>
                                    updateBreak(
                                      dayId,
                                      index,
                                      "duration",
                                      e.target.value
                                    )
                                  }
                                  className="w-16 px-2 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                />
                                <span className="text-sm text-gray-600">
                                  mnt
                                </span>
                              </div>
                              <button
                                onClick={() => removeBreak(dayId, index)}
                                className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors">
                                <Trash2 size={16} />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}

            {/* Action Buttons */}
            <div className="flex gap-3">
              <button
                onClick={generateTimeSlots}
                className="flex-1 flex items-center justify-center gap-2 px-6 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg hover:from-indigo-700 hover:to-purple-700 transition-all shadow-lg hover:shadow-xl font-semibold text-lg">
                <Calendar size={24} />
                Generate & Save Ready
              </button>
              {generatedSlots.length > 0 && (
                <button
                  onClick={saveToDatabase}
                  disabled={isSaving}
                  className="flex items-center justify-center gap-2 px-6 py-4 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors shadow-lg hover:shadow-xl font-semibold disabled:opacity-50 disabled:cursor-not-allowed">
                  <Save size={24} />
                  {isSaving ? "Saving..." : "Save to Database"}
                </button>
              )}
            </div>
          </div>

          {/* Preview */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-lg p-6 sticky top-6">
              <div className="flex items-center justify-between mb-4">
                <h2 className="text-xl font-bold text-gray-800">Preview</h2>
                <div className="flex items-center gap-2 text-sm text-gray-500">
                  <RefreshCw size={14} />
                  <span>Real-time</span>
                </div>
              </div>

              {previewSlots.length === 0 ? (
                <div className="text-center py-12 text-gray-400">
                  <Calendar size={64} className="mx-auto mb-4 opacity-50" />
                  <p className="text-sm">
                    Mulai konfigurasi untuk melihat preview
                  </p>
                </div>
              ) : (
                <div className="space-y-4 max-h-[calc(100vh-200px)] overflow-y-auto">
                  {activeDays.map((dayId) => {
                    const dayLabel = DAYS.find((d) => d.id === dayId)?.label;
                    const allDaySlots = previewSlots
                      .filter((s) => s.day === dayId)
                      .sort((a, b) => a.slot_index - b.slot_index);

                    return (
                      <div
                        key={dayId}
                        className="border-l-4 border-indigo-600 pl-3">
                        <h3 className="font-bold text-gray-800 mb-2">
                          {dayLabel}
                        </h3>
                        <div className="space-y-1">
                          {allDaySlots.map((slot, idx) => (
                            <div
                              key={idx}
                              className={`text-sm py-1 px-2 rounded ${
                                slot.is_break
                                  ? "bg-yellow-50 text-yellow-700 font-medium border-l-4 border-yellow-400 pl-2"
                                  : "bg-gray-50 text-gray-700"
                              }`}>
                              {slot.is_break ? (
                                <div className="flex items-center gap-2">
                                  <Clock size={14} />
                                  <span>
                                    {formatTimeForDisplay(slot.start_time)} - {formatTimeForDisplay(slot.end_time)} Istirahat
                                  </span>
                                </div>
                              ) : (
                                <div>
                                  {dayId === "monday" && slot.slot_index === 1 ? (
                                    <>JP {slot.slot_index}: {formatTimeForDisplay(slot.start_time)} - {formatTimeForDisplay(slot.end_time)} <span className="text-blue-600 font-medium">Upacara</span></>
                                  ) : (
                                    <>JP {slot.slot_index}: {formatTimeForDisplay(slot.start_time)} - {formatTimeForDisplay(slot.end_time)}</>
                                  )}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}

                  <div className="pt-4 border-t border-gray-200">
                    <div className="text-sm text-gray-600 space-y-1">
                      <div className="flex justify-between">
                        <span>Total Hari:</span>
                        <span className="font-semibold">
                          {activeDays.length} hari
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Total JP:</span>
                        <span className="font-semibold">
                          {previewSlots.filter((s) => !s.is_break).length} JP
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span>Total Istirahat:</span>
                        <span className="font-semibold">
                          {previewSlots.filter((s) => s.is_break).length} break(s)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TimeSlotBuilder;