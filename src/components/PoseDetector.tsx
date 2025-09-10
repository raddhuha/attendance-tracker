import React, { useRef, useEffect, useState, useCallback } from 'react'
import { PoseLandmarker, FilesetResolver, DrawingUtils } from '@mediapipe/tasks-vision'
import { BoundingBox, PersonTracker, PoseState } from '@/types'
import { detectSittingPose, calculateBoundingBox, calculatePoseConfidence } from '@/utils/poseUtils'
import { getCurrentTimestamp, calculateSessionDuration } from '@/utils/timeUtils'
import { TimeDisplay } from './TimeDisplay'

interface PoseDetectorProps {
  isActive: boolean
}

export const PoseDetector: React.FC<PoseDetectorProps> = ({ isActive }) => {
  const videoRef = useRef<HTMLVideoElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const animationFrameRef = useRef<number | null>(null)
  
  const [poseLandmarker, setPoseLandmarker] = useState<PoseLandmarker | null>(null)
  const [isInitialized, setIsInitialized] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [tracker, setTracker] = useState<PersonTracker>({
    id: 'person-1',
    isSitting: false,
    totalTime: 0,
    currentSessionStart: null,
    lastSeen: getCurrentTimestamp(),
    boundingBox: { x: 0, y: 0, width: 0, height: 0 },
    confidence: 0
  })

  // Initialize MediaPipe PoseLandmarker
  const initializePoseDetection = useCallback(async () => {
    try {
      const filesetResolver = await FilesetResolver.forVisionTasks(
        'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.8/wasm'
      )

      const poseLandmarker = await PoseLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: '/models/pose_landmarker_full.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numPoses: 1,
        minPoseDetectionConfidence: 0.5,
        minPosePresenceConfidence: 0.5,
        minTrackingConfidence: 0.5
      })

      setPoseLandmarker(poseLandmarker)
      setIsInitialized(true)
    } catch (err) {
      console.error('Failed to initialize pose detection:', err)
      setError(`Failed to initialize: ${err}`)
    }
  }, [])

  // Start camera stream
  const startCamera = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { 
          width: 640, 
          height: 480,
          facingMode: 'user'
        } 
      })
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play()
      }
    } catch (err) {
      console.error('Failed to start camera:', err)
      setError('Failed to access camera')
    }
  }, [])

  // Stop camera stream
  const stopCamera = useCallback(() => {
    if (videoRef.current?.srcObject) {
      const tracks = (videoRef.current.srcObject as MediaStream).getTracks()
      tracks.forEach(track => track.stop())
      videoRef.current.srcObject = null
    }
  }, [])

  // Update tracker state based on pose detection
  const updateTracker = useCallback((poseState: PoseState, boundingBox: BoundingBox, confidence: number) => {
    const now = getCurrentTimestamp()
    setTracker(prevTracker => {
      const newTracker = { ...prevTracker }

      newTracker.lastSeen = now
      newTracker.boundingBox = boundingBox
      newTracker.confidence = confidence
      
      if (poseState === PoseState.SITTING && !prevTracker.isSitting) {
        newTracker.isSitting = true
        newTracker.currentSessionStart = now
      } else if (poseState !== PoseState.SITTING && prevTracker.isSitting) {
        if (prevTracker.currentSessionStart) {
          const sessionDuration = calculateSessionDuration(prevTracker.currentSessionStart, now)
          newTracker.totalTime += sessionDuration
        }
        newTracker.isSitting = false
        newTracker.currentSessionStart = null
      } else if (poseState === PoseState.SITTING && prevTracker.isSitting) {
        newTracker.isSitting = true
      } else {
        newTracker.isSitting = false
      }

      return newTracker
    })
  }, [])

  // Process video frame
  const processFrame = useCallback(async () => {
    if (!poseLandmarker || !videoRef.current || !canvasRef.current || !isActive) {
      return
    }

    const video = videoRef.current
    const canvas = canvasRef.current
    const ctx = canvas.getContext('2d')
    
    if (!ctx || video.videoWidth === 0 || video.videoHeight === 0) {
      return
    }

    // Set canvas size to match video
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight

    try {
      const timestamp = performance.now()
      const results = poseLandmarker.detectForVideo(video, timestamp)

      // Clear canvas and draw video
      ctx.clearRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height)

      // Process first detected pose
      if (results.landmarks && results.landmarks.length > 0) {
        const landmarks = results.landmarks[0]
        const poseState = detectSittingPose(landmarks)
        const boundingBox = calculateBoundingBox(landmarks, canvas.width, canvas.height)
        const confidence = calculatePoseConfidence(landmarks)
        
        updateTracker(poseState, boundingBox, confidence)

        const drawingUtils = new DrawingUtils(ctx)
        drawingUtils.drawLandmarks(landmarks, {
          radius: (data) => DrawingUtils.lerp(data.from?.z || 0, -0.15, 0.1, 5, 1)
        })
        drawingUtils.drawConnectors(landmarks, PoseLandmarker.POSE_CONNECTIONS)

        // Draw bounding box
        ctx.strokeStyle = poseState === PoseState.SITTING ? '#22c55e' : '#ef4444'
        ctx.lineWidth = 3
        ctx.strokeRect(boundingBox.x, boundingBox.y, boundingBox.width, boundingBox.height)

        // Draw info text
        ctx.fillStyle = 'white'
        ctx.font = '16px Arial'
        ctx.fillRect(boundingBox.x, boundingBox.y - 80, 200, 75)
        
        ctx.fillStyle = 'black'
        ctx.fillText(`ID: ${tracker.id}`, boundingBox.x + 5, boundingBox.y - 60)
        ctx.fillText(`Status: ${poseState}`, boundingBox.x + 5, boundingBox.y - 40)
        ctx.fillText(`Confidence: ${confidence.toFixed(2)}`, boundingBox.x + 5, boundingBox.y - 20)
      }

    } catch (err) {
      console.error('Error processing frame:', err)
    }
  }, [poseLandmarker, isActive, updateTracker, tracker.id])

  // Animation loop
  const animate = useCallback(() => {
    if (isActive) {
      processFrame()
      animationFrameRef.current = requestAnimationFrame(animate)
    }
  }, [processFrame, isActive])

  // Initialize on component mount
  useEffect(() => {
    initializePoseDetection()
    return () => {
      stopCamera()
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [initializePoseDetection, stopCamera])

  // Handle camera and animation based on isActive
  useEffect(() => {
    if (isActive && isInitialized) {
      startCamera()
      animate()
    } else {
      stopCamera()
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
      // Saat tidak aktif, pastikan canvas menampilkan frame hitam (blank)
      if (canvasRef.current) {
        const canvas = canvasRef.current
        const ctx = canvas.getContext('2d')
        // Set ukuran default agar layout stabil sebelum kamera aktif
        canvas.width = 640
        canvas.height = 480
        if (ctx) {
          ctx.fillStyle = '#000'
          ctx.fillRect(0, 0, canvas.width, canvas.height)
        }
      }
    }

    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current)
      }
    }
  }, [isActive, isInitialized, startCamera, stopCamera, animate])

  if (error) {
    return (
      <div className="text-red-600 p-4 bg-red-50 rounded-lg">
        Error: {error}
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {/* Status and Time Display */}
      <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
        <div className="flex items-center space-x-4">
          <div className="flex items-center space-x-2">
            <div className={`w-3 h-3 rounded-full ${
              isInitialized ? 'bg-green-500' : 'bg-yellow-500'
            }`}></div>
            <span className="text-sm font-medium">
              {isInitialized ? 'Ready' : 'Initializing...'}
            </span>
          </div>
          <div className="flex items-center space-x-2">
            <span className="text-sm font-medium">ID: {tracker.id}</span>
          </div>
          <div className="flex items-center space-x-2">
            <span className={`text-sm font-medium px-2 py-1 rounded ${
              tracker.isSitting 
                ? 'bg-green-100 text-green-800' 
                : 'bg-red-100 text-red-800'
            }`}>
              {tracker.isSitting ? 'Sitting' : 'Not Sitting'}
            </span>
          </div>
        </div>
        <TimeDisplay 
          totalTime={tracker.totalTime}
          isActive={tracker.isSitting}
          currentSessionStart={tracker.currentSessionStart}
        />
      </div>

      {/* Video and Canvas */}
      <div className="relative bg-black rounded-lg overflow-hidden">
        <video
          ref={videoRef}
          className="hidden"
          autoPlay
          muted
          playsInline
        />
        <canvas
          ref={canvasRef}
          className="w-full max-w-full"
          style={{ aspectRatio: '4/3' }}
        />
        {/* Overlay teks dihapus agar tampilan sama seperti sesudah start (namun blank) */}
      </div>

      {/* Debug Info */}
      <div className="text-xs text-gray-500 space-y-1">
        <div>Confidence: {tracker.confidence.toFixed(2)}</div>
        <div>Bounding Box: ({tracker.boundingBox.x.toFixed(0)}, {tracker.boundingBox.y.toFixed(0)}, {tracker.boundingBox.width.toFixed(0)}, {tracker.boundingBox.height.toFixed(0)})</div>
        <div>Last Seen: {new Date(tracker.lastSeen).toLocaleTimeString()}</div>
      </div>
    </div>
  )
}
