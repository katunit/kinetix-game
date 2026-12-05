/* =========================================================
   KINETIX OVERDRIVE // VISUAL EFFECTS, PARTICLES & SCREEN SHAKE
   ========================================================= */

class CyberVFXEngine {
  constructor() {
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];

    // Motion trails for left & right wrists
    this.leftTrail = [];
    this.rightTrail = [];
    this.maxTrailLength = 14;

    // Screen shake state
    this.shakeIntensity = 0;
    this.shakeDecay = 0.86;

    // DOM flash element
    this.flashEl = document.getElementById('screen_flash');
    this.flashTimeout = null;
  }

  reset() {
    this.particles = [];
    this.shockwaves = [];
    this.floatingTexts = [];
    this.leftTrail = [];
    this.rightTrail = [];
    this.shakeIntensity = 0;
    this.applyShakeCSS(0, 0);
  }

  triggerFlash(type = 'hit') {
    if (!this.flashEl) return;
    this.flashEl.classList.remove('flash-hit', 'flash-damage', 'flash-wave');
    void this.flashEl.offsetWidth; // Force reflow for re-trigger
    this.flashEl.classList.add(`flash-${type}`);

    if (this.flashTimeout) {
      clearTimeout(this.flashTimeout);
    }
    this.flashTimeout = setTimeout(() => {
      this.flashEl.classList.remove(`flash-${type}`);
    }, 150);
  }

  addScreenShake(amount = 10) {
    this.shakeIntensity = Math.min(this.shakeIntensity + amount, 34);
  }

  applyShakeCSS(x, y) {
    document.documentElement.style.setProperty('--shake-x', `${x.toFixed(1)}px`);
    document.documentElement.style.setProperty('--shake-y', `${y.toFixed(1)}px`);
  }

  recordWristTrail(side, x, y, speed = 0) {
    const trail = side === 'left' ? this.leftTrail : this.rightTrail;
    trail.push({
      x,
      y,
      speed,
      alpha: 1.0
    });

    if (trail.length > this.maxTrailLength) {
      trail.shift();
    }
  }

  spawnExplosion(x, y, color = '#00f0ff', count = 26, speedScale = 1.0) {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (2.5 + Math.random() * 8.5) * speedScale;
      const size = 2.5 + Math.random() * 5.5;

      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size,
        color,
        alpha: 1,
        decay: 0.018 + Math.random() * 0.025,
        gravity: 0.12,
        drag: 0.96
      });
    }

    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius: 95 * speedScale,
      color,
      alpha: 0.85,
      lineWidth: 4
    });
  }

  spawnFloatingText(x, y, text, color = '#00f0ff', scale = 1.0) {
    this.floatingTexts.push({
      x,
      y,
      vy: -2.2 * scale,
      text,
      color,
      scale,
      alpha: 1.0,
      life: 1.0
    });
  }

  update(dt = 1) {
    // 1. Update screen shake
    if (this.shakeIntensity > 0.35) {
      const sx = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      const sy = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      this.applyShakeCSS(sx, sy);
      this.shakeIntensity *= Math.pow(this.shakeDecay, dt);
    } else if (this.shakeIntensity > 0) {
      this.shakeIntensity = 0;
      this.applyShakeCSS(0, 0);
    }

    // 2. Fade wrist trails
    for (let i = this.leftTrail.length - 1; i >= 0; i--) {
      this.leftTrail[i].alpha -= 0.08 * dt;
      if (this.leftTrail[i].alpha <= 0) this.leftTrail.splice(i, 1);
    }
    for (let i = this.rightTrail.length - 1; i >= 0; i--) {
      this.rightTrail[i].alpha -= 0.08 * dt;
      if (this.rightTrail[i].alpha <= 0) this.rightTrail.splice(i, 1);
    }

    // 3. Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= Math.pow(p.drag, dt);
      p.vy = p.vy * Math.pow(p.drag, dt) + p.gravity * dt;
      p.alpha -= p.decay * dt;

      if (p.alpha <= 0 || p.size <= 0.2) {
        this.particles.splice(i, 1);
      }
    }

    // 4. Update shockwaves
    for (let i = this.shockwaves.length - 1; i >= 0; i--) {
      const sw = this.shockwaves[i];
      sw.radius += (sw.maxRadius - sw.radius) * 0.16 * dt + 2.5 * dt;
      sw.alpha -= 0.045 * dt;
      sw.lineWidth = Math.max(0.8, sw.lineWidth * 0.95);

      if (sw.alpha <= 0 || sw.radius >= sw.maxRadius) {
        this.shockwaves.splice(i, 1);
      }
    }

    // 5. Update floating popups
    for (let i = this.floatingTexts.length - 1; i >= 0; i--) {
      const ft = this.floatingTexts[i];
      ft.y += ft.vy * dt;
      ft.vy *= 0.96;
      ft.life -= 0.022 * dt;
      ft.alpha = Math.max(0, ft.life);

      if (ft.life <= 0) {
        this.floatingTexts.splice(i, 1);
      }
    }
  }

  render(ctx) {
    ctx.save();

    // 1. Render wrist energy trails
    this.renderSingleTrail(ctx, this.leftTrail, '#00f0ff');
    this.renderSingleTrail(ctx, this.rightTrail, '#ff2a85');

    // 2. Render expanding shockwave rings
    for (const sw of this.shockwaves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sw.alpha);
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = sw.lineWidth;
      ctx.shadowColor = sw.color;
      ctx.shadowBlur = 14;
      ctx.stroke();
      ctx.restore();
    }

    // 3. Render explosion particles
    for (const p of this.particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Render floating score / combo popups
    for (const ft of this.floatingTexts) {
      ctx.save();
      ctx.globalAlpha = ft.alpha;
      ctx.font = `900 ${Math.round(24 * ft.scale)}px 'Orbitron', 'Kanit', sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 5;
      ctx.strokeStyle = 'rgba(5, 8, 15, 0.85)';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = 14;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  renderSingleTrail(ctx, trail, color) {
    if (trail.length < 2) return;

    for (let i = 1; i < trail.length; i++) {
      const prev = trail[i - 1];
      const curr = trail[i];
      const ratio = i / trail.length;

      ctx.save();
      ctx.globalAlpha = Math.max(0, curr.alpha * ratio * 0.72);
      ctx.beginPath();
      ctx.moveTo(prev.x, prev.y);
      ctx.lineTo(curr.x, curr.y);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(4, ratio * 22);
      ctx.lineCap = 'round';
      ctx.shadowColor = color;
      ctx.shadowBlur = 16;
      ctx.stroke();
      ctx.restore();
    }
  }
}

window.cyberVFX = new CyberVFXEngine();
