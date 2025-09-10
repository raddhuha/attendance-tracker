import { NormalizedLandmark } from '@mediapipe/tasks-vision'

export interface PersonTracker {
  id: string
  isSitting: boolean
  totalTime: number
  currentSessionStart: number | null
  lastSeen: number
  boundingBox: BoundingBox
  confidence: number
}

export interface BoundingBox {
  x: number
  y: number
  width: number
  height: number
}

export interface PoseResult {
  landmarks: NormalizedLandmark[][]
  worldLandmarks: NormalizedLandmark[][]
  segmentationMasks?: ImageData[]
}

export interface TimeSession {
  start: number
  end: number
  duration: number
}

export enum PoseState {
  SITTING = 'sitting',
  UNKNOWN = 'not sitting'
}