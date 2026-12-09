import {
  listVideoInputDevices,
  requestSafeCameraStream,
  sampleVideoFrameHealth,
  stopMediaStreamTracks,
  type CameraResolutionPreset,
  type VideoFrameHealth,
} from '../cameraStream';
import type { CameraCalibrationMeta } from './types';

export {
  listVideoInputDevices,
  requestSafeCameraStream,
  sampleVideoFrameHealth,
  stopMediaStreamTracks,
  type CameraResolutionPreset,
  type VideoFrameHealth,
};

/**
 * Extracts normalized camera frame metadata from the active `<video>` element.
 * Used to tie a one-time board calibration to the camera resolution and aspect ratio
 * and to detect camera switches or resolution changes mid-session.
 */
export function extractCameraCalibrationMeta(
  video: HTMLVideoElement | null | undefined,
  deviceId: string,
  fallbackWidth = 1280,
  fallbackHeight = 720
): CameraCalibrationMeta {
  const videoWidth =
    video && video.videoWidth > 0 ? Math.round(video.videoWidth) : fallbackWidth;
  const videoHeight =
    video && video.videoHeight > 0 ? Math.round(video.videoHeight) : fallbackHeight;
  const safeW = Math.max(1, videoWidth);
  const safeH = Math.max(1, videoHeight);
  return {
    deviceId,
    videoWidth: safeW,
    videoHeight: safeH,
    aspectRatio: safeW / safeH,
  };
}

/**
 * Returns true if the active camera stream changed dimensions or device enough
 * to invalidate a prior one-time calibration.
 */
export function hasCameraMetaShifted(
  calibrated: CameraCalibrationMeta,
  current: CameraCalibrationMeta
): { shifted: boolean; reason: string | null } {
  if (
    calibrated.deviceId &&
    current.deviceId &&
    calibrated.deviceId !== current.deviceId
  ) {
    return {
      shifted: true,
      reason: 'Camera input changed — please recalibrate the board.',
    };
  }

  const aspectDelta = Math.abs(calibrated.aspectRatio - current.aspectRatio);
  if (aspectDelta > 0.04) {
    return {
      shifted: true,
      reason: `Camera aspect ratio changed (${calibrated.videoWidth}×${calibrated.videoHeight} → ${current.videoWidth}×${current.videoHeight}).`,
    };
  }

  return { shifted: false, reason: null };
}
