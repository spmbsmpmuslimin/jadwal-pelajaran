// src/components/ScheduleViewer.js
import React, { useState, useEffect } from 'react';
import { Calendar, Eye, RefreshCw, School, Users, BookOpen, AlertCircle, Layout, Grid, User } from 'lucide-react';
import { supabase } from "../../lib/supabase";

const ScheduleViewer = ({ academicYear = { year: '2025/2026' } }) => {
  const [schedule, setSchedule] = useState({});
  const [classes, setClasses] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [timeSlots, setTimeSlots] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [selectedView, setSelectedView] = useState('jenjang');
  const [selectedJenjang, setSelectedJenjang] = useState('7');
  const [selectedKelas, setSelectedKelas] = useState('');
  const [selectedGuru, setSelectedGuru] = useState('');

  const hariList = ['senin', 'selasa', 'rabu', 'kamis', 'jumat'];
  const hariLabels = {
    senin: 'SENIN',
    selasa: 'SELASA',
    rabu: 'RABU',
    kamis: 'KAMIS',
    jumat: 'JUMAT'
  };

  const dayMapping = {
    'monday': 'senin',
    'tuesday': 'selasa',
    'wednesday': 'rabu',
    'thursday': 'kamis',
    'friday': 'jumat'
  };

  useEffect(() => {
    if (academicYear && academicYear.year) {
      loadScheduleData();
    } else {
      setLoading(false);
    }
  }, [academicYear]);

  const loadScheduleData = async () => {
    try {
      setLoading(true);
      setError(null);

      const { data: schedulesData, error: schedError } = await supabase
        .from('schedules')
        .select('*')
        .eq('academic_year', academicYear.year)
        .eq('semester', 'odd');

      if (schedError) throw schedError;

      const [classesRes, teachersRes, subjectsRes, timeSlotsRes] = await Promise.all([
        supabase.from('classes').select('*').eq('academic_year', academicYear.year).eq('is_active', true),
        supabase.from('teachers').select('*').eq('is_active', true),
        supabase.from('subjects').select('*'),
        supabase.from('time_slots').select('*').eq('academic_year', academicYear.year).eq('is_active', true).order('slot_index')
      ]);

      if (classesRes.error) throw classesRes.error;
      if (teachersRes.error) throw teachersRes.error;
      if (subjectsRes.error) throw subjectsRes.error;
      if (timeSlotsRes.error) throw timeSlotsRes.error;

      setClasses(classesRes.data || []);
      setTeachers(teachersRes.data || []);
      setSubjects(subjectsRes.data || []);
      setTimeSlots(timeSlotsRes.data || []);

      const transformedSchedule = transformScheduleData(schedulesData || []);
      setSchedule(transformedSchedule);

    } catch (error) {
      console.error('Error loading schedule:', error);
      setError(error.message);
    } finally {
      setLoading(false);
    }
  };

  const transformScheduleData = (flatData) => {
    const schedule = {};

    flatData.forEach((item) => {
      const classId = item.class_id;
      const day = dayMapping[item.day] || item.day;
      const slotIndex = item.slot_index;

      if (!schedule[classId]) schedule[classId] = {};
      if (!schedule[classId][day]) schedule[classId][day] = {};

      schedule[classId][day][slotIndex] = {
        teacher_id: item.teacher_id,
        subject_id: item.subject_id,
        assignment_id: item.assignment_id,
        time_slot: item.time_slot,
        is_locked: item.is_locked
      };
    });

    return schedule;
  };

  const getGuruNama = (guruId) => {
    const guru = teachers.find(t => t.id === guruId);
    return guru?.name || '-';
  };

  const getGuruKode = (guruId) => {
    const guru = teachers.find(t => t.id === guruId);
    return guru?.code || guru?.id?.toString().slice(0, 8) || '-';
  };

  const getMapelNama = (mapelId) => {
    const mapel = subjects.find(s => s.id === mapelId);
    return mapel?.name || '-';
  };

  const getKelasNama = (kelasId) => {
    const kelas = classes.find(k => k.id === kelasId);
    return kelas?.name || '-';
  };

  // ✅ FIX: Tambah parameter day
  const getTimeSlotInfo = (slotIndex, day) => {
    const englishDay = Object.keys(dayMapping).find(key => dayMapping[key] === day);
    const slot = timeSlots.find(s => 
      s.slot_index === slotIndex && 
      s.day === (englishDay || day)
    );
    return slot || null;
  };

  const getClassesByGrade = (grade) => {
    return classes
      .filter(k => k.grade_level?.toString() === grade.toString())
      .sort((a, b) => a.name.localeCompare(b.name));
  };

  const getUniqueSlots = () => {
    const slots = timeSlots
      .reduce((acc, slot) => {
        if (!acc.find(s => s.slot_index === slot.slot_index)) {
          acc.push(slot);
        }
        return acc;
      }, [])
      .sort((a, b) => a.slot_index - b.slot_index);
    return slots;
  };

  const getSpecialEvent = (hari, slotIndex) => {
    if (hari === 'senin' && slotIndex === 1) {
      return { type: 'upacara', label: 'UPACARA' };
    }
    return null;
  };

  // ✅ PERBAIKAN 1: View Per Jenjang - ganti kode mapel jadi format 'Nama Guru - Mapel'
  const renderViewJenjang = () => {
    if (!selectedJenjang) {
      return (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-8 text-center">
          <School className="w-12 h-12 text-yellow-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-yellow-800 mb-2">Pilih Jenjang</h3>
          <p className="text-yellow-700">Silakan pilih jenjang untuk melihat jadwal</p>
        </div>
      );
    }

    const kelasJenjang = getClassesByGrade(selectedJenjang);
    
    if (kelasJenjang.length === 0) {
      return (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
          <Calendar className="w-12 h-12 text-gray-300 mx-auto mb-4" />
          <p className="text-gray-500">Tidak ada kelas untuk Jenjang {selectedJenjang}</p>
        </div>
      );
    }

    const uniqueSlots = getUniqueSlots();

    return (
      <div className="space-y-6">
        <div className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-lg p-4 text-white text-center">
          <h3 className="font-bold text-lg mb-1">JADWAL PELAJARAN KELAS {selectedJenjang}</h3>
          <p className="text-sm opacity-90">SMP MUSLIMIN CILILIN - TAHUN PELAJARAN {academicYear?.year}</p>
        </div>

        {hariList.map(hari => (
          <div key={hari} className="bg-white rounded-lg border border-gray-300 overflow-hidden shadow-sm">
            <div className="bg-purple-600 text-white px-4 py-2 font-bold text-center text-sm">
              {hariLabels[hari]}
            </div>
            
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="border border-gray-300 px-2 py-2 text-center font-semibold w-12">JAM KE</th>
                    <th className="border border-gray-300 px-2 py-2 text-center font-semibold w-20">WAKTU</th>
                    {kelasJenjang.map(kelas => (
                      <th key={kelas.id} className="border border-gray-300 px-2 py-2 text-center font-semibold bg-blue-500 text-white min-w-[120px]">
                        {kelas.name}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {uniqueSlots.map(slot => {
                    const timeInfo = getTimeSlotInfo(slot.slot_index, hari);
                    const isBreak = timeInfo?.is_break;
                    const specialEvent = getSpecialEvent(hari, slot.slot_index);
                    
                    if (specialEvent) {
                      return (
                        <tr key={slot.slot_index} className="bg-red-50">
                          <td className="border border-gray-300 px-2 py-2 text-center font-semibold bg-gray-50">
                            {slot.slot_index}
                          </td>
                          <td className="border border-gray-300 px-2 py-1 text-center bg-gray-50">
                            <div className="text-xs">{timeInfo?.start_time || '-'}</div>
                            <div className="text-xs">{timeInfo?.end_time || '-'}</div>
                          </td>
                          <td colSpan={kelasJenjang.length} className="border border-gray-300 px-2 py-3 text-center font-bold text-red-700 bg-red-100">
                            🚩 {specialEvent.label}
                          </td>
                        </tr>
                      );
                    }

                    if (isBreak) {
                      return (
                        <tr key={slot.slot_index} className="bg-yellow-50">
                          <td className="border border-gray-300 px-2 py-2 text-center bg-gray-50"></td>
                          <td className="border border-gray-300 px-2 py-1 text-center bg-gray-50">
                            <div className="text-xs">{timeInfo?.start_time || '-'}</div>
                            <div className="text-xs">{timeInfo?.end_time || '-'}</div>
                          </td>
                          <td colSpan={kelasJenjang.length} className="border border-gray-300 px-2 py-3 text-center font-semibold text-yellow-700 bg-yellow-100">
                            ISTIRAHAT
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={slot.slot_index} className="hover:bg-gray-50">
                        <td className="border border-gray-300 px-2 py-2 text-center font-semibold bg-gray-50">
                          {slot.slot_index}
                        </td>
                        <td className="border border-gray-300 px-2 py-1 text-center bg-gray-50">
                          <div className="text-xs">{timeInfo?.start_time || '-'}</div>
                          <div className="text-xs">{timeInfo?.end_time || '-'}</div>
                        </td>
                        {kelasJenjang.map(kelas => {
                          const jadwal = schedule[kelas.id]?.[hari]?.[slot.slot_index];
                          return (
                            <td key={kelas.id} className="border border-gray-300 px-2 py-2 text-center">
                              {jadwal?.teacher_id ? (
                                <div className="text-center p-1">
                                  <div className="font-semibold text-gray-800 text-xs leading-tight mb-1">
                                    {getGuruNama(jadwal.teacher_id)}
                                  </div>
                                  <div className="text-gray-600 text-xs leading-tight bg-blue-50 rounded px-1 py-0.5">
                                    {getMapelNama(jadwal.subject_id)}
                                  </div>
                                </div>
                              ) : (
                                <span className="text-gray-300">-</span>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        ))}

        <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
          <h4 className="font-semibold text-gray-700 mb-3 text-sm">KETERANGAN:</h4>
          <div className="flex flex-wrap gap-4 text-xs">
            <div className="flex items-center gap-2">
              <div className="text-center">
                <div className="font-semibold text-gray-800 text-xs">Nama Guru</div>
                <div className="text-gray-600 text-xs bg-blue-50 rounded px-1">Mata Pelajaran</div>
              </div>
              <span className="text-gray-600">= Format tampilan jadwal</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block px-2 py-1 bg-red-100 text-red-700 rounded font-bold">UPACARA</span>
              <span className="text-gray-600">= Upacara Bendera (Senin jam 1)</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block px-2 py-1 bg-yellow-100 text-yellow-700 rounded font-bold">ISTIRAHAT</span>
              <span className="text-gray-600">= Waktu Istirahat</span>
            </div>
          </div>
        </div>
      </div>
    );
  };

  // ✅ PERBAIKAN 2: View Per Guru - ubah layout jadi horizontal seperti per kelas
  const renderViewGuru = () => {
    if (!selectedGuru) {
      return (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-8 text-center">
          <User className="w-12 h-12 text-yellow-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-yellow-800 mb-2">Pilih Guru</h3>
          <p className="text-yellow-700">Silakan pilih guru untuk melihat jadwal mengajar</p>
        </div>
      );
    }

    const guruSchedule = {};
    
    Object.entries(schedule).forEach(([kelasId, kelasData]) => {
      Object.entries(kelasData).forEach(([hari, hariData]) => {
        Object.entries(hariData).forEach(([slotIndex, jadwal]) => {
          if (jadwal.teacher_id === selectedGuru) {
            if (!guruSchedule[hari]) guruSchedule[hari] = {};
            if (!guruSchedule[hari][slotIndex]) guruSchedule[hari][slotIndex] = [];
            guruSchedule[hari][slotIndex].push({
              kelasId,
              kelasNama: getKelasNama(kelasId),
              ...jadwal
            });
          }
        });
      });
    });

    const guru = teachers.find(t => t.id === selectedGuru);
    const uniqueSlots = getUniqueSlots();

    return (
      <div className="bg-white rounded-lg border border-gray-300 overflow-hidden shadow-sm">
        <div className="bg-gradient-to-r from-green-500 to-teal-600 text-white px-6 py-4">
          <h3 className="font-bold text-lg">👨‍🏫 Jadwal Mengajar - {guru?.name || 'Guru'}</h3>
          <p className="text-sm opacity-90">Kode: {getGuruKode(selectedGuru)} | SMP Muslimin Cililin - Tahun Pelajaran {academicYear?.year}</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 px-3 py-2 text-center font-semibold w-20 sticky left-0 bg-gray-100 z-10">
                  JAM KE-
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center font-semibold w-24">
                  WAKTU
                </th>
                {hariList.map(hari => (
                  <th key={hari} className="border border-gray-300 px-3 py-2 text-center font-semibold bg-green-600 text-white min-w-[150px]">
                    {hariLabels[hari]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {uniqueSlots.map(slot => {
                const timeInfo = getTimeSlotInfo(slot.slot_index, 'senin');
                const isBreak = timeInfo?.is_break;

                if (isBreak) {
                  return (
                    <tr key={slot.slot_index} className="bg-yellow-50">
                      <td className="border border-gray-300 px-3 py-2 text-center bg-gray-50 sticky left-0 z-10"></td>
                      <td className="border border-gray-300 px-3 py-2 text-center bg-gray-50">
                        <div className="text-xs">{timeInfo?.start_time || '-'}</div>
                        <div className="text-xs">{timeInfo?.end_time || '-'}</div>
                      </td>
                      <td colSpan={hariList.length} className="border border-gray-300 px-3 py-3 text-center font-semibold text-yellow-700 bg-yellow-100">
                        ISTIRAHAT
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={slot.slot_index} className="hover:bg-gray-50">
                    <td className="border border-gray-300 px-3 py-2 text-center font-semibold bg-gray-50 sticky left-0 z-10">
                      {slot.slot_index}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-center bg-gray-50">
                      <div className="text-xs">{timeInfo?.start_time || '-'}</div>
                      <div className="text-xs">{timeInfo?.end_time || '-'}</div>
                    </td>
                    {hariList.map(hari => {
                      const specialEvent = getSpecialEvent(hari, slot.slot_index);
                      
                      if (specialEvent) {
                        return (
                          <td key={hari} className="border border-gray-300 px-2 py-2 text-center bg-red-50">
                            <div className="font-bold text-red-700 text-sm">
                              🚩 {specialEvent.label}
                            </div>
                          </td>
                        );
                      }

                      const jadwalHari = guruSchedule[hari]?.[slot.slot_index];
                      
                      return (
                        <td key={hari} className="border border-gray-300 px-2 py-2 text-center">
                          {jadwalHari && jadwalHari.length > 0 ? (
                            <div className="space-y-1">
                              {jadwalHari.map((kelas, i) => (
                                <div key={i} className="text-center p-1 bg-green-50 rounded border border-green-100">
                                  <div className="font-semibold text-gray-800 text-xs leading-tight">
                                    {kelas.kelasNama}
                                  </div>
                                  <div className="text-gray-600 text-xs leading-tight">
                                    {getMapelNama(kelas.subject_id)}
                                  </div>
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ✅ View Per Kelas - tetap sama (tidak diubah)
  const renderViewKelas = () => {
    if (!selectedKelas) {
      return (
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-8 text-center">
          <Users className="w-12 h-12 text-yellow-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-yellow-800 mb-2">Pilih Kelas</h3>
          <p className="text-yellow-700">Silakan pilih kelas untuk melihat jadwal</p>
        </div>
      );
    }

    const kelasSchedule = schedule[selectedKelas];
    if (!kelasSchedule) {
      return (
        <div className="bg-red-50 border border-red-200 rounded-lg p-8 text-center">
          <Calendar className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-red-800 mb-2">Tidak Ada Jadwal</h3>
          <p className="text-red-700">Kelas {getKelasNama(selectedKelas)} belum memiliki jadwal</p>
        </div>
      );
    }

    const uniqueSlots = getUniqueSlots();

    return (
      <div className="bg-white rounded-lg border border-gray-300 overflow-hidden shadow-sm">
        <div className="bg-gradient-to-r from-blue-500 to-purple-600 text-white px-6 py-4">
          <h3 className="font-bold text-lg">📅 Jadwal Mingguan - {getKelasNama(selectedKelas)}</h3>
          <p className="text-sm opacity-90">SMP Muslimin Cililin - Tahun Pelajaran {academicYear?.year}</p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-xs">
            <thead>
              <tr className="bg-gray-100">
                <th className="border border-gray-300 px-3 py-2 text-center font-semibold w-20 sticky left-0 bg-gray-100 z-10">
                  JAM KE-
                </th>
                <th className="border border-gray-300 px-3 py-2 text-center font-semibold w-24">
                  WAKTU
                </th>
                {hariList.map(hari => (
                  <th key={hari} className="border border-gray-300 px-3 py-2 text-center font-semibold bg-purple-600 text-white min-w-[100px]">
                    {hariLabels[hari]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {uniqueSlots.map(slot => {
                const timeInfo = getTimeSlotInfo(slot.slot_index, 'senin');
                const isBreak = timeInfo?.is_break;

                if (isBreak) {
                  return (
                    <tr key={slot.slot_index} className="bg-yellow-50">
                      <td className="border border-gray-300 px-3 py-2 text-center bg-gray-50 sticky left-0 z-10"></td>
                      <td className="border border-gray-300 px-3 py-2 text-center bg-gray-50">
                        <div className="text-xs">{timeInfo?.start_time || '-'}</div>
                        <div className="text-xs">{timeInfo?.end_time || '-'}</div>
                      </td>
                      <td colSpan={hariList.length} className="border border-gray-300 px-3 py-3 text-center font-semibold text-yellow-700 bg-yellow-100">
                        ISTIRAHAT
                      </td>
                    </tr>
                  );
                }

                return (
                  <tr key={slot.slot_index} className="hover:bg-gray-50">
                    <td className="border border-gray-300 px-3 py-2 text-center font-semibold bg-gray-50 sticky left-0 z-10">
                      {slot.slot_index}
                    </td>
                    <td className="border border-gray-300 px-3 py-2 text-center bg-gray-50">
                      <div className="text-xs">{timeInfo?.start_time || '-'}</div>
                      <div className="text-xs">{timeInfo?.end_time || '-'}</div>
                    </td>
                    {hariList.map(hari => {
                      const specialEvent = getSpecialEvent(hari, slot.slot_index);
                      
                      if (specialEvent) {
                        return (
                          <td key={hari} className="border border-gray-300 px-2 py-2 text-center bg-red-50">
                            <div className="font-bold text-red-700 text-sm">
                              🚩 {specialEvent.label}
                            </div>
                          </td>
                        );
                      }

                      const jadwal = kelasSchedule[hari]?.[slot.slot_index];
                      return (
                        <td key={hari} className="border border-gray-300 px-2 py-2 text-center">
                          {jadwal?.teacher_id ? (
                            <div className="text-center p-1">
                              <div className="font-semibold text-gray-800 text-xs leading-tight mb-1">
                                {getGuruNama(jadwal.teacher_id)}
                              </div>
                              <div className="text-gray-600 text-xs leading-tight bg-blue-50 rounded px-1 py-0.5">
                                {getMapelNama(jadwal.subject_id)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-gray-300">-</span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  // ... (sisanya tetap sama - loading, error, dan bagian bawah component)
  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-12">
        <div className="flex flex-col items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-600 font-medium">Memuat jadwal...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-8">
        <div className="bg-red-50 border border-red-200 rounded-lg p-6 text-center">
          <AlertCircle className="w-12 h-12 text-red-400 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-red-800 mb-2">Gagal Memuat Jadwal</h3>
          <p className="text-red-700 mb-4">{error}</p>
          <button
            onClick={loadScheduleData}
            className="inline-flex items-center gap-2 bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700"
          >
            <RefreshCw size={16} />
            Coba Lagi
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow-lg p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-xl font-bold text-gray-900 flex items-center gap-2">
          <Eye size={24} className="text-indigo-600" />
          Lihat Jadwal Pelajaran
        </h3>
        <button
          onClick={loadScheduleData}
          className="flex items-center gap-2 text-indigo-600 hover:text-indigo-700 font-medium text-sm"
        >
          <RefreshCw size={16} />
          Refresh
        </button>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <div className="bg-blue-50 rounded-lg p-4 border border-blue-200">
          <div className="flex items-center gap-2 mb-1">
            <School className="text-blue-600" size={18} />
            <span className="text-sm text-blue-700 font-medium">Total Kelas</span>
          </div>
          <p className="text-2xl font-bold text-blue-900">{classes.length}</p>
        </div>
        <div className="bg-green-50 rounded-lg p-4 border border-green-200">
          <div className="flex items-center gap-2 mb-1">
            <Users className="text-green-600" size={18} />
            <span className="text-sm text-green-700 font-medium">Total Guru</span>
          </div>
          <p className="text-2xl font-bold text-green-900">{teachers.length}</p>
        </div>
        <div className="bg-purple-50 rounded-lg p-4 border border-purple-200">
          <div className="flex items-center gap-2 mb-1">
            <BookOpen className="text-purple-600" size={18} />
            <span className="text-sm text-purple-700 font-medium">Total Mapel</span>
          </div>
          <p className="text-2xl font-bold text-purple-900">{subjects.length}</p>
        </div>
        <div className="bg-orange-50 rounded-lg p-4 border border-orange-200">
          <div className="flex items-center gap-2 mb-1">
            <Calendar className="text-orange-600" size={18} />
            <span className="text-sm text-orange-700 font-medium">Jadwal Tersedia</span>
          </div>
          <p className="text-2xl font-bold text-orange-900">{Object.keys(schedule).length}</p>
        </div>
      </div>

      <div className="flex gap-3 mb-6">
        <button
          onClick={() => {
            setSelectedView('jenjang');
            setSelectedKelas('');
            setSelectedGuru('');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all ${
            selectedView === 'jenjang'
              ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <Layout size={16} />
          Per Jenjang
        </button>
        <button
          onClick={() => {
            setSelectedView('kelas');
            setSelectedJenjang('');
            setSelectedGuru('');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all ${
            selectedView === 'kelas'
              ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <Grid size={16} />
          Per Kelas
        </button>
        <button
          onClick={() => {
            setSelectedView('guru');
            setSelectedJenjang('');
            setSelectedKelas('');
          }}
          className={`flex items-center gap-2 px-4 py-2 rounded-lg font-semibold transition-all ${
            selectedView === 'guru'
              ? 'bg-gradient-to-r from-blue-500 to-purple-600 text-white shadow-md'
              : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
          }`}
        >
          <User size={16} />
          Per Guru
        </button>
      </div>

      <div className="mb-6">
        {selectedView === 'jenjang' && (
          <div className="max-w-xs">
            <label className="block text-sm font-medium text-gray-700 mb-2">Pilih Jenjang</label>
            <select
              value={selectedJenjang}
              onChange={(e) => setSelectedJenjang(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">-- Pilih Jenjang --</option>
              <option value="7">Kelas 7</option>
              <option value="8">Kelas 8</option>
              <option value="9">Kelas 9</option>
            </select>
          </div>
        )}

        {selectedView === 'kelas' && (
          <div className="max-w-xs">
            <label className="block text-sm font-medium text-gray-700 mb-2">Pilih Kelas</label>
            <select
              value={selectedKelas}
              onChange={(e) => setSelectedKelas(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">-- Pilih Kelas --</option>
              {classes
                .sort((a, b) => {
                  if (a.grade_level !== b.grade_level) {
                    return a.grade_level - b.grade_level;
                  }
                  return a.name.localeCompare(b.name);
                })
                .map(kelas => (
                  <option key={kelas.id} value={kelas.id}>
                    {kelas.name}
                  </option>
                ))}
            </select>
          </div>
        )}

        {selectedView === 'guru' && (
          <div className="max-w-xs">
            <label className="block text-sm font-medium text-gray-700 mb-2">Pilih Guru</label>
            <select
              value={selectedGuru}
              onChange={(e) => setSelectedGuru(e.target.value)}
              className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">-- Pilih Guru --</option>
              {teachers
                .sort((a, b) => a.name.localeCompare(b.name))
                .map(guru => (
                  <option key={guru.id} value={guru.id}>
                    {guru.name} ({getGuruKode(guru.id)})
                  </option>
                ))}
            </select>
          </div>
        )}
      </div>

      {Object.keys(schedule).length === 0 ? (
        <div className="bg-gray-50 border border-gray-200 rounded-lg p-8 text-center">
          <Calendar size={64} className="mx-auto mb-4 text-gray-300" />
          <h3 className="text-lg font-semibold text-gray-700 mb-2">
            Belum Ada Jadwal
          </h3>
          <p className="text-gray-500 mb-4">
            Jadwal untuk tahun ajaran {academicYear?.year} belum tersedia.
          </p>
          <p className="text-gray-400 text-sm">
            Silakan generate jadwal terlebih dahulu di menu Schedule Generator.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-6">
            {selectedView === 'jenjang' && renderViewJenjang()}
            {selectedView === 'kelas' && renderViewKelas()}
            {selectedView === 'guru' && renderViewGuru()}
          </div>

          {selectedView === 'jenjang' && (
            <div className="mt-6 bg-gray-50 rounded-lg p-4 border border-gray-200">
              <h4 className="font-semibold text-gray-700 mb-3 text-sm">PETUNJUK:</h4>
              <div className="flex flex-wrap gap-4 text-xs">
                <div className="flex items-center gap-2">
                  <div className="text-center">
                    <div className="font-semibold text-gray-800 text-xs">Nama Guru</div>
                    <div className="text-gray-600 text-xs bg-blue-50 rounded px-1">Mata Pelajaran</div>
                  </div>
                  <span className="text-gray-600">= Format tampilan jadwal</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-block px-2 py-1 bg-red-100 text-red-700 rounded font-bold">UPACARA</span>
                  <span className="text-gray-600">= Upacara Bendera setiap Senin jam pertama</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="inline-block px-2 py-1 bg-yellow-100 text-yellow-700 rounded font-bold">ISTIRAHAT</span>
                  <span className="text-gray-600">= Waktu Istirahat</span>
                </div>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default ScheduleViewer;