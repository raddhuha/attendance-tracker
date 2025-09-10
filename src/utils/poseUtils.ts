import { NormalizedLandmark } from '@mediapipe/tasks-vision'
import { BoundingBox, PoseState } from '@/types'

// MediaPipe pose landmark indices
export const POSE_LANDMARKS = {
  LEFT_HIP: 23,
  RIGHT_HIP: 24,
  LEFT_KNEE: 25,
  RIGHT_KNEE: 26,
  LEFT_ANKLE: 27,
  RIGHT_ANKLE: 28,
  LEFT_SHOULDER: 11,
  RIGHT_SHOULDER: 12,
  NOSE: 0
}

type WorldLandmark = { x:number; y:number; z:number; visibility?: number }

// ---------- Math helpers ----------
function clamp01(x: number) { return Math.max(0, Math.min(1, x)) }

function angle2D(a: NormalizedLandmark, b: NormalizedLandmark, c: NormalizedLandmark): number {
  const ab = { x: a.x - b.x, y: a.y - b.y }
  const bc = { x: c.x - b.x, y: c.y - b.y }
  const dot = ab.x * bc.x + ab.y * bc.y
  const magAB = Math.hypot(ab.x, ab.y)
  const magBC = Math.hypot(bc.x, bc.y)
  const cos = dot / (magAB * magBC + 1e-8)
  return Math.acos(Math.max(-1, Math.min(1, cos))) * (180 / Math.PI)
}

function angle3D(A: WorldLandmark, B: WorldLandmark, C: WorldLandmark): number {
  const ab = { x: A.x - B.x, y: A.y - B.y, z: A.z - B.z }
  const cb = { x: C.x - B.x, y: C.y - B.y, z: C.z - B.z }
  const dot = ab.x * cb.x + ab.y * cb.y + ab.z * cb.z
  const magAB = Math.hypot(ab.x, ab.y, ab.z)
  const magCB = Math.hypot(cb.x, cb.y, cb.z)
  const cos = dot / (magAB * magCB + 1e-8)
  return Math.acos(Math.max(-1, Math.min(1, cos))) * (180 / Math.PI)
}

function avg3D(A: WorldLandmark, B: WorldLandmark): WorldLandmark {
  return { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, z: (A.z + B.z) / 2, visibility: 1 }
}

function vec3(a: WorldLandmark, b: WorldLandmark) {
  return { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }
}
function norm(v: {x:number;y:number;z:number}) {
  const m = Math.hypot(v.x, v.y, v.z) + 1e-8
  return { x: v.x / m, y: v.y / m, z: v.z / m }
}
function dot(a:{x:number;y:number;z:number}, b:{x:number;y:number;z:number}) {
  return a.x*b.x + a.y*b.y + a.z*b.z
}

// ---------- PUBLIC: skor duduk multi-angle (0..1) ----------
export function seatedScoreAnyAngle(world: WorldLandmark[] | null, lmk2d?: NormalizedLandmark[]): number {
  // kalau world tidak ada, fallback 2D (kurang ideal).
  if ((!world || world.length === 0) && lmk2d && lmk2d.length > 0) {
    // gunakan 2D hip-knee-ankle saja sebagai fallback kasar
    const LH = lmk2d[POSE_LANDMARKS.LEFT_HIP], RH = lmk2d[POSE_LANDMARKS.RIGHT_HIP]
    const LK = lmk2d[POSE_LANDMARKS.LEFT_KNEE], RK = lmk2d[POSE_LANDMARKS.RIGHT_KNEE]
    const LA = lmk2d[POSE_LANDMARKS.LEFT_ANKLE], RA = lmk2d[POSE_LANDMARKS.RIGHT_ANKLE]
    if (!LH || !RH || !LK || !RK || !LA || !RA) return 0
    const kneeL = angle2D(LH, LK, LA)
    const kneeR = angle2D(RH, RK, RA)
    const knee = Math.min(kneeL, kneeR)
    // trapezoid 60..140 optimum 80..110
    const kneeScore =
      knee < 60 ? 0 :
      knee > 140 ? 0 :
      knee <= 80 ? (knee - 60) / 20 :
      knee <= 110 ? 1 :
      (140 - knee) / 30
    return kneeScore // fallback sederhana
  }

  if (!world || world.length === 0) return 0

  const L_SHO = POSE_LANDMARKS.LEFT_SHOULDER
  const R_SHO = POSE_LANDMARKS.RIGHT_SHOULDER
  const L_HIP = POSE_LANDMARKS.LEFT_HIP
  const R_HIP = POSE_LANDMARKS.RIGHT_HIP
  const L_KNEE = POSE_LANDMARKS.LEFT_KNEE
  const R_KNEE = POSE_LANDMARKS.RIGHT_KNEE
  const L_ANK = POSE_LANDMARKS.LEFT_ANKLE
  const R_ANK = POSE_LANDMARKS.RIGHT_ANKLE

  const shL = world[L_SHO], shR = world[R_SHO], hipL = world[L_HIP], hipR = world[R_HIP]
  const kneeL = world[L_KNEE], kneeR = world[R_KNEE], ankL = world[L_ANK], ankR = world[R_ANK]
  if (!shL || !shR || !hipL || !hipR || !kneeL || !kneeR || !ankL || !ankR) return 0

  const shoulder = avg3D(shL, shR)
  const hip      = avg3D(hipL, hipR)
  const knee     = avg3D(kneeL, kneeR)
  const ankle    = avg3D(ankL, ankR)

  // 1) Sudut lutut — 60..140 (opt 80..110)
  const kneeAngleL = angle3D(hipL, kneeL, ankL)
  const kneeAngleR = angle3D(hipR, kneeR, ankR)
  const kneeAngle  = Math.min(kneeAngleL, kneeAngleR)
  const kneeScore =
    kneeAngle < 60 ? 0 :
    kneeAngle > 140 ? 0 :
    kneeAngle <= 80 ? (kneeAngle - 60) / 20 :
    kneeAngle <= 110 ? 1 :
    (140 - kneeAngle) / 30

  // 2) Sudut pinggul (shoulder-hip-knee) — 45..135 (opt 70..120); izinkan bersandar ringan
  const hipAngleL = angle3D(shoulder, hipL, kneeL)
  const hipAngleR = angle3D(shoulder, hipR, kneeR)
  const hipAngle  = Math.min(hipAngleL, hipAngleR)
  const hipScore =
    hipAngle < 45 ? 0 :
    hipAngle > 135 ? 0 :
    hipAngle <= 70 ? (hipAngle - 45) / 25 :
    hipAngle <= 120 ? 1 :
    (135 - hipAngle) / 15

  // 3) Rasio jarak hip–ankle terhadap shoulder–ankle (lebih kecil saat duduk)
  const ha = Math.hypot(hip.x - ankle.x, hip.y - ankle.y, hip.z - ankle.z)
  const sa = Math.hypot(shoulder.x - ankle.x, shoulder.y - ankle.y, shoulder.z - ankle.z) + 1e-8
  const ratio = ha / sa // ~0.45–0.75 duduk; ~0.85–1.0 berdiri
  const heightScore =
    ratio >= 0.2 && ratio <= 0.85
      ? (ratio <= 0.75 ? 1 : clamp01((0.85 - ratio) / 0.10))
      : 0

  // 4) Kemiringan torso (hindari terlalu bungkuk; izinkan sampai ~50° dari vertikal)
  const torso = norm(vec3(hip, shoulder))
  const vertical = { x: 0, y: 1, z: 0 } // asumsi world +Y ke atas
  const cosTorso = Math.abs(dot(torso, vertical))
  const torsoScore =
    cosTorso >= Math.cos(50 * Math.PI/180) ? 1
      : clamp01((cosTorso - Math.cos(80*Math.PI/180)) /
                (Math.cos(50*Math.PI/180) - Math.cos(80*Math.PI/180)))

  // Kombinasi (abaikan tangan): lutut & pinggul paling dominan
  const score = 0.4 * kneeScore + 0.35 * hipScore + 0.15 * heightScore + 0.10 * torsoScore
  return clamp01(score)
}

// ---------- PUBLIC: keputusan pose berbasis skor ----------
export function detectSittingPose(
  landmarks2D: NormalizedLandmark[] | null,
  worldLandmarks?: WorldLandmark[] | null
): PoseState {
  const score = seatedScoreAnyAngle(worldLandmarks ?? null, landmarks2D ?? undefined)
  if (score >= 0.55) return PoseState.SITTING
  return PoseState.UNKNOWN
}

// ---------- Bounding box 2D (tetap) ----------
export function calculateBoundingBox(landmarks: NormalizedLandmark[], canvasWidth: number, canvasHeight: number): BoundingBox {
  if (!landmarks || landmarks.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 }
  }

  let minX = Infinity, minY = Infinity
  let maxX = -Infinity, maxY = -Infinity

  landmarks.forEach(lm => {
    if (lm.visibility === undefined || lm.visibility > 0.3) {
      minX = Math.min(minX, lm.x)
      minY = Math.min(minY, lm.y)
      maxX = Math.max(maxX, lm.x)
      maxY = Math.max(maxY, lm.y)
    }
  })

  const padding = 0.05
  minX = Math.max(0, minX - padding)
  minY = Math.max(0, minY - padding)
  maxX = Math.min(1, maxX + padding)
  maxY = Math.min(1, maxY + padding)

  return {
    x: minX * canvasWidth,
    y: minY * canvasHeight,
    width: (maxX - minX) * canvasWidth,
    height: (maxY - minY) * canvasHeight
  }
}

export function calculatePoseConfidence(landmarks: NormalizedLandmark[]): number {
  if (!landmarks || landmarks.length === 0) return 0
  const visible = landmarks.filter(lm => (lm.visibility ?? 1) > 0.3)
  if (visible.length === 0) return 0
  const avgVisibility = visible.reduce((s, lm) => s + (lm.visibility ?? 0), 0) / visible.length
  return Math.round(avgVisibility * 100) / 100
}
