import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, BookOpen, Download, Upload, X } from 'lucide-react'; 
import { supabase } from '../lib/supabase';
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver'; 

const COLORS = [
  { value: '#3B82F6', label: 'Blue' },
  { value: '#10B981', label: 'Green' },
  { value: '#8B5CF6', label: 'Purple' },
  { value: '#F59E0B', label: 'Orange' },
  { value: '#EF4444', label: 'Red' },
  { value: '#EC4899', label: 'Pink' },
  { value: '#6366F1', label: 'Indigo' },
  { value: '#14B8A6', label: 'Teal' }
];

const Subjects = () => {
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingSubject, setEditingSubject] = useState(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [fileToImport, setFileToImport] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [subjectToDelete, setSubjectToDelete] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    period_length: 1,
    preferred_time: '',
    color: '#3B82F6',
    requires_lab: false,
    lab_room: ''
  });

  useEffect(() => {
    loadSubjects();
  }, []);

  const loadSubjects = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('subjects')
        .select('*')
        .order('name');
      
      if (error) throw error;
      setSubjects(data || []);
    } catch (error) {
      console.error('Error loading subjects:', error);
      alert('Error loading subjects: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  const filteredSubjects = subjects.filter(subject =>
    subject.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    subject.code.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : (type === 'number' ? Number(value) : value)
    }));
  };

  const saveSubject = async () => {
    if (!formData.name || !formData.code) {
      alert('Nama dan kode mata pelajaran harus diisi!');
      return;
    }

    try {
      // Clean data
      const dataToSave = {
        name: formData.name.trim(),
        code: formData.code.trim().toUpperCase(),
        period_length: formData.period_length,
        preferred_time: formData.preferred_time || null,
        color: formData.color,
        requires_lab: formData.requires_lab,
        lab_room: formData.requires_lab ? formData.lab_room.trim() : null
      };

      if (editingSubject) {
        const { error } = await supabase
          .from('subjects')
          .update({
            ...dataToSave,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingSubject.id);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('subjects')
          .insert([dataToSave]);
        if (error) throw error;
      }

      setShowForm(false);
      setEditingSubject(null);
      resetForm();
      loadSubjects();
    } catch (error) {
      console.error('Error saving subject:', error);
      alert('Error saving subject: ' + error.message);
    }
  };

  const resetForm = () => {
    setFormData({
      name: '',
      code: '',
      period_length: 1,
      preferred_time: '',
      color: '#3B82F6',
      requires_lab: false,
      lab_room: ''
    });
  };

  const editSubject = (subject) => {
    setEditingSubject(subject);
    setFormData({
      name: subject.name,
      code: subject.code,
      period_length: subject.period_length || 1,
      preferred_time: subject.preferred_time || '',
      color: subject.color || '#3B82F6',
      requires_lab: subject.requires_lab || false,
      lab_room: subject.lab_room || ''
    });
    setShowForm(true);
  };

  const initiateDelete = (subject) => {
    setSubjectToDelete(subject);
    setShowDeleteConfirm(true);
  };

  const deleteSubject = async () => {
    if (!subjectToDelete) return;

    try {
      const { error } = await supabase
        .from('subjects')
        .delete()
        .eq('id', subjectToDelete.id);

      if (error) throw error;
      loadSubjects();
    } catch (error) {
      console.error('Error deleting subject:', error);
      alert('Error deleting subject: ' + error.message);
    } finally {
      setShowDeleteConfirm(false);
      setSubjectToDelete(null);
    }
  };

  const cancelForm = () => {
    setShowForm(false);
    setEditingSubject(null);
    resetForm();
  };

  const cancelDelete = () => {
    setShowDeleteConfirm(false);
    setSubjectToDelete(null);
  };

  const handleExport = async () => {
    if (subjects.length === 0) {
      alert("Tidak ada data mata pelajaran untuk diexport.");
      return;
    }

    setLoading(true);

    try {
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'School Scheduling System';
      workbook.created = new Date();
      
      const worksheet = workbook.addWorksheet('Data Mata Pelajaran');
      
      // Title
      const titleRow = worksheet.addRow(['DATA MATA PELAJARAN']);
      titleRow.font = { bold: true, size: 16, color: { argb: 'FFFFFFFF' } };
      titleRow.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF2E5BFF' }
      };
      titleRow.alignment = { horizontal: 'center', vertical: 'middle' };
      worksheet.mergeCells('A1:G1');
      
      // Info
      worksheet.addRow(['Tanggal Export', new Date().toLocaleDateString('id-ID')]);
      worksheet.addRow(['Total Data', subjects.length]);
      worksheet.addRow([]);
      
      // Headers
      const headers = [
        'Nama Mata Pelajaran', 
        'Kode', 
        'JP',
        'Waktu Preferensi',
        'Warna',
        'Butuh Lab',
        'Ruangan Lab'
      ];

      const headerRow = worksheet.addRow(headers);
      headerRow.eachCell((cell) => {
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

      // Data
      subjects.forEach(subject => {
        const row = worksheet.addRow([
          subject.name,
          subject.code,
          subject.period_length || 1,
          subject.preferred_time === 'morning' ? 'Pagi' : 
          subject.preferred_time === 'afternoon' ? 'Siang' : '-',
          subject.color || '#3B82F6',
          subject.requires_lab ? 'Ya' : 'Tidak',
          subject.lab_room || ''
        ]);
        
        row.eachCell((cell) => {
          cell.border = {
            top: { style: 'thin' },
            left: { style: 'thin' },
            bottom: { style: 'thin' },
            right: { style: 'thin' }
          };
          cell.alignment = { 
            vertical: 'middle',
            horizontal: 'center'
          };
        });
      });

      // Column widths
      worksheet.columns = [
        { width: 30 },
        { width: 15 },
        { width: 10 },
        { width: 20 },
        { width: 15 },
        { width: 15 },
        { width: 20 }
      ];

      // Row heights
      worksheet.getRow(1).height = 25;
      worksheet.getRow(5).height = 25;
      
      const buffer = await workbook.xlsx.writeBuffer();
      const timestamp = new Date().toISOString().split('T')[0];
      saveAs(new Blob([buffer]), `mata_pelajaran_${timestamp}.xlsx`);

    } catch (error) {
      console.error('Error exporting:', error);
      alert('Gagal mengekspor data: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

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
          
          const worksheet = workbook.getWorksheet('Data Mata Pelajaran');
          if (!worksheet) {
            throw new Error('Worksheet tidak ditemukan');
          }
          
          const importedData = [];
          let foundHeader = false;
          let headerRowIndex = 0;
          
          worksheet.eachRow((row, rowNumber) => {
            const firstCell = row.getCell(1).value;
            
            if (firstCell === 'DATA MATA PELAJARAN' || 
                firstCell === 'Tanggal Export' || 
                firstCell === 'Total Data') {
              return;
            }
            
            if (!foundHeader && firstCell === 'Nama Mata Pelajaran') {
              foundHeader = true;
              headerRowIndex = rowNumber;
              return;
            }
            
            if (foundHeader && rowNumber > headerRowIndex) {
              const name = row.getCell(1).value?.toString()?.trim();
              const code = row.getCell(2).value?.toString()?.trim();
              
              if (name && code) {
                importedData.push({
                  name: name,
                  code: code,
                  period_length: Number(row.getCell(3).value) || 1,
                  preferred_time: row.getCell(4).value?.toString()?.includes('Pagi') ? 'morning' : 
                                 row.getCell(4).value?.toString()?.includes('Siang') ? 'afternoon' : null,
                  color: row.getCell(5).value?.toString()?.trim() || '#3B82F6',
                  requires_lab: row.getCell(6).value?.toString()?.toLowerCase() === 'ya',
                  lab_room: row.getCell(7).value?.toString()?.trim() || null
                });
              }
            }
          });
          
          if (!foundHeader) {
            throw new Error('Format file tidak valid');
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

    const fileName = fileToImport.name.toLowerCase();
    if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls')) {
      alert("File harus format Excel (.xlsx atau .xls)");
      return;
    }
    
    setLoading(true);

    try {
      const parsedData = await parseExcel(fileToImport);

      if (parsedData.length === 0) {
        throw new Error("Tidak ada data valid dalam file");
      }
      
      const { error } = await supabase.from('subjects').insert(parsedData);
      
      if (error) throw error;

      alert(`Import berhasil! ${parsedData.length} mata pelajaran ditambahkan.`);
      loadSubjects();
    } catch (error) {
      console.error('Error importing:', error);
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
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <BookOpen className="text-indigo-600" />
            Manajemen Mata Pelajaran
          </h1>
          <p className="text-gray-600 mt-2">Kelola data mata pelajaran dan kurikulum</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-5 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Total Mata Pelajaran</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">{subjects.length}</h3>
              </div>
              <div className="p-3 bg-blue-100 rounded-lg">
                <BookOpen className="text-blue-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">1 JP</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {subjects.filter(s => s.period_length === 1).length}
                </h3>
              </div>
              <div className="p-3 bg-green-100 rounded-lg">
                <BookOpen className="text-green-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">2 JP</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {subjects.filter(s => s.period_length === 2).length}
                </h3>
              </div>
              <div className="p-3 bg-purple-100 rounded-lg">
                <BookOpen className="text-purple-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">3 JP</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {subjects.filter(s => s.period_length === 3).length}
                </h3>
              </div>
              <div className="p-3 bg-orange-100 rounded-lg">
                <BookOpen className="text-orange-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">4-6 JP</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {subjects.filter(s => s.period_length >= 4 && s.period_length <= 6).length}
                </h3>
              </div>
              <div className="p-3 bg-red-100 rounded-lg">
                <BookOpen className="text-red-600" size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons - UPDATED LAYOUT */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            {/* Search Bar */}
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Cari mata pelajaran..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row gap-3">
              <button 
                onClick={() => setShowForm(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium whitespace-nowrap"
              >
                <Plus size={20} />
                Tambah Mata Pelajaran
              </button>
              
              <button 
                onClick={handleExport}
                disabled={subjects.length === 0}
                className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium whitespace-nowrap disabled:opacity-50"
              >
                <Download size={20} />
                Export Excel
              </button>
              
              <button 
                onClick={() => setShowImportModal(true)}
                className="flex items-center justify-center gap-2 px-4 py-3 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors text-sm font-medium whitespace-nowrap"
              >
                <Upload size={20} />
                Import Excel
              </button>
            </div>
          </div>
        </div>

        {/* Subject Form Modal */}
        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-xl font-bold text-gray-900">
                  {editingSubject ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran'}
                </h3>
              </div>
              
              <div className="p-6 space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Nama Mata Pelajaran *
                    </label>
                    <input
                      type="text"
                      name="name"
                      value={formData.name}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      placeholder="Matematika"
                    />
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Kode Mata Pelajaran *
                    </label>
                    <input
                      type="text"
                      name="code"
                      value={formData.code}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                      placeholder="MAT"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Jumlah JP
                    </label>
                    <select
                      name="period_length"
                      value={formData.period_length}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value={1}>1 JP</option>
                      <option value={2}>2 JP</option>
                      <option value={3}>3 JP</option>
                      <option value={4}>4 JP</option>
                      <option value={5}>5 JP</option>
                      <option value={6}>6 JP</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Waktu Preferensi
                    </label>
                    <select
                      name="preferred_time"
                      value={formData.preferred_time}
                      onChange={handleInputChange}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    >
                      <option value="">Tidak Ada Preferensi</option>
                      <option value="morning">Pagi (JP 1-4)</option>
                      <option value="afternoon">Siang (JP 5-9)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Warna (untuk tampilan jadwal)
                  </label>
                  <div className="grid grid-cols-4 md:grid-cols-8 gap-2">
                    {COLORS.map(color => (
                      <button
                        key={color.value}
                        type="button"
                        onClick={() => setFormData(prev => ({ ...prev, color: color.value }))}
                        className={`w-10 h-10 rounded-lg border-2 transition-all ${
                          formData.color === color.value 
                            ? 'border-gray-900 scale-110' 
                            : 'border-gray-300'
                        }`}
                        style={{ backgroundColor: color.value }}
                        title={color.label}
                      />
                    ))}
                  </div>
                </div>

                <div className="border-t pt-4">
                  <div className="flex items-center mb-3">
                    <input
                      type="checkbox"
                      name="requires_lab"
                      checked={formData.requires_lab}
                      onChange={handleInputChange}
                      className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                    />
                    <label className="ml-2 text-sm font-medium text-gray-700">
                      Membutuhkan Lab/Ruangan Khusus
                    </label>
                  </div>

                  {formData.requires_lab && (
                    <input
                      type="text"
                      name="lab_room"
                      value={formData.lab_room}
                      onChange={handleInputChange}
                      placeholder="Nama Lab/Ruangan (contoh: Lab Kimia, Lab Komputer)"
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    />
                  )}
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
                  onClick={saveSubject}
                  disabled={!formData.name || !formData.code}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {editingSubject ? 'Update' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Import Modal */}
        {showImportModal && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg">
              <div className="p-6 border-b border-gray-200 flex justify-between items-center">
                <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
                  <Upload size={24} /> Import Data
                </h3>
                <button onClick={cancelImport} className="text-gray-400 hover:text-gray-600">
                  <X size={24} />
                </button>
              </div>
              
              <div className="p-6 space-y-4">
                <p className="text-sm text-gray-600">
                  Upload file Excel (.xlsx) dari export sistem.
                </p>

                <div className="border-2 border-dashed border-gray-300 rounded-lg p-6 text-center hover:bg-gray-50 transition-colors">
                  <input
                    type="file"
                    accept=".xlsx,.xls"
                    onChange={handleFileChange}
                    className="hidden"
                    id="import-file"
                  />
                  <label htmlFor="import-file" className="cursor-pointer">
                    <Upload size={32} className="text-indigo-500 mx-auto mb-2" />
                    {fileToImport ? (
                      <p className="font-medium text-indigo-600">{fileToImport.name}</p>
                    ) : (
                      <p className="font-medium text-indigo-600">Pilih file Excel</p>
                    )}
                  </label>
                </div>
              </div>

              <div className="p-6 border-t flex gap-3">
                <button
                  onClick={cancelImport}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Batal
                </button>
                <button
                  onClick={processImport}
                  disabled={!fileToImport || loading}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  {loading ? 'Processing...' : 'Import'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation */}
        {showDeleteConfirm && subjectToDelete && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm">
              <div className="p-6 border-b">
                <h3 className="text-xl font-bold text-red-600 flex items-center gap-2">
                  <Trash2 size={24} /> Konfirmasi Hapus
                </h3>
              </div>
              
              <div className="p-6">
                <p className="text-gray-700">
                  Hapus mata pelajaran <strong>{subjectToDelete.name}</strong>?
                </p>
                <p className="text-sm text-gray-500 mt-1">Data yang dihapus tidak dapat dikembalikan</p>
              </div>

              <div className="p-6 border-t flex gap-3">
                <button
                  onClick={cancelDelete}
                  className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50"
                >
                  Batal
                </button>
                <button
                  onClick={deleteSubject}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700"
                >
                  Hapus
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Subjects Table */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Loading data mata pelajaran...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Mata Pelajaran
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Kode
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      JP
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Waktu Preferensi
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Lab
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredSubjects.map((subject) => (
                    <tr key={subject.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div 
                            className="w-10 h-10 rounded-lg flex items-center justify-center"
                            style={{ backgroundColor: subject.color || '#3B82F6' }}
                          >
                            <BookOpen className="text-white" size={20} />
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {subject.name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {new Date(subject.created_at).toLocaleDateString('id-ID')}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold bg-blue-100 text-blue-800 rounded-full">
                          {subject.code}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {subject.period_length} JP
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {subject.preferred_time === 'morning' && '🌅 Pagi'}
                        {subject.preferred_time === 'afternoon' && '🌤️ Siang'}
                        {!subject.preferred_time && '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {subject.requires_lab ? (
                          <span className="inline-flex px-2 py-1 text-xs font-semibold bg-purple-100 text-purple-800 rounded-full">
                            {subject.lab_room || 'Butuh Lab'}
                          </span>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex gap-2">
                          <button
                            onClick={() => editSubject(subject)}
                            className="text-indigo-600 hover:text-indigo-900 transition-colors p-1 rounded hover:bg-indigo-50"
                            title="Edit"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={() => initiateDelete(subject)}
                            className="text-red-600 hover:text-red-900 transition-colors p-1 rounded hover:bg-red-50"
                            title="Hapus"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredSubjects.length === 0 && (
                <div className="p-8 text-center text-gray-500">
                  <BookOpen size={48} className="mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">Tidak ada data mata pelajaran</p>
                  {searchTerm ? (
                    <p className="text-sm mt-1">Coba ubah kata kunci pencarian</p>
                  ) : (
                    <button 
                      onClick={() => setShowForm(true)}
                      className="mt-4 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors"
                    >
                      Tambah Mata Pelajaran Pertama
                    </button>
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

export default Subjects;