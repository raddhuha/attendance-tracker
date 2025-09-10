'use client'

import React, { useState } from 'react'
import { PoseDetector } from './PoseDetector'

export const AttendanceTracker: React.FC = () => {
  const [isActive, setIsActive] = useState(false)
  const [hasStarted, setHasStarted] = useState(false)

  const handleStart = () => {
    setIsActive(true)
    setHasStarted(true)
  }

  const handleStop = () => {
    setIsActive(false)
  }

  const handleReset = () => {
    setIsActive(false)
    setHasStarted(false)
    // Force component remount to reset state
    window.location.reload()
  }

  return (
    <div className="max-w-4xl mx-auto p-6">
      <div className="text-center mb-8">
        <h1 className="text-3xl font-bold text-gray-800 mb-2">
          Sistem Tracking Kehadiran
        </h1>
        <p className="text-gray-600">
          Deteksi otomatis waktu kehadiran ketika duduk menggunakan AI
        </p>
      </div>

      {/* Control Buttons */}
      <div className="flex justify-center space-x-4 pb-6">
        {!hasStarted ? (
          <button
            onClick={handleStart}
            className="px-6 py-3 bg-blue-600 text-white font-semibold rounded-lg hover:bg-blue-700 transition-colors flex items-center space-x-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
            </svg>
            <span>Start Camera</span>
          </button>
        ) : (
          <div className="flex space-x-4">
            <button
              onClick={isActive ? handleStop : handleStart}
              className={`px-6 py-3 font-semibold rounded-lg transition-colors flex items-center space-x-2 ${
                isActive
                  ? 'bg-red-600 text-white hover:bg-red-700'
                  : 'bg-green-600 text-white hover:bg-green-700'
              }`}
            >
              {isActive ? (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  <span>Stop Camera</span>
                </>
              ) : (
                <>
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h1m4 0h1m-6 4h8m-7 0h1m4 0h1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  <span>Resume Camera</span>
                </>
              )}
            </button>
            
            <button
              onClick={handleReset}
              className="px-6 py-3 bg-gray-600 text-white font-semibold rounded-lg hover:bg-gray-700 transition-colors flex items-center space-x-2"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
              <span>Reset</span>
            </button>
          </div>
        )}
      </div>

      {/* Instructions */}
      {!hasStarted && (
        <div className="bg-blue-50 border-l-4 border-blue-400 p-4 rounded mb-6">
          <div className="flex">
            <div className="flex-shrink-0">
              <svg className="h-5 w-5 text-blue-400" viewBox="0 0 20 20" fill="currentColor">
                <path fillRule="evenodd" d="M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
              </svg>
            </div>
            <div className="ml-3">
              <p className="text-sm text-blue-700">
                <strong>Cara Penggunaan:</strong>
                <br />
                1. Klik "Start Camera" untuk mengaktifkan kamera
                <br />
                2. Posisikan diri Anda di depan kamera
                <br />
                3. Timer akan otomatis berjalan saat Anda duduk
                <br />
                4. Timer akan berhenti saat Anda berdiri atau bergerak
                <br />
                5. Timer akan melanjutkan saat Anda duduk kembali
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Selalu render PoseDetector. Saat belum start, tampilkan feed hitam (blank) */}
      <PoseDetector isActive={isActive} />

      {/* Footer */}
      <div className="text-center text-sm text-gray-500 p-6">
        <p>
          Menggunakan MediaPipe Pose Detection untuk mendeteksi posisi tubuh
          <br />
          Model AI berjalan sepenuhnya di browser tanpa mengirim data ke server
        </p>
      </div>
    </div>
  )
}
