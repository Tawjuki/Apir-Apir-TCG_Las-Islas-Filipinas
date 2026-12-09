export type CameraResolutionPreset = 'native' | 'vga' | 'hd';

export interface VideoFrameHealth {
  width: number;
  height: number;
  isUniformGreen: boolean;
  isBlank: boolean;
}

export type CameraPermissionStatus =
  | 'unknown'
  | 'prompt'
  | 'granted'
  | 'denied'
  | 'unavailable';

export function isMediaStreamLive(stream: MediaStream | null | undefined): stream is MediaStream {
  if (!stream) return false;
  return stream.getVideoTracks().some((track) => track.readyState === 'live');
}

export function describeCameraError(err: unknown): {
  status: CameraPermissionStatus;
  message: string;
} {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      status: 'unavailable',
      message: 'Browser camera API is unavailable in this environment.',
    };
  }
  if (err instanceof DOMException) {
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      return {
        status: 'denied',
        message: 'Camera permission was denied. Allow camera access in your browser and try again.',
      };
    }
    if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      return {
        status: 'unavailable',
        message: 'No camera was found. Connect your webcam or DroidCam and retry.',
      };
    }
    if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
      return {
        status: 'granted',
        message: 'Camera is currently busy in another app. Close other camera apps or switch devices.',
      };
    }
  }
  if (err instanceof Error && err.message) {
    return {
      status: 'unknown',
      message: err.message,
    };
  }
  return {
    status: 'unknown',
    message: 'Unable to access the camera right now.',
  };
}

export async function queryCameraPermissionStatus(): Promise<CameraPermissionStatus> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return 'unavailable';
  }
  try {
    const permissionsApi = navigator.permissions;
    if (permissionsApi?.query) {
      const result = await permissionsApi.query({
        name: 'camera' as PermissionName,
      });
      if (
        result.state === 'granted' ||
        result.state === 'denied' ||
        result.state === 'prompt'
      ) {
        return result.state;
      }
    }
  } catch {
    // Some browsers (Safari/Firefox) do not support querying 'camera' permission
  }
  return 'unknown';
}

export function stopMediaStreamTracks(stream: MediaStream | null | undefined): boolean {
  if (!stream) return false;
  let stoppedAny = false;
  for (const track of stream.getTracks()) {
    track.stop();
    stoppedAny = true;
  }
  return stoppedAny;
}

export async function listVideoInputDevices(): Promise<MediaDeviceInfo[]> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return [];
  }
  try {
    const all = await navigator.mediaDevices.enumerateDevices();
    return all.filter((d) => d.kind === 'videoinput');
  } catch {
    return [];
  }
}

function buildVideoConstraint(
  deviceId: string | undefined,
  preset: CameraResolutionPreset
): MediaTrackConstraints | boolean {
  const constraints: MediaTrackConstraints = {};
  if (deviceId) {
    constraints.deviceId = { exact: deviceId };
  }
  if (preset === 'vga') {
    constraints.width = { ideal: 640 };
    constraints.height = { ideal: 480 };
  } else if (preset === 'hd') {
    constraints.width = { ideal: 1280 };
    constraints.height = { ideal: 720 };
  }

  if (Object.keys(constraints).length === 0) {
    return true;
  }
  return constraints;
}

export async function requestSafeCameraStream(options: {
  deviceId?: string;
  preset?: CameraResolutionPreset;
  previousStream?: MediaStream | null;
  releaseDelayMs?: number;
}): Promise<{ stream: MediaStream; activeDeviceId: string | undefined }> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    throw new Error('Camera API unavailable in this browser.');
  }

  const hadPrevious = stopMediaStreamTracks(options.previousStream);
  if (hadPrevious) {
    const delay = options.releaseDelayMs ?? 160;
    if (delay > 0) {
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }

  const preset = options.preset ?? 'native';
  const primaryConstraint = buildVideoConstraint(options.deviceId, preset);

  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: primaryConstraint,
      audio: false,
    });
  } catch (primaryErr) {
    if (
      primaryErr instanceof DOMException &&
      (primaryErr.name === 'NotAllowedError' || primaryErr.name === 'PermissionDeniedError')
    ) {
      throw primaryErr;
    }
    // Fallback without custom resolution if device rejected explicit constraints
    if (options.deviceId) {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { deviceId: { exact: options.deviceId } },
          audio: false,
        });
      } catch (deviceErr) {
        if (
          deviceErr instanceof DOMException &&
          (deviceErr.name === 'NotAllowedError' || deviceErr.name === 'PermissionDeniedError')
        ) {
          throw deviceErr;
        }
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      }
    } else {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }
  }

  const activeTrack = stream.getVideoTracks()[0];
  const activeDeviceId = activeTrack?.getSettings().deviceId;
  return { stream, activeDeviceId };
}

/**
 * Triggers camera permission before gameplay starts, refreshes device labels,
 * and immediately releases the probe stream so DroidCam/webcams remain free
 * until the player starts Phygital mode.
 */
export async function requestPreGameCameraAccess(options?: {
  deviceId?: string;
}): Promise<{
  status: CameraPermissionStatus;
  devices: MediaDeviceInfo[];
  activeDeviceId?: string;
  errorMessage?: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    return {
      status: 'unavailable',
      devices: [],
      errorMessage: 'Browser camera API is unavailable in this environment.',
    };
  }

  try {
    const { stream, activeDeviceId } = await requestSafeCameraStream({
      deviceId: options?.deviceId,
      preset: 'native',
      releaseDelayMs: 0,
    });
    const devices = await listVideoInputDevices();
    stopMediaStreamTracks(stream);
    return {
      status: 'granted',
      devices,
      activeDeviceId,
    };
  } catch (err) {
    const { status, message } = describeCameraError(err);
    const devices = await listVideoInputDevices();
    return {
      status,
      devices,
      errorMessage: message,
    };
  }
}

let healthCanvas: HTMLCanvasElement | null = null;
let healthCtx: CanvasRenderingContext2D | null = null;

/**
 * Inspects a tiny downsampled frame from the live <video> element to detect
 * solid-green YUV(0,0,0) virtual camera outputs (common with DroidCam / OBS)
 * or completely dark/uninitialized video frames.
 */
export function sampleVideoFrameHealth(video: HTMLVideoElement): VideoFrameHealth | null {
  if (video.readyState < 2 || video.videoWidth <= 0 || video.videoHeight <= 0) {
    return null;
  }

  const W = 16;
  const H = 10;
  if (!healthCanvas) {
    healthCanvas = document.createElement('canvas');
    healthCanvas.width = W;
    healthCanvas.height = H;
    healthCtx = healthCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!healthCtx) return null;

  try {
    healthCtx.clearRect(0, 0, W, H);
    healthCtx.drawImage(video, 0, 0, W, H);
    const data = healthCtx.getImageData(0, 0, W, H).data;
    const count = W * H;

    let sumR = 0;
    let sumG = 0;
    let sumB = 0;
    for (let i = 0; i < count; i++) {
      const p = i * 4;
      sumR += data[p];
      sumG += data[p + 1];
      sumB += data[p + 2];
    }
    const meanR = sumR / count;
    const meanG = sumG / count;
    const meanB = sumB / count;

    let diffSum = 0;
    for (let i = 0; i < count; i++) {
      const p = i * 4;
      diffSum +=
        Math.abs(data[p] - meanR) +
        Math.abs(data[p + 1] - meanG) +
        Math.abs(data[p + 2] - meanB);
    }
    const avgDeviation = diffSum / (count * 3);

    const isUniform = avgDeviation < 10;
    const isUniformGreen =
      isUniform && meanG >= 70 && meanG > meanR * 1.65 && meanG > meanB * 1.65;
    const isBlank = isUniform && meanR < 8 && meanG < 8 && meanB < 8;

    return {
      width: video.videoWidth,
      height: video.videoHeight,
      isUniformGreen,
      isBlank,
    };
  } catch {
    return null;
  }
}
