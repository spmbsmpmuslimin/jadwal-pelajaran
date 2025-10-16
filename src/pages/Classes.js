// src/pages/Classes.js
import React, { useState, useEffect } from 'react';
import { Plus, Search, Edit, Trash2, Users, School, Filter, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

const Classes = () => {
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [classToDelete, setClassToDelete] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    grade_level: '7',
    homeroom_teacher_id: '',
    academic_year: '2025-2026',
    room: '',
    capacity: 32,
    is_active: true
  });

  const gradeLevels = ['7', '8', '9'];
  const academicYears = ['2025-2026', '2026-2027', '2027-2028', '2028-2029', '2029-2030'];

  // Load classes and teachers
  useEffect(() => {
    loadClasses();
    loadTeachers();
  }, []);

  const loadClasses = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('classes')
        .select(`
          *,
          teachers!homeroom_teacher_id (
            id,
            name,
            code
          )
        `)
        .order('grade_level')
        .order('name');

      if (error) throw error;
      setClasses(data || []);
    } catch (error) {
      console.error('Error loading classes:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadTeachers = async () => {
    try {
      const { data, error } = await supabase
        .from('teachers')
        .select('id, name, code')
        .eq('is_active', true)
        .order('name');

      if (error) throw error;
      setTeachers(data || []);
    } catch (error) {
      console.error('Error loading teachers:', error);
    }
  };

  // Filter classes based on search
  const filteredClasses = classes.filter(classItem =>
    classItem.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    classItem.room.toLowerCase().includes(searchTerm.toLowerCase()) ||
    classItem.teachers?.name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Function untuk hitung jumlah kelas per jenjang
  const getClassCountByGrade = (gradeLevel) => {
    return classes.filter(c => c.grade_level === gradeLevel).length;
  };

  // Handle form input changes
  const handleInputChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }));
  };

  // Generate class name based on grade level
  const generateClassName = (gradeLevel) => {
    const existingClasses = classes.filter(c => c.grade_level === gradeLevel);
    const nextLetter = String.fromCharCode(65 + existingClasses.length); // A, B, C, etc.
    return `${gradeLevel}${nextLetter}`;
  };

  // Save class (create or update)
  const saveClass = async () => {
    try {
      if (editingClass) {
        const { error } = await supabase
          .from('classes')
          .update({
            ...formData,
            updated_at: new Date().toISOString()
          })
          .eq('id', editingClass.id);

        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('classes')
          .insert([formData]);

        if (error) throw error;
      }

      setShowForm(false);
      setEditingClass(null);
      setFormData({
        name: '',
        grade_level: '7',
        homeroom_teacher_id: '',
        academic_year: '2024-2025',
        room: '',
        capacity: 32,
        is_active: true
      });
      loadClasses();
    } catch (error) {
      console.error('Error saving class:', error);
      alert('Error saving class: ' + error.message);
    }
  };

  // Edit class
  const editClass = (classItem) => {
    setEditingClass(classItem);
    setFormData({
      name: classItem.name,
      grade_level: classItem.grade_level,
      homeroom_teacher_id: classItem.homeroom_teacher_id || '',
      academic_year: classItem.academic_year,
      room: classItem.room || '',
      capacity: classItem.capacity || 32,
      is_active: classItem.is_active
    });
    setShowForm(true);
  };

  // Initiate Delete - opens the confirmation modal
  const initiateDelete = (classItem) => {
    setClassToDelete(classItem);
    setShowDeleteConfirm(true);
  };

  // Delete class (executed after confirmation)
  const deleteClass = async () => {
    if (!classToDelete) return;

    try {
      const { error } = await supabase
        .from('classes')
        .delete()
        .eq('id', classToDelete.id);

      if (error) throw error;
      loadClasses();
    } catch (error) {
      console.error('Error deleting class:', error);
      alert('Error deleting class: ' + error.message);
    } finally {
      setShowDeleteConfirm(false);
      setClassToDelete(null);
    }
  };

  // Cancel form
  const cancelForm = () => {
    setShowForm(false);
    setEditingClass(null);
    setFormData({
      name: '',
      grade_level: '7',
      homeroom_teacher_id: '',
      academic_year: '2024-2025',
      room: '',
      capacity: 32,
      is_active: true
    });
  };

  // Cancel delete confirmation
  const cancelDelete = () => {
    setShowDeleteConfirm(false);
    setClassToDelete(null);
  };

  // Quick add classes for a grade level
  const quickAddClasses = async (gradeLevel) => {
    const classesToAdd = [];
    
    for (let i = 0; i < 6; i++) { // A-F
      const className = `${gradeLevel}${String.fromCharCode(65 + i)}`;
      const existingClass = classes.find(c => c.name === className && c.grade_level === gradeLevel);
      
      if (!existingClass) {
        classesToAdd.push({
          name: className,
          grade_level: gradeLevel,
          academic_year: '2024-2025',
          capacity: 32,
          is_active: true
        });
      }
    }

    if (classesToAdd.length === 0) {
      alert(`Semua kelas ${gradeLevel} sudah ada!`);
      return;
    }

    try {
      const { error } = await supabase
        .from('classes')
        .insert(classesToAdd);

      if (error) throw error;
      
      alert(`Berhasil menambahkan ${classesToAdd.length} kelas ${gradeLevel}`);
      loadClasses();
    } catch (error) {
      console.error('Error adding classes:', error);
      alert('Error adding classes: ' + error.message);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-6">
      <div className="max-w-7xl mx-auto">
        
        {/* Header */}
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <h1 className="text-3xl font-bold text-gray-800 flex items-center gap-3">
                <School className="text-indigo-600" />
                Data Kelas
              </h1>
              <p className="text-gray-600 mt-2">Kelola data kelas dan wali kelas</p>
            </div>
          </div>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 lg:grid-cols-5 gap-4 mb-6">
          {/* Total Kelas */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Total Kelas</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">{classes.length}</h3>
              </div>
              <div className="p-2 bg-blue-100 rounded-lg">
                <School className="text-blue-600" size={20} />
              </div>
            </div>
          </div>

          {/* Kelas Aktif */}
          <div className="bg-white rounded-xl shadow-lg p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Kelas Aktif</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {classes.filter(c => c.is_active).length}
                </h3>
              </div>
              <div className="p-2 bg-green-100 rounded-lg">
                <School className="text-green-600" size={20} />
              </div>
            </div>
          </div>

          {/* Stats untuk SMP (7, 8, 9 doang) */}
          {gradeLevels.map(grade => (
            <div key={grade} className="bg-white rounded-xl shadow-lg p-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm">Kelas {grade}</p>
                  <h3 className="text-2xl font-bold text-gray-900 mt-1">
                    {getClassCountByGrade(grade)}
                  </h3>
                </div>
                <div className={`p-2 rounded-lg ${
                  grade === '7' ? 'bg-purple-100' :
                  grade === '8' ? 'bg-orange-100' :
                  'bg-pink-100'
                }`}>
                  <School className={
                    grade === '7' ? 'text-purple-600' :
                    grade === '8' ? 'text-orange-600' :
                    'text-pink-600'
                  } size={20} />
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* ✅ PERBAIKAN: Gabung Action Buttons dan Aksi Cepat dalam satu section */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-gray-800 mb-2">Aksi Cepat</h2>
              <p className="text-gray-600 text-sm">Tambahkan beberapa kelas sekaligus</p>
            </div>
            
            <div className="flex flex-col sm:flex-row gap-3">
              {/* Tombol Aksi Cepat */}
              <div className="flex flex-wrap gap-2">
                {gradeLevels.map(grade => (
                  <button
                    key={grade}
                    onClick={() => quickAddClasses(grade)}
                    className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors text-sm"
                  >
                    <Plus size={16} />
                    Kelas {grade} A-F
                  </button>
                ))}
              </div>

              {/* Tombol Tambah Manual */}
              <button 
                onClick={() => setShowForm(true)}
                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm whitespace-nowrap"
              >
                <Plus size={16} />
                Tambah Kelas Manual
              </button>
            </div>
          </div>
        </div>

        {/* Search and Filters */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex-1 w-full md:w-auto">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
                <input
                  type="text"
                  placeholder="Cari kelas berdasarkan nama, ruangan, atau wali kelas..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                />
              </div>
            </div>
            
            <div className="flex gap-2">
              <button className="flex items-center gap-2 px-4 py-3 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors">
                <Filter size={16} />
                Filter
              </button>
            </div>
          </div>
        </div>

        {/* Class Form Modal */}
        {showForm && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-xl font-bold text-gray-900">
                  {editingClass ? 'Edit Kelas' : 'Tambah Kelas Baru'}
                </h3>
              </div>
              
              <div className="p-6 space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Nama Kelas *
                  </label>
                  <input
                    type="text"
                    name="name"
                    value={formData.name}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Contoh: 7A, 8B, 9C"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Jenjang *
                  </label>
                  <select
                    name="grade_level"
                    value={formData.grade_level}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  >
                    {gradeLevels.map(grade => (
                      <option key={grade} value={grade}>Kelas {grade}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Tahun Ajaran *
                  </label>
                  <select
                    name="academic_year"
                    value={formData.academic_year}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  >
                    {academicYears.map(year => (
                      <option key={year} value={year}>{year}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Wali Kelas
                  </label>
                  <select
                    name="homeroom_teacher_id"
                    value={formData.homeroom_teacher_id}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                  >
                    <option value="">Pilih Wali Kelas</option>
                    {teachers.map(teacher => (
                      <option key={teacher.id} value={teacher.id}>
                        {teacher.name} ({teacher.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Ruangan
                  </label>
                  <input
                    type="text"
                    name="room"
                    value={formData.room}
                    onChange={handleInputChange}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                    placeholder="Contoh: R.701, Lab. IPA"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Jumlah Siswa
                  </label>
                  <input
                    type="number"
                    name="capacity"
                    value={formData.capacity}
                    onChange={handleInputChange}
                    min="1"
                    max="50"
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
                    Kelas Aktif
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
                  onClick={saveClass}
                  disabled={!formData.name}
                  className="flex-1 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {editingClass ? 'Update' : 'Simpan'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* DELETE CONFIRMATION MODAL */}
        {showDeleteConfirm && classToDelete && (
          <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-xl shadow-2xl w-full max-w-sm">
              <div className="p-6 border-b border-gray-200">
                <h3 className="text-xl font-bold text-red-600 flex items-center gap-2">
                  <Trash2 size={24} />
                  Konfirmasi Hapus
                </h3>
              </div>
              
              <div className="p-6 space-y-4">
                <p className="text-gray-700">
                  Anda yakin ingin menghapus kelas 
                  <span className="font-bold text-gray-900"> {classToDelete.name}</span>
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
                  onClick={deleteClass}
                  className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                >
                  Ya, Hapus
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Classes Table */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          {loading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-indigo-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Memuat data kelas...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Kelas
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Jenjang
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Wali Kelas
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Ruangan
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Jumlah Siswa
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-4 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {filteredClasses.map((classItem) => (
                    <tr key={classItem.id} className="hover:bg-gray-50">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center">
                          <div className="w-10 h-10 bg-indigo-100 rounded-lg flex items-center justify-center">
                            <School className="text-indigo-600" size={20} />
                          </div>
                          <div className="ml-4">
                            <div className="text-sm font-medium text-gray-900">
                              {classItem.name}
                            </div>
                            <div className="text-sm text-gray-500">
                              {classItem.academic_year}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold bg-blue-100 text-blue-800 rounded-full">
                          Kelas {classItem.grade_level}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {classItem.teachers ? (
                          <div>
                            <div className="font-medium">{classItem.teachers.name}</div>
                            <div className="text-gray-500 text-xs">{classItem.teachers.code}</div>
                          </div>
                        ) : (
                          <span className="text-gray-400">-</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {classItem.room || '-'}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        {classItem.capacity} siswa
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                          classItem.is_active 
                            ? 'bg-green-100 text-green-800' 
                            : 'bg-red-100 text-red-800'
                        }`}>
                          {classItem.is_active ? 'Aktif' : 'Non-Aktif'}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex gap-2">
                          <button
                            onClick={() => editClass(classItem)}
                            className="text-indigo-600 hover:text-indigo-900 transition-colors"
                          >
                            <Edit size={16} />
                          </button>
                          <button
                            onClick={() => initiateDelete(classItem)}
                            className="text-red-600 hover:text-red-900 transition-colors"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {filteredClasses.length === 0 && (
                <div className="p-8 text-center text-gray-500">
                  <School size={48} className="mx-auto mb-4 opacity-50" />
                  <p>Tidak ada data kelas yang ditemukan.</p>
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

export default Classes;