/* =========================================================
   KINETIX OVERDRIVE // AI POSE TELEMETRY & SKELETON ENGINE
   Computes wrist velocity, ducking, leaning, flight tilt, energy bats & renders HUD skeleton
   ========================================================= */

class CyberPoseEngine {
  constructor() {
    this.pose = null;
    this.camera = null;
    this.isReady = false;
    this.hasPoseThisFrame = false;

    this.prevLeftWrist = null;
    this.prevRightWrist = null;
    this.prevNose = null;
    this.baselineNoseY = null;
    this.baselineHipY = null;

    this.telemetry = {
      detected: false,
      leftWrist: null,
      rightWrist: null,
      leftElbow: null,
      rightElbow: null,
      nose: null,
      leftShoulder: null,
      rightShoulder: null,
      leftHip: null,
      rightHip: null,
      stance: 'NEUTRAL',
      flightRoll: 0,
      flightPitch: 0,
      duckRatio: 0,
      leanRatio: 0,
      peakPunchSpeed: 0
    };

    this.connections = [
      [11, 12],
      [11, 13], [13, 15],
      [12, 14], [14, 16],
      [11, 23], [12, 24], [23, 24],
      [23, 25], [25, 27],
      [24, 26], [26, 28]
    ];
  }

  resetTelemetry() {
    this.prevLeftWrist = null;
    this.prevRightWrist = null;
    this.prevNose = null;
    this.baselineNoseY = null;
    this.baselineHipY = null;
    this.telemetry.peakPunchSpeed = 0;
    this.telemetry.stance = 'NEUTRAL';
    this.telemetry.flightRoll = 0;
    this.telemetry.flightPitch = 0;
  }

  async init(videoElement, onFrameCallback, onProgress) {
    if (onProgress) onProgress(25, 'LOADING MEDIAPIPE POSE MODEL...');

    this.pose = new window.Pose({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
    });

    this.pose.setOptions({
      modelComplexity: 0,
      smoothLandmarks: true,
      enableSegmentation: false,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    this.pose.onResults((results) => {
      this.processResults(results);
      if (typeof onFrameCallback === 'function') {
        onFrameCallback(results);
      }
    });

    if (onProgress) onProgress(60, 'REQUESTING FRONT CAMERA...');

    this.camera = new window.Camera(videoElement, {
      onFrame: async () => {
        if (this.pose && videoElement.readyState >= 2) {
          await this.pose.send({ image: videoElement });
        }
      },
      facingMode: 'user',
      width: 640,
      height: 480
    });

    await this.camera.start();
    this.isReady = true;
    if (onProgress) onProgress(100, 'AI CAMERA ONLINE');
  }

  processResults(results) {
    const landmarks = results.poseLandmarks;
    if (!landmarks || landmarks.length < 25) {
      this.hasPoseThisFrame = false;
      this.telemetry.detected = false;
      this.telemetry.stance = 'NO_POSE';
      return;
    }

    this.hasPoseThisFrame = true;
    this.telemetry.detected = true;

    const nose = landmarks[0];
    const leftShoulder = landmarks[11];
    const rightShoulder = landmarks[12];
    const leftElbow = landmarks[13];
    const rightElbow = landmarks[14];
    const leftWrist = landmarks[15];
    const rightWrist = landmarks[16];
    const leftHip = landmarks[23];
    const rightHip = landmarks[24];

    const midHipY = ((leftHip?.y ?? 0.75) + (rightHip?.y ?? 0.75)) * 0.5;
    if (this.baselineHipY === null) {
      this.baselineHipY = midHipY;
    } else {
      this.baselineHipY = this.baselineHipY * 0.96 + midHipY * 0.04;
    }

    if (nose && (nose.visibility ?? 0) > 0.45) {
      if (this.baselineNoseY === null) {
        this.baselineNoseY = nose.y;
      } else {
        const deltaFromBase = nose.y - this.baselineNoseY;
        if (deltaFromBase < 0.06) {
          this.baselineNoseY = this.baselineNoseY * 0.95 + nose.y * 0.05;
        }
      }
    }

    this.telemetry.leftWrist = this.computeWristState(leftWrist, this.prevLeftWrist);
    this.telemetry.rightWrist = this.computeWristState(rightWrist, this.prevRightWrist);

    this.prevLeftWrist = leftWrist ? { x: leftWrist.x, y: leftWrist.y } : null;
    this.prevRightWrist = rightWrist ? { x: rightWrist.x, y: rightWrist.y } : null;
    this.prevNose = nose ? { x: nose.x, y: nose.y } : null;

    const maxSpeed = Math.max(
      this.telemetry.leftWrist?.speed || 0,
      this.telemetry.rightWrist?.speed || 0
    );
    if (maxSpeed > this.telemetry.peakPunchSpeed) {
      this.telemetry.peakPunchSpeed = maxSpeed;
    }

    this.telemetry.nose = nose || null;
    this.telemetry.leftShoulder = leftShoulder || null;
    this.telemetry.rightShoulder = rightShoulder || null;
    this.telemetry.leftElbow = leftElbow || null;
    this.telemetry.rightElbow = rightElbow || null;
    this.telemetry.leftHip = leftHip || null;
    this.telemetry.rightHip = rightHip || null;

    let duckRatio = 0;
    if (nose && this.baselineNoseY !== null) {
      duckRatio = Math.max(0, (nose.y - this.baselineNoseY) / 0.16);
    }
    this.telemetry.duckRatio = duckRatio;

    let leanRatio = 0;
    if (leftShoulder && rightShoulder && leftHip && rightHip) {
      const shoulderMidX = (leftShoulder.x + rightShoulder.x) * 0.5;
      const hipMidX = (leftHip.x + rightHip.x) * 0.5;
      leanRatio = (shoulderMidX - hipMidX) * 4.5;
    }
    this.telemetry.leanRatio = leanRatio;

    if (leftShoulder && rightShoulder) {
      const dy = rightShoulder.y - leftShoulder.y;
      const dx = Math.max(0.08, Math.abs(rightShoulder.x - leftShoulder.x));
      const angleRad = Math.atan2(dy, dx);
      this.telemetry.flightRoll = Math.max(-1, Math.min(1, angleRad * 2.4));

      const shoulderMidY = (leftShoulder.y + rightShoulder.y) * 0.5;
      const lwy = leftWrist?.y ?? shoulderMidY;
      const rwy = rightWrist?.y ?? shoulderMidY;
      const wristMidY = (lwy + rwy) * 0.5;
      const pitchRaw = (shoulderMidY - wristMidY) * 3.2;
      this.telemetry.flightPitch = Math.max(-1, Math.min(1, pitchRaw));
    }

    if (duckRatio > 0.68) {
      this.telemetry.stance = 'DUCK';
    } else if (leanRatio > 0.42) {
      this.telemetry.stance = 'LEAN_LEFT';
    } else if (leanRatio < -0.42) {
      this.telemetry.stance = 'LEAN_RIGHT';
    } else if (this.telemetry.leftWrist?.isPunching || this.telemetry.rightWrist?.isPunching) {
      this.telemetry.stance = 'SWING / PUNCH';
    } else {
      this.telemetry.stance = 'NEUTRAL';
    }

    this.landmarksCache = {
      all: landmarks,
      leftElbow,
      rightElbow
    };
  }

  computeWristState(curr, prev) {
    if (!curr || (curr.visibility ?? 0) < 0.4) {
      return null;
    }

    let vx = 0;
    let vy = 0;
    let speed = 0;

    if (prev) {
      vx = curr.x - prev.x;
      vy = curr.y - prev.y;
      speed = Math.hypot(vx, vy);
    }

    const isPunching = speed > 0.022;

    return {
      x: curr.x,
      y: curr.y,
      vx,
      vy,
      speed,
      isPunching,
      visibility: curr.visibility ?? 0
    };
  }

  /**
   * Returns line segment endpoints for energy bats in pixel space
   */
  getBatSegments(width, height) {
    const bats = [];
    const tel = this.telemetry;

    const pairs = [
      { side: 'left', elbow: tel.leftElbow, wrist: tel.leftWrist, color: '#00f0ff' },
      { side: 'right', elbow: tel.rightElbow, wrist: tel.rightWrist, color: '#ff2a85' }
    ];

    for (const item of pairs) {
      if (!item.wrist) continue;
      const wx = item.wrist.x * width;
      const wy = item.wrist.y * height;

      let dirX = item.side === 'left' ? -0.45 : 0.45;
      let dirY = -0.88;

      if (item.elbow && (item.elbow.visibility ?? 0) > 0.35) {
        const ex = item.elbow.x * width;
        const ey = item.elbow.y * height;
        const len = Math.hypot(wx - ex, wy - ey) || 1;
        dirX = (wx - ex) / len;
        dirY = (wy - ey) / len;
      }

      const batLength = item.wrist.isPunching ? 155 : 125;
      const tipX = wx + dirX * batLength;
      const tipY = wy + dirY * batLength;

      bats.push({
        side: item.side,
        x1: wx,
        y1: wy,
        x2: tipX,
        y2: tipY,
        radius: item.wrist.isPunching ? 26 : 18,
        isSwinging: item.wrist.isPunching,
        speed: item.wrist.speed,
        color: item.color
      });
    }

    return bats;
  }

  renderOverlay(ctx, width, height, mode = 'arcade') {
    if (!this.hasPoseThisFrame || !this.landmarksCache) return;

    const { all } = this.landmarksCache;

    ctx.save();

    ctx.strokeStyle = 'rgba(0, 240, 255, 0.36)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';

    for (const [startIdx, endIdx] of this.connections) {
      const a = all[startIdx];
      const b = all[endIdx];
      if (!a || !b) continue;
      if ((a.visibility ?? 0) < 0.45 || (b.visibility ?? 0) < 0.45) continue;

      ctx.beginPath();
      ctx.moveTo(a.x * width, a.y * height);
      ctx.lineTo(b.x * width, b.y * height);
      ctx.stroke();
    }

    if (this.telemetry.nose && (this.telemetry.nose.visibility ?? 0) > 0.45) {
      const hx = this.telemetry.nose.x * width;
      const hy = this.telemetry.nose.y * height;
      const isDucking = this.telemetry.stance === 'DUCK';

      ctx.beginPath();
      ctx.arc(hx, hy, isDucking ? 26 : 20, 0, Math.PI * 2);
      ctx.strokeStyle = isDucking ? '#ffb800' : 'rgba(255, 255, 255, 0.65)';
      ctx.lineWidth = isDucking ? 4 : 2;
      ctx.stroke();
    }

    if (mode === 'batter') {
      const bats = this.getBatSegments(width, height);
      for (const bat of bats) {
        window.cyberVFX.recordWristTrail(bat.side, bat.x2, bat.y2, bat.speed * 42);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(bat.x1, bat.y1);
        ctx.lineTo(bat.x2, bat.y2);
        ctx.strokeStyle = bat.color;
        ctx.lineWidth = bat.isSwinging ? 15 : 11;
        ctx.lineCap = 'round';
        ctx.shadowColor = bat.color;
        ctx.shadowBlur = bat.isSwinging ? 24 : 12;
        ctx.stroke();

        // Glowing bat tip
        ctx.beginPath();
        ctx.arc(bat.x2, bat.y2, bat.radius * 0.55, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.restore();
      }
    } else if (mode !== 'flight') {
      this.renderGlove(ctx, this.telemetry.leftWrist, width, height, '#00f0ff', 'L');
      this.renderGlove(ctx, this.telemetry.rightWrist, width, height, '#ff2a85', 'R');
    }

    ctx.restore();
  }

  renderGlove(ctx, wrist, width, height, color, label) {
    if (!wrist) return;

    const px = wrist.x * width;
    const py = wrist.y * height;
    const radius = wrist.isPunching ? 46 : 34;

    window.cyberVFX.recordWristTrail(
      label === 'L' ? 'left' : 'right',
      px,
      py,
      wrist.speed * 40
    );

    ctx.save();
    ctx.beginPath();
    ctx.arc(px, py, radius, 0, Math.PI * 2);
    ctx.fillStyle = wrist.isPunching ? `${color}55` : `${color}28`;
    ctx.fill();

    ctx.lineWidth = wrist.isPunching ? 5 : 3;
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = wrist.isPunching ? 22 : 10;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(px, py, 8, 0, Math.PI * 2);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }
}

window.cyberPose = new CyberPoseEngine();
