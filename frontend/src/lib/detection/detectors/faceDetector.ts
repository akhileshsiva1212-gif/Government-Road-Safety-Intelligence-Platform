// Driver-monitoring detector: MediaPipe FaceLandmarker → EAR/MAR/head-pose/gaze.
// Powers both drowsiness and distraction (one frame, one POST to /driver/ingest).
// Also runs a lightweight COCO ObjectDetector on the same frame to detect a cell phone
// in the driver's hand — feeds the `phone_detected` field of /driver/ingest.

import { FaceLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import { EMPTY_FACE, landmarksToSignals } from '../../faceMesh'
import type { Detector, DetectionFrame, DetectionResult } from '../types'
import { createCocoRunner, type CocoRunner } from './objectBase'

const WASM_URL = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task'

// COCO class names for mobile phones — EfficientDet-Lite0 may use either spelling.
const PHONE_CATEGORIES = new Set(['cell phone', 'cellphone', 'mobile phone', 'phone'])
// Lower threshold than hazard/forward — phone is close to the camera, smaller area.
const PHONE_THRESHOLD = 0.25

export function createFaceDetector(): Detector {
  let landmarker: FaceLandmarker | null = null
  let mode: 'VIDEO' | 'IMAGE' = 'VIDEO'
  // Separate COCO runner at a lower threshold tuned for close-range phone detection.
  let phoneRunner: CocoRunner | null = null

  async function ensureMode(want: 'VIDEO' | 'IMAGE') {
    if (!landmarker || mode === want) return
    await landmarker.setOptions({ runningMode: want })
    mode = want
  }

  return {
    id: 'driver',
    label: 'Driver Monitoring',
    accept: 'image/*,video/*',
    supportsImages: true,
    facing: 'user',

    async load(onProgress) {
      if (landmarker) return
      onProgress?.('Loading face model…')
      const fileset = await FilesetResolver.forVisionTasks(WASM_URL)
      try {
        landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          runningMode: 'VIDEO',
          numFaces: 1,
        })
      } catch {
        landmarker = await FaceLandmarker.createFromOptions(fileset, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'CPU' },
          runningMode: 'VIDEO',
          numFaces: 1,
        })
      }
      mode = 'VIDEO'
      // Load the phone detector after the face model (non-blocking: errors are silent so
      // phone detection degrades gracefully without breaking drowsiness/distraction).
      onProgress?.('Loading phone detector…')
      try {
        phoneRunner = createCocoRunner(PHONE_THRESHOLD, 4)
        await phoneRunner.load()
      } catch {
        phoneRunner = null
      }
    },

    async detect(frame: DetectionFrame): Promise<DetectionResult> {
      if (!landmarker || frame.width === 0 || frame.height === 0) {
        return faceResult(EMPTY_FACE, false)
      }
      await ensureMode(frame.isVideo ? 'VIDEO' : 'IMAGE')

      const res = frame.isVideo
        ? landmarker.detectForVideo(frame.element, frame.timestampMs)
        : landmarker.detect(frame.element)
      const faces = res.faceLandmarks
      const faceData = (!faces || faces.length === 0)
        ? EMPTY_FACE
        : landmarksToSignals(faces[0], frame.width, frame.height)

      // Run phone detection in parallel on the same frame.
      let phoneDetected = false
      if (phoneRunner) {
        try {
          const objs = await phoneRunner.run(frame)
          phoneDetected = objs.some((o) => PHONE_CATEGORIES.has(o.category.toLowerCase()) && o.score >= PHONE_THRESHOLD)
        } catch {
          // Phone detector failure is non-fatal.
        }
      }

      return faceResult(faceData, phoneDetected)
    },

    dispose() {
      landmarker?.close()
      landmarker = null
      phoneRunner?.dispose()
      phoneRunner = null
    },
  }
}

function faceResult(
  f: ReturnType<typeof landmarksToSignals>,
  phoneDetected: boolean,
): DetectionResult {
  if (!f.faceFound) {
    return {
      label: phoneDetected ? 'phone' : 'no_face',
      score: phoneDetected ? 1 : 0,
      summary: phoneDetected ? '📱 Phone detected' : 'No face detected',
      boxes: [],
      landmarks: null,
      ingest: {
        path: '/api/v1/driver/ingest',
        body: { ear: 0, mar: 0, face_found: false, yaw: 0, pitch: 0, gaze: 0, phone_detected: phoneDetected },
      },
    }
  }
  const label = phoneDetected ? 'phone' : 'face'
  const phonePart = phoneDetected ? ' · 📱 Phone' : ''
  return {
    label,
    score: 1,
    summary: `EAR ${f.ear.toFixed(2)} · MAR ${f.mar.toFixed(2)}${phonePart}`,
    boxes: [],
    landmarks: f.landmarks,
    ingest: {
      path: '/api/v1/driver/ingest',
      body: {
        ear: f.ear,
        mar: f.mar,
        face_found: true,
        yaw: f.yaw,
        pitch: f.pitch,
        gaze: f.gaze,
        phone_detected: phoneDetected,
      },
    },
  }
}
