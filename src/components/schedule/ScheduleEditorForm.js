// ScheduleEditorForm.js - Form Component untuk Add/Edit Schedule
import React, { useMemo } from "react";
import { X, Save, Trash2 } from "lucide-react";

const ScheduleEditorForm = ({
  show,
  editingSlot,
  form,
  data,
  processing,
  hariList,
  onClose,
  onChange,
  onSave,
  onDelete,
}) => {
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

  if (!show) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-gray-900">
            {editingSlot ? "Edit Slot" : "Tambah Slot Baru"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors">
            <X className="w-5 h-5 text-gray-600" />
          </button>
        </div>

        {/* Form Fields */}
        <div className="p-6 space-y-4">
          {/* Kelas */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Kelas
            </label>
            <select
              value={form.class_id}
              onChange={(e) => onChange("class_id", e.target.value)}
              disabled={!!editingSlot}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed">
              <option value="">Pilih Kelas</option>
              {data.classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Hari */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Hari
            </label>
            <select
              value={form.day}
              onChange={(e) => onChange("day", e.target.value)}
              disabled={!!editingSlot}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed capitalize">
              <option value="">Pilih Hari</option>
              {hariList.map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
            </select>
          </div>

          {/* Jam */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Jam
            </label>
            <select
              value={form.slot_index}
              onChange={(e) => onChange("slot_index", e.target.value)}
              disabled={!!editingSlot}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 disabled:bg-gray-100 disabled:cursor-not-allowed">
              <option value="">Pilih Jam</option>
              {uniqueTimeSlots.map((ts) => (
                <option key={ts.slot_index} value={ts.slot_index}>
                  Jam {ts.slot_index} ({ts.start_time}-{ts.end_time})
                </option>
              ))}
            </select>
          </div>

          {/* Guru */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Guru
            </label>
            <select
              value={form.teacher_id}
              onChange={(e) => onChange("teacher_id", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500">
              <option value="">Pilih Guru</option>
              {data.teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          {/* Mata Pelajaran */}
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Mata Pelajaran
            </label>
            <select
              value={form.subject_id}
              onChange={(e) => onChange("subject_id", e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500">
              <option value="">Pilih Mata Pelajaran</option>
              {data.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>

          {/* Assignment Match Indicator */}
          {form.assignment_id && (
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <p className="text-sm text-green-800 font-medium">
                ✓ Assignment cocok ditemukan
              </p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="sticky bottom-0 bg-white border-t border-gray-200 px-6 py-4 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-medium">
            Batal
          </button>
          {editingSlot && (
            <button
              onClick={onDelete}
              disabled={processing}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 flex items-center gap-2 font-medium">
              <Trash2 className="w-4 h-4" />
              Hapus
            </button>
          )}
          <button
            onClick={onSave}
            disabled={processing}
            className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2 font-medium">
            <Save className="w-4 h-4" />
            {editingSlot ? "Update" : "Simpan"}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ScheduleEditorForm;