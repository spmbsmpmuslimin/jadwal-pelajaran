import React, { useState, useEffect } from 'react';
import { 
  Download, Upload, Trash2, RefreshCw, 
  Shield, Database, Clock, AlertTriangle 
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { createClient } from '@supabase/supabase-js'; // ← IMPORT INI
import * as ExcelJS from 'exceljs';
import { saveAs } from 'file-saver'; 

// BUAT CLIENT ADMIN DENGAN SERVICE ROLE KEY
const supabaseAdmin = createClient(
  process.env.REACT_APP_SUPABASE_URL,
  process.env.REACT_APP_SUPABASE_SERVICE_ROLE_KEY
);

const BackupManager = () => {
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selectedTable, setSelectedTable] = useState('subjects');
  const [notes, setNotes] = useState('');

  const tables = [
    { value: 'subjects', label: 'Mata Pelajaran' },
    { value: 'teacher_assignments', label: 'Penugasan Guru' },
    { value: 'teachers', label: 'Data Guru' },
    { value: 'classes', label: 'Data Kelas' }
  ];

  // Load backup list
  const loadBackups = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .rpc('get_backup_list');
      
      if (error) throw error;
      setBackups(data || []);
    } catch (error) {
      console.error('Error loading backups:', error);
      alert('Error loading backups: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Create backup
  const createBackup = async () => {
    if (!selectedTable) {
      alert('Pilih tabel terlebih dahulu!');
      return;
    }

    setLoading(true);
    try {
      const { data, error } = await supabase
        .rpc('advanced_backup_table', {
          target_table: selectedTable,
          p_notes: notes || `Backup manual - ${new Date().toLocaleString()}`
        });

      if (error) throw error;
      
      alert(`Backup berhasil!\n${data.backup_name}`);
      setNotes('');
      loadBackups();
    } catch (error) {
      console.error('Error creating backup:', error);
      alert('Error creating backup: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Restore backup - PAKE supabaseAdmin
  const restoreBackup = async (backupName, restoreMode = 'overwrite') => {
    if (!window.confirm(`Restore dari ${backupName}? Data saat ini akan ${restoreMode === 'overwrite' ? 'digantikan' : 'digabungkan'}.`)) {
      return;
    }

    setLoading(true);
    try {
      // PAKE supabaseAdmin UNTUK RESTORE (BIAR BISA DELETE/TRUNCATE)
      const { data, error } = await supabaseAdmin
        .rpc('smart_restore', {
          backup_table_name: backupName,
          restore_mode: restoreMode
        });

      if (error) throw error;
      
      alert('Restore berhasil! ' + data.message);
      loadBackups();
    } catch (error) {
      console.error('Error restoring backup:', error);
      alert('Error restoring backup: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Cleanup expired backups
  const cleanupBackups = async () => {
    if (!window.confirm('Bersihkan backup yang sudah expired?')) return;

    setLoading(true);
    try {
      const { data, error } = await supabase
        .rpc('cleanup_expired_backups');

      if (error) throw error;
      
      alert(`Cleanup berhasil! ${data.deleted_count} backup dihapus.`);
      loadBackups();
    } catch (error) {
      console.error('Error cleaning up backups:', error);
      alert('Error cleaning up backups: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // Format file size
  const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  useEffect(() => {
    loadBackups();
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-6">
      <div className="max-w-6xl mx-auto">
        
        {/* Header */}
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
            <Shield className="text-green-600" />
            Backup & Recovery System
          </h1>
          <p className="text-gray-600 mt-2">
            Kelola backup data dan restore point untuk keamanan data
          </p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Total Backup</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {backups.length}
                </h3>
              </div>
              <div className="p-3 bg-blue-100 rounded-lg">
                <Database className="text-blue-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Active Backup</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {backups.filter(b => b.status === 'active').length}
                </h3>
              </div>
              <div className="p-3 bg-green-100 rounded-lg">
                <Shield className="text-green-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Total Size</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {formatFileSize(backups.reduce((sum, b) => sum + (b.backup_size || 0), 0))}
                </h3>
              </div>
              <div className="p-3 bg-purple-100 rounded-lg">
                <Database className="text-purple-600" size={24} />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl shadow-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-sm">Expired Soon</p>
                <h3 className="text-2xl font-bold text-gray-900 mt-1">
                  {backups.filter(b => 
                    new Date(b.expires_at) < new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
                  ).length}
                </h3>
              </div>
              <div className="p-3 bg-orange-100 rounded-lg">
                <Clock className="text-orange-600" size={24} />
              </div>
            </div>
          </div>
        </div>

        {/* Action Section */}
        <div className="bg-white rounded-xl shadow-lg p-6 mb-6">
          <h3 className="text-lg font-semibold text-gray-900 mb-4">
            Buat Backup Baru
          </h3>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Pilih Tabel
              </label>
              <select
                value={selectedTable}
                onChange={(e) => setSelectedTable(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              >
                {tables.map(table => (
                  <option key={table.value} value={table.value}>
                    {table.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Deskripsi backup..."
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
              />
            </div>

            <div className="flex items-end">
              <button
                onClick={createBackup}
                disabled={loading}
                className="flex items-center gap-2 px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors disabled:opacity-50 w-full justify-center"
              >
                <Download size={20} />
                {loading ? 'Creating Backup...' : 'Buat Backup'}
              </button>
            </div>
          </div>

          <div className="flex gap-3">
            <button
              onClick={loadBackups}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors"
            >
              <RefreshCw size={16} />
              Refresh
            </button>

            <button
              onClick={cleanupBackups}
              className="flex items-center gap-2 px-4 py-2 border border-red-300 text-red-600 rounded-lg hover:bg-red-50 transition-colors"
            >
              <Trash2 size={16} />
              Cleanup Expired
            </button>
          </div>
        </div>

        {/* Backup List */}
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="p-6 border-b border-gray-200">
            <h3 className="text-lg font-semibold text-gray-900">
              Daftar Backup ({backups.length})
            </h3>
          </div>

          {loading ? (
            <div className="p-8 text-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-green-600 mx-auto"></div>
              <p className="mt-2 text-gray-600">Loading backup data...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Backup
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Tabel
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Size & Rows
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Created
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Aksi
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {backups.map((backup) => (
                    <tr key={backup.backup_name} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-gray-900">
                          {backup.backup_name}
                        </div>
                        <div className="text-sm text-gray-500">
                          {backup.notes}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className="inline-flex px-2 py-1 text-xs font-semibold bg-blue-100 text-blue-800 rounded-full">
                          {backup.table_name}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <div>{formatFileSize(backup.backup_size || 0)}</div>
                        <div className="text-gray-500">{backup.row_count} rows</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                        <div>{new Date(backup.created_at).toLocaleDateString('id-ID')}</div>
                        <div className="text-gray-500">{backup.age_days} hari lalu</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {backup.status === 'active' ? (
                          <span className="inline-flex px-2 py-1 text-xs font-semibold bg-green-100 text-green-800 rounded-full">
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-1 text-xs font-semibold bg-red-100 text-red-800 rounded-full">
                            Expired
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex gap-2">
                          <button
                            onClick={() => restoreBackup(backup.backup_name, 'overwrite')}
                            disabled={backup.status !== 'active'}
                            className="text-green-600 hover:text-green-900 transition-colors p-1 rounded hover:bg-green-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Restore (Overwrite)"
                          >
                            <Upload size={16} />
                          </button>
                          <button
                            onClick={() => restoreBackup(backup.backup_name, 'merge')}
                            disabled={backup.status !== 'active'}
                            className="text-blue-600 hover:text-blue-900 transition-colors p-1 rounded hover:bg-blue-50 disabled:opacity-50 disabled:cursor-not-allowed"
                            title="Restore (Merge)"
                          >
                            <Download size={16} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {backups.length === 0 && (
                <div className="p-8 text-center text-gray-500">
                  <Database size={48} className="mx-auto mb-4 opacity-50" />
                  <p className="text-lg font-medium">Belum ada backup</p>
                  <p className="text-sm mt-1">Buat backup pertama untuk mengamankan data</p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Warning Section */}
        <div className="mt-6 bg-yellow-50 border border-yellow-200 rounded-xl p-6">
          <div className="flex items-start gap-3">
            <AlertTriangle className="text-yellow-600 mt-0.5" size={20} />
            <div>
              <h4 className="font-semibold text-yellow-800">Peringatan Keamanan</h4>
              <p className="text-yellow-700 text-sm mt-1">
                • Selalu buat backup sebelum melakukan operasi berbahaya seperti UPDATE atau DELETE massal<br/>
                • Backup akan expired otomatis setelah 30 hari<br/>
                • Restore mode 'Overwrite' akan mengganti semua data yang ada<br/>
                • Pastikan memiliki backup terbaru sebelum melakukan restore
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default BackupManager;