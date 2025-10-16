// src/pages/Dashboard.js
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, Clock, Users, BookOpen, AlertCircle, TrendingUp, School, UserCheck } from 'lucide-react';
import { supabase } from '../lib/supabase';

const Dashboard = () => {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    totalTeachers: 0,
    totalSubjects: 0,
    totalClasses: 0,
    totalSlotsToday: 0,
    activeTeachers: 0,
    todaySchedules: []
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      
      // Load total teachers
      const { count: teachersCount, error: teachersError } = await supabase
        .from('teachers')
        .select('*', { count: 'exact', head: true });
      
      if (teachersError) throw teachersError;

      // Load active teachers
      const { count: activeTeachersCount, error: activeTeachersError } = await supabase
        .from('teachers')
        .select('*', { count: 'exact', head: true })
        .eq('is_active', true);
      
      if (activeTeachersError) throw activeTeachersError;

      // Load total subjects
      const { count: subjectsCount, error: subjectsError } = await supabase
        .from('subjects')
        .select('*', { count: 'exact', head: true });
      
      if (subjectsError) throw subjectsError;

      // Load total classes
      const { count: classesCount, error: classesError } = await supabase
        .from('classes')
        .select('*', { count: 'exact', head: true });
      
      if (classesError) throw classesError;

      // Load today's schedules
      const { data: todaySchedules, error: schedulesError } = await supabase
        .from('time_slots')
        .select('*')
        .eq('day', getTodayDay())
        .order('slot_index', { ascending: true });

      if (schedulesError) throw schedulesError;

      // Filter out break slots and count only teaching slots
      const teachingSlotsToday = todaySchedules?.filter(slot => !slot.is_break) || [];
      
      // Format schedules with proper duration
      const formattedSchedules = todaySchedules?.map(slot => ({
        ...slot,
        duration: slot.duration || (slot.is_break ? 15 : 30)
      })) || [];

      setStats({
        totalTeachers: teachersCount || 0,
        totalSubjects: subjectsCount || 0,
        totalClasses: classesCount || 0,
        totalSlotsToday: teachingSlotsToday.length,
        activeTeachers: activeTeachersCount || 0,
        todaySchedules: formattedSchedules
      });

    } catch (error) {
      console.error('Error loading dashboard data:', error);
    } finally {
      setLoading(false);
    }
  };

  const getTodayDay = () => {
    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'];
    const todayIndex = new Date().getDay();
    return days[(todayIndex + 6) % 7] || 'monday';
  };

  const getTodayDate = () => {
    const options = { 
      weekday: 'long', 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    };
    return new Date().toLocaleDateString('id-ID', options);
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-4">
        <div className="max-w-7xl mx-auto">
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-blue-50 p-4">
      <div className="max-w-7xl mx-auto">
        
        {/* Header - COMPACT */}
        <div className="mb-4">
          <h1 className="text-xl font-bold text-gray-900">Dashboard Kurikulum</h1>
          <p className="text-gray-600 text-xs mt-0.5">Selamat datang, Wakasek Kurikulum! 👋</p>
        </div>

        {/* Stats Grid - COMPACT */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
          {/* Total Guru */}
          <div className="bg-white rounded-lg shadow p-3 border-l-4 border-blue-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-xs">Total Guru</p>
                <h3 className="text-2xl font-bold text-gray-900">{stats.totalTeachers}</h3>
              </div>
              <div className="p-2 bg-blue-100 rounded-lg">
                <Users className="text-blue-600" size={20} />
              </div>
            </div>
            <div className="flex items-center gap-1 mt-1">
              <TrendingUp size={12} className="text-green-500" />
              <span className="text-green-600 text-xs">{stats.activeTeachers} aktif</span>
            </div>
          </div>

          {/* Total Mapel */}
          <div className="bg-white rounded-lg shadow p-3 border-l-4 border-green-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-xs">Mata Pelajaran</p>
                <h3 className="text-2xl font-bold text-gray-900">{stats.totalSubjects}</h3>
              </div>
              <div className="p-2 bg-green-100 rounded-lg">
                <BookOpen className="text-green-600" size={20} />
              </div>
            </div>
          </div>

          {/* Total Kelas */}
          <div className="bg-white rounded-lg shadow p-3 border-l-4 border-purple-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-xs">Kelas Aktif</p>
                <h3 className="text-2xl font-bold text-gray-900">{stats.totalClasses}</h3>
              </div>
              <div className="p-2 bg-purple-100 rounded-lg">
                <School className="text-purple-600" size={20} />
              </div>
            </div>
          </div>

          {/* Jadwal Hari Ini */}
          <div className="bg-white rounded-lg shadow p-3 border-l-4 border-orange-500">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-gray-600 text-xs">JP Hari Ini</p>
                <h3 className="text-2xl font-bold text-gray-900">{stats.totalSlotsToday}</h3>
              </div>
              <div className="p-2 bg-orange-100 rounded-lg">
                <Clock className="text-orange-600" size={20} />
              </div>
            </div>
          </div>
        </div>

        {/* Main Content Grid - COMPACT */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
          
          {/* Jadwal Hari Ini - COMPACT */}
          <div className="lg:col-span-2 bg-white rounded-lg shadow p-4">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-base font-bold text-gray-900">Jadwal Hari Ini</h2>
              <div className="flex items-center gap-2 bg-blue-50 text-blue-700 px-2 py-1 rounded-full text-xs">
                <Calendar size={12} />
                <span className="font-medium">{getTodayDate()}</span>
              </div>
            </div>
            
            <div className="space-y-2">
              {stats.todaySchedules.length > 0 ? (
                stats.todaySchedules.map((slot, index) => (
                  <div key={index} className="flex items-center justify-between p-2.5 bg-gray-50 rounded-lg">
                    <div className="flex items-center gap-2.5">
                      <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                        slot.is_break ? 'bg-yellow-100' : 'bg-blue-100'
                      }`}>
                        <span className={`font-bold text-sm ${
                          slot.is_break ? 'text-yellow-600' : 'text-blue-600'
                        }`}>
                          {slot.slot_index}
                        </span>
                      </div>
                      <div>
                        <h4 className="font-semibold text-gray-900 text-sm">
                          {slot.is_break ? slot.label || 'Istirahat' : `JP ${slot.slot_index}`}
                        </h4>
                        <p className="text-gray-600 text-xs">
                          {slot.start_time} - {slot.end_time}
                          {!slot.is_break && ` • ${slot.duration} menit`}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${
                        slot.is_break 
                          ? 'bg-yellow-100 text-yellow-700' 
                          : 'bg-green-100 text-green-700'
                      }`}>
                        {slot.is_break ? 'Istirahat' : 'Pelajaran'}
                      </span>
                    </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-gray-500">
                  <Calendar size={32} className="mx-auto mb-2 opacity-50" />
                  <p className="text-sm">Tidak ada jadwal untuk hari ini</p>
                  <p className="text-xs mt-1">Atur time slots terlebih dahulu</p>
                </div>
              )}
            </div>
          </div>

          {/* Quick Actions & Recent Activities - COMPACT */}
          <div className="space-y-3">
            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow p-3">
              <h2 className="text-base font-bold text-gray-900 mb-2">Aksi Cepat</h2>
              <div className="space-y-1.5">
                <button 
                  onClick={() => navigate('/time-slot-builder')}
                  className="w-full flex items-center gap-2 p-2 bg-blue-50 text-blue-700 rounded-lg hover:bg-blue-100 transition-colors text-left text-sm"
                >
                  <Calendar size={16} />
                  <span className="font-medium">Atur Time Slots</span>
                </button>
                
                <button 
                  onClick={() => navigate('/teachers')}
                  className="w-full flex items-center gap-2 p-2 bg-green-50 text-green-700 rounded-lg hover:bg-green-100 transition-colors text-left text-sm"
                >
                  <Users size={16} />
                  <span className="font-medium">Kelola Guru</span>
                </button>

                <button 
                  onClick={() => navigate('/teacher-assignments')}
                  className="w-full flex items-center gap-2 p-2 bg-indigo-50 text-indigo-700 rounded-lg hover:bg-indigo-100 transition-colors text-left text-sm"
                >
                  <UserCheck size={16} />
                  <span className="font-medium">Penugasan Guru</span>
                </button>
                
                <button 
                  onClick={() => navigate('/subjects')}
                  className="w-full flex items-center gap-2 p-2 bg-purple-50 text-purple-700 rounded-lg hover:bg-purple-100 transition-colors text-left text-sm"
                >
                  <BookOpen size={16} />
                  <span className="font-medium">Data Mapel</span>
                </button>

                <button 
                  onClick={() => navigate('/classes')}
                  className="w-full flex items-center gap-2 p-2 bg-orange-50 text-orange-700 rounded-lg hover:bg-orange-100 transition-colors text-left text-sm"
                >
                  <School size={16} />
                  <span className="font-medium">Data Kelas</span>
                </button>
              </div>
            </div>

            {/* Recent Activities - COMPACT */}
            <div className="bg-white rounded-lg shadow p-3">
              <h2 className="text-base font-bold text-gray-900 mb-2">Aktivitas Terbaru</h2>
              <div className="space-y-1.5">
                {stats.totalSlotsToday === 0 && (
                  <div className="flex items-start gap-2 p-2 bg-yellow-50 rounded-lg text-xs">
                    <AlertCircle size={14} className="text-yellow-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-yellow-800">Time Slots belum di-set</p>
                      <p className="text-yellow-700">Atur jadwal pelajaran terlebih dahulu</p>
                    </div>
                  </div>
                )}
                {stats.totalTeachers === 0 && (
                  <div className="flex items-start gap-2 p-2 bg-red-50 rounded-lg text-xs">
                    <AlertCircle size={14} className="text-red-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-red-800">Data Guru kosong</p>
                      <p className="text-red-700">Tambahkan data guru terlebih dahulu</p>
                    </div>
                  </div>
                )}
                {stats.totalSubjects === 0 && (
                  <div className="flex items-start gap-2 p-2 bg-blue-50 rounded-lg text-xs">
                    <AlertCircle size={14} className="text-blue-600 mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="font-medium text-blue-800">Data Mapel kosong</p>
                      <p className="text-blue-700">Tambahkan mata pelajaran</p>
                    </div>
                  </div>
                )}
                
                {/* Sample recent activities */}
                <div className="flex items-start gap-2 p-2 bg-gray-50 rounded-lg text-xs">
                  <div className="w-2 h-2 bg-green-500 rounded-full mt-1.5 flex-shrink-0"></div>
                  <div>
                    <p className="font-medium text-gray-800">Sistem siap digunakan</p>
                    <p className="text-gray-600">Semua modul telah terkonfigurasi</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;