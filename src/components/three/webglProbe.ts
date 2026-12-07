import * as THREE from "three";

export interface WebGLProfile {
  isSoftwareGl: boolean;
  rendererLabel: string;
}

const SOFTWARE_GL_PATTERN = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i;

export function detectWebGLProfile(renderer: THREE.WebGLRenderer): WebGLProfile {
  try {
    const gl = renderer.getContext();
    const debugExt = gl.getExtension("WEBGL_debug_renderer_info");
    if (debugExt) {
      const unmasked = String(
        gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL) || ""
      );
      return {
        isSoftwareGl: SOFTWARE_GL_PATTERN.test(unmasked),
        rendererLabel: unmasked,
      };
    }
    const vendor = String(gl.getParameter(gl.RENDERER) || "");
    return {
      isSoftwareGl: SOFTWARE_GL_PATTERN.test(vendor),
      rendererLabel: vendor,
    };
  } catch {
    return { isSoftwareGl: false, rendererLabel: "unknown" };
  }
}

/**
 * Software-GL sync-fence loop driver.
 * Prevents main-thread backlog on SwiftShader/llvmpipe by waiting on gl.finish()
 * or readback sync after each draw, while GPU devices use standard requestAnimationFrame.
 */
export function createFrameScheduler(
  renderer: THREE.WebGLRenderer,
  isSoftwareGl: boolean,
  onTick: () => void
): { start: () => void; stop: () => void } {
  let rafId = 0;
  let timerId = 0;
  let stopped = false;

  const step = () => {
    if (stopped) return;
    onTick();

    if (isSoftwareGl) {
      const gl = renderer.getContext();
      gl.finish();
      timerId = window.setTimeout(() => {
        if (!stopped) {
          rafId = window.requestAnimationFrame(step);
        }
      }, 28);
    } else {
      rafId = window.requestAnimationFrame(step);
    }
  };

  return {
    start() {
      stopped = false;
      rafId = window.requestAnimationFrame(step);
    },
    stop() {
      stopped = true;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
    },
  };
}
