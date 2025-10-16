import React, { useState, useEffect } from "react";
import { supabase } from "../lib/supabase";
import ExcelJS from 'exceljs';
import {
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  Users,
  BookOpen,
  School,
  Filter,
  Layers,
  AlertCircle,
  Download,
  Upload,
  FileText,
  CheckCircle,
  XCircle,
} from "lucide-react";

const TeacherAssignments = () => {
  const [assignments, setAssignments] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [classes, setClasses] = useState([]);
  const [academicYear, setAcademicYear] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showBulkForm, setShowBulkForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [filterTeacher, setFilterTeacher] = useState("");
  const [filterClass, setFilterClass] = useState("");
  const [selectedAssignments, setSelectedAssignments] = useState([]);
  const [showBulkEditModal, setShowBulkEditModal] = useState(false);
  const [bulkEditHours, setBulkEditHours] = useState(2);

  // NEW STATE FOR EXCEL FEATURES
  const [showExcelModal, setShowExcelModal] = useState(false);
  const [excelAction, setExcelAction] = useState(null); // 'export' or 'import'
  const [importData, setImportData] = useState([]);
  const [importPreview, setImportPreview] = useState([]);
  const [importErrors, setImportErrors] = useState([]);
  const [isImporting, setIsImporting] = useState(false);

  const [formData, setFormData] = useState({
    teacher_id: "",
    subject_id: "",
    class_id: "",
    hours_per_week: 2,
    preferred_days: [],
    preferred_time_slots: [],
    academic_year: "",
    semester: "odd",
  });

  const [bulkFormData, setBulkFormData] = useState({
    teacher_id: "",
    subject_id: "",
    class_ids: [],
    hours_per_week: 2,
    preferred_days: [],          // ✅ ADDED
    preferred_time_slots: [],    // ✅ ADDED
    academic_year: "",
    semester: "odd",
  });

  const DAYS_MAP = {
    Senin: "monday",
    Selasa: "tuesday",
    Rabu: "wednesday",
    Kamis: "thursday",
    Jumat: "friday",
    Sabtu: "saturday",
  };

  const REVERSE_DAYS_MAP = {
    monday: "Senin",
    tuesday: "Selasa", 
    wednesday: "Rabu",
    thursday: "Kamis",
    friday: "Jumat",
    saturday: "Sabtu",
  };

  const daysOfWeek = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
  const timeSlots = [1, 2, 3, 4, 5, 6, 7, 8, 9];

  // LOAD DATA FUNCTIONS
  useEffect(() => {
    loadAllData();
  }, []);

  const loadAllData = async () => {
    setLoading(true);
    try {
      await loadAcademicYear();
      await Promise.all([
        loadAssignments(),
        loadTeachers(),
        loadSubjects(),
        loadClasses(),
      ]);
    } catch (error) {
      console.error("Error loading data:", error);
    } finally {
      setLoading(false);
    }
  };

  const loadAcademicYear = async () => {
    const { data, error } = await supabase
      .from("academic_years")
      .select("*")
      .eq("is_active", true)
      .single();

    if (!error && data) {
      setAcademicYear(data);
      setFormData((prev) => ({ ...prev, academic_year: data.year }));
      setBulkFormData((prev) => ({ ...prev, academic_year: data.year }));
    }
  };

  const loadAssignments = async () => {
    const { data, error } = await supabase
      .from("teacher_assignments")
      .select(
        `
        *,
        teachers(id, name, code, max_hours_per_week),
        subjects(name, code),
        classes(name, grade_level)
      `
      )
      .order("created_at", { ascending: false });

    if (!error) {
      console.log("Loaded assignments:", data);
      setAssignments(data || []);
    } else {
      console.error("Error loading assignments:", error);
    }
  };

  const loadTeachers = async () => {
    const { data, error } = await supabase
      .from("teachers")
      .select("*")
      .eq("is_active", true)
      .order("name");

    if (!error) setTeachers(data || []);
  };

  const loadSubjects = async () => {
    const { data, error } = await supabase
      .from("subjects")
      .select("*")
      .order("name");

    if (!error) setSubjects(data || []);
  };

  const loadClasses = async () => {
    const { data, error } = await supabase
      .from("classes")
      .select("*")
      .eq("is_active", true)
      .order("grade_level")
      .order("name");

    if (!error) setClasses(data || []);
  };

  // EXCEL EXPORT FUNCTION
  const exportToExcel = async (exportExisting = true) => {
    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Teacher Assignments');
      
      // Set worksheet properties
      worksheet.properties.defaultRowHeight = 25;
      
      // Add school header
      worksheet.mergeCells('A1:J2');
      const titleCell = worksheet.getCell('A1');
      titleCell.value = 'SMP MUSLIMIN CILILIN\nDATA PENUGASAN GURU';
      titleCell.font = { bold: true, size: 16, color: { argb: 'FFFFFF' } };
      titleCell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: '2E5BFF' }
      };
      titleCell.alignment = { 
        vertical: 'middle', 
        horizontal: 'center',
        wrapText: true 
      };

      // Add headers
      const headers = [
        'teacher_id', 'teacher_name', 'subject_id', 'subject_name', 
        'class_id', 'class_name', 'hours_per_week', 'semester', 
        'preferred_days', 'academic_year'
      ];
      
      const headerTitles = [
        'ID Guru', 'Nama Guru', 'ID Mapel', 'Nama Mapel',
        'ID Kelas', 'Nama Kelas', 'Jam/Minggu', 'Semester',
        'Hari Preferensi', 'Tahun Ajaran'
      ];

      const headerRow = worksheet.addRow(headerTitles);
      
      // Style headers
      headerRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: '4F46E5' }
        };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
        cell.alignment = { vertical: 'middle', horizontal: 'center' };
      });

      // Add data rows
      if (exportExisting && assignments.length > 0) {
        assignments.forEach(assignment => {
          const row = worksheet.addRow([
            assignment.teacher_id,
            assignment.teachers?.name || '',
            assignment.subject_id,
            assignment.subjects?.name || '',
            assignment.class_id,
            assignment.classes?.name || '',
            assignment.hours_per_week,
            assignment.semester === 'odd' ? 'Ganjil' : 'Genap',
            (assignment.preferred_days || []).map(day => REVERSE_DAYS_MAP[day] || day).join(', '),
            assignment.academic_year
          ]);

          row.eachCell((cell) => {
            cell.border = {
              top: { style: 'thin' },
              left: { style: 'thin' },
              bottom: { style: 'thin' },
              right: { style: 'thin' }
            };
          });
        });
      } else {
        // Add example row for template
        const exampleRow = worksheet.addRow([
          'CONTOH: 123',
          'CONTOH: Ahmad S.Pd',
          'CONTOH: 456', 
          'CONTOH: Matematika',
          'CONTOH: 789',
          'CONTOH: 7A',
          2,
          'Ganjil',
          'Senin, Rabu',
          academicYear?.year || '2024/2025'
        ]);

        exampleRow.eachCell((cell) => {
          cell.font = { italic: true, color: { argb: '666666' } };
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          };
        });

        // Add instruction row
        worksheet.addRow(['']);
        const instructionRow = worksheet.addRow(['INSTRUKSI:']);
        instructionRow.font = { bold: true };
        
        worksheet.addRow(['1. Jangan ubah urutan kolom']);
        worksheet.addRow(['2. Hari preferensi pisahkan dengan koma (contoh: Senin, Rabu)']);
        worksheet.addRow(['3. Semester: Ganjil atau Genap']);
        worksheet.addRow(['4. Jam/Minggu harus angka']);
      }

      // Auto fit columns
      worksheet.columns = [
        { width: 15 }, { width: 25 }, { width: 15 }, { width: 25 },
        { width: 15 }, { width: 15 }, { width: 15 }, { width: 15 },
        { width: 20 }, { width: 15 }
      ];

      // Generate and download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { 
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Penugasan_Guru_SMP_Muslimin_Cililin_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

      setShowExcelModal(false);
      alert(`File Excel berhasil diunduh!`);
      
    } catch (error) {
      console.error('Error exporting to Excel:', error);
      alert('Error saat export Excel: ' + error.message);
    }
  };

  // EXCEL IMPORT FUNCTIONS
  const handleFileUpload = (event) => {
    const file = event.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (e) => {
      try {
        const buffer = e.target.result;
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(buffer);
        
        const worksheet = workbook.getWorksheet(1);
        const data = [];
        const errors = [];

        // Start from row 4 (skip header and title)
        worksheet.eachRow((row, rowNumber) => {
          if (rowNumber >= 4) {
            const rowData = {
              teacher_id: row.getCell(1).value,
              teacher_name: row.getCell(2).value,
              subject_id: row.getCell(3).value,
              subject_name: row.getCell(4).value,
              class_id: row.getCell(5).value,
              class_name: row.getCell(6).value,
              hours_per_week: row.getCell(7).value,
              semester: row.getCell(8).value,
              preferred_days: row.getCell(9).value,
              academic_year: row.getCell(10).value,
              rowNumber,
              isValid: true,
              errors: []
            };

            // Validation
            if (!rowData.teacher_id) {
              rowData.errors.push('Teacher ID wajib diisi');
              rowData.isValid = false;
            }
            if (!rowData.subject_id) {
              rowData.errors.push('Subject ID wajib diisi');
              rowData.isValid = false;
            }
            if (!rowData.class_id) {
              rowData.errors.push('Class ID wajib diisi');
              rowData.isValid = false;
            }
            if (!rowData.hours_per_week || isNaN(rowData.hours_per_week)) {
              rowData.errors.push('Jam/Minggu harus angka');
              rowData.isValid = false;
            }
            if (!rowData.academic_year) {
              rowData.errors.push('Tahun ajaran wajib diisi');
              rowData.isValid = false;
            }

            if (rowData.errors.length > 0) {
              errors.push({ rowNumber, errors: rowData.errors });
            }

            data.push(rowData);
          }
        });

        setImportData(data);
        setImportPreview(data);
        setImportErrors(errors);
        
      } catch (error) {
        console.error('Error reading Excel file:', error);
        alert('Error membaca file Excel: ' + error.message);
      }
    };
    
    reader.readAsArrayBuffer(file);
  };

  const processImport = async () => {
    if (importErrors.length > 0) {
      alert('Masih ada error yang harus diperbaiki sebelum import!');
      return;
    }

    setIsImporting(true);
    try {
      const validData = importData.filter(item => item.isValid);
      let successCount = 0;
      let errorCount = 0;

      for (const item of validData) {
        try {
          // Convert semester format
          const semester = item.semester?.toLowerCase().includes('ganjil') ? 'odd' : 'even';
          
          // Convert preferred days
          const preferredDays = (item.preferred_days || '')
            .split(',')
            .map(day => day.trim())
            .filter(day => day)
            .map(day => DAYS_MAP[day] || day);

          const assignmentData = {
            teacher_id: item.teacher_id,
            subject_id: item.subject_id,
            class_id: item.class_id,
            hours_per_week: parseInt(item.hours_per_week),
            semester: semester,
            preferred_days: preferredDays,
            academic_year: item.academic_year,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString()
          };

          // Check for duplicates
          const existing = assignments.find(a => 
            a.teacher_id === assignmentData.teacher_id &&
            a.subject_id === assignmentData.subject_id &&
            a.class_id === assignmentData.class_id &&
            a.academic_year === assignmentData.academic_year &&
            a.semester === assignmentData.semester
          );

          if (existing) {
            // Update existing
            const { error } = await supabase
              .from('teacher_assignments')
              .update(assignmentData)
              .eq('id', existing.id);

            if (!error) successCount++;
            else throw error;
          } else {
            // Insert new
            const { error } = await supabase
              .from('teacher_assignments')
              .insert([assignmentData]);

            if (!error) successCount++;
            else throw error;
          }
        } catch (error) {
          console.error(`Error processing row ${item.rowNumber}:`, error);
          errorCount++;
        }
      }

      alert(`Import selesai!\nBerhasil: ${successCount}\nGagal: ${errorCount}`);
      
      // Refresh data
      await loadAssignments();
      setShowExcelModal(false);
      setImportData([]);
      setImportPreview([]);
      setImportErrors([]);
      
    } catch (error) {
      console.error('Error during import:', error);
      alert('Error saat import: ' + error.message);
    } finally {
      setIsImporting(false);
    }
  };

  // HELPER FUNCTIONS
  const filteredAssignments = assignments.filter((assignment) => {
    const matchTeacher =
      !filterTeacher || assignment.teachers?.code === filterTeacher;
    const matchClass = !filterClass || assignment.class_id === filterClass;
    return matchTeacher && matchClass;
  });

  const getTeacherAssignments = (teacherId) => {
    return assignments.filter((a) => a.teacher_id === teacherId);
  };

  const getTeacherTotalHours = (teacherId) => {
    const teacherAssignments = getTeacherAssignments(teacherId);
    const total = teacherAssignments.reduce(
      (sum, a) => sum + (a.hours_per_week || 0),
      0
    );
    return total;
  };

  const formatDayDisplay = (dayEng) => {
    return REVERSE_DAYS_MAP[dayEng] || dayEng;
  };

  // SINGLE ASSIGNMENT FUNCTIONS
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (
      !formData.teacher_id ||
      !formData.subject_id ||
      !formData.class_id ||
      formData.hours_per_week <= 0
    ) {
      alert("Harap isi semua field yang wajib!");
      return;
    }

    const isDuplicate = assignments.some(
      (assignment) =>
        assignment.teacher_id === formData.teacher_id &&
        assignment.subject_id === formData.subject_id &&
        assignment.class_id === formData.class_id &&
        assignment.academic_year === formData.academic_year &&
        assignment.semester === formData.semester &&
        assignment.id !== editingId
    );

    if (isDuplicate) {
      alert("Assignment ini sudah ada!");
      return;
    }

    const teacher = teachers.find((t) => t.id === formData.teacher_id);
    const currentHours = getTeacherTotalHours(formData.teacher_id);
    const editingHours = editingId
      ? assignments.find((a) => a.id === editingId)?.hours_per_week || 0
      : 0;
    const newTotalHours = currentHours - editingHours + formData.hours_per_week;

    if (
      teacher?.max_hours_per_week &&
      newTotalHours > teacher.max_hours_per_week
    ) {
      alert(
        `Total jam mengajar melebihi batas (${teacher.max_hours_per_week} jam/minggu)!`
      );
      return;
    }

    try {
      const dataToSave = {
        teacher_id: formData.teacher_id,
        subject_id: formData.subject_id,
        class_id: formData.class_id,
        hours_per_week: formData.hours_per_week,
        preferred_days: formData.preferred_days.map(
          (day) => DAYS_MAP[day] || day
        ),
        preferred_time_slots: formData.preferred_time_slots,
        academic_year: formData.academic_year,
        semester: formData.semester,
      };

      if (editingId) {
        const { error } = await supabase
          .from("teacher_assignments")
          .update({
            ...dataToSave,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingId);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from("teacher_assignments")
          .insert([dataToSave]);

        if (error) throw error;
      }

      alert("Assignment berhasil disimpan!");
      resetForm();
      loadAssignments();
    } catch (error) {
      console.error("Error saving assignment:", error);
      alert("Error: " + error.message);
    }
  };

  const handleEdit = (assignment) => {
    setFormData({
      teacher_id: assignment.teacher_id,
      subject_id: assignment.subject_id,
      class_id: assignment.class_id,
      hours_per_week: assignment.hours_per_week,
      preferred_days: (assignment.preferred_days || []).map(
        (day) => REVERSE_DAYS_MAP[day] || day
      ),
      preferred_time_slots: assignment.preferred_time_slots || [],
      academic_year: assignment.academic_year,
      semester: assignment.semester,
    });
    setEditingId(assignment.id);
    setShowForm(true);
  };

  const resetForm = () => {
    setFormData({
      teacher_id: "",
      subject_id: "",
      class_id: "",
      hours_per_week: 2,
      preferred_days: [],
      preferred_time_slots: [],
      academic_year: academicYear?.year || "",
      semester: "odd",
    });
    setEditingId(null);
    setShowForm(false);
  };

  const toggleDay = (day) => {
    setFormData((prev) => ({
      ...prev,
      preferred_days: prev.preferred_days.includes(day)
        ? prev.preferred_days.filter((d) => d !== day)
        : [...prev.preferred_days, day],
    }));
  };

  const toggleTimeSlot = (slot) => {
    setFormData((prev) => ({
      ...prev,
      preferred_time_slots: prev.preferred_time_slots.includes(slot)
        ? prev.preferred_time_slots.filter((s) => s !== slot)
        : [...prev.preferred_time_slots, slot],
    }));
  };

  // ✅ NEW: Bulk form day toggle
  const toggleBulkDay = (day) => {
    setBulkFormData((prev) => ({
      ...prev,
      preferred_days: prev.preferred_days.includes(day)
        ? prev.preferred_days.filter((d) => d !== day)
        : [...prev.preferred_days, day],
    }));
  };

  // ✅ NEW: Bulk form time slot toggle
  const toggleBulkTimeSlot = (slot) => {
    setBulkFormData((prev) => ({
      ...prev,
      preferred_time_slots: prev.preferred_time_slots.includes(slot)
        ? prev.preferred_time_slots.filter((s) => s !== slot)
        : [...prev.preferred_time_slots, slot],
    }));
  };

  // BULK ASSIGNMENT FUNCTIONS
  const handleBulkClassToggle = (classId) => {
    setBulkFormData((prev) => ({
      ...prev,
      class_ids: prev.class_ids.includes(classId)
        ? prev.class_ids.filter((id) => id !== classId)
        : [...prev.class_ids, classId],
    }));
  };

  const handleBulkGradeSelect = (grade) => {
    const gradeStr = String(grade);
    const gradeClasses = classes.filter(
      (c) => String(c.grade_level) === gradeStr
    );

    if (gradeClasses.length === 0) {
      alert(`Tidak ada kelas ${grade} yang ditemukan!`);
      return;
    }

    const gradeClassIds = gradeClasses.map((c) => c.id);
    const allSelected =
      gradeClassIds.length > 0 &&
      gradeClassIds.every((id) => bulkFormData.class_ids.includes(id));

    if (allSelected) {
      setBulkFormData((prev) => ({
        ...prev,
        class_ids: prev.class_ids.filter((id) => !gradeClassIds.includes(id)),
      }));
    } else {
      setBulkFormData((prev) => ({
        ...prev,
        class_ids: [...new Set([...prev.class_ids, ...gradeClassIds])],
      }));
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();

    if (
      !bulkFormData.teacher_id ||
      !bulkFormData.subject_id ||
      bulkFormData.class_ids.length === 0
    ) {
      alert("Harap pilih guru, mata pelajaran, dan minimal satu kelas!");
      return;
    }

    const duplicates = [];
    bulkFormData.class_ids.forEach((classId) => {
      const exists = assignments.some(
        (a) =>
          a.teacher_id === bulkFormData.teacher_id &&
          a.subject_id === bulkFormData.subject_id &&
          a.class_id === classId &&
          a.academic_year ===
            (bulkFormData.academic_year || academicYear?.year) &&
          a.semester === bulkFormData.semester
      );

      if (exists) {
        const className = classes.find((c) => c.id === classId)?.name;
        duplicates.push(className);
      }
    });

    if (duplicates.length > 0) {
      alert(
        `Assignment sudah ada untuk kelas: ${duplicates.join(
          ", "
        )}\n\nSilakan edit assignment yang sudah ada atau hapus dulu assignment lama.`
      );
      return;
    }

    const teacher = teachers.find((t) => t.id === bulkFormData.teacher_id);
    const currentHours = getTeacherTotalHours(bulkFormData.teacher_id);
    const newTotalHours =
      currentHours +
      bulkFormData.hours_per_week * bulkFormData.class_ids.length;

    if (
      teacher?.max_hours_per_week &&
      newTotalHours > teacher.max_hours_per_week
    ) {
      alert(
        `Total jam mengajar melebihi batas!\n\nSaat ini: ${currentHours} jam\nAkan ditambah: ${
          bulkFormData.hours_per_week * bulkFormData.class_ids.length
        } jam\nTotal: ${newTotalHours} jam\nMaksimal: ${
          teacher.max_hours_per_week
        } jam\n\nSilakan kurangi jumlah kelas atau jam per kelas.`
      );
      return;
    }

    try {
      const assignmentsToInsert = bulkFormData.class_ids.map((classId) => ({
        teacher_id: bulkFormData.teacher_id,
        subject_id: bulkFormData.subject_id,
        class_id: classId,
        hours_per_week: bulkFormData.hours_per_week,
        preferred_days: bulkFormData.preferred_days.map(
          (day) => DAYS_MAP[day] || day
        ), // ✅ INCLUDE constraints
        preferred_time_slots: bulkFormData.preferred_time_slots, // ✅ INCLUDE constraints
        academic_year: bulkFormData.academic_year || academicYear?.year,
        semester: bulkFormData.semester,
      }));

      const { error } = await supabase
        .from("teacher_assignments")
        .insert(assignmentsToInsert);

      if (error) throw error;

      alert(
        `✅ Berhasil membuat ${assignmentsToInsert.length} assignments!\n\nGuru: ${teacher.name}\nTotal jam sekarang: ${newTotalHours} jam`
      );
      resetBulkForm();
      loadAssignments();
    } catch (error) {
      console.error("Error bulk saving:", error);
      alert("Error: " + error.message);
    }
  };

  const resetBulkForm = () => {
    setBulkFormData({
      teacher_id: "",
      subject_id: "",
      class_ids: [],
      hours_per_week: 2,
      preferred_days: [],        // ✅ RESET
      preferred_time_slots: [],  // ✅ RESET
      academic_year: academicYear?.year || "",
      semester: "odd",
    });
    setShowBulkForm(false);
  };

  // DELETE FUNCTIONS
  const handleDeleteClick = (id) => {
    setDeleteConfirm(id);
  };

  const handleDeleteConfirm = async () => {
    if (!deleteConfirm) return;

    try {
      const { error } = await supabase
        .from("teacher_assignments")
        .delete()
        .eq("id", deleteConfirm);

      if (error) throw error;

      alert("Assignment berhasil dihapus!");
      setDeleteConfirm(null);
      loadAssignments();
    } catch (error) {
      console.error("Error deleting:", error);
      alert("Error: " + error.message);
    }
  };

  const handleDeleteCancel = () => {
    setDeleteConfirm(null);
  };

  // BULK EDIT & DELETE FUNCTIONS
  const toggleSelectAssignment = (id) => {
    setSelectedAssignments((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedAssignments.length === filteredAssignments.length) {
      setSelectedAssignments([]);
    } else {
      setSelectedAssignments(filteredAssignments.map((a) => a.id));
    }
  };

  const handleBulkEditOpen = () => {
    if (selectedAssignments.length === 0) {
      alert("Pilih minimal 1 assignment untuk diedit!");
      return;
    }

    const firstAssignment = assignments.find(
      (a) => a.id === selectedAssignments[0]
    );
    if (firstAssignment) {
      setBulkEditHours(firstAssignment.hours_per_week);
    }

    setShowBulkEditModal(true);
  };

  const handleBulkEditSubmit = async () => {
    if (bulkEditHours <= 0) {
      alert("Jam harus lebih dari 0!");
      return;
    }

    try {
      for (const id of selectedAssignments) {
        const { error } = await supabase
          .from("teacher_assignments")
          .update({
            hours_per_week: bulkEditHours,
            updated_at: new Date().toISOString(),
          })
          .eq("id", id);

        if (error) throw error;
      }

      alert(`Berhasil update ${selectedAssignments.length} assignments!`);
      setShowBulkEditModal(false);
      setSelectedAssignments([]);
      await loadAssignments();
    } catch (error) {
      console.error("Error bulk edit:", error);
      alert("Error: " + error.message);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedAssignments.length === 0) {
      alert("Pilih minimal 1 assignment untuk dihapus!");
      return;
    }

    if (
      !window.confirm(
        `Yakin ingin menghapus ${selectedAssignments.length} assignments?`
      )
    ) {
      return;
    }

    try {
      const deletes = selectedAssignments.map((id) =>
        supabase.from("teacher_assignments").delete().eq("id", id)
      );

      await Promise.all(deletes);

      alert(`Berhasil hapus ${selectedAssignments.length} assignments!`);
      setSelectedAssignments([]);
      loadAssignments();
    } catch (error) {
      console.error("Error bulk delete:", error);
      alert("Error: " + error.message);
    }
  };

  // Add this new function to handle Excel modal
  const openExcelModal = (action) => {
    setExcelAction(action);
    setShowExcelModal(true);
    setImportData([]);
    setImportPreview([]);
    setImportErrors([]);
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-6">
      <div className="max-w-7xl mx-auto space-y-6">
        
        {/* EXCEL MODAL */}
        {showExcelModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
            <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden">
              <div className="flex justify-between items-center p-6 border-b border-gray-200">
                <h3 className="text-xl font-semibold text-gray-900">
                  {excelAction === 'export' ? 'Export ke Excel' : 'Import dari Excel'}
                </h3>
                <button
                  onClick={() => setShowExcelModal(false)}
                  className="text-gray-500 hover:text-gray-700">
                  <X size={24} />
                </button>
              </div>

              <div className="p-6 overflow-y-auto max-h-[calc(90vh-120px)]">
                {excelAction === 'export' ? (
                  <div className="space-y-6">
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                      <h4 className="font-semibold text-blue-900 mb-2">Format File Excel:</h4>
                      <ul className="text-sm text-blue-800 space-y-1 list-disc list-inside">
                        <li>Kolom: teacher_id, teacher_name, subject_id, subject_name, class_id, class_name, hours_per_week, semester, preferred_days, academic_year</li>
                        <li>Hari preferensi dipisahkan koma (contoh: Senin, Rabu)</li>
                        <li>Semester: Ganjil atau Genap</li>
                        <li>Jam/Minggu harus angka</li>
                      </ul>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <button
                        onClick={() => exportToExcel(false)}
                        className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-300 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition-colors">
                        <FileText size={48} className="text-gray-400 mb-3" />
                        <span className="font-semibold text-gray-700">Download Template</span>
                        <span className="text-sm text-gray-500 mt-1">File Excel kosong dengan format</span>
                      </button>

                      <button
                        onClick={() => exportToExcel(true)}
                        className="flex flex-col items-center justify-center p-6 border-2 border-dashed border-gray-300 rounded-lg hover:border-green-500 hover:bg-green-50 transition-colors">
                        <Download size={48} className="text-gray-400 mb-3" />
                        <span className="font-semibold text-gray-700">Export Data Existing</span>
                        <span className="text-sm text-gray-500 mt-1">Semua data penugasan saat ini</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                      <h4 className="font-semibold text-yellow-900 mb-2">Penting:</h4>
                      <ul className="text-sm text-yellow-800 space-y-1 list-disc list-inside">
                        <li>File harus sesuai format yang ditentukan</li>
                        <li>Data akan divalidasi sebelum diimport</li>
                        <li>Data duplikat akan diupdate</li>
                        <li>Backup data sebelum import</li>
                      </ul>
                    </div>

                    <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center">
                      <Upload size={48} className="mx-auto text-gray-400 mb-3" />
                      <input
                        type="file"
                        accept=".xlsx,.xls"
                        onChange={handleFileUpload}
                        className="hidden"
                        id="excel-upload"
                      />
                      <label
                        htmlFor="excel-upload"
                        className="cursor-pointer bg-blue-600 text-white px-6 py-3 rounded-lg hover:bg-blue-700 transition-colors inline-block">
                        Pilih File Excel
                      </label>
                      <p className="text-sm text-gray-500 mt-2">
                        Format: .xlsx atau .xls
                      </p>
                    </div>

                    {importPreview.length > 0 && (
                      <div className="space-y-4">
                        <h4 className="font-semibold text-gray-900">Preview Data ({importPreview.length} baris)</h4>
                        
                        {importErrors.length > 0 && (
                          <div className="bg-red-50 border border-red-200 rounded-lg p-4">
                            <h5 className="font-semibold text-red-900 mb-2 flex items-center gap-2">
                              <XCircle size={20} />
                              Error Validasi ({importErrors.length} baris)
                            </h5>
                            <div className="text-sm text-red-800 space-y-1 max-h-32 overflow-y-auto">
                              {importErrors.map((error, index) => (
                                <div key={index}>
                                  <strong>Baris {error.rowNumber}:</strong> {error.errors.join(', ')}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        <div className="border border-gray-200 rounded-lg overflow-hidden">
                          <div className="overflow-x-auto">
                            <table className="min-w-full divide-y divide-gray-200">
                              <thead className="bg-gray-50">
                                <tr>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Guru</th>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Mapel</th>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Kelas</th>
                                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase">Jam</th>
                                </tr>
                              </thead>
                              <tbody className="bg-white divide-y divide-gray-200">
                                {importPreview.slice(0, 10).map((item, index) => (
                                  <tr key={index} className={!item.isValid ? 'bg-red-50' : ''}>
                                    <td className="px-4 py-2">
                                      {item.isValid ? (
                                        <CheckCircle size={16} className="text-green-500" />
                                      ) : (
                                        <XCircle size={16} className="text-red-500" />
                                      )}
                                    </td>
                                    <td className="px-4 py-2 text-sm">{item.teacher_name}</td>
                                    <td className="px-4 py-2 text-sm">{item.subject_name}</td>
                                    <td className="px-4 py-2 text-sm">{item.class_name}</td>
                                    <td className="px-4 py-2 text-sm">{item.hours_per_week} jam</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>

                        {importPreview.length > 10 && (
                          <p className="text-sm text-gray-500 text-center">
                            Menampilkan 10 dari {importPreview.length} baris
                          </p>
                        )}

                        <div className="flex gap-3 justify-end pt-4">
                          <button
                            onClick={() => setShowExcelModal(false)}
                            className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">
                            Batal
                          </button>
                          <button
                            onClick={processImport}
                            disabled={importErrors.length > 0 || isImporting}
                            className={`px-4 py-2 rounded-lg transition-colors ${
                              importErrors.length > 0 || isImporting
                                ? 'bg-gray-400 cursor-not-allowed'
                                : 'bg-green-600 hover:bg-green-700 text-white'
                            }`}>
                            {isImporting ? 'Memproses...' : `Import ${importData.filter(d => d.isValid).length} Data`}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Bulk Edit Modal */}
        {showBulkEditModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Edit {selectedAssignments.length} Assignments
              </h3>
              <p className="text-gray-600 mb-4">
                Ubah jam mengajar untuk semua assignment yang dipilih
              </p>

              <div className="mb-4">
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Jam Per Minggu Baru
                </label>
                <select
                  value={bulkEditHours}
                  onChange={(e) => setBulkEditHours(parseInt(e.target.value))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500">
                  <option value={2}>2 jam</option>
                  <option value={3}>3 jam</option>
                  <option value={4}>4 jam</option>
                  <option value={5}>5 jam</option>
                  <option value={6}>6 jam</option>
                </select>
              </div>

              <div className="flex gap-3 justify-end">
                <button
                  onClick={() => setShowBulkEditModal(false)}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">
                  Batal
                </button>
                <button
                  onClick={handleBulkEditSubmit}
                  className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700">
                  Update Semua
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation Modal */}
        {deleteConfirm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
            <div className="bg-white p-6 rounded-lg shadow-xl max-w-md w-full mx-4">
              <h3 className="text-lg font-semibold text-gray-900 mb-2">
                Konfirmasi Hapus
              </h3>
              <p className="text-gray-600 mb-4">
                Yakin ingin menghapus assignment ini?
              </p>
              <div className="flex gap-3 justify-end">
                <button
                  onClick={handleDeleteCancel}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">
                  Batal
                </button>
                <button
                  onClick={handleDeleteConfirm}
                  className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700">
                  Hapus
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Header */}
        <div className="bg-white rounded-xl shadow-lg p-6">
          <div className="flex justify-between items-center">
            <div>
              <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
                <Users className="text-indigo-600" />
                Penugasan Jam Mengajar
              </h1>
              <p className="text-gray-600 mt-2">
                Atur penugasan guru untuk tahun ajaran {academicYear?.year}
              </p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-white p-6 rounded-xl shadow-lg">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-blue-100 rounded-lg">
                <Users className="text-blue-600" size={24} />
              </div>
              <div>
                <p className="text-sm text-gray-600">Total Assignments</p>
                <p className="text-2xl font-bold">{assignments.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-lg">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-green-100 rounded-lg">
                <BookOpen className="text-green-600" size={24} />
              </div>
              <div>
                <p className="text-sm text-gray-600">Guru Aktif</p>
                <p className="text-2xl font-bold">{teachers.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-lg">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-purple-100 rounded-lg">
                <School className="text-purple-600" size={24} />
              </div>
              <div>
                <p className="text-sm text-gray-600">Kelas Aktif</p>
                <p className="text-2xl font-bold">{classes.length}</p>
              </div>
            </div>
          </div>
          <div className="bg-white p-6 rounded-xl shadow-lg">
            <div className="flex items-center gap-3">
              <div className="p-3 bg-orange-100 rounded-lg">
                <BookOpen className="text-orange-600" size={24} />
              </div>
              <div>
                <p className="text-sm text-gray-600">Mata Pelajaran</p>
                <p className="text-2xl font-bold">{subjects.length}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white p-4 rounded-xl shadow-lg">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div className="flex flex-col sm:flex-row gap-4 flex-1">
              <div className="flex items-center gap-2">
                <Filter size={20} className="text-gray-500 flex-shrink-0" />
                <span className="text-sm text-gray-700 font-medium whitespace-nowrap">
                  Filter:
                </span>
              </div>

              <div className="flex flex-col sm:flex-row gap-3 flex-1">
                <select
                  value={filterTeacher}
                  onChange={(e) => setFilterTeacher(e.target.value)}
                  className="flex-1 min-w-[150px] border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 text-sm">
                  <option value="">Semua Guru</option>
                  {teachers.map((teacher) => (
                    <option key={teacher.id} value={teacher.code}>
                      {teacher.name} ({teacher.code})
                    </option>
                  ))}
                </select>

                <select
                  value={filterClass}
                  onChange={(e) => setFilterClass(e.target.value)}
                  className="flex-1 min-w-[150px] border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500 text-sm">
                  <option value="">Semua Kelas</option>
                  {classes.map((classItem) => (
                    <option key={classItem.id} value={classItem.id}>
                      {classItem.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              {/* EXCEL BUTTONS */}
              <button
                onClick={() => openExcelModal('export')}
                className="flex items-center justify-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition-colors text-sm font-medium whitespace-nowrap">
                <Download size={16} />
                Export Excel
              </button>

              <button
                onClick={() => openExcelModal('import')}
                className="flex items-center justify-center gap-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium whitespace-nowrap">
                <Upload size={16} />
                Import Excel
              </button>

              <button
                onClick={() => setShowForm(true)}
                className="flex items-center justify-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium whitespace-nowrap">
                <Plus size={16} />
                Tambah Assignment
              </button>

              <button
                onClick={() => setShowBulkForm(true)}
                className="flex items-center justify-center gap-2 bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 transition-colors text-sm font-medium whitespace-nowrap">
                <Layers size={16} />
                Bulk Assignment
              </button>
            </div>
          </div>

          {selectedAssignments.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 mt-4 pt-4 border-t border-gray-200">
              <span className="px-3 py-2 bg-blue-100 text-blue-800 rounded-lg text-sm font-medium whitespace-nowrap">
                {selectedAssignments.length} dipilih
              </span>
              <div className="flex gap-2">
                <button
                  onClick={handleBulkEditOpen}
                  className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 text-sm">
                  <Edit2 size={16} />
                  Edit Jam
                </button>
                <button
                  onClick={handleBulkDelete}
                  className="flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 text-sm">
                  <Trash2 size={16} />
                  Hapus
                </button>
              </div>
            </div>
          )}
        </div>

        {/* BULK ASSIGNMENT FORM */}
        {showBulkForm && (
          <div className="bg-white p-6 rounded-xl shadow-lg">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">Bulk Assignment</h3>
              <button
                onClick={resetBulkForm}
                className="text-gray-500 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleBulkSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Guru *
                  </label>
                  <select
                    value={bulkFormData.teacher_id}
                    onChange={(e) =>
                      setBulkFormData({
                        ...bulkFormData,
                        teacher_id: e.target.value,
                      })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500"
                    required>
                    <option value="">Pilih Guru</option>
                    {teachers.map((teacher) => {
                      const totalHours = getTeacherTotalHours(teacher.id);
                      return (
                        <option key={teacher.id} value={teacher.id}>
                          {teacher.code} - {teacher.name} ({totalHours}/
                          {teacher.max_hours_per_week || 24} jam)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Mata Pelajaran *
                  </label>
                  <select
                    value={bulkFormData.subject_id}
                    onChange={(e) =>
                      setBulkFormData({
                        ...bulkFormData,
                        subject_id: e.target.value,
                      })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500"
                    required>
                    <option value="">Pilih Mapel</option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name} ({subject.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Jam Per Kelas *
                  </label>
                  <select
                    value={bulkFormData.hours_per_week}
                    onChange={(e) =>
                      setBulkFormData({
                        ...bulkFormData,
                        hours_per_week: parseInt(e.target.value),
                      })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500"
                    required>
                    <option value={1}>1 jam</option>
                    <option value={2}>2 jam</option>
                    <option value={3}>3 jam</option>
                    <option value={4}>4 jam</option>
                    <option value={5}>5 jam</option>
                    <option value={6}>6 jam</option>
                  </select>
                </div>
              </div>

              {/* ✅ NEW: Preferred Days for Bulk */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Hari Preferensi (Opsional)
                  <span className="ml-2 text-xs text-gray-500">- Akan diterapkan ke semua kelas</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {daysOfWeek.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleBulkDay(day)}
                      className={`px-3 py-2 rounded-lg border transition-colors ${
                        bulkFormData.preferred_days.includes(day)
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}>
                      {day}
                    </button>
                  ))}
                </div>
                {bulkFormData.preferred_days.length > 0 && (
                  <div className="mt-2 p-2 bg-blue-50 rounded-lg flex items-start gap-2">
                    <AlertCircle size={16} className="text-blue-600 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-blue-700">
                      Generator akan prioritaskan hari: {bulkFormData.preferred_days.join(', ')}
                    </p>
                  </div>
                )}
              </div>

              {/* ✅ NEW: Preferred Time Slots for Bulk */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Slot Waktu Preferensi (Opsional)
                  <span className="ml-2 text-xs text-gray-500">- Akan diterapkan ke semua kelas</span>
                </label>
                <div className="flex flex-wrap gap-2">
                  {timeSlots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => toggleBulkTimeSlot(slot)}
                      className={`px-3 py-2 rounded-lg border transition-colors ${
                        bulkFormData.preferred_time_slots.includes(slot)
                          ? "bg-green-600 text-white border-green-600"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}>
                      Slot {slot}
                    </button>
                  ))}
                </div>
                {bulkFormData.preferred_time_slots.length > 0 && (
                  <div className="mt-2 p-2 bg-green-50 rounded-lg flex items-start gap-2">
                    <AlertCircle size={16} className="text-green-600 mt-0.5 flex-shrink-0" />
                    <p className="text-xs text-green-700">
                      Generator akan prioritaskan slot: {bulkFormData.preferred_time_slots.join(', ')}
                    </p>
                  </div>
                )}
              </div>

              {/* QUICK GRADE SELECTION */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Pilih Kelas Secara Massal
                </label>
                <div className="flex gap-2 mb-3">
                  {[7, 8, 9].map((grade) => {
                    const gradeStr = String(grade);
                    const gradeClasses = classes.filter(
                      (c) => String(c.grade_level) === gradeStr
                    );
                    const gradeClassIds = gradeClasses.map((c) => c.id);
                    const allSelected =
                      gradeClassIds.length > 0 &&
                      gradeClassIds.every((id) =>
                        bulkFormData.class_ids.includes(id)
                      );

                    return (
                      <button
                        key={grade}
                        type="button"
                        onClick={() => handleBulkGradeSelect(grade)}
                        className={`px-3 py-2 rounded-lg text-sm transition-colors ${
                          allSelected
                            ? "bg-blue-600 text-white hover:bg-blue-700"
                            : "bg-blue-100 text-blue-800 hover:bg-blue-200"
                        }`}>
                        {allSelected ? "✓ " : ""}Kelas {grade} (
                        {gradeClasses.length})
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() =>
                      setBulkFormData((prev) => ({ ...prev, class_ids: [] }))
                    }
                    className="px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 text-sm">
                    Hapus Semua
                  </button>
                </div>

                {/* CLASS CHECKBOXES */}
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-2 max-h-60 overflow-y-auto border border-gray-200 rounded-lg p-4">
                  {classes.map((classItem) => (
                    <label
                      key={classItem.id}
                      className="flex items-center space-x-2">
                      <input
                        type="checkbox"
                        checked={bulkFormData.class_ids.includes(classItem.id)}
                        onChange={() => handleBulkClassToggle(classItem.id)}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                      <span className="text-sm">{classItem.name}</span>
                    </label>
                  ))}
                </div>

                {/* SELECTED COUNT */}
                {bulkFormData.class_ids.length > 0 && (
                  <div className="mt-2 text-sm text-gray-600">
                    Terpilih: <strong>{bulkFormData.class_ids.length}</strong>{" "}
                    kelas | Total jam:{" "}
                    <strong>
                      {bulkFormData.hours_per_week *
                        bulkFormData.class_ids.length}
                    </strong>{" "}
                    jam/minggu
                  </div>
                )}
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex items-center gap-2 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700">
                  <Layers size={20} />
                  Buat {bulkFormData.class_ids.length} Assignments
                </button>
                <button
                  type="button"
                  onClick={resetBulkForm}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">
                  Batal
                </button>
              </div>
            </form>
          </div>
        )}

        {/* SINGLE ASSIGNMENT FORM */}
        {showForm && (
          <div className="bg-white p-6 rounded-xl shadow-lg">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-semibold">
                {editingId ? "Edit Assignment" : "Tambah Assignment Baru"}
              </h3>
              <button
                onClick={resetForm}
                className="text-gray-500 hover:text-gray-700">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Guru *
                  </label>
                  <select
                    value={formData.teacher_id}
                    onChange={(e) =>
                      setFormData({ ...formData, teacher_id: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500"
                    required>
                    <option value="">Pilih Guru</option>
                    {teachers.map((teacher) => {
                      const totalHours = getTeacherTotalHours(teacher.id);
                      return (
                        <option key={teacher.id} value={teacher.id}>
                          {teacher.code} - {teacher.name} ({totalHours}/
                          {teacher.max_hours_per_week || 24} jam)
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Mata Pelajaran *
                  </label>
                  <select
                    value={formData.subject_id}
                    onChange={(e) =>
                      setFormData({ ...formData, subject_id: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500"
                    required>
                    <option value="">Pilih Mapel</option>
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name} ({subject.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Kelas *
                  </label>
                  <select
                    value={formData.class_id}
                    onChange={(e) =>
                      setFormData({ ...formData, class_id: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500"
                    required>
                    <option value="">Pilih Kelas</option>
                    {classes.map((classItem) => (
                      <option key={classItem.id} value={classItem.id}>
                        {classItem.name} (Kelas {classItem.grade_level})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Jam Per Minggu *
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="40"
                    value={formData.hours_per_week}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        hours_per_week: parseInt(e.target.value) || 0,
                      })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Semester *
                  </label>
                  <select
                    value={formData.semester}
                    onChange={(e) =>
                      setFormData({ ...formData, semester: e.target.value })
                    }
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-indigo-500">
                    <option value="odd">Semester Ganjil</option>
                    <option value="even">Semester Genap</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Hari Preferensi (Opsional)
                </label>
                <div className="flex flex-wrap gap-2">
                  {daysOfWeek.map((day) => (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleDay(day)}
                      className={`px-3 py-2 rounded-lg border transition-colors ${
                        formData.preferred_days.includes(day)
                          ? "bg-indigo-600 text-white border-indigo-600"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}>
                      {day}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Slot Waktu Preferensi (Opsional)
                </label>
                <div className="flex flex-wrap gap-2">
                  {timeSlots.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      onClick={() => toggleTimeSlot(slot)}
                      className={`px-3 py-2 rounded-lg border transition-colors ${
                        formData.preferred_time_slots.includes(slot)
                          ? "bg-green-600 text-white border-green-600"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}>
                      Slot {slot}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-3 pt-4">
                <button
                  type="submit"
                  className="flex items-center gap-2 bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700">
                  <Save size={20} />
                  {editingId ? "Update" : "Simpan"}
                </button>
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50">
                  Batal
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Table */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left">
                    <input
                      type="checkbox"
                      checked={
                        selectedAssignments.length ===
                          filteredAssignments.length &&
                        filteredAssignments.length > 0
                      }
                      onChange={toggleSelectAll}
                      className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                    />
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Guru
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Mata Pelajaran
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Kelas
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Jam/Minggu
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Semester
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Hari Preferensi
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    Aksi
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filteredAssignments.map((assignment) => (
                  <tr
                    key={assignment.id}
                    className={`hover:bg-gray-50 ${
                      selectedAssignments.includes(assignment.id)
                        ? "bg-blue-50"
                        : ""
                    }`}>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <input
                        type="checkbox"
                        checked={selectedAssignments.includes(assignment.id)}
                        onChange={() => toggleSelectAssignment(assignment.id)}
                        className="rounded border-gray-300 text-indigo-600 focus:ring-indigo-500"
                      />
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {assignment.teachers?.name}
                      </div>
                      <div className="text-sm text-gray-500">
                        {assignment.teachers?.code}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {assignment.subjects?.name}
                      </div>
                      <div className="text-sm text-gray-500">
                        {assignment.subjects?.code}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">
                        {assignment.classes?.name}
                      </div>
                      <div className="text-sm text-gray-500">
                        Kelas {assignment.classes?.grade_level}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {assignment.hours_per_week} jam
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          assignment.semester === "odd"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-purple-100 text-purple-800"
                        }`}>
                        {assignment.semester === "odd" ? "Ganjil" : "Genap"}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="flex flex-wrap gap-1">
                        {(assignment.preferred_days || []).map((day) => (
                          <span
                            key={day}
                            className="inline-flex px-2 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                            {formatDayDisplay(day).substring(0, 3)}
                          </span>
                        ))}
                        {(!assignment.preferred_days ||
                          assignment.preferred_days.length === 0) && (
                          <span className="text-xs text-gray-500">-</span>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                      <div className="flex gap-2">
                        <button
                          onClick={() => handleEdit(assignment)}
                          className="text-indigo-600 hover:text-indigo-900">
                          <Edit2 size={16} />
                        </button>
                        <button
                          onClick={() => handleDeleteClick(assignment.id)}
                          className="text-red-600 hover:text-red-900">
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {filteredAssignments.length === 0 && (
            <div className="text-center py-12">
              <Users className="mx-auto h-12 w-12 text-gray-400" />
              <h3 className="mt-2 text-sm font-medium text-gray-900">
                Tidak ada assignments
              </h3>
              <p className="mt-1 text-sm text-gray-500">
                {assignments.length === 0
                  ? "Mulai dengan membuat assignment baru."
                  : "Tidak ada assignments yang sesuai dengan filter."}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default TeacherAssignments;