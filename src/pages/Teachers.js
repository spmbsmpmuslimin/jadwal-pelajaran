// src/pages/Teachers.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Search, Edit, Trash2, Users, Download, Upload, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

// ⚠️ ASUMSI: Pastikan Anda sudah menginstal exceljs dan file-saver
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver'; 

const Teachers = () => {
  const navigate = useNavigate();
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState(null);
  
  // STATES UNTUK IMPORT DATA
  const [showImportModal, setShowImportModal] = useState(false);
  const [fileToImport, setFileToImport] = useState(null);
  // END STATES UNTUK IMPORT DATA

  // STATES UNTUK DELETE CONFIRMATION
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [teacherToDelete, setTeacherToDelete] = useState(null);
  // END STATES UNTUK DELETE CONFIRMATION

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    max_hours_per_week: 24,
    subjects: '',
    is_active: true
  });

  // Load teachers
  useEffect(() => {
    loadTeachers();
  }, []);

  const loadTeachers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('teachers')
        .select('id, created_at, name, code, max_hours_per_week, subjects, is_active')
        .order('code');
      
      if (error) throw error;
      setTeachers(data || []);
    } catch (error) {
      console.error('Error loading teachers:', error);
    } finally {
      setLoading(false);
    }
  };

  // Filter teachers based on search
  const filteredTeachers = teachers.filter(teacher =>
    teacher.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    teacher.code.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (teacher.subjects && teacher.subjects.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (type === 'number' ? Number(value) : value)
    }));
  };

  // Save teacher (create or update)
  const saveTeacher = async () => {
    try {
      if (editingTeacher) {
        const { error } = await supabase
          .from('teachers')
          .update({
            ...formData,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingTeacher.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('teachers')
          .insert([formData]);
        if (error) throw error;
      }

      setShowForm(false);
      setEditingTeacher(null);
      setFormData({
        name: '',
        code: '',
        max_hours_per_week: 24,
        subjects: '',
        is_active: true
      });
      loadTeachers();
    } catch (error) {
      console.error('Error saving teacher:', error);
      alert('Error saving teacher: ' + error.message);
    }
  };

  // Edit teacher
  const editTeacher = (teacher) => {
    setEditingTeacher(teacher);
    setFormData({
      name: teacher.name,
      code: teacher.code,
      max_hours_per_week: teacher.max_hours_per_week,
      subjects: teacher.subjects || '',
      is_active: teacher.is_active
    });
    setShowForm(true);
  };

  // Initiate Delete - opens the confirmation modal
  const initiateDelete = (teacher) => {
    setTeacherToDelete(teacher);
    setShowDeleteConfirm(true);
  };

  // Delete teacher (executed after confirmation)
  const deleteTeacher = async () => {
    if (!teacherToDelete) return; 
    const teacher = teacherToDelete;

    try {
      const { error } = await supabase
        .from('teachers')
        .delete()
        .eq('id', teacher.id);

      if (error) throw error;
      loadTeachers();
    } catch (error) {
      console.error('Error deleting teacher:', error);
      alert('Error deleting teacher: ' + error.message);
    } finally {
      setShowDeleteConfirm(false);
      setTeacherToDelete(null);
    }
  };

  // Cancel form
  const cancelForm = () => {
    setShowForm(false);
    setEditingTeacher(null);
    setFormData({
      name: '',
      code: '',
      max_hours_per_week: 24,
      subjects: '',
      is_active: true
    });
  };

  // Cancel delete confirmation
  const cancelDelete = () => {
    setShowDeleteConfirm(false);
    setTeacherToDelete(null);
  };

  // --- LOGIC UNTUK EXPORT DATA KE FORMAT EXCEL (.XLSX) MENGGUNAKAN EXCELJS ---
  const handleExport = async () => {
    if (teachers.length === 0) {
      alert("Tidak ada data guru untuk diexport.");
      return;
    }

    setLoading(true);

    try {
      const workbook = new ExcelJS.Workbook();
      
      // Set workbook properties
      workbook.creator = 'Sistem Manajemen Guru';
      workbook.lastModifiedBy = 'Sistem';
      workbook.created = new Date();
      workbook.modified = new Date();
      
      const worksheet = workbook.addWorksheet('Data Guru');
      
      // 1. JUDUL DAN HEADER UTAMA
      const titleRow = worksheet.addRow(['DATA GURU']);
      titleRow.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
      titleRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF2E5BFF' }
      };
      titleRow.alignment = { horizontal: 'center', vertical: 'middle' };
      worksheet.mergeCells('A1:F1');
      
      // Metadata
      worksheet.addRow(['Tanggal Export', new Date().toLocaleDateString('id-ID')]);
      worksheet.addRow(['Total Data', teachers.length]);
      worksheet.addRow(['']); // Empty row for spacing
      
      // 2. HEADER KOLOM DATA
      const headers = [
        'No.',
        'Nama Guru', 
        'Kode Guru', 
        'Mata Pelajaran',
        'Max Jam Per Minggu', 
        'Status Aktif (TRUE/FALSE)'
      ];

      const headerRow = worksheet.addRow(headers);
      
      // Styling Header Kolom
      headerRow.eachCell((cell, colNumber) => {
        cell.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
        cell.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FF4F46E5' }
        };
        cell.border = {
          top: { style: 'thin' },
          left: { style: 'thin' },
          bottom: { style: 'thin' },
          right: { style: 'thin' }
        };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
      });

      // 3. ISI DATA
      teachers.forEach((teacher, index) => {
        const row = worksheet.addRow([
          index + 1,
          teacher.name,
          teacher.code,
          teacher.subjects || '-',
          teacher.max_hours_per_week,
          teacher.is_active ? 'TRUE' : 'FALSE'
        ]);
        
        // Styling Data Rows
        row.eachCell((cell, colNumber) => {
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          };
          cell.alignment = { 
            vertical: 'middle',
            horizontal: colNumber === 2 ? 'left' : 'center' // Nama Guru rata kiri, lainnya center
          };
        });
      });

      // 4. AUTO WIDTH DAN FORMATTING
      worksheet.columns = [
        { key: 'no', width: 8 },           // No.
        { key: 'name', width: 30 },        // Nama Guru
        { key: 'code', width: 15 },        // Kode Guru
        { key: 'subjects', width: 25 },    // Mata Pelajaran
        { key: 'max_hours_per_week', width: 20 }, // Max Jam
        { key: 'is_active', width: 25 }    // Status Aktif
      ];

      // Set row heights
      worksheet.getRow(1).height = 25;
      worksheet.getRow(5).height = 25; // Header row
      
      // 5. SIMPAN FILE
      const buffer = await workbook.xlsx.writeBuffer();
      const timestamp = new Date().toISOString().split('T')[0];
      saveAs(new Blob([buffer]), `data_guru_export_${timestamp}.xlsx`);

      alert("File Excel berhasil diekspor dengan format yang rapi!");

    } catch (error) {
      console.error('Error exporting data with ExcelJS:', error);
      alert('Gagal mengekspor data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // --- LOGIC UNTUK IMPORT DATA EXCEL (.XLSX) ---
  const handleFileChange = (e) => {
    if (e.target.files.length > 0) {
      setFileToImport(e.target.files[0]);
    }
  };
  
  const parseExcel = async (file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = async (e) => {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(data);
          
          const worksheet = workbook.getWorksheet('Data Guru');
          if (!worksheet) {
            throw new Error('Worksheet "Data Guru" tidak ditemukan dalam file');
          }
          
          const importedData = [];
          let foundHeader = false;
          let headerRowIndex = 0;
          
          // Cari baris header
          worksheet.eachRow((row, rowNumber) => {
            const firstCellValue = row.getCell(1).value;
            
            // Skip baris judul dan metadata
            if (firstCellValue === 'DATA GURU' || 
                firstCellValue === 'Tanggal Export' || 
                firstCellValue === 'Total Data') {
              return;
            }
            
            // Cari baris header yang mengandung "No."
            if (!foundHeader && firstCellValue === 'No.') {
              foundHeader = true;
              headerRowIndex = rowNumber;
              return;
            }
            
            // Process data rows setelah header
            if (foundHeader && rowNumber > headerRowIndex) {
              const name = row.getCell(2).value?.toString()?.trim() || '';
              const code = row.getCell(3).value?.toString()?.trim() || '';
              const subjects = row.getCell(4).value?.toString()?.trim() || '';
              const maxHours = row.getCell(5).value;
              const isActive = row.getCell(6).value?.toString()?.trim() || '';
              
              // Hanya tambahkan jika ada nama dan kode
              if (name && code) {
                importedData.push({
                  name: name,
                  code: code,
                  subjects: subjects,
                  max_hours_per_week: typeof maxHours === 'number' ? maxHours : 24,
                  is_active: isActive.toUpperCase() === 'TRUE',
                });
              }
            }
          });
          
          if (!foundHeader) {
            throw new Error('Format file tidak valid. Pastikan file berasal dari export sistem.');
          }
          
          resolve(importedData);
        } catch (error) {
          reject(error);
        }
      };
      
      reader.onerror = () => reject(new Error('Gagal membaca file'));
      reader.readAsArrayBuffer(file);
    });
  };

  const processImport = async () => {
    if (!fileToImport) {
      alert('Pilih file untuk diimpor.');
      return;
    }

    // Validasi file extension
    const fileName = fileToImport.name.toLowerCase();
    if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
      alert("Error: File harus dalam format Excel (.xlsx atau .xls)");
      return;
    }
    
    setLoading(true);

    try {
      const parsedData = await parseExcel(fileToImport);

      if (parsedData.length === 0) {
        throw new Error("Tidak ada data yang valid ditemukan dalam file. Pastikan file memiliki data guru.");
      }

      // PROSES IMPORT DENGAN UPDATE DATA YANG SUDAH ADA + INSERT DATA BARU
      const results = {
        inserted: 0,
        updated: 0,
        errors: []
      };

      for (const teacherData of parsedData) {
        try {
          // Cek apakah guru dengan kode ini sudah ada
          const { data: existingTeacher } = await supabase
            .from('teachers')
            .select('id')
            .eq('code', teacherData.code)
            .single();

          if (existingTeacher) {
            // UPDATE DATA YANG SUDAH ADA
            const { error } = await supabase
              .from('teachers')
              .update({
                name: teacherData.name,
                subjects: teacherData.subjects,
                max_hours_per_week: teacherData.max_hours_per_week,
                is_active: teacherData.is_active,
                updated_at: new Date().toISOString()
              })
              .eq('code', teacherData.code);
            
            if (error) throw error;
            results.updated++;
          } else {
            // INSERT DATA BARU
            const { error } = await supabase
              .from('teachers')
              .insert([teacherData]);
            
            if (error) throw error;
            results.inserted++;
          }
        } catch (error) {
          results.errors.push(`Gagal memproses ${teacherData.code}: ${error.message}`);
        }
      }

      // TAMPILKAN HASIL IMPORT
      let message = `Import selesai!\n`;
      if (results.inserted > 0) message += `✅ ${results.inserted} data baru ditambahkan\n`;
      if (results.updated > 0) message += `✏️ ${results.updated} data diperbarui\n`;
      if (results.errors.length > 0) {
        message += `❌ ${results.errors.length} error:\n${results.errors.slice(0, 5).join('\n')}`;
        if (results.errors.length > 5) message += `\n...dan ${results.errors.length - 5} error lainnya`;
      }

      alert(message);
      loadTeachers(); // Muat ulang data

    } catch (error) {
      console.error('Error importing data:', error);
      alert('Gagal mengimpor data: ' + error.message);
    } finally {
      setLoading(false);
      setShowImportModal(false);
      setFileToImport(null);
    }
  };
  
  const cancelImport = () => {
    setShowImportModal(false);
    setFileToImport(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-6">
      <div className="max-w-7xl mx-auto">
        
        {/* HEADER SEDERHANA */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                <Users className="text-indigo-600" />
                Manajemen Guru
              </h1>
              <p className="text-gray-600 mt-2">Kelola data guru dan pengajar</p>
            </div>
          </div>
        </div>

        {/* Stats Cards - Hanya 3 card */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Total Guru</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">{teachers.length}</h3>
              </div>
              <div className="p-3 bg-blue-100 rounded-lg">
                <Users className="text-blue-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Guru Aktif</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {teachers.filter(t => t.is_active).length}
                </h3>
              </div>
              <div className="p-3 bg-green-100 rounded-lg">
                <Users className="text-green-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Rata-rata Jam</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {teachers.length > 0 
                    ? Math.round(teachers.reduce((sum, t) => sum + (t.max_hours_per_week || 0), 0) / teachers.length)
                    : 0
                  } JP
                </h3>
              </div>
              <div className="p-3 bg-orange-100 rounded-lg">
                <Users className="text-orange-600" size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* Search dan Action Buttons dalam satu baris */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex flex-col lg:flex-row gap-4 items-center justify-between">
            {/* Search Input */}
            <div className="flex-1 w-full lg:w-auto">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Cari guru berdasarkan nama, kode, atau mata pelajaran..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full lg:w-80 pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>
            
            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3 w-full lg:w-auto">
              <button 
                onClick={() => setShowForm(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm flex-1 lg:flex-none"
              >
                <Plus size={16} />
                Tambah Guru
              </button>
              <button 
                onClick={handleExport}
                className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm flex-1 lg:flex-none"
              >
                <Download size={16} />
                Export Excel
              </button>
              <button 
                onClick={() => setShowImportModal(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors text-sm flex-1 lg:flex-none"
              >
                <Upload size={16} />
                Import Excel
              </button>
            </div>
          </div>
        </div>

        {/* Teacher Form Modal */}
        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-md">
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-xl font-bold text-gray-900">
                  {editingTeacher ? 'Edit Guru' : 'Tambah Guru Baru'}
                </h3>
              </div>
              
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Masukkan nama lengkap"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Kode Guru *
                  </label>
                  <input
                    type="text"
                    name="code"
                    value={formData.code}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Contoh: G001"
                  />
                </div>

                {/* FIELD MATA PELAJARAN */}
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Mata Pelajaran
                  </label>
                  <input
                    type="text"
                    name="subjects"
                    value={formData.subjects}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Contoh: Matematika, IPA, Bahasa Indonesia"
                  />
                  <p className="text-xs text-gray-500 mt-1">Pisahkan dengan koma untuk multiple subjects</p>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Maksimal Jam/Minggu
                  </label>
                  <input
                    type="number"
                    name="max_hours_per_week"
                    value={formData.max_hours_per_week}
                    onChange={handleInputChange}
                    min="1"
                    max="40"
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  />
                </div>

                <div className="flex items-center">
                  <input
                    type="checkbox"
                    name="is_active"
                    checked={formData.is_active}
                    onChange={handleInputChange}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                  />
                  <label className="ml-2 text-sm text-gray-700">
                    Guru Aktif
                  </label>
                </div>
              </div>

              <div className="p-6 border-t border-gray-200 flex gap-3">
                <button
                  onClick={cancelForm}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
                >
                  Batal
                </button>
                <button
                  onClick={saveTeacher}
                  disabled={!formData.name || !formData.code}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {editingTeacher ? 'Update' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* IMPORT DATA MODAL */}
        <div className={`fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 transition-opacity duration-300 ${showImportModal ? 'opacity-100 visible' : 'opacity-0 invisible'}`}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg transform transition-transform duration-300 scale-100">
            <div className="p-6 border-b border-gray-200 flex justify-between items-center">
              <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                <Upload size={24} />
                Import Data Guru
              </h3>
              <button onClick={cancelImport} className="text-gray-400 hover:text-gray-600">
                <X size={24} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-600">
                Unggah file <strong>Excel (.xlsx)</strong> yang berasal dari data export sistem. File harus memiliki format yang sama dengan file export.
              </p>

              <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition-colors">
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleFileChange}
                  className="hidden"
                  id="import-file-input"
                />
                <label htmlFor="import-file-input" className="cursor-pointer">
                  <div className="flex flex-col items-center">
                    <Upload size={32} className="text-indigo-500 mb-2" />
                    {fileToImport ? (
                      <p className="font-medium text-indigo-600">{fileToImport.name}</p>
                    ) : (
                      <p className="font-medium text-indigo-600">Pilih file Excel (.xlsx)</p>
                    )}
                    <p className="text-xs text-gray-500 mt-1">Format yang didukung: .xlsx, .xls</p>
                  </div>
                </label>
              </div>

            </div>

            <div className="p-6 border-t border-gray-200 flex gap-3">
              <button
                onClick={cancelImport}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={processImport}
                disabled={!fileToImport || loading}
                className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {loading && <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>}
                {loading ? 'Memproses...' : 'Mulai Import'}
              </button>
            </div>
          </div>
        </div>

        {/* DELETE CONFIRMATION MODAL */}
        <div className={`fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 transition-opacity duration-300 ${showDeleteConfirm && teacherToDelete ? 'opacity-100 visible' : 'opacity-0 invisible'}`}>
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm transform transition-transform duration-300 scale-100">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-bold text-red-600 flex items-center gap-2">
                <Trash2 size={24} />
                Konfirmasi Hapus
              </h3>
            </div>
            
            <div className="p-6 space-y-4">
              <p className="text-gray-700">
                Anda yakin ingin menghapus guru 
                <span className="font-bold text-gray-900"> {teacherToDelete?.name}</span>
                {' '}? Aksi ini tidak dapat dibatalkan.
              </p>
            </div>

            <div className="p-6 border-t border-gray-200 flex gap-3">
              <button
                onClick={cancelDelete}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors"
              >
                Batal
              </button>
              <button
                onClick={deleteTeacher}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Ya, Hapus
              </button>
            </div>
          </div>
        </div>

        {/* ✅ PERBAIKAN: Teachers Table dengan Header Lebih Besar dan Bold */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Memuat data guru...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider border-b-2 border-gray-200 w-16">
                      No.
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider border-b-2 border-gray-200">
                      Nama Guru
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider border-b-2 border-gray-200">
                      Kode
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider border-b-2 border-gray-200">
                      Mata Pelajaran
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider border-b-2 border-gray-200">
                      Max Jam/Minggu
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider border-b-2 border-gray-200">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-sm font-bold text-gray-700 uppercase tracking-wider border-b-2 border-gray-200">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredTeachers.map((teacher, index) => (
                    <tr key={teacher.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 text-center font-medium">
                        {index + 1}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                            <Users className="text-indigo-600" size={20} />
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-semibold text-gray-900">
                              {teacher.name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex px-3 py-1 text-xs font-bold bg-blue-100 text-blue-800 rounded-full">
                          {teacher.code}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {teacher.subjects || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-semibold text-gray-900">
                        {teacher.max_hours_per_week || 24} JP
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-3 py-1 text-xs font-bold rounded-full ${
                          teacher.is_active 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {teacher.is_active ? 'AKTIF' : 'NON-AKTIF'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex gap-2">
                          <button
                            onClick={() => editTeacher(teacher)}
                            className="flex items-center gap-1 px-3 py-1 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-xs"
                          >
                            <Edit size={12} />
                            Edit
                          </button>
                          <button
                            onClick={() => initiateDelete(teacher)}
                            className="flex items-center gap-1 px-3 py-1 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors text-xs"
                          >
                            <Trash2 size={12} />
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredTeachers.length === 0 && (
                <div className="p-8 text-center text-gray-500">
                  <Users size={48} className="mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">Tidak ada data guru yang ditemukan.</p>
                  {searchTerm && (
                    <p className="text-sm mt-1">Coba ubah kata kunci pencarian</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Teachers;