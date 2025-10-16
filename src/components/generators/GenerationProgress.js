// src/components/GenerationProgress.jsx
// 🎨 Live Progress Modal for Generate Jadwal Pelajaran - ELEGAN VERSION

import React, { useState, useEffect, useRef } from 'react';
import { 
  Zap, CheckCircle, Clock, TrendingUp, Loader2, 
  Sparkles, Award, Target, AlertCircle, Database, 
  Cpu, BarChart3, X
} from 'lucide-react';

const GenerationProgress = ({ 
  isGenerating,
  currentGeneration,
  maxGenerations,
  currentScore,
  bestScore,
  fulfillment,
  conflicts,
  phase,
  logs,
  timeElapsed, // Tetap terima prop ini untuk kompatibilitas
  onClose,
  onCancel
}) => {
  const [animatedScore, setAnimatedScore] = useState(0);
  const [showConfetti, setShowConfetti] = useState(false);
  const [startTime] = useState(Date.now()); // ✅ Simpan waktu mulai
  const [currentTime, setCurrentTime] = useState(Date.now()); // ✅ Waktu sekarang
  const logsEndRef = useRef(null);

  // ✅ Update waktu current setiap detik
  useEffect(() => {
    if (!isGenerating || phase === 'complete' || phase === 'error' || phase === 'cancelled') {
      return;
    }

    const interval = setInterval(() => {
      setCurrentTime(Date.now());
    }, 1000);

    return () => clearInterval(interval);
  }, [isGenerating, phase]);

  // ✅ Hitung waktu yang benar-benar berlalu
  const actualTimeElapsed = Math.floor((currentTime - startTime) / 1000);

  // ✅ Hitung estimasi waktu tersisa yang lebih akurat
  const estRemaining = currentGeneration > 0 
    ? Math.max(0, Math.ceil(((maxGenerations - currentGeneration) * actualTimeElapsed) / currentGeneration))
    : Math.ceil(maxGenerations * 0.5); // Estimasi default jika belum ada generasi

  // Animate score counter
  useEffect(() => {
    const scoreInterval = setInterval(() => {
      setAnimatedScore(prev => {
        if (prev < currentScore) {
          return Math.min(prev + Math.ceil((currentScore - prev) / 10), currentScore);
        }
        return prev;
      });
    }, 50);
    return () => clearInterval(scoreInterval);
  }, [currentScore]);

  // Auto-scroll logs to bottom
  useEffect(() => {
    logsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [logs]);

  // Show confetti on perfect score
  useEffect(() => {
    if (phase === 'complete' && fulfillment >= 98 && conflicts === 0) {
      setShowConfetti(true);
      setTimeout(() => setShowConfetti(false), 3000);
    }
  }, [phase, fulfillment, conflicts]);

  const progress = (currentGeneration / maxGenerations) * 100;

  // 🔥 RIGHT SIDE CARDS - Urutan sesuai permintaan
  const rightSideCards = [
    {
      id: 'initialization',
      name: 'Initialization',
      icon: Cpu,
      status: phase === 'init' ? 'active' : currentGeneration > 0 ? 'complete' : 'pending',
      color: 'from-blue-500 to-cyan-500',
      content: phase === 'init' ? 'Initializing genetic algorithm...' : '✓ System ready'
    },
    {
      id: 'best-score',
      name: 'Best Score',
      icon: Award,
      value: animatedScore.toLocaleString(),
      subtitle: `of ${bestScore.toLocaleString()} target`,
      color: 'from-purple-500 to-pink-500',
      type: 'score'
    },
    {
      id: 'fulfillment',
      name: 'Fulfillment',
      icon: Target,
      value: `${fulfillment.toFixed(1)}%`,
      progress: fulfillment,
      color: fulfillment >= 98 ? 'from-green-500 to-emerald-500' : 
             fulfillment >= 90 ? 'from-blue-500 to-cyan-500' : 
             'from-yellow-500 to-orange-500',
      type: 'progress'
    },
    {
      id: 'conflicts',
      name: 'Conflicts',
      icon: AlertCircle,
      value: conflicts,
      subtitle: conflicts === 0 ? '✓ Perfect!' : '⚠ Need attention',
      color: conflicts === 0 ? 'from-green-500 to-emerald-500' : 'from-red-500 to-orange-500',
      type: 'conflict'
    },
    {
      id: 'time',
      name: 'Time',
      icon: Clock,
      value: `${actualTimeElapsed}s`, // ✅ Gunakan actualTimeElapsed
      subtitle: phase === 'evolving' && estRemaining > 0 ? `Est. ${estRemaining}s remaining` : 'Elapsed time',
      color: 'from-gray-500 to-slate-500',
      type: 'time'
    },
    {
      id: 'saving',
      name: 'Saving',
      icon: Database,
      status: phase === 'saving' ? 'active' : phase === 'complete' ? 'complete' : 'pending',
      color: 'from-green-500 to-emerald-500',
      content: phase === 'saving' ? 'Saving optimal schedule...' : 
               phase === 'complete' ? '✓ Schedule saved' : 'Waiting...'
    }
  ];

  const getStatusIcon = (status) => {
    if (status === 'complete') return <CheckCircle className="w-6 h-6 text-green-500" />;
    if (status === 'active') return <Loader2 className="w-6 h-6 animate-spin text-white" />;
    return <div className="w-6 h-6 rounded-full border-2 border-gray-300" />;
  };

  const recentLogs = logs.slice(-15);

  const handleClose = () => {
    if (onClose) {
      onClose();
    }
  };

  const handleCancel = () => {
    if (onCancel) {
      onCancel();
    }
  };

  if (!isGenerating) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      {/* Confetti Effect */}
      {showConfetti && (
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {[...Array(50)].map((_, i) => (
            <div
              key={i}
              className="absolute w-2 h-2 animate-ping"
              style={{
                left: `${Math.random() * 100}%`,
                top: '-10px',
                backgroundColor: ['#3b82f6', '#8b5cf6', '#ec4899', '#10b981'][i % 4],
                animationDelay: `${Math.random() * 2}s`,
                animationDuration: `${2 + Math.random() * 2}s`
              }}
            />
          ))}
        </div>
      )}

      {/* 🔥 ELEGAN LAYOUT */}
      <div className="bg-white rounded-2xl shadow-2xl w-[90vw] h-[90vh] max-h-[90vh] overflow-hidden flex flex-col">
        
        {/* Header */}
        <div className="bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-600 p-6 text-white flex-shrink-0 relative">
          {/* ✅ TOMBOL CANCEL DI ATAS KANAN */}
          {phase !== 'complete' && (
            <button
              onClick={handleCancel}
              className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors backdrop-blur"
              title="Cancel Generation"
            >
              <X className="w-5 h-5" />
            </button>
          )}
          
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className="p-3 bg-white/20 rounded-xl backdrop-blur">
                <Sparkles className="w-8 h-8" />
              </div>
              <div>
                <h2 className="text-2xl font-bold">Generate Jadwal Pelajaran</h2>
                <p className="text-white/80 text-sm mt-1">
                  {phase === 'complete' ? '🎉 Generation Complete!' : 
                   phase === 'error' ? '❌ Generation Failed' :
                   phase === 'cancelled' ? '⏹️ Generation Cancelled' :
                   '⚡ Processing your perfect schedule...'}
                </p>
              </div>
            </div>
            {phase === 'complete' && (
              <button
                onClick={handleClose}
                className="px-6 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors font-medium"
              >
                View Schedule
              </button>
            )}
          </div>
        </div>

        {/* 🔥 MAIN CONTENT - Split Layout */}
        <div className="flex-1 flex overflow-hidden">
          
          {/* 🔥 LEFT SIDE - Lebar dan Tinggi (Generation Log + Evolution) */}
          <div className="flex-1 flex flex-col border-r border-gray-200">
            
            {/* Generation Log - TOP */}
            <div className="flex-1 bg-gray-900 p-6 overflow-hidden flex flex-col">
              <h3 className="text-white font-semibold mb-4 flex items-center gap-2 text-lg">
                <BarChart3 className="w-5 h-5" />
                Generation Log
              </h3>
              <div className="flex-1 overflow-y-auto bg-gray-800 rounded-lg p-4">
                <div className="space-y-2 font-mono text-sm">
                  {recentLogs.length === 0 ? (
                    <p className="text-gray-500">Waiting for logs...</p>
                  ) : (
                    recentLogs.map((log, idx) => (
                      <div
                        key={idx}
                        className={`
                          py-2 px-3 rounded transition-colors hover:bg-gray-700/50
                          ${log.type === 'success' ? 'text-green-400' : 
                            log.type === 'warning' ? 'text-yellow-400' : 
                            log.type === 'error' ? 'text-red-400' : 
                            log.type === 'cancelled' ? 'text-orange-400' :
                            'text-gray-300'}
                        `}
                      >
                        <span className="text-gray-500 text-xs">[{log.time}]</span> {log.message}
                      </div>
                    ))
                  )}
                  <div ref={logsEndRef} />
                </div>
              </div>
            </div>

            {/* Evolution - BOTTOM */}
            <div className="flex-shrink-0 p-6 bg-gradient-to-r from-purple-500 to-pink-500 text-white">
              <div className="flex items-center gap-4 mb-4">
                <Zap className="w-8 h-8 animate-pulse" />
                <div>
                  <h3 className="text-xl font-bold">Evolution Progress</h3>
                  <p className="text-white/80 text-sm">
                    Generation {currentGeneration} of {maxGenerations}
                  </p>
                </div>
              </div>
              
              {/* Progress Bar */}
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span>Progress</span>
                  <span className="font-bold">{progress.toFixed(1)}%</span>
                </div>
                <div className="w-full bg-white/30 rounded-full h-3 overflow-hidden">
                  <div 
                    className="bg-white h-3 rounded-full transition-all duration-300 shadow-lg"
                    style={{ width: `${progress}%` }}
                  />
                </div>
                {phase === 'evolving' && estRemaining > 0 && (
                  <p className="text-white/80 text-sm text-center">
                    Estimated time remaining: {estRemaining}s
                  </p>
                )}
              </div>

              {/* ✅ TOMBOL CANCEL DI BAWAH PROGRESS BAR */}
              {phase !== 'complete' && phase !== 'error' && phase !== 'cancelled' && (
                <div className="mt-4 flex justify-center">
                  <button
                    onClick={handleCancel}
                    className="px-6 py-2 bg-white/20 hover:bg-white/30 rounded-lg transition-colors font-medium flex items-center gap-2"
                  >
                    <X className="w-4 h-4" />
                    Cancel Generation
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* 🔥 RIGHT SIDE - Cards dinamis */}
          <div className="w-96 flex-shrink-0 overflow-y-auto p-6 space-y-4">
            {rightSideCards.map((card, index) => {
              const Icon = card.icon;
              const isActive = card.status === 'active';
              const isComplete = card.status === 'complete';
              
              return (
                <div
                  key={card.id}
                  className={`
                    rounded-xl p-5 border-2 transition-all duration-300 hover:shadow-lg
                    ${isActive ? `bg-gradient-to-r ${card.color} border-transparent text-white` : 
                      isComplete ? 'bg-green-50 border-green-300' : 
                      'bg-white border-gray-200'}
                  `}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <div className={`
                      p-2 rounded-lg transition-all
                      ${isActive ? 'bg-white/20' : 
                        isComplete ? 'bg-green-100' : 
                        'bg-gray-100'}
                    `}>
                      {isActive ? (
                        <Icon className="w-5 h-5 text-white" />
                      ) : isComplete ? (
                        <CheckCircle className="w-5 h-5 text-green-600" />
                      ) : (
                        <Icon className="w-5 h-5 text-gray-600" />
                      )}
                    </div>
                    <h3 className={`font-semibold ${isActive ? 'text-white' : 'text-gray-800'}`}>
                      {card.name}
                    </h3>
                  </div>

                  {/* Content berdasarkan type */}
                  {card.type === 'score' && (
                    <div className="text-3xl font-bold mb-1 font-mono">
                      {card.value}
                    </div>
                  )}

                  {card.type === 'progress' && (
                    <>
                      <div className={`text-3xl font-bold mb-2 ${isActive ? 'text-white' : 'text-gray-800'}`}>
                        {card.value}
                      </div>
                      <div className="w-full bg-white/30 rounded-full h-2">
                        <div 
                          className="h-2 rounded-full transition-all duration-500"
                          style={{ 
                            width: `${card.progress}%`,
                            backgroundColor: isActive ? 'white' : 
                                            card.progress >= 98 ? '#10b981' :
                                            card.progress >= 90 ? '#3b82f6' : '#f59e0b'
                          }}
                        />
                      </div>
                    </>
                  )}

                  {(card.type === 'conflict' || card.type === 'time') && (
                    <>
                      <div className={`text-3xl font-bold mb-1 ${isActive ? 'text-white' : card.type === 'conflict' ? 
                        (card.value === 0 ? 'text-green-600' : 'text-red-600') : 'text-gray-800'}`}>
                        {card.value}
                      </div>
                      {card.subtitle && (
                        <div className={`text-sm ${isActive ? 'text-white/80' : 'text-gray-600'}`}>
                          {card.subtitle}
                        </div>
                      )}
                    </>
                  )}

                  {card.content && (
                    <div className={`text-sm ${isActive ? 'text-white/90' : isComplete ? 'text-green-700' : 'text-gray-600'}`}>
                      {card.content}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Success Badge */}
            {phase === 'complete' && fulfillment >= 98 && conflicts === 0 && (
              <div className="bg-gradient-to-r from-green-500 to-emerald-500 rounded-xl p-5 text-white animate-in zoom-in duration-500">
                <div className="flex items-center gap-3">
                  <Award className="w-8 h-8" />
                  <div>
                    <div className="font-bold text-lg">Perfect Schedule!</div>
                    <div className="text-sm text-white/80">All requirements met</div>
                  </div>
                </div>
              </div>
            )}

            {/* Cancelled State */}
            {phase === 'cancelled' && (
              <div className="bg-gradient-to-r from-orange-500 to-red-500 rounded-xl p-5 text-white animate-in zoom-in duration-500">
                <div className="flex items-center gap-3">
                  <X className="w-8 h-8" />
                  <div>
                    <div className="font-bold text-lg">Generation Cancelled</div>
                    <div className="text-sm text-white/80">Process stopped by user</div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        {phase === 'complete' && (
          <div className="bg-gray-50 border-t border-gray-200 p-4 flex-shrink-0">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-600 flex items-center gap-2">
                <TrendingUp className="w-4 h-4" />
                Generation completed in {actualTimeElapsed}s {/* ✅ Gunakan actualTimeElapsed */}
              </div>
              <button
                onClick={handleClose}
                className="px-6 py-2 bg-gradient-to-r from-indigo-600 to-purple-600 text-white rounded-lg hover:from-indigo-700 hover:to-purple-700 font-semibold transition-all shadow-lg"
              >
                Tutup & Lihat Jadwal 
              </button>
            </div>
          </div>
        )}

        {/* Footer untuk cancelled state */}
        {phase === 'cancelled' && (
          <div className="bg-gray-50 border-t border-gray-200 p-4 flex-shrink-0">
            <div className="flex items-center justify-between">
              <div className="text-sm text-gray-600 flex items-center gap-2">
                <X className="w-4 h-4" />
                Generation cancelled after {actualTimeElapsed}s {/* ✅ Gunakan actualTimeElapsed */}
              </div>
              <button
                onClick={handleClose}
                className="px-6 py-2 bg-gradient-to-r from-gray-600 to-slate-600 text-white rounded-lg hover:from-gray-700 hover:to-slate-700 font-semibold transition-all shadow-lg"
              >
                Tutup
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default GenerationProgress;