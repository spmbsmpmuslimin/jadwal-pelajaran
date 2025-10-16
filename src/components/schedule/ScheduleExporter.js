// src/components/ScheduleExporter.js
import React, { useState } from 'react';
import ExcelJS from 'exceljs';
import { Download, FileSpreadsheet, Users, GraduationCap, ChevronDown } from 'lucide-react';

const ScheduleExporter = ({ schedule, academicYear, classes, teachers, subjects, timeSlots }) => {
  const [selectedGrade, setSelectedGrade] = useState('');
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedTeacher, setSelectedTeacher] = useState('');
  const [loading, setLoading] = useState(false);

  // Day mapping
  const dayMapping = {
    'monday': 'senin',
    'tuesday': 'selasa',
    'wednesday': 'rabu',
    'thursday': 'kamis',
    'friday': 'jumat'
  };

  // Helper functions
  const getClassName = (classId) => {
    const classData = classes.find(c => c.id === classId);
    return classData ? classData.name : 'Unknown';
  };

  const getTeacher = (teacherId) => {
    return teachers.find(t => t.id === teacherId);
  };

  const getTeacherCode = (teacherId) => {
    const teacher = teachers.find(t => t.id === teacherId);
    return teacher ? teacher.code : '-';
  };

  const getTeacherName = (teacherId) => {
    const teacher = teachers.find(t => t.id === teacherId);
    return teacher ? teacher.name : '-';
  };

  const getSubjectName = (subjectId) => {
    const subject = subjects.find(s => s.id === subjectId);
    return subject ? subject.name : '-';
  };

  const getTimeSlotsForDay = (dayEnglish) => {
    return timeSlots
      .filter(slot => slot.day === dayEnglish && slot.is_active)
      .sort((a, b) => a.slot_index - b.slot_index);
  };

  const formatTime = (timeStr) => {
    if (!timeStr) return '';
    return timeStr.substring(0, 5);
  };

  // Academic year helper functions
  const getAcademicYearDisplay = (academicYear) => {
    const yearText = academicYear?.year || `${new Date().getFullYear()}/${new Date().getFullYear() + 1}`;
    return `TAHUN AJARAN ${yearText} SEMESTER GANJIL`;
  };

  const getAcademicYearFilename = (academicYear) => {
    const yearText = academicYear?.year || `${new Date().getFullYear()}-${new Date().getFullYear() + 1}`;
    return yearText.replace('/', '-');
  };

  // Style helpers
  const applyTitleStyle = (cell, isBold = true) => {
    cell.font = {
      bold: isBold,
      size: isBold ? 14 : 11,
      color: { argb: 'FF000000' }
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
  };

  const applyHeaderStyle = (cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4472C4' }
    };
    cell.font = {
      bold: true,
      color: { argb: 'FFFFFFFF' },
      size: 10
    };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
  };

  const applyCellStyle = (cell, isEven = false, isBreak = false) => {
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
    
    if (isBreak) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFFFEB3B' }
      };
      cell.font = { bold: true, italic: true };
    } else if (isEven) {
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FFF2F2F2' }
      };
    }
  };

  const applyDayHeaderStyle = (cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFE0E0E0' }
    };
    cell.font = { bold: true, size: 10 };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin' },
      left: { style: 'thin' },
      bottom: { style: 'thin' },
      right: { style: 'thin' }
    };
  };

  // 1. EXPORT PER JENJANG
  const exportByGrade = async (grade) => {
    setLoading(true);
    
    try {
      const workbook = new ExcelJS.Workbook();
      
      // ========== SHEET 1: JADWAL ==========
      const jadwalSheet = workbook.addWorksheet(`Kelas ${grade}`);
      
      jadwalSheet.pageSetup = {
        paperSize: 9,
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0
      };

      const gradeClasses = classes.filter(c => c.name.startsWith(grade.toString())).sort((a, b) => a.name.localeCompare(b.name));
      
      const lastCol = String.fromCharCode(65 + gradeClasses.length + 2);
      
      // Title
      jadwalSheet.mergeCells(`A1:${lastCol}1`);
      const titleCell = jadwalSheet.getCell('A1');
      titleCell.value = 'SMP MUSLIMIN CILILIN';
      applyTitleStyle(titleCell, true);

      jadwalSheet.mergeCells(`A2:${lastCol}2`);
      const classCell = jadwalSheet.getCell('A2');
      classCell.value = `JADWAL PELAJARAN KELAS ${grade}`;
      applyTitleStyle(classCell, true);

      jadwalSheet.mergeCells(`A3:${lastCol}3`);
      const yearCell = jadwalSheet.getCell('A3');
      yearCell.value = getAcademicYearDisplay(academicYear);
      applyTitleStyle(yearCell, false);

      jadwalSheet.addRow([]);

      // Headers
      const headerRow = jadwalSheet.addRow(['HARI', 'JAM KE', 'WAKTU', ...gradeClasses.map(c => c.name)]);
      headerRow.eachCell((cell) => applyHeaderStyle(cell));

      const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
      const dayNames = ['SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT'];

      let rowIndex = 0;
      days.forEach((dayEnglish, dayIdx) => {
        const dayIndo = dayMapping[dayEnglish];
        const dayTimeSlots = getTimeSlotsForDay(dayEnglish);
        let firstRowOfDay = true;
        
        dayTimeSlots.forEach((timeSlot) => {
          if (timeSlot.is_break) {
            const breakRow = jadwalSheet.addRow([
              '',
              '',
              `ISTIRAHAT (${timeSlot.break_duration_minutes} menit)`,
              ...Array(gradeClasses.length).fill('')
            ]);
            breakRow.height = 20;
            breakRow.eachCell((cell) => applyCellStyle(cell, false, true));
          } else {
            const rowData = [
              firstRowOfDay ? dayNames[dayIdx] : '',
              Math.floor(timeSlot.slot_index),
              `${formatTime(timeSlot.start_time)} - ${formatTime(timeSlot.end_time)}`
            ];

            gradeClasses.forEach(classData => {
              if (dayIndo === 'senin' && timeSlot.slot_index === 1) {
                rowData.push('UPACARA');
              } else {
                const classSchedule = schedule[classData.id];
                const lesson = classSchedule?.[dayIndo]?.[timeSlot.slot_index];
                rowData.push(lesson ? getTeacherCode(lesson.teacher_id) : '-');
              }
            });

            const dataRow = jadwalSheet.addRow(rowData);
            dataRow.height = 25;
            
            dataRow.eachCell((cell, colNum) => {
              if (colNum === 1) {
                applyDayHeaderStyle(cell);
              } else {
                applyCellStyle(cell, rowIndex % 2 === 0);
              }
            });

            firstRowOfDay = false;
            rowIndex++;
          }
        });
      });

      // Column widths for Jadwal sheet
      jadwalSheet.getColumn(1).width = 12;
      jadwalSheet.getColumn(2).width = 8;
      jadwalSheet.getColumn(3).width = 15;
      for (let i = 4; i <= gradeClasses.length + 3; i++) {
        jadwalSheet.getColumn(i).width = 8;
      }

      // ========== SHEET 2: KETERANGAN GURU ==========
      const keteranganSheet = workbook.addWorksheet('Keterangan Guru');
      
      keteranganSheet.pageSetup = {
        paperSize: 9,
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0
      };

      // Title
      keteranganSheet.mergeCells('A1:E1');
      const keteranganTitle = keteranganSheet.getCell('A1');
      keteranganTitle.value = 'KETERANGAN GURU & MATA PELAJARAN';
      applyTitleStyle(keteranganTitle, true);

      keteranganSheet.addRow([]);

      // Headers
      const keteranganHeaderRow = keteranganSheet.addRow(['No.', 'Kode Guru', 'Nama Guru', 'Mata Pelajaran', 'Jumlah Jam']);
      keteranganHeaderRow.eachCell((cell) => applyHeaderStyle(cell));

      // Collect teacher data from ALL schedule
      const teacherData = {};
      Object.values(schedule).forEach(classSchedule => {
        Object.values(classSchedule).forEach(daySchedule => {
          Object.values(daySchedule).forEach(lesson => {
            if (!teacherData[lesson.teacher_id]) {
              const teacher = getTeacher(lesson.teacher_id);
              teacherData[lesson.teacher_id] = {
                code: teacher?.code || '-',
                name: teacher?.name || '-',
                subject: getSubjectName(lesson.subject_id),
                hours: 0
              };
            }
            teacherData[lesson.teacher_id].hours++;
          });
        });
      });

      // Sort by teacher code
      const sortedTeachers = Object.values(teacherData).sort((a, b) => a.code.localeCompare(b.code));

      // Add data rows to KETERANGAN SHEET (NOT jadwal sheet!)
      sortedTeachers.forEach((teacher, idx) => {
        const dataRow = keteranganSheet.addRow([
          idx + 1,
          teacher.code,
          teacher.name,
          teacher.subject,
          teacher.hours
        ]);
        dataRow.eachCell((cell) => applyCellStyle(cell, idx % 2 === 0));
      });

      // Column widths for Keterangan sheet
      keteranganSheet.getColumn(1).width = 8;
      keteranganSheet.getColumn(2).width = 12;
      keteranganSheet.getColumn(3).width = 25;
      keteranganSheet.getColumn(4).width = 25;
      keteranganSheet.getColumn(5).width = 12;

      // Save file
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Jadwal_Kelas_${grade}_${getAcademicYearFilename(academicYear)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);

    } catch (error) {
      console.error('Error exporting by grade:', error);
      alert('Gagal export jadwal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  // 2. EXPORT PER KELAS
  const exportByClass = async (classId) => {
    setLoading(true);

    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Jadwal');
      
      worksheet.pageSetup = {
        paperSize: 9,
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0
      };
      
      const classData = classes.find(c => c.id === classId);
      const classSchedule = schedule[classId];

      if (!classSchedule) {
        alert('Jadwal untuk kelas ini belum tersedia.');
        return;
      }

      // Title
      worksheet.mergeCells('A1:G1');
      const titleCell = worksheet.getCell('A1');
      titleCell.value = 'SMP MUSLIMIN CILILIN';
      applyTitleStyle(titleCell, true);

      worksheet.mergeCells('A2:G2');
      const classCell = worksheet.getCell('A2');
      classCell.value = `JADWAL PELAJARAN KELAS ${classData.name}`;
      applyTitleStyle(classCell, true);

      worksheet.mergeCells('A3:G3');
      const yearCell = worksheet.getCell('A3');
      yearCell.value = getAcademicYearDisplay(academicYear);
      applyTitleStyle(yearCell, false);

      worksheet.addRow([]);

      // Headers
      const headerRow = worksheet.addRow(['JAM KE', 'WAKTU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT']);
      headerRow.eachCell((cell) => applyHeaderStyle(cell));

      const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
      const daysIndo = ['senin', 'selasa', 'rabu', 'kamis', 'jumat'];

      const allSlots = new Set();
      days.forEach(day => {
        getTimeSlotsForDay(day).forEach(slot => allSlots.add(slot.slot_index));
      });
      const sortedSlots = Array.from(allSlots).sort((a, b) => a - b);

      let rowIndex = 0;
      sortedSlots.forEach((slotIndex) => {
        const isBreakSlot = timeSlots.some(ts => ts.slot_index === slotIndex && ts.is_break);
        
        if (isBreakSlot) {
          const breakSlot = timeSlots.find(ts => ts.slot_index === slotIndex && ts.is_break);
          const breakRow = worksheet.addRow([
            '',
            `ISTIRAHAT (${breakSlot.break_duration_minutes} menit)`,
            '', '', '', '', ''
          ]);
          breakRow.height = 25;
          breakRow.eachCell((cell) => applyCellStyle(cell, false, true));
        } else {
          const rowData = [Math.floor(slotIndex), ''];
          
          const timeSlot = timeSlots.find(ts => ts.slot_index === slotIndex && !ts.is_break);
          if (timeSlot) {
            rowData[1] = `${formatTime(timeSlot.start_time)} - ${formatTime(timeSlot.end_time)}`;
          }
          
          daysIndo.forEach(dayIndo => {
            if (dayIndo === 'senin' && slotIndex === 1) {
              rowData.push('UPACARA');
            } else {
              const lesson = classSchedule[dayIndo]?.[slotIndex];
              if (lesson) {
                const subjectName = getSubjectName(lesson.subject_id);
                const teacherName = getTeacherName(lesson.teacher_id);
                rowData.push(`${subjectName}\n(${teacherName})`);
              } else {
                rowData.push('-');
              }
            }
          });

          const dataRow = worksheet.addRow(rowData);
          dataRow.height = 40;
          dataRow.eachCell((cell) => applyCellStyle(cell, rowIndex % 2 === 0));
          rowIndex++;
        }
      });

      // Column widths
      worksheet.getColumn(1).width = 8;
      worksheet.getColumn(2).width = 15;
      for (let i = 3; i <= 7; i++) {
        worksheet.getColumn(i).width = 18;
      }

      // Save file
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Jadwal_${classData.name}_${getAcademicYearFilename(academicYear)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);

    } catch (error) {
      console.error('Error exporting by class:', error);
      alert('Gagal export jadwal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  // 3. EXPORT PER GURU
  const exportByTeacher = async (teacherId) => {
    setLoading(true);

    try {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Jadwal Mengajar');
      
      worksheet.pageSetup = {
        paperSize: 9,
        orientation: 'portrait',
        fitToPage: true,
        fitToWidth: 1,
        fitToHeight: 0
      };
      
      const teacher = teachers.find(t => t.id === teacherId);
      
      const teacherSchedule = {
        senin: {},
        selasa: {},
        rabu: {},
        kamis: {},
        jumat: {}
      };

      Object.entries(schedule).forEach(([classId, classSchedule]) => {
        Object.entries(classSchedule).forEach(([day, daySchedule]) => {
          Object.entries(daySchedule).forEach(([slotIndex, lesson]) => {
            if (lesson.teacher_id === teacherId) {
              if (!teacherSchedule[day][slotIndex]) {
                teacherSchedule[day][slotIndex] = [];
              }
              teacherSchedule[day][slotIndex].push(getClassName(classId));
            }
          });
        });
      });

      // Title
      worksheet.mergeCells('A1:G1');
      const titleCell = worksheet.getCell('A1');
      titleCell.value = 'SMP MUSLIMIN CILILIN';
      applyTitleStyle(titleCell, true);

      worksheet.mergeCells('A2:G2');
      const teacherCell = worksheet.getCell('A2');
      teacherCell.value = `JADWAL MENGAJAR ${teacher.name.toUpperCase()}`;
      applyTitleStyle(teacherCell, true);

      worksheet.mergeCells('A3:G3');
      const yearCell = worksheet.getCell('A3');
      yearCell.value = getAcademicYearDisplay(academicYear);
      applyTitleStyle(yearCell, false);

      worksheet.addRow([]);

      // Headers
      const headerRow = worksheet.addRow(['JAM KE', 'WAKTU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT']);
      headerRow.eachCell((cell) => applyHeaderStyle(cell));

      const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
      const daysIndo = ['senin', 'selasa', 'rabu', 'kamis', 'jumat'];

      const allSlots = new Set();
      days.forEach(day => {
        getTimeSlotsForDay(day).forEach(slot => allSlots.add(slot.slot_index));
      });
      const sortedSlots = Array.from(allSlots).sort((a, b) => a - b);

      let rowIndex = 0;
      sortedSlots.forEach((slotIndex) => {
        const isBreakSlot = timeSlots.some(ts => ts.slot_index === slotIndex && ts.is_break);
        
        if (isBreakSlot) {
          const breakSlot = timeSlots.find(ts => ts.slot_index === slotIndex && ts.is_break);
          const breakRow = worksheet.addRow([
            '',
            `ISTIRAHAT (${breakSlot.break_duration_minutes} menit)`,
            '', '', '', '', ''
          ]);
          breakRow.height = 25;
          breakRow.eachCell((cell) => applyCellStyle(cell, false, true));
        } else {
          const rowData = [Math.floor(slotIndex), ''];
          
          const timeSlot = timeSlots.find(ts => ts.slot_index === slotIndex && !ts.is_break);
          if (timeSlot) {
            rowData[1] = `${formatTime(timeSlot.start_time)} - ${formatTime(timeSlot.end_time)}`;
          }
          
          daysIndo.forEach(dayIndo => {
            if (dayIndo === 'senin' && slotIndex === 1) {
              rowData.push('UPACARA');
            } else {
              const classNames = teacherSchedule[dayIndo][slotIndex];
              rowData.push(classNames ? classNames.join(', ') : '-');
            }
          });

          const dataRow = worksheet.addRow(rowData);
          dataRow.height = 30;
          dataRow.eachCell((cell) => applyCellStyle(cell, rowIndex % 2 === 0));
          rowIndex++;
        }
      });

      // Column widths
      worksheet.getColumn(1).width = 8;
      worksheet.getColumn(2).width = 15;
      for (let i = 3; i <= 7; i++) {
        worksheet.getColumn(i).width = 15;
      }

      // Save file
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Jadwal_${teacher.name.replace(/\s+/g, '_')}_${getAcademicYearFilename(academicYear)}.xlsx`;
      link.click();
      window.URL.revokeObjectURL(url);

    } catch (error) {
      console.error('Error exporting by teacher:', error);
      alert('Gagal export jadwal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const gradeOptions = [
    { value: '7', label: 'Kelas 7' },
    { value: '8', label: 'Kelas 8' },
    { value: '9', label: 'Kelas 9' }
  ];

  const sortedClasses = [...classes].sort((a, b) => a.name.localeCompare(b.name));
  const sortedTeachers = [...teachers].sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex items-center gap-3 mb-2">
          <FileSpreadsheet className="w-6 h-6 text-green-600" />
          <h2 className="text-xl font-bold text-gray-900">Export Jadwal ke Excel</h2>
        </div>
        <p className="text-gray-600 text-sm">
          Pilih jenis export dan data yang ingin diexport, lalu klik tombol Download Excel.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap className="w-5 h-5 text-blue-600" />
            <h3 className="font-semibold text-gray-900">Per Jenjang</h3>
          </div>
          <p className="text-sm text-gray-600 mb-4">
            Export semua kelas dalam satu jenjang. 
          </p>
          
          <div className="space-y-3">
            <div className="relative">
              <select
                value={selectedGrade}
                onChange={(e) => setSelectedGrade(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg appearance-none bg-white pr-10 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Pilih Jenjang</option>
                {gradeOptions.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            </div>
            
            <button
              onClick={() => exportByGrade(selectedGrade)}
              disabled={!selectedGrade || loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Excel
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileSpreadsheet className="w-5 h-5 text-green-600" />
            <h3 className="font-semibold text-gray-900">Per Kelas</h3>
          </div>
          <p className="text-sm text-gray-600 mb-4">
            Export jadwal untuk satu kelas. Format A4 Portrait.
          </p>
          
          <div className="space-y-3">
            <div className="relative">
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg appearance-none bg-white pr-10 focus:outline-none focus:ring-2 focus:ring-green-500"
              >
                <option value="">Pilih Kelas</option>
                {sortedClasses.map(cls => (
                  <option key={cls.id} value={cls.id}>{cls.name}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            </div>
            
            <button
              onClick={() => exportByClass(selectedClass)}
              disabled={!selectedClass || loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Excel
            </button>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-center gap-2 mb-4">
            <Users className="w-5 h-5 text-purple-600" />
            <h3 className="font-semibold text-gray-900">Per Guru</h3>
          </div>
          <p className="text-sm text-gray-600 mb-4">
            Export jadwal mengajar guru. Format A4 Portrait.
          </p>
          
          <div className="space-y-3">
            <div className="relative">
              <select
                value={selectedTeacher}
                onChange={(e) => setSelectedTeacher(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg appearance-none bg-white pr-10 focus:outline-none focus:ring-2 focus:ring-purple-500"
              >
                <option value="">Pilih Guru</option>
                {sortedTeachers.map(teacher => (
                  <option key={teacher.id} value={teacher.id}>{teacher.name}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400 pointer-events-none" />
            </div>
            
            <button
              onClick={() => exportByTeacher(selectedTeacher)}
              disabled={!selectedTeacher || loading}
              className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:bg-gray-300 disabled:cursor-not-allowed transition-colors"
            >
              <Download className="w-4 h-4" />
              Download Excel
            </button>
          </div>
        </div>
      </div>

      {loading && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 flex items-center gap-3">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
            <span className="text-gray-700 font-medium">Menggenerate Excel...</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScheduleExporter;