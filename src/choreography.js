import * as THREE from 'three';

function clamp01(x) {
  return Math.min(1, Math.max(0, x));
}

function smootherstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Evaluates camera trajectory, animation phase uniforms, and caption states at `t` seconds.
 *
 * - 0.0s -> 6.4s : Aerial above heart garden -> spirals smoothly down into crystal daisies & roses
 * - 6.4s -> 10.6s: Surging upward helix climb inside the rising butterfly & crystal-petal cyclone toward moon
 * - 10.6s -> 14.0s: Vortex condenses into the 26,000-crystal-flower portrait ("every flower led me to you")
 * - 14.0s -> 17.0s: Winter snowfall fades across the starry sky; camera shifts slightly so message fits cleanly
 * - 17.0s+       : Snowy Christmas night sky + personal Santa message + Replay/Photo buttons
 */
export function evaluateChoreography(t, aspect, outCamPos, outCamTarget) {
  const portraitPad = aspect < 1.0 ? Math.min(1.55, 0.92 / Math.max(0.50, aspect)) : 1.0;

  if (t < 6.4) {
    const u = smootherstep(0.0, 6.4, t);
    const angle = u * Math.PI * 1.45;
    const radius = THREE.MathUtils.lerp(4.2, 2.5, u) * portraitPad;
    const height = THREE.MathUtils.lerp(22.5, 1.35, Math.pow(u, 0.72));

    outCamPos.set(
      Math.sin(angle) * radius,
      height,
      Math.cos(angle) * radius + THREE.MathUtils.lerp(4.5, 3.0, u)
    );
    outCamTarget.set(
      Math.sin(angle * 0.5) * 0.6,
      THREE.MathUtils.lerp(0.0, 0.95, u),
      THREE.MathUtils.lerp(0.0, -1.5, u)
    );
  } else if (t < 10.6) {
    const u = smootherstep(6.4, 10.6, t);
    const startAng = Math.PI * 1.45;
    const startPos = new THREE.Vector3(
      Math.sin(startAng) * 2.5 * portraitPad,
      1.35,
      Math.cos(startAng) * 2.5 * portraitPad + 3.0
    );
    const endPos = new THREE.Vector3(0.0, 6.42, 10.6 * portraitPad);
    outCamPos.lerpVectors(startPos, endPos, u);
    const helixArc = Math.sin(u * Math.PI);
    outCamPos.x += Math.sin(u * Math.PI * 1.4) * helixArc * 2.4 * portraitPad;
    outCamPos.y += helixArc * 0.35;
    outCamPos.z += helixArc * 0.9 * portraitPad;

    const startTgt = new THREE.Vector3(Math.sin(startAng * 0.5) * 0.6, 0.95, -1.5);
    const endTgt = new THREE.Vector3(0.0, 6.42, 0.0);
    outCamTarget.lerpVectors(startTgt, endTgt, u);
    outCamTarget.y += helixArc * 3.8;
    outCamTarget.z -= helixArc * 2.4;
  } else {
    const u = smootherstep(10.6, 13.8, t);
    // Gently shift camera back & lower target as personal Christmas message fades in so portrait sits cleanly above text
    const msgLift = smootherstep(16.2, 18.4, t);
    const settleZ = THREE.MathUtils.lerp(10.6, 8.85, u) * portraitPad + msgLift * 0.95 * portraitPad;
    const targetY = 6.42 - msgLift * 0.72;
    const hoverT = Math.max(0, t - 12.0);
    const driftX = Math.sin(hoverT * 0.42) * 0.24;
    const driftY = Math.sin(hoverT * 0.31) * 0.14;

    outCamPos.set(driftX, 6.42 - msgLift * 0.28 + driftY, settleZ);
    outCamTarget.set(0.0, targetY, 0.0);
  }

  const vortexLift = smootherstep(6.3, 10.2, t);
  const portraitForm = smootherstep(9.5, 13.8, t);
  const gardenFade = 1.0 - smootherstep(9.0, 11.8, t);
  const snowFade = smootherstep(14.0, 16.8, t);

  const showIntroCaption = t < 12.2;
  const showMidCaption = t >= 13.5 && t < 16.4;
  const showPersonalMessage = t >= 16.9;
  const showControls = t >= 17.6;

  return {
    vortexLift,
    portraitForm,
    gardenFade,
    snowFade,
    showIntroCaption,
    showMidCaption,
    showPersonalMessage,
    showControls,
  };
}
