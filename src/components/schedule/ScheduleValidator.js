// src/components/ScheduleValidator.js
import React, { useState, useEffect } from 'react';
import { supabase } from "../../lib/supabase";
import { 
  CheckCircle, XCircle, AlertTriangle, Info, 
  FileSearch, Download, RefreshCw, ChevronDown, ChevronRight
} from 'lucide-react';

const ScheduleValidator = ({ academicYear }) => {
  const [loading, setLoading] = useState(true);
  const [validationResults, setValidationResults] = useState(null);
  const [expandedSections, setExpandedSections] = useState({});

  useEffect(() => {
    if (academicYear) {
      runValidation();
    }
  }, [academicYear]);

  const runValidation = async () => {
    setLoading(true);
    try {
      // Load all data
      const [schedulesRes, assignmentsRes, classesRes, teachersRes, subjectsRes, timeSlotsRes] = await Promise.all([
        supabase.from('schedules').select('*').eq('academic_year', academicYear.year).eq('semester', 'odd'),
        supabase.from('teacher_assignments').select('*, teachers(*), subjects(*), classes(*)').eq('academic_year', academicYear.year),
        supabase.from('classes').select('*').eq('academic_year', academicYear.year).eq('is_active', true),
        supabase.from('teachers').select('*').eq('is_active', true),
        supabase.from('subjects').select('*'),
        supabase.from('time_slots').select('*').eq('academic_year', academicYear.year).eq('is_active', true)
      ]);

      const schedules = schedulesRes.data || [];
      const assignments = assignmentsRes.data || [];
      const classes = classesRes.data || [];
      const teachers = teachersRes.data || [];
      const subjects = subjectsRes.data || [];
      const timeSlots = timeSlotsRes.data || [];

      // Run all validation checks
      const results = {
        summary: {
          totalSchedules: schedules.length,
          totalAssignments: assignments.length,
          totalClasses: classes.length,
          totalTeachers: teachers.length,
          totalTimeSlots: timeSlots.filter(t => !t.is_break).length
        },
        checks: {
          assignmentFulfillment: checkAssignmentFulfillment(schedules, assignments),
          teacherConflicts: checkTeacherConflicts(schedules, classes, teachers),
          classConflicts: checkClassConflicts(schedules, classes),
          orphanedSchedules: checkOrphanedSchedules(schedules, assignments),
          missingAssignmentIds: checkMissingAssignmentIds(schedules),
          teacherWorkload: checkTeacherWorkload(schedules, teachers),
          slotUtilization: checkSlotUtilization(schedules, classes, timeSlots),
          dataIntegrity: checkDataIntegrity(schedules, assignments, teachers, subjects, classes)
        }
      };

      setValidationResults(results);
    } catch (error) {
      console.error('Validation error:', error);
      alert('Error during validation: ' + error.message);
    } finally {
      setLoading(false);
    }
  };

  // ========== VALIDATION FUNCTIONS ==========

  const checkAssignmentFulfillment = (schedules, assignments) => {
    const results = {
      status: 'success',
      issues: [],
      stats: {
        complete: 0,
        incomplete: 0,
        empty: 0,
        overassigned: 0
      }
    };

    assignments.forEach(assignment => {
      const assigned = schedules.filter(s => s.assignment_id === assignment.id).length;
      const target = assignment.hours_per_week;
      const percentage = target > 0 ? (assigned / target) * 100 : 0;

      const issue = {
        assignmentId: assignment.id,
        teacher: assignment.teachers?.name,
        subject: assignment.subjects?.name,
        class: assignment.classes?.name,
        target,
        assigned,
        percentage,
        difference: assigned - target
      };

      if (assigned === 0) {
        results.stats.empty++;
        results.issues.push({ ...issue, severity: 'error', type: 'empty' });
        results.status = 'error';
      } else if (assigned < target) {
        results.stats.incomplete++;
        results.issues.push({ ...issue, severity: 'warning', type: 'incomplete' });
        if (results.status !== 'error') results.status = 'warning';
      } else if (assigned > target) {
        results.stats.overassigned++;
        results.issues.push({ ...issue, severity: 'warning', type: 'overassigned' });
        if (results.status !== 'error') results.status = 'warning';
      } else {
        results.stats.complete++;
      }
    });

    return results;
  };

  const checkTeacherConflicts = (schedules, classes, teachers) => {
    const results = {
      status: 'success',
      issues: []
    };

    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    
    days.forEach(day => {
      const teacherSlots = {};
      
      schedules.filter(s => s.day === day).forEach(schedule => {
        const key = `${schedule.teacher_id}-${schedule.slot_index}`;
        if (!teacherSlots[key]) {
          teacherSlots[key] = [];
        }
        teacherSlots[key].push(schedule);
      });

      Object.entries(teacherSlots).forEach(([key, slots]) => {
        if (slots.length > 1) {
          const teacher = teachers.find(t => t.id === slots[0].teacher_id);
          results.issues.push({
            severity: 'error',
            type: 'teacher_conflict',
            teacher: teacher?.name || 'Unknown',
            teacherId: slots[0].teacher_id,
            day,
            slotIndex: slots[0].slot_index,
            classCount: slots.length,
            classes: slots.map(s => {
              const cls = classes.find(c => c.id === s.class_id);
              return cls?.name || 'Unknown';
            })
          });
          results.status = 'error';
        }
      });
    });

    return results;
  };

  const checkClassConflicts = (schedules, classes) => {
    const results = {
      status: 'success',
      issues: []
    };

    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    
    days.forEach(day => {
      const classSlots = {};
      
      schedules.filter(s => s.day === day).forEach(schedule => {
        const key = `${schedule.class_id}-${schedule.slot_index}`;
        if (!classSlots[key]) {
          classSlots[key] = [];
        }
        classSlots[key].push(schedule);
      });

      Object.entries(classSlots).forEach(([key, slots]) => {
        if (slots.length > 1) {
          const cls = classes.find(c => c.id === slots[0].class_id);
          results.issues.push({
            severity: 'error',
            type: 'class_conflict',
            class: cls?.name || 'Unknown',
            classId: slots[0].class_id,
            day,
            slotIndex: slots[0].slot_index,
            count: slots.length
          });
          results.status = 'error';
        }
      });
    });

    return results;
  };

  const checkOrphanedSchedules = (schedules, assignments) => {
    const results = {
      status: 'success',
      issues: []
    };

    const assignmentIds = new Set(assignments.map(a => a.id));

    schedules.forEach(schedule => {
      if (schedule.assignment_id && !assignmentIds.has(schedule.assignment_id)) {
        results.issues.push({
          severity: 'warning',
          type: 'orphaned',
          scheduleId: schedule.id,
          assignmentId: schedule.assignment_id,
          classId: schedule.class_id,
          day: schedule.day,
          slotIndex: schedule.slot_index
        });
        results.status = 'warning';
      }
    });

    return results;
  };

  const checkMissingAssignmentIds = (schedules) => {
    const results = {
      status: 'success',
      issues: []
    };

    schedules.forEach(schedule => {
      if (!schedule.assignment_id) {
        results.issues.push({
          severity: 'warning',
          type: 'missing_assignment_id',
          scheduleId: schedule.id,
          classId: schedule.class_id,
          teacherId: schedule.teacher_id,
          subjectId: schedule.subject_id,
          day: schedule.day,
          slotIndex: schedule.slot_index
        });
        results.status = 'warning';
      }
    });

    return results;
  };

  const checkTeacherWorkload = (schedules, teachers) => {
    const results = {
      status: 'success',
      issues: [],
      stats: {
        overloaded: 0,
        balanced: 0,
        underutilized: 0
      }
    };

    const days = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday'];
    
    teachers.forEach(teacher => {
      days.forEach(day => {
        const dailyHours = schedules.filter(s => 
          s.teacher_id === teacher.id && s.day === day
        ).length;

        if (dailyHours > 8) {
          results.issues.push({
            severity: 'error',
            type: 'overload',
            teacher: teacher.name,
            teacherId: teacher.id,
            day,
            hours: dailyHours
          });
          results.stats.overloaded++;
          results.status = 'error';
        } else if (dailyHours > 6) {
          results.issues.push({
            severity: 'warning',
            type: 'high_workload',
            teacher: teacher.name,
            teacherId: teacher.id,
            day,
            hours: dailyHours
          });
          if (results.status !== 'error') results.status = 'warning';
        }
      });

      const weeklyHours = schedules.filter(s => s.teacher_id === teacher.id).length;
      if (weeklyHours === 0) {
        results.stats.underutilized++;
      } else if (weeklyHours <= 30) {
        results.stats.balanced++;
      }
    });

    return results;
  };

  const checkSlotUtilization = (schedules, classes, timeSlots) => {
    const results = {
      status: 'success',
      stats: {
        totalSlots: 0,
        filledSlots: 0,
        emptySlots: 0,
        utilizationRate: 0
      },
      issues: []
    };

    const availableSlots = timeSlots.filter(t => !t.is_break).length;
    const totalSlots = classes.length * availableSlots;
    const filledSlots = schedules.length;

    results.stats.totalSlots = totalSlots;
    results.stats.filledSlots = filledSlots;
    results.stats.emptySlots = totalSlots - filledSlots;
    results.stats.utilizationRate = totalSlots > 0 ? (filledSlots / totalSlots) * 100 : 0;

    if (results.stats.utilizationRate < 80) {
      results.status = 'warning';
    }

    return results;
  };

  const checkDataIntegrity = (schedules, assignments, teachers, subjects, classes) => {
    const results = {
      status: 'success',
      issues: []
    };

    const teacherIds = new Set(teachers.map(t => t.id));
    const subjectIds = new Set(subjects.map(s => s.id));
    const classIds = new Set(classes.map(c => c.id));

    schedules.forEach(schedule => {
      if (schedule.teacher_id && !teacherIds.has(schedule.teacher_id)) {
        results.issues.push({
          severity: 'error',
          type: 'invalid_teacher',
          scheduleId: schedule.id,
          teacherId: schedule.teacher_id
        });
        results.status = 'error';
      }

      if (schedule.subject_id && !subjectIds.has(schedule.subject_id)) {
        results.issues.push({
          severity: 'error',
          type: 'invalid_subject',
          scheduleId: schedule.id,
          subjectId: schedule.subject_id
        });
        results.status = 'error';
      }

      if (schedule.class_id && !classIds.has(schedule.class_id)) {
        results.issues.push({
          severity: 'error',
          type: 'invalid_class',
          scheduleId: schedule.id,
          classId: schedule.class_id
        });
        results.status = 'error';
      }
    });

    return results;
  };

  // ========== RENDER FUNCTIONS ==========

  const toggleSection = (section) => {
    setExpandedSections(prev => ({
      ...prev,
      [section]: !prev[section]
    }));
  };

  const renderCheckSection = (title, check, icon) => {
    const Icon = icon;
    const isExpanded = expandedSections[title];
    
    let statusColor = 'green';
    let StatusIcon = CheckCircle;
    if (check.status === 'error') {
      statusColor = 'red';
      StatusIcon = XCircle;
    } else if (check.status === 'warning') {
      statusColor = 'yellow';
      StatusIcon = AlertTriangle;
    }

    const issueCount = check.issues?.length || 0;

    return (
      <div className="bg-white border-2 border-gray-200 rounded-lg overflow-hidden">
        <button
          onClick={() => toggleSection(title)}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <Icon size={24} className="text-gray-600" />
            <div className="text-left">
              <h4 className="font-semibold text-gray-900">{title}</h4>
              {check.stats && (
                <p className="text-sm text-gray-600">
                  {Object.entries(check.stats).map(([key, value]) => 
                    `${key}: ${value}`
                  ).join(' | ')}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-3">
            {issueCount > 0 && (
              <span className={`bg-${statusColor}-100 text-${statusColor}-700 px-3 py-1 rounded-full text-sm font-medium`}>
                {issueCount} issue{issueCount > 1 ? 's' : ''}
              </span>
            )}
            <StatusIcon size={24} className={`text-${statusColor}-600`} />
            {isExpanded ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
          </div>
        </button>

        {isExpanded && check.issues && check.issues.length > 0 && (
          <div className="border-t border-gray-200 p-4 bg-gray-50">
            <div className="space-y-2 max-h-96 overflow-y-auto">
              {check.issues.map((issue, idx) => (
                <div
                  key={idx}
                  className={`p-3 rounded-lg border ${
                    issue.severity === 'error' 
                      ? 'bg-red-50 border-red-200' 
                      : 'bg-yellow-50 border-yellow-200'
                  }`}
                >
                  <div className="text-sm">
                    {issue.type === 'empty' && (
                      <p><strong>Empty Assignment:</strong> {issue.teacher} - {issue.subject} di {issue.class} (0/{issue.target} JP)</p>
                    )}
                    {issue.type === 'incomplete' && (
                      <p><strong>Incomplete:</strong> {issue.teacher} - {issue.subject} di {issue.class} ({issue.assigned}/{issue.target} JP - {issue.percentage.toFixed(1)}%)</p>
                    )}
                    {issue.type === 'overassigned' && (
                      <p><strong>Overassigned:</strong> {issue.teacher} - {issue.subject} di {issue.class} ({issue.assigned}/{issue.target} JP - +{issue.difference} JP)</p>
                    )}
                    {issue.type === 'teacher_conflict' && (
                      <p><strong>Teacher Conflict:</strong> {issue.teacher} mengajar {issue.classCount} kelas pada {issue.day} jam {issue.slotIndex} ({issue.classes.join(', ')})</p>
                    )}
                    {issue.type === 'class_conflict' && (
                      <p><strong>Class Conflict:</strong> {issue.class} memiliki {issue.count} jadwal pada {issue.day} jam {issue.slotIndex}</p>
                    )}
                    {issue.type === 'orphaned' && (
                      <p><strong>Orphaned Schedule:</strong> Schedule ID {issue.scheduleId} references non-existent assignment {issue.assignmentId}</p>
                    )}
                    {issue.type === 'missing_assignment_id' && (
                      <p><strong>Missing Assignment ID:</strong> Schedule ID {issue.scheduleId} pada {issue.day} jam {issue.slotIndex}</p>
                    )}
                    {issue.type === 'overload' && (
                      <p><strong>Overload:</strong> {issue.teacher} mengajar {issue.hours} JP pada {issue.day} (max 8 JP)</p>
                    )}
                    {issue.type === 'high_workload' && (
                      <p><strong>High Workload:</strong> {issue.teacher} mengajar {issue.hours} JP pada {issue.day}</p>
                    )}
                    {issue.type === 'invalid_teacher' && (
                      <p><strong>Invalid Teacher:</strong> Schedule {issue.scheduleId} references non-existent teacher {issue.teacherId}</p>
                    )}
                    {issue.type === 'invalid_subject' && (
                      <p><strong>Invalid Subject:</strong> Schedule {issue.scheduleId} references non-existent subject {issue.subjectId}</p>
                    )}
                    {issue.type === 'invalid_class' && (
                      <p><strong>Invalid Class:</strong> Schedule {issue.scheduleId} references non-existent class {issue.classId}</p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {isExpanded && (!check.issues || check.issues.length === 0) && (
          <div className="border-t border-gray-200 p-4 bg-green-50 text-center">
            <CheckCircle size={32} className="mx-auto mb-2 text-green-600" />
            <p className="text-green-700 font-medium">✅ No issues found</p>
          </div>
        )}
      </div>
    );
  };

  const exportValidationReport = () => {
    const report = JSON.stringify(validationResults, null, 2);
    const blob = new Blob([report], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `validation-report-${academicYear.year}-${new Date().toISOString()}.json`;
    a.click();
  };

  if (loading) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-12">
        <div className="flex flex-col items-center justify-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-600 font-medium">Running validation checks...</p>
        </div>
      </div>
    );
  }

  if (!validationResults) {
    return (
      <div className="bg-white rounded-lg shadow-lg p-8 text-center">
        <AlertTriangle size={48} className="mx-auto mb-4 text-yellow-500" />
        <p className="text-gray-600">No validation results available</p>
      </div>
    );
  }

  const allChecks = Object.values(validationResults.checks);
  const hasErrors = allChecks.some(c => c.status === 'error');
  const hasWarnings = allChecks.some(c => c.status === 'warning');

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className={`rounded-xl shadow-lg p-6 text-white ${
        hasErrors 
          ? 'bg-gradient-to-r from-red-500 to-pink-600' 
          : hasWarnings
          ? 'bg-gradient-to-r from-yellow-500 to-orange-600'
          : 'bg-gradient-to-r from-green-500 to-teal-600'
      }`}>
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-2xl font-bold mb-2">🔍 Schedule Validation Report</h2>
            <p className="opacity-90">Tahun Ajaran : {academicYear.year} - Semester: Ganjil</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={runValidation}
              className="flex items-center gap-2 bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg font-medium transition-colors"
            >
              <RefreshCw size={18} />
              Re-validate
            </button>
            <button
              onClick={exportValidationReport}
              className="flex items-center gap-2 bg-white/20 hover:bg-white/30 px-4 py-2 rounded-lg font-medium transition-colors"
            >
              <Download size={18} />
              Export
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <div className="bg-white/20 backdrop-blur rounded-lg p-3">
            <p className="text-sm opacity-90 mb-1">Total Schedules</p>
            <p className="text-2xl font-bold">{validationResults.summary.totalSchedules}</p>
          </div>
          <div className="bg-white/20 backdrop-blur rounded-lg p-3">
            <p className="text-sm opacity-90 mb-1">Assignments</p>
            <p className="text-2xl font-bold">{validationResults.summary.totalAssignments}</p>
          </div>
          <div className="bg-white/20 backdrop-blur rounded-lg p-3">
            <p className="text-sm opacity-90 mb-1">Classes</p>
            <p className="text-2xl font-bold">{validationResults.summary.totalClasses}</p>
          </div>
          <div className="bg-white/20 backdrop-blur rounded-lg p-3">
            <p className="text-sm opacity-90 mb-1">Teachers</p>
            <p className="text-2xl font-bold">{validationResults.summary.totalTeachers}</p>
          </div>
          <div className="bg-white/20 backdrop-blur rounded-lg p-3">
            <p className="text-sm opacity-90 mb-1">Time Slots</p>
            <p className="text-2xl font-bold">{validationResults.summary.totalTimeSlots}</p>
          </div>
        </div>
      </div>

      {/* Validation Checks */}
      <div className="space-y-4">
        {renderCheckSection('Assignment Fulfillment', validationResults.checks.assignmentFulfillment, FileSearch)}
        {renderCheckSection('Teacher Conflicts', validationResults.checks.teacherConflicts, AlertTriangle)}
        {renderCheckSection('Class Conflicts', validationResults.checks.classConflicts, AlertTriangle)}
        {renderCheckSection('Orphaned Schedules', validationResults.checks.orphanedSchedules, Info)}
        {renderCheckSection('Missing Assignment IDs', validationResults.checks.missingAssignmentIds, Info)}
        {renderCheckSection('Teacher Workload', validationResults.checks.teacherWorkload, FileSearch)}
        {renderCheckSection('Slot Utilization', validationResults.checks.slotUtilization, FileSearch)}
        {renderCheckSection('Data Integrity', validationResults.checks.dataIntegrity, FileSearch)}
      </div>
    </div>
  );
};

export default ScheduleValidator;