// src/App.jsx
import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';  
import Layout from './components/Layout';  
import Dashboard from './pages/Dashboard';
import TimeSlotBuilder from './pages/TimeSlotBuilder'; 
import Teachers from './pages/Teachers';
import Subjects from './pages/Subjects';
import Classes from './pages/Classes';
import TeacherAssignments from './pages/TeacherAssignments';
import BackupManager from './pages/BackupManager';

// 🔥 UPDATE IMPORTS SESUAI STRUCTURE BARU
import ScheduleManagement from './components/schedule/ScheduleManagement';  // ✅ DARI FOLDER SCHEDULE
import ScheduleGenerator from './components/generators/ScheduleGenerator';  // ✅ DARI FOLDER GENERATORS

function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Cek sessionStorage buat login status
    const loggedInUser = sessionStorage.getItem('loggedInUser');
    if (loggedInUser) {
      setUser(JSON.parse(loggedInUser));
    }
    setLoading(false);
  }, []);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-lg">Loading...</div>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        <Route 
          path="/login" 
          element={!user ? <Login /> : <Navigate to="/" replace />} 
        />
        <Route 
          path="/*" 
          element={user ? (
            <Layout>
              <Routes>
                <Route path="/" element={<Dashboard />} />
                <Route path="/time-slot-builder" element={<TimeSlotBuilder />} />
                <Route path="/teachers" element={<Teachers />} />
                <Route path="/subjects" element={<Subjects />} />
                <Route path="/classes" element={<Classes />} />
                <Route path="/teacher-assignments" element={<TeacherAssignments />} />
                <Route path="/backup-manager" element={<BackupManager />} /> 
                
                {/* 🔥 UPDATE ROUTES UNTUK STRUCTURE BARU */}
                <Route path="/schedule-management" element={<ScheduleManagement />} />
                <Route path="/schedule-generator" element={<ScheduleGenerator />} />
              </Routes>
            </Layout>
          ) : (
            <Navigate to="/login" replace />
          )} 
        />
      </Routes>
    </Router>
  );
}

export default App;