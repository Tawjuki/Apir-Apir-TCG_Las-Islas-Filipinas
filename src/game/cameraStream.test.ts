import assert from 'node:assert/strict';
import test from 'node:test';
import {
  describeCameraError,
  isMediaStreamLive,
  queryCameraPermissionStatus,
  requestPreGameCameraAccess,
} from './cameraStream';

function createFakeStream(opts: { live: boolean; deviceId?: string; onStop?: () => void }): MediaStream {
  const track = {
    kind: 'video',
    readyState: opts.live ? 'live' : 'ended',
    stop: () => {
      track.readyState = 'ended';
      opts.onStop?.();
    },
    getSettings: () => ({ deviceId: opts.deviceId }),
  };
  return {
    getTracks: () => [track],
    getVideoTracks: () => [track],
  } as unknown as MediaStream;
}

test('isMediaStreamLive detects live vs ended or null video tracks', () => {
  assert.equal(isMediaStreamLive(null), false);
  assert.equal(isMediaStreamLive(undefined), false);
  assert.equal(isMediaStreamLive(createFakeStream({ live: false })), false);
  assert.equal(isMediaStreamLive(createFakeStream({ live: true })), true);
});

test('describeCameraError classifies permission denied, missing camera, and busy camera errors', () => {
  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async () => createFakeStream({ live: true }),
      },
    },
  });

  try {
    const denied = describeCameraError(new DOMException('Permission denied', 'NotAllowedError'));
    assert.equal(denied.status, 'denied');

    const missing = describeCameraError(new DOMException('No device', 'NotFoundError'));
    assert.equal(missing.status, 'unavailable');

    const busy = describeCameraError(new DOMException('Busy', 'NotReadableError'));
    assert.equal(busy.status, 'granted');
  } finally {
    if (origNav) {
      Object.defineProperty(globalThis, 'navigator', origNav);
    } else {
      delete (globalThis as Record<string, unknown>).navigator;
    }
  }
});

test('queryCameraPermissionStatus returns unavailable when mediaDevices API is missing', async () => {
  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {},
  });

  try {
    const status = await queryCameraPermissionStatus();
    assert.equal(status, 'unavailable');
  } finally {
    if (origNav) {
      Object.defineProperty(globalThis, 'navigator', origNav);
    } else {
      delete (globalThis as Record<string, unknown>).navigator;
    }
  }
});

test('requestPreGameCameraAccess requests permission, enumerates devices, and immediately releases probe tracks', async () => {
  let stopped = false;
  let getUserMediaCalls = 0;
  const fakeDevice = {
    kind: 'videoinput',
    deviceId: 'droidcam-3',
    label: 'DroidCam Source 3',
  } as MediaDeviceInfo;

  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async () => {
          getUserMediaCalls += 1;
          return createFakeStream({
            live: true,
            deviceId: 'droidcam-3',
            onStop: () => {
              stopped = true;
            },
          });
        },
        enumerateDevices: async () => [fakeDevice],
      },
    },
  });

  try {
    const res = await requestPreGameCameraAccess();
    assert.equal(getUserMediaCalls, 1);
    assert.equal(res.status, 'granted');
    assert.equal(res.activeDeviceId, 'droidcam-3');
    assert.equal(res.devices.length, 1);
    assert.equal(stopped, true);
  } finally {
    if (origNav) {
      Object.defineProperty(globalThis, 'navigator', origNav);
    } else {
      delete (globalThis as Record<string, unknown>).navigator;
    }
  }
});

test('requestPreGameCameraAccess returns denied without fallback loops on NotAllowedError', async () => {
  let getUserMediaCalls = 0;
  const origNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      mediaDevices: {
        getUserMedia: async () => {
          getUserMediaCalls += 1;
          throw new DOMException('Denied', 'NotAllowedError');
        },
        enumerateDevices: async () => [],
      },
    },
  });

  try {
    const res = await requestPreGameCameraAccess({ deviceId: 'cam-1' });
    assert.equal(res.status, 'denied');
    assert.equal(getUserMediaCalls, 1);
    assert.ok(res.errorMessage);
  } finally {
    if (origNav) {
      Object.defineProperty(globalThis, 'navigator', origNav);
    } else {
      delete (globalThis as Record<string, unknown>).navigator;
    }
  }
});
