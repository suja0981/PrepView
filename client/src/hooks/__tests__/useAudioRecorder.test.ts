// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAudioRecorder } from "../useAudioRecorder";

describe("useAudioRecorder", () => {
  const stopTrack = vi.fn();
  const originalMediaDevices = navigator.mediaDevices;
  const originalMediaRecorder = globalThis.MediaRecorder;

  beforeEach(() => {
    stopTrack.mockReset();

    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: {
        getUserMedia: vi.fn().mockResolvedValue({
          getTracks: () => [{ stop: stopTrack }],
        }),
      },
    });

    class MockMediaRecorder {
      static isTypeSupported = vi.fn(() => true);
      state: "inactive" | "recording" = "inactive";
      ondataavailable: ((event: { data: Blob }) => void) | null = null;
      onstop: (() => void) | null = null;

      start() {
        this.state = "recording";
      }

      stop() {
        this.state = "inactive";
        setTimeout(() => {
          this.ondataavailable?.({
            data: new Blob(["audio-frame"], { type: "audio/webm" }),
          });
          this.onstop?.();
        }, 0);
      }
    }

    vi.stubGlobal("MediaRecorder", MockMediaRecorder);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    Object.defineProperty(navigator, "mediaDevices", {
      configurable: true,
      value: originalMediaDevices,
    });
    if (originalMediaRecorder) {
      vi.stubGlobal("MediaRecorder", originalMediaRecorder);
    }
  });

  it("resolves null when stopRecording is called while inactive", async () => {
    const { result } = renderHook(() => useAudioRecorder());

    let blob: Blob | null = new Blob();
    await act(async () => {
      blob = await result.current.stopRecording();
    });

    expect(blob).toBeNull();
  });

  it("resolves finalized audio Blob on async onstop and clears it cleanly", async () => {
    const { result } = renderHook(() => useAudioRecorder());

    await act(async () => {
      await result.current.startRecording();
    });
    expect(result.current.isRecording).toBe(true);

    let recordedBlob: Blob | null = null;
    await act(async () => {
      recordedBlob = await result.current.stopRecording();
    });

    expect(result.current.isRecording).toBe(false);
    expect(recordedBlob).toBeInstanceOf(Blob);
    if (!recordedBlob) {
      throw new Error("Expected finalized audio Blob");
    }
    expect((recordedBlob as Blob).size).toBeGreaterThan(0);
    expect(result.current.audioBlob).toBe(recordedBlob);
    expect(stopTrack).toHaveBeenCalledTimes(1);

    act(() => {
      result.current.clearAudio();
    });
    expect(result.current.audioBlob).toBeNull();
  });
});
