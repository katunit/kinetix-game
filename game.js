/* =========================================================
   KINETIX OVERDRIVE // CORE GAME LOOP, MODES & STATE MANAGER
   ========================================================= */

class KinetixGameController {
  constructor() {
    this.videoEl = document.getElementById('input_video');
    this.canvasEl = document.getElementById('game_canvas');
    this.ctx = this.canvasEl.getContext('2d');

    this.screens = {
      start: document.getElementById('start_screen'),
      loading: document.getElementById('loading_screen'),
      pause: document.getElementById('pause_screen'),
      gameover: document.getElementById('gameover_screen')
    };

    this.hudEl = document.getElementById('game_hud');
    this.loadingTitle = document.getElementById('loading_title');
    this.loadingDesc = document.getElementById('loading_desc');
    this.loadingBar = document.getElementById('loading_progress_bar');

    this.scoreEl = document.getElementById('hud_score');
    this.waveEl = document.getElementById('hud_wave');
    this.kcalEl = document.getElementById('hud_kcal');
    this.comboBox = document.getElementById('combo_container');
    this.comboNumEl = document.getElementById('hud_combo');
    this.comboTimerBar = document.getElementById('combo_timer_bar');
    this.hpTextEl = document.getElementById('hud_hp_text');
    this.hpBarEl = document.getElementById('hud_hp_bar');

    this.calloutBanner = document.getElementById('callout_banner');
    this.calloutTitle = document.getElementById('callout_title');
    this.calloutSub = document.getElementById('callout_sub');

    this.poseDot = document.getElementById('pose_status_dot');
    this.poseText = document.getElementById('pose_status_text');
    this.stanceReadout = document.getElementById('stance_readout');
    this.velocityReadout = document.getElementById('velocity_readout');

    // 'arcade' | 'flight' | 'endless' | 'batter' | 'fruit'
    this.selectedMode = 'arcade';
    this.selectedDiff = 'normal';
    this.state = 'MENU';

    this.score = 0;
    this.wave = 1;
    this.waveProgress = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;
    this.comboMaxTime = 3.2;

    this.hp = 100;
    this.maxHp = 100;
    this.invulnTimer = 0;

    this.hitsCount = 0;
    this.dodgesCount = 0;
    this.caloriesBurned = 0;
    this.elapsedSeconds = 0;
    this.lastFrameTime = 0;
    this.calloutTimer = 0;

    this.targets = [];
    this.hazards = [];
    this.boxes = [];
    this.fruits = [];
    this.fruitHalves = [];
    this.spawnTimer = 0;
    this.hazardTimer = 0;

    this.jet = {
      x: 0.5,
      y: 0.55,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 34
    };

    this.runnerLane = 1;
    this.runnerVisualX = 0.5;
    this.runDistanceScroll = 0;

    this.gridScroll = 0;

    this.fruitTypes = [
      { name: 'WATERMELON', color: '#00ff88', core: '#ff3b5c', pts: 100 },
      { name: 'ORANGE', color: '#ff9500', core: '#ffd60a', pts: 110 },
      { name: 'PINEAPPLE', color: '#ffd60a', core: '#fff3b0', pts: 130 },
      { name: 'DRAGONFRUIT', color: '#ff2a85', core: '#ffffff', pts: 150 }
    ];

    this.bindEvents();
    this.loadHighScores();
    requestAnimationFrame((ts) => this.loop(ts));
  }

  bindEvents() {
    document.querySelectorAll('.mode-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.cyberAudio.init();
        window.cyberAudio.playClick();
        document.querySelectorAll('.mode-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.selectedMode = btn.dataset.mode;
      });
    });

    document.querySelectorAll('.diff-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        window.cyberAudio.init();
        window.cyberAudio.playClick();
        document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('selected'));
        btn.classList.add('selected');
        this.selectedDiff = btn.dataset.diff;
      });
    });

    document.getElementById('btn_start_game').addEventListener('click', () => {
      window.cyberAudio.init();
      window.cyberAudio.playClick();
      this.startMission();
    });

    const updateMuteButtons = () => {
      const muted = window.cyberAudio.isMuted;
      const menuBtn = document.getElementById('btn_toggle_sound_menu');
      const hudBtn = document.getElementById('btn_mute_hud');
      if (menuBtn) menuBtn.textContent = muted ? 'เสียง: ปิด (MUTED)' : 'เสียง: เปิด (SYNTH)';
      if (hudBtn) hudBtn.textContent = muted ? 'MUTE' : 'SFX';
    };

    document.getElementById('btn_toggle_sound_menu').addEventListener('click', () => {
      window.cyberAudio.init();
      window.cyberAudio.toggleMute();
      updateMuteButtons();
      if (!window.cyberAudio.isMuted) window.cyberAudio.playClick();
    });

    document.getElementById('btn_mute_hud').addEventListener('click', () => {
      window.cyberAudio.toggleMute();
      updateMuteButtons();
    });

    document.getElementById('btn_pause_game').addEventListener('click', () => {
      this.pauseGame();
    });

    document.getElementById('btn_resume_game').addEventListener('click', () => {
      window.cyberAudio.playClick();
      this.resumeGame();
    });

    document.getElementById('btn_restart_from_pause').addEventListener('click', () => {
      window.cyberAudio.playClick();
      this.resetMatchState();
      this.setState('PLAYING');
      window.cyberAudio.startMusic(this.getBaseBpm());
      this.showCallout('WAVE 1', this.getModeIntroText(), 2.2);
    });

    document.getElementById('btn_quit_to_menu').addEventListener('click', () => {
      window.cyberAudio.playClick();
      this.returnToMenu();
    });

    document.getElementById('btn_play_again').addEventListener('click', () => {
      window.cyberAudio.playClick();
      this.resetMatchState();
      this.setState('PLAYING');
      window.cyberAudio.startMusic(this.getBaseBpm());
      this.showCallout('WAVE 1', this.getModeIntroText(), 2.2);
    });

    document.getElementById('btn_back_menu').addEventListener('click', () => {
      window.cyberAudio.playClick();
      this.returnToMenu();
    });
  }

  loadHighScores() {
    const bestScore = Number(localStorage.getItem('kinetix_best_score') || 0);
    const bestCombo = Number(localStorage.getItem('kinetix_best_combo') || 0);
    document.getElementById('menu_best_score').textContent = bestScore.toLocaleString();
    document.getElementById('menu_best_combo').textContent = `${bestCombo}x`;
  }

  saveHighScores(finalScore, finalCombo) {
    const prevScore = Number(localStorage.getItem('kinetix_best_score') || 0);
    const prevCombo = Number(localStorage.getItem('kinetix_best_combo') || 0);
    let isNewRecord = false;

    if (finalScore > prevScore) {
      localStorage.setItem('kinetix_best_score', String(finalScore));
      isNewRecord = true;
    }
    if (finalCombo > prevCombo) {
      localStorage.setItem('kinetix_best_combo', String(finalCombo));
    }

    this.loadHighScores();
    return isNewRecord;
  }

  setState(nextState) {
    this.state = nextState;

    Object.values(this.screens).forEach((el) => el.classList.remove('active'));
    if (this.screens[nextState.toLowerCase()]) {
      this.screens[nextState.toLowerCase()].classList.add('active');
    }

    if (nextState === 'PLAYING') {
      this.hudEl.classList.remove('hidden');
    } else if (nextState !== 'PAUSED') {
      this.hudEl.classList.add('hidden');
    }
  }

  getDifficultyMultiplier() {
    if (this.selectedDiff === 'chill') return 0.78;
    if (this.selectedDiff === 'hard') return 1.35;
    return 1.0;
  }

  getBaseBpm() {
    if (this.selectedMode === 'endless' || this.selectedMode === 'batter' || this.selectedMode === 'fruit') {
      return 134;
    }
    if (this.selectedDiff === 'hard') return 132;
    return 124;
  }

  getModeIntroText() {
    if (this.selectedMode === 'flight') {
      return 'กางแขนเอียงซ้าย-ขวา บังคับเครื่องบินหลบสิ่งกีดขวาง!';
    }
    if (this.selectedMode === 'endless') {
      return 'ความเร็วสูงสุด! ชกให้ไวและรักษาคอมโบไว้ให้ได้!';
    }
    if (this.selectedMode === 'batter') {
      return 'เหวี่ยงไม้ตีฟาดกล่องสีฟ้า/ทองให้แตก ระวังกล่องหนามสีแดง!';
    }
    if (this.selectedMode === 'fruit') {
      return 'กางแขนสะบัดมือฟันผลไม้ให้ผ่าซีก ระวังระเบิดสีแดง!';
    }
    return 'ชกเป้าพลังงาน + ก้มหัวหรือโยกตัวหลบคานสีแดง!';
  }

  async startMission() {
    this.setState('LOADING');

    if (!window.cyberPose.isReady) {
      try {
        await window.cyberPose.init(
          this.videoEl,
          () => {},
          (pct, statusLabel) => {
            this.loadingBar.style.width = `${pct}%`;
            this.loadingTitle.textContent = statusLabel;
            if (pct >= 60) {
              this.loadingDesc.textContent = 'แตะ "อนุญาต (Allow)" หาก iPad ขอสิทธิ์ใช้งานกล้องหน้า';
            }
          }
        );
      } catch (err) {
        this.loadingTitle.textContent = 'CAMERA ACCESS FAILED';
        this.loadingDesc.textContent =
          'กรุณาตรวจสอบว่าเปิดผ่าน HTTPS / Localhost และอนุญาตสิทธิ์กล้องใน Safari หรือ Koder แล้ว';
        return;
      }
    }

    this.resetMatchState();
    this.setState('PLAYING');
    window.cyberAudio.startMusic(this.getBaseBpm());
    this.showCallout('WAVE 1', this.getModeIntroText(), 2.5);
  }

  resetMatchState() {
    this.score = 0;
    this.wave = 1;
    this.waveProgress = 0;
    this.combo = 0;
    this.maxCombo = 0;
    this.comboTimer = 0;

    this.hp = this.maxHp;
    this.invulnTimer = 0;

    this.hitsCount = 0;
    this.dodgesCount = 0;
    this.caloriesBurned = 0;
    this.elapsedSeconds = 0;
    this.lastFrameTime = performance.now();

    this.targets = [];
    this.hazards = [];
    this.boxes = [];
    this.fruits = [];
    this.fruitHalves = [];
    this.spawnTimer = 0.35;
    this.hazardTimer = 1.6;

    this.runnerLane = 1;
    this.runnerVisualX = 0.5;
    this.runDistanceScroll = 0;

    this.jet = {
      x: 0.5,
      y: 0.56,
      vx: 0,
      vy: 0,
      angle: 0,
      radius: 34
    };

    window.cyberPose.resetTelemetry();
    window.cyberVFX.reset();
    this.syncHUD();
  }

  pauseGame() {
    if (this.state !== 'PLAYING') return;
    window.cyberAudio.playClick();
    window.cyberAudio.stopMusic();
    this.setState('PAUSED');
  }

  resumeGame() {
    if (this.state !== 'PAUSED') return;
    this.lastFrameTime = performance.now();
    this.setState('PLAYING');
    window.cyberAudio.startMusic(this.getBaseBpm() + (this.wave - 1) * 3);
  }

  returnToMenu() {
    window.cyberAudio.stopMusic();
    this.setState('MENU');
  }

  triggerGameOver() {
    window.cyberAudio.stopMusic();
    window.cyberAudio.playGameOver();

    const isNewRecord = this.saveHighScores(this.score, this.maxCombo);

    document.getElementById('sum_score').textContent = this.score.toLocaleString();
    document.getElementById('sum_combo').textContent = `${this.maxCombo}x`;
    document.getElementById('sum_hits').textContent = String(this.hitsCount);
    document.getElementById('sum_dodges').textContent = String(this.dodgesCount);
    document.getElementById('sum_kcal').textContent = `${this.caloriesBurned.toFixed(1)} kcal`;

    const mins = Math.floor(this.elapsedSeconds / 60);
    const secs = Math.floor(this.elapsedSeconds % 60);
    document.getElementById('sum_time').textContent =
      `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

    const recordEl = document.getElementById('new_record_badge');
    if (isNewRecord) {
      recordEl.classList.remove('hidden');
    } else {
      recordEl.classList.add('hidden');
    }

    this.setState('GAMEOVER');
  }

  showCallout(title, sub, duration = 1.8) {
    this.calloutTitle.textContent = title;
    this.calloutSub.textContent = sub;
    this.calloutTimer = duration;
    this.calloutBanner.classList.remove('hidden');
  }

  loop(now) {
    const rawDt = (now - (this.lastFrameTime || now)) / 1000;
    this.lastFrameTime = now;
    const dt = Math.min(rawDt, 0.05);

    this.resizeCanvas();

    if (this.state === 'PLAYING') {
      this.updateGame(dt);
    }

    this.renderScene(dt);

    requestAnimationFrame((ts) => this.loop(ts));
  }

  resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.floor(window.innerWidth * dpr);
    const targetH = Math.floor(window.innerHeight * dpr);

    if (this.canvasEl.width !== targetW || this.canvasEl.height !== targetH) {
      this.canvasEl.width = targetW;
      this.canvasEl.height = targetH;
    }
  }

  updateGame(dt) {
    const diffMult = this.getDifficultyMultiplier();
    const speedMult =
      (1 + (this.wave - 1) * 0.14) *
      (this.selectedMode === 'endless' ? 1.28 : 1.0) *
      diffMult;

    this.elapsedSeconds += dt;

    const poseActivityBoost = window.cyberPose.telemetry.detected ? 1.25 : 0.7;
    this.caloriesBurned += (8.5 / 60) * dt * poseActivityBoost;

    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }

    if (this.calloutTimer > 0) {
      this.calloutTimer -= dt;
      if (this.calloutTimer <= 0) {
        this.calloutBanner.classList.add('hidden');
      }
    }

    if (this.combo > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.comboTimer = 0;
      }
    }

    const waveThreshold = 120 * this.wave;
    if (this.waveProgress >= waveThreshold) {
      this.wave += 1;
      this.waveProgress = 0;
      window.cyberAudio.playWaveUp();
      window.cyberVFX.triggerFlash('wave');
      window.cyberAudio.setTempo(this.getBaseBpm() + (this.wave - 1) * 3);
      this.showCallout(
        `WAVE ${this.wave}`,
        'ความเร็วพุ่งขึ้น! ระวังสิ่งกีดขวางให้ดี',
        2.0
      );
    }

    if (this.selectedMode === 'flight') {
      this.updateFlightMode(dt, speedMult);
    } else if (this.selectedMode === 'batter') {
      this.updateBatterRunMode(dt, speedMult);
    } else if (this.selectedMode === 'fruit') {
      this.updateFruitSliceMode(dt, speedMult);
    } else {
      this.updatePunchAndDodgeMode(dt, speedMult);
    }

    window.cyberVFX.update(dt * 60);
    this.syncHUD();

    if (this.hp <= 0) {
      this.hp = 0;
      this.triggerGameOver();
    }
  }

  /* =========================================================
     MODE 5: FRUIT SLICE (LAUNCH FRUITS + SLICE HALVES + BOMBS)
     ========================================================= */

  updateFruitSliceMode(dt, speedMult) {
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    const tel = window.cyberPose.telemetry;

    this.spawnTimer -= dt * speedMult;
    if (this.spawnTimer <= 0) {
      const burstCount = Math.min(3, 1 + Math.floor(Math.random() * (1 + this.wave * 0.4)));
      for (let b = 0; b < burstCount; b++) {
        this.spawnFruitItem(w, h, speedMult);
      }
      this.spawnTimer = Math.max(0.55, 1.25 / Math.sqrt(speedMult));
    }

    // Collect active hand/wrist slice points
    const slashers = [];
    [tel.leftWrist, tel.rightWrist].forEach((wrist, idx) => {
      if (!wrist) return;
      slashers.push({
        side: idx === 0 ? 'left' : 'right',
        x: wrist.x * w,
        y: wrist.y * h,
        vx: wrist.vx * w,
        vy: wrist.vy * h,
        speed: wrist.speed,
        radius: wrist.isPunching ? 54 : 38
      });
    });

    const gravity = h * 0.92;

    for (let i = this.fruits.length - 1; i >= 0; i--) {
      const f = this.fruits[i];
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.vy += gravity * dt;
      f.rotation += f.rotSpeed * dt;

      let slicedBy = null;
      for (const sl of slashers) {
        const dist = Math.hypot(sl.x - f.x, sl.y - f.y);
        if (dist <= f.radius + sl.radius) {
          slicedBy = sl;
          break;
        }
      }

      if (slicedBy) {
        this.fruits.splice(i, 1);

        if (f.isBomb) {
          this.applyDamage(22, f.x, f.y, 'BOMB HIT!');
        } else {
          this.hitsCount += 1;
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = this.comboMaxTime;

          const mult = 1 + Math.min(this.combo, 25) * 0.15;
          const gained = Math.round(f.pts * mult);
          this.score += gained;
          this.waveProgress += 24;

          window.cyberAudio.playHit(this.combo, slicedBy.speed * 26);
          window.cyberVFX.spawnExplosion(f.x, f.y, f.color, 26, 1.15);
          window.cyberVFX.addScreenShake(8);
          window.cyberVFX.spawnFloatingText(f.x, f.y - 18, `SLICE +${gained}`, f.color, 1.1);
          window.cyberVFX.triggerFlash('hit');

          // Spawn two flying fruit halves
          const slashAngle = Math.atan2(slicedBy.vy || -1, slicedBy.vx || 1);
          [-1, 1].forEach((dir) => {
            this.fruitHalves.push({
              x: f.x,
              y: f.y,
              vx: f.vx * 0.5 + Math.cos(slashAngle + dir * 1.3) * 210,
              vy: f.vy * 0.4 - 120 + Math.sin(slashAngle + dir * 1.3) * 140,
              radius: f.radius * 0.85,
              color: f.color,
              core: f.core,
              angle: f.rotation + dir * 0.5,
              rotSpeed: dir * 6.5,
              alpha: 1.0,
              side: dir
            });
          });
        }
        continue;
      }

      // Remove fruit if it falls below screen after rising
      if (f.vy > 0 && f.y > h + f.radius + 40) {
        this.fruits.splice(i, 1);
      }
    }

    // Update sliced fruit halves
    for (let i = this.fruitHalves.length - 1; i >= 0; i--) {
      const half = this.fruitHalves[i];
      half.x += half.vx * dt;
      half.y += half.vy * dt;
      half.vy += gravity * 0.85 * dt;
      half.angle += half.rotSpeed * dt;
      half.alpha -= 0.75 * dt;

      if (half.alpha <= 0 || half.y > h + 80) {
        this.fruitHalves.splice(i, 1);
      }
    }
  }

  spawnFruitItem(w, h, speedMult) {
    const isBomb = Math.random() < 0.2;
    const type = this.fruitTypes[Math.floor(Math.random() * this.fruitTypes.length)];
    const startX = w * (0.18 + Math.random() * 0.64);
    const centerBias = (w * 0.5 - startX) * 0.55;

    this.fruits.push({
      x: startX,
      y: h + 30,
      vx: centerBias + (Math.random() - 0.5) * 140,
      vy: -(h * (0.76 + Math.random() * 0.24)) * Math.min(1.25, 0.92 + speedMult * 0.12),
      radius: isBomb ? 34 : 38,
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 5,
      isBomb,
      color: isBomb ? '#ff3b30' : type.color,
      core: isBomb ? '#ffb800' : type.core,
      pts: type.pts,
      name: isBomb ? 'BOMB' : type.name
    });
  }

  /* =========================================================
     MODE 4: BATTER RUN (RUN + SWING BAT AT BOXES)
     ========================================================= */

  updateBatterRunMode(dt, speedMult) {
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    const tel = window.cyberPose.telemetry;

    this.runDistanceScroll = (this.runDistanceScroll + 420 * dt * speedMult) % 120;
    this.score += Math.round(20 * dt * speedMult);
    this.waveProgress += 15 * dt * speedMult;

    if (tel.detected) {
      if (tel.leanRatio > 0.36) {
        this.runnerLane = 0;
      } else if (tel.leanRatio < -0.36) {
        this.runnerLane = 2;
      } else {
        this.runnerLane = 1;
      }
    }

    const laneNormX = [0.28, 0.5, 0.72][this.runnerLane];
    this.runnerVisualX += (laneNormX - this.runnerVisualX) * Math.min(1, dt * 14);

    this.spawnTimer -= dt * speedMult;
    if (this.spawnTimer <= 0) {
      const lane = Math.floor(Math.random() * 3);
      const isSpikeMine = Math.random() < 0.26;
      const isGoldBox = !isSpikeMine && Math.random() < 0.25;

      this.boxes.push({
        lane,
        depth: 0.0,
        speed: 0.78 * speedMult,
        kind: isSpikeMine ? 'MINE' : isGoldBox ? 'GOLD' : 'CRATE',
        smashed: false,
        resolved: false
      });

      const baseInterval = 0.85;
      this.spawnTimer = Math.max(0.36, baseInterval / Math.sqrt(speedMult));
    }

    const bats = window.cyberPose.getBatSegments(w, h);

    for (let i = this.boxes.length - 1; i >= 0; i--) {
      const box = this.boxes[i];
      box.depth += box.speed * dt;

      const proj = this.projectBoxToScreen(box, w, h);

      if (!box.smashed && box.kind !== 'MINE' && box.depth >= 0.25 && box.depth <= 1.05) {
        let struck = false;
        for (const bat of bats) {
          const distToBat = this.pointToSegmentDistance(
            proj.x,
            proj.y,
            bat.x1,
            bat.y1,
            bat.x2,
            bat.y2
          );
          if (distToBat <= proj.size * 0.65 + bat.radius + (bat.isSwinging ? 22 : 8)) {
            struck = true;
            break;
          }
        }

        if (struck) {
          box.smashed = true;
          this.hitsCount += 1;
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = this.comboMaxTime;

          const basePts = box.kind === 'GOLD' ? 250 : 120;
          const mult = 1 + Math.min(this.combo, 25) * 0.15;
          const gained = Math.round(basePts * mult);
          this.score += gained;
          this.waveProgress += box.kind === 'GOLD' ? 40 : 22;

          if (box.kind === 'GOLD') {
            this.hp = Math.min(this.maxHp, this.hp + 5);
            window.cyberAudio.playCriticalHit(this.combo);
            window.cyberVFX.spawnExplosion(proj.x, proj.y, '#ffb800', 34, 1.3);
            window.cyberVFX.addScreenShake(12);
            window.cyberVFX.spawnFloatingText(proj.x, proj.y - 20, `SMASH +${gained}`, '#ffb800', 1.2);
          } else {
            window.cyberAudio.playHit(this.combo, 1.2);
            window.cyberVFX.spawnExplosion(proj.x, proj.y, '#00f0ff', 24, 1.05);
            window.cyberVFX.addScreenShake(8);
            window.cyberVFX.spawnFloatingText(proj.x, proj.y - 18, `+${gained}`, '#00f0ff', 1.05);
          }

          window.cyberVFX.triggerFlash('hit');
          this.boxes.splice(i, 1);
          continue;
        }
      }

      if (!box.resolved && box.depth >= 0.88 && box.depth <= 1.02) {
        box.resolved = true;
        const sameLane = this.runnerLane === box.lane;

        if (box.kind === 'MINE') {
          if (sameLane) {
            this.applyDamage(18, proj.x, proj.y, 'MINE HIT!');
          } else {
            this.dodgesCount += 1;
            this.combo += 1;
            this.maxCombo = Math.max(this.maxCombo, this.combo);
            this.comboTimer = this.comboMaxTime;
            window.cyberAudio.playDodge();
            window.cyberVFX.spawnFloatingText(proj.x, proj.y - 20, 'EVADE!', '#00ff88', 1.0);
          }
        } else if (sameLane) {
          this.applyDamage(12, proj.x, proj.y, 'BLOCKED!');
        }
      }

      if (box.depth > 1.15) {
        this.boxes.splice(i, 1);
      }
    }
  }

  projectBoxToScreen(box, w, h) {
    const horizonY = h * 0.25;
    const impactY = h * 0.88;
    const t = Math.max(0, box.depth);
    const y = horizonY + (impactY - horizonY) * Math.pow(t, 1.35);

    const topSpread = w * 0.14;
    const botSpread = w * 0.56;
    const spread = topSpread + (botSpread - topSpread) * t;
    const laneOffset = (box.lane - 1) * spread;
    const x = w * 0.5 + laneOffset;
    const size = 22 + t * 76;

    return { x, y, size };
  }

  pointToSegmentDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    let u = ((px - x1) * dx + (py - y1) * dy) / lenSq;
    u = Math.max(0, Math.min(1, u));
    const cx = x1 + u * dx;
    const cy = y1 + u * dy;
    return Math.hypot(px - cx, py - cy);
  }

  /* =========================================================
     MODE 1 & 3: PUNCH TARGETS + DUCK / LEAN DODGE
     ========================================================= */

  updatePunchAndDodgeMode(dt, speedMult) {
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    const tel = window.cyberPose.telemetry;

    this.spawnTimer -= dt * speedMult;
    if (this.spawnTimer <= 0) {
      this.spawnTarget();
      const baseInterval = this.selectedMode === 'endless' ? 0.78 : 1.15;
      this.spawnTimer = Math.max(0.42, baseInterval / Math.sqrt(speedMult));
    }

    this.hazardTimer -= dt * speedMult;
    if (this.hazardTimer <= 0) {
      this.spawnDodgeHazard();
      const baseHazardInterval = this.selectedMode === 'endless' ? 2.6 : 3.6;
      this.hazardTimer = Math.max(1.55, baseHazardInterval / Math.sqrt(speedMult));
    }

    const activeWrists = [];
    [tel.leftWrist, tel.rightWrist].forEach((wrist, idx) => {
      if (!wrist) return;
      activeWrists.push({
        side: idx === 0 ? 'left' : 'right',
        x: wrist.x * w,
        y: wrist.y * h,
        radius: wrist.isPunching ? 58 : 42,
        speed: wrist.speed,
        isPunching: wrist.isPunching
      });
    });

    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i];
      t.radius += t.expandSpeed * dt * speedMult;
      t.life -= dt * 0.42 * speedMult;

      const px = t.x * w;
      const py = t.y * h;

      let hitByWrist = null;
      for (const wr of activeWrists) {
        const dist = Math.hypot(wr.x - px, wr.y - py);
        if (dist <= t.radius + wr.radius) {
          hitByWrist = wr;
          break;
        }
      }

      if (hitByWrist) {
        this.handleTargetHit(t, hitByWrist, px, py);
        this.targets.splice(i, 1);
        continue;
      }

      if (t.life <= 0 || t.radius >= t.maxRadius) {
        this.targets.splice(i, 1);
        if (this.selectedMode !== 'endless') {
          this.combo = 0;
        }
      }
    }

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const hz = this.hazards[i];
      hz.progress += hz.speed * dt * speedMult;

      if (!hz.warned && hz.progress >= 0.45) {
        hz.warned = true;
        window.cyberAudio.playWarning();
      }

      if (hz.progress >= 0.84 && hz.progress <= 0.96 && !hz.resolved) {
        hz.resolved = true;
        const dodged = this.evaluateHazardDodge(hz, tel);

        if (dodged) {
          this.dodgesCount += 1;
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = this.comboMaxTime;

          const dodgePts = 60 * Math.max(1, Math.min(this.combo, 10));
          this.score += dodgePts;
          this.waveProgress += 35;

          window.cyberAudio.playDodge();
          window.cyberVFX.spawnFloatingText(w * 0.5, h * 0.32, `DODGE +${dodgePts}`, '#00ff88', 1.15);
        } else {
          this.applyDamage(16, w * 0.5, h * 0.5, 'HIT BY LASER!');
        }
      }

      if (hz.progress >= 1.15) {
        this.hazards.splice(i, 1);
      }
    }
  }

  spawnTarget() {
    const isPowerCore = Math.random() < 0.24;
    this.targets.push({
      x: 0.22 + Math.random() * 0.56,
      y: 0.24 + Math.random() * 0.46,
      radius: 24,
      maxRadius: 92,
      expandSpeed: isPowerCore ? 48 : 38,
      life: 1.0,
      isPowerCore,
      color: isPowerCore ? '#ffb800' : '#ff2a85'
    });
  }

  spawnDodgeHazard() {
    const types = ['LOW_BEAM', 'LEAN_LEFT', 'LEAN_RIGHT'];
    const type = types[Math.floor(Math.random() * types.length)];

    this.hazards.push({
      type,
      progress: 0.0,
      speed: 0.58,
      warned: false,
      resolved: false
    });
  }

  evaluateHazardDodge(hazard, tel) {
    if (!tel.detected) return false;

    if (hazard.type === 'LOW_BEAM') {
      return tel.stance === 'DUCK' || tel.duckRatio > 0.55;
    }
    if (hazard.type === 'LEAN_LEFT') {
      return tel.stance === 'LEAN_LEFT' || tel.leanRatio > 0.32;
    }
    if (hazard.type === 'LEAN_RIGHT') {
      return tel.stance === 'LEAN_RIGHT' || tel.leanRatio < -0.32;
    }
    return false;
  }

  handleTargetHit(target, wrist, px, py) {
    this.hitsCount += 1;
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.comboTimer = this.comboMaxTime;

    const isCrit = target.isPowerCore || wrist.speed > 0.055;
    const multiplier = 1 + Math.min(this.combo, 25) * 0.15;
    const basePts = target.isPowerCore ? 200 : 100;
    const gained = Math.round(basePts * multiplier * (isCrit ? 1.5 : 1.0));

    this.score += gained;
    this.waveProgress += target.isPowerCore ? 45 : 25;

    if (target.isPowerCore) {
      this.hp = Math.min(this.maxHp, this.hp + 5);
    }

    if (isCrit) {
      window.cyberAudio.playCriticalHit(this.combo);
      window.cyberVFX.spawnExplosion(px, py, '#ffb800', 36, 1.35);
      window.cyberVFX.addScreenShake(13);
      window.cyberVFX.spawnFloatingText(px, py - 24, `CRIT +${gained}`, '#ffb800', 1.25);
    } else {
      window.cyberAudio.playHit(this.combo, wrist.speed * 25);
      window.cyberVFX.spawnExplosion(px, py, target.color, 22, 1.0);
      window.cyberVFX.addScreenShake(7);
      window.cyberVFX.spawnFloatingText(px, py - 20, `+${gained}`, '#00f0ff', 1.0);
    }

    window.cyberVFX.triggerFlash('hit');
  }

  /* =========================================================
     MODE 2: WINGSPAN JET
     ========================================================= */

  updateFlightMode(dt, speedMult) {
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;
    const tel = window.cyberPose.telemetry;

    const rollInput = tel.detected ? tel.flightRoll : 0;
    const pitchInput = tel.detected ? tel.flightPitch : 0;

    this.jet.vx = rollInput * 0.78;
    this.jet.vy = -pitchInput * 0.55;

    this.jet.x = Math.max(0.12, Math.min(0.88, this.jet.x + this.jet.vx * dt));
    this.jet.y = Math.max(0.22, Math.min(0.82, this.jet.y + this.jet.vy * dt));
    this.jet.angle = rollInput * 0.52;

    const jetPx = this.jet.x * w;
    const jetPy = this.jet.y * h;

    this.hazardTimer -= dt * speedMult;
    if (this.hazardTimer <= 0) {
      const gapCenterX = 0.22 + Math.random() * 0.56;
      const gapWidth = Math.max(0.24, 0.36 - (this.wave - 1) * 0.015);
      const isBonusOrb = Math.random() < 0.38;

      this.hazards.push({
        type: 'FLIGHT_GATE',
        y: -0.08,
        speed: 0.46 * speedMult,
        gapCenterX,
        gapWidth,
        passed: false,
        hasOrb: isBonusOrb,
        orbCollected: false
      });

      this.hazardTimer = Math.max(0.95, 1.55 / Math.sqrt(speedMult));
    }

    this.score += Math.round(25 * dt * speedMult);
    this.waveProgress += 18 * dt * speedMult;

    for (let i = this.hazards.length - 1; i >= 0; i--) {
      const gate = this.hazards[i];
      gate.y += gate.speed * dt;

      if (gate.hasOrb && !gate.orbCollected) {
        const orbX = gate.gapCenterX * w;
        const orbY = gate.y * h;
        if (Math.hypot(jetPx - orbX, jetPy - orbY) <= this.jet.radius + 26) {
          gate.orbCollected = true;
          this.hitsCount += 1;
          this.combo += 1;
          this.maxCombo = Math.max(this.maxCombo, this.combo);
          this.comboTimer = this.comboMaxTime;
          const orbPts = 150 * Math.max(1, Math.min(this.combo, 12));
          this.score += orbPts;
          window.cyberAudio.playHit(this.combo, 1.2);
          window.cyberVFX.spawnExplosion(orbX, orbY, '#00ff88', 20, 1.0);
          window.cyberVFX.spawnFloatingText(orbX, orbY - 18, `+${orbPts}`, '#00ff88', 1.1);
        }
      }

      const gateYpx = gate.y * h;
      if (Math.abs(gateYpx - jetPy) < this.jet.radius + 16 && !gate.passed) {
        const halfGap = (gate.gapWidth * 0.5) * w;
        const gapLeft = gate.gapCenterX * w - halfGap;
        const gapRight = gate.gapCenterX * w + halfGap;

        const hitLeftWall = jetPx - this.jet.radius * 0.75 < gapLeft;
        const hitRightWall = jetPx + this.jet.radius * 0.75 > gapRight;

        if (hitLeftWall || hitRightWall) {
          gate.passed = true;
          this.applyDamage(18, jetPx, jetPy, 'WING IMPACT!');
        }
      }

      if (!gate.passed && gateYpx > jetPy + this.jet.radius + 12) {
        gate.passed = true;
        this.dodgesCount += 1;
        this.combo += 1;
        this.maxCombo = Math.max(this.maxCombo, this.combo);
        this.comboTimer = this.comboMaxTime;
        window.cyberAudio.playDodge();
      }

      if (gate.y > 1.15) {
        this.hazards.splice(i, 1);
      }
    }
  }

  applyDamage(amount, px, py, labelText) {
    if (this.invulnTimer > 0) return;

    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 0.85;
    this.combo = 0;

    window.cyberAudio.playDamage();
    window.cyberVFX.triggerFlash('damage');
    window.cyberVFX.addScreenShake(18);
    window.cyberVFX.spawnExplosion(px, py, '#ff2a85', 30, 1.25);
    window.cyberVFX.spawnFloatingText(px, py - 24, labelText || `-${amount} HP`, '#ff3b30', 1.2);
  }

  /* =========================================================
     RENDERING PIPELINE
     ========================================================= */

  renderScene(dt) {
    const ctx = this.ctx;
    const w = this.canvasEl.width;
    const h = this.canvasEl.height;

    ctx.save();
    ctx.clearRect(0, 0, w, h);

    const hasVideo = this.videoEl && this.videoEl.readyState >= 2;
    if (hasVideo) {
      ctx.save();
      ctx.translate(w, 0);
      ctx.scale(-1, 1);
      this.drawCoverVideo(ctx, this.videoEl, w, h);

      ctx.fillStyle = 'rgba(6, 10, 20, 0.44)';
      ctx.fillRect(0, 0, w, h);

      if (this.state === 'PLAYING' || this.state === 'PAUSED') {
        window.cyberPose.renderOverlay(ctx, w, h, this.selectedMode);
      }
      ctx.restore();
    } else {
      this.drawCyberGrid(ctx, w, h, dt);
    }

    if (this.state === 'PLAYING' || this.state === 'PAUSED') {
      if (this.selectedMode === 'flight') {
        this.renderFlightEntities(ctx, w, h);
      } else if (this.selectedMode === 'batter') {
        this.renderBatterRunEntities(ctx, w, h);
      } else if (this.selectedMode === 'fruit') {
        this.renderFruitSliceEntities(ctx, w, h);
      } else {
        this.renderPunchAndDodgeEntities(ctx, w, h);
      }

      if (this.invulnTimer > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 59, 48, 0.75)';
        ctx.lineWidth = 12;
        ctx.strokeRect(6, 6, w - 12, h - 12);
        ctx.restore();
      }
    }

    window.cyberVFX.render(ctx);

    ctx.restore();
  }

  renderFruitSliceEntities(ctx, w, h) {
    // 1. Whole fruits & bombs
    for (const f of this.fruits) {
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rotation);

      ctx.beginPath();
      ctx.arc(0, 0, f.radius, 0, Math.PI * 2);
      ctx.fillStyle = f.color;
      ctx.shadowColor = f.color;
      ctx.shadowBlur = 16;
      ctx.fill();

      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();

      // Inner core / fuse
      ctx.beginPath();
      ctx.arc(0, 0, f.radius * 0.42, 0, Math.PI * 2);
      ctx.fillStyle = f.core;
      ctx.fill();

      if (f.isBomb) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-10, -10);
        ctx.lineTo(10, 10);
        ctx.moveTo(10, -10);
        ctx.lineTo(-10, 10);
        ctx.stroke();
      }

      ctx.restore();
    }

    // 2. Sliced fruit halves
    for (const half of this.fruitHalves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, half.alpha);
      ctx.translate(half.x, half.y);
      ctx.rotate(half.angle);

      const startAngle = half.side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const endAngle = half.side < 0 ? Math.PI * 1.5 : Math.PI * 0.5;

      ctx.beginPath();
      ctx.arc(0, 0, half.radius, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = half.color;
      ctx.fill();

      ctx.beginPath();
      ctx.arc(0, 0, half.radius * 0.65, startAngle, endAngle);
      ctx.closePath();
      ctx.fillStyle = half.core;
      ctx.fill();

      ctx.restore();
    }
  }

  renderBatterRunEntities(ctx, w, h) {
    const horizonY = h * 0.25;
    const bottomY = h;

    ctx.save();
    const trackGrad = ctx.createLinearGradient(0, horizonY, 0, bottomY);
    trackGrad.addColorStop(0, 'rgba(0, 240, 255, 0.04)');
    trackGrad.addColorStop(1, 'rgba(0, 240, 255, 0.22)');
    ctx.fillStyle = trackGrad;

    ctx.beginPath();
    ctx.moveTo(w * 0.5 - w * 0.21, horizonY);
    ctx.lineTo(w * 0.5 + w * 0.21, horizonY);
    ctx.lineTo(w * 0.5 + w * 0.84, bottomY);
    ctx.lineTo(w * 0.5 - w * 0.84, bottomY);
    ctx.closePath();
    ctx.fill();

    const laneDividers = [-0.5, 0.5];
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.45)';
    ctx.lineWidth = 3;
    for (const d of laneDividers) {
      ctx.beginPath();
      ctx.moveTo(w * 0.5 + d * w * 0.28, horizonY);
      ctx.lineTo(w * 0.5 + d * w * 1.12, bottomY);
      ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(255, 42, 133, 0.25)';
    ctx.lineWidth = 2;
    for (let step = 0; step < 7; step++) {
      const frac = ((step * 120 + this.runDistanceScroll) % 840) / 840;
      const yLine = horizonY + (bottomY - horizonY) * Math.pow(frac, 1.5);
      const halfSpan = w * (0.21 + frac * 0.63);
      ctx.beginPath();
      ctx.moveTo(w * 0.5 - halfSpan, yLine);
      ctx.lineTo(w * 0.5 + halfSpan, yLine);
      ctx.stroke();
    }

    const sortedBoxes = [...this.boxes].sort((a, b) => a.depth - b.depth);
    for (const box of sortedBoxes) {
      const proj = this.projectBoxToScreen(box, w, h);
      const half = proj.size * 0.5;

      let fill = 'rgba(0, 240, 255, 0.35)';
      let stroke = '#00f0ff';
      if (box.kind === 'GOLD') {
        fill = 'rgba(255, 184, 0, 0.42)';
        stroke = '#ffb800';
      } else if (box.kind === 'MINE') {
        fill = 'rgba(255, 59, 48, 0.52)';
        stroke = '#ff3b30';
      }

      ctx.save();
      ctx.fillStyle = fill;
      ctx.strokeStyle = stroke;
      ctx.lineWidth = Math.max(2, proj.size * 0.06);
      ctx.shadowColor = stroke;
      ctx.shadowBlur = 14;

      ctx.fillRect(proj.x - half, proj.y - half, proj.size, proj.size);
      ctx.strokeRect(proj.x - half, proj.y - half, proj.size, proj.size);

      ctx.beginPath();
      ctx.moveTo(proj.x - half * 0.55, proj.y - half * 0.55);
      ctx.lineTo(proj.x + half * 0.55, proj.y + half * 0.55);
      ctx.moveTo(proj.x + half * 0.55, proj.y - half * 0.55);
      ctx.lineTo(proj.x - half * 0.55, proj.y + half * 0.55);
      ctx.stroke();
      ctx.restore();
    }

    const rx = this.runnerVisualX * w;
    const ry = h * 0.88;
    ctx.beginPath();
    ctx.arc(rx, ry, 24, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 255, 136, 0.32)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#00ff88';
    ctx.stroke();

    ctx.restore();
  }

  drawCoverVideo(ctx, video, canvasW, canvasH) {
    const vidW = video.videoWidth || 640;
    const vidH = video.videoHeight || 480;
    const vidRatio = vidW / vidH;
    const canvasRatio = canvasW / canvasH;

    let drawW = canvasW;
    let drawH = canvasH;
    let offsetX = 0;
    let offsetY = 0;

    if (vidRatio > canvasRatio) {
      drawW = canvasH * vidRatio;
      offsetX = (canvasW - drawW) * 0.5;
    } else {
      drawH = canvasW / vidRatio;
      offsetY = (canvasH - drawH) * 0.5;
    }

    ctx.drawImage(video, offsetX, offsetY, drawW, drawH);
  }

  drawCyberGrid(ctx, w, h, dt) {
    this.gridScroll = (this.gridScroll + 45 * dt) % 48;
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, '#070b14');
    grad.addColorStop(1, '#11192e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(0, 240, 255, 0.12)';
    ctx.lineWidth = 1;

    for (let x = 0; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    for (let y = this.gridScroll; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }
  }

  renderPunchAndDodgeEntities(ctx, w, h) {
    for (const t of this.targets) {
      const px = t.x * w;
      const py = t.y * h;

      ctx.save();
      ctx.globalAlpha = Math.max(0.2, Math.min(1, t.life * 1.4));

      ctx.beginPath();
      ctx.arc(px, py, t.radius + 10, 0, Math.PI * 2);
      ctx.strokeStyle = t.color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([10, 8]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(px, py, t.radius, 0, Math.PI * 2);
      ctx.fillStyle = `${t.color}38`;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = t.color;
      ctx.shadowColor = t.color;
      ctx.shadowBlur = 18;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, 10, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();

      ctx.restore();
    }

    for (const hz of this.hazards) {
      const scale = 0.25 + hz.progress * 0.75;
      const alpha = Math.min(1, hz.progress * 1.6);

      ctx.save();
      ctx.globalAlpha = alpha;

      if (hz.type === 'LOW_BEAM') {
        const beamH = 74 * scale;
        const beamY = h * 0.34 - beamH * 0.5;
        ctx.fillStyle = 'rgba(255, 59, 48, 0.45)';
        ctx.fillRect(0, beamY, w, beamH);
        ctx.strokeStyle = '#ff3b30';
        ctx.lineWidth = 4;
        ctx.strokeRect(0, beamY, w, beamH);

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 ${Math.max(14, Math.round(22 * scale))}px 'Kanit', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('ก้มหัวหลบ! (DUCK)', w * 0.5, beamY + beamH * 0.5 + 7);
      } else if (hz.type === 'LEAN_LEFT') {
        const wallW = w * 0.52 * scale;
        ctx.fillStyle = 'rgba(255, 184, 0, 0.36)';
        ctx.fillRect(0, 0, wallW, h);
        ctx.strokeStyle = '#ffb800';
        ctx.lineWidth = 4;
        ctx.strokeRect(0, 0, wallW, h);

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 20px 'Kanit', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('โยกตัวไปซ้าย!', wallW * 0.5, h * 0.5);
      } else if (hz.type === 'LEAN_RIGHT') {
        const wallW = w * 0.52 * scale;
        ctx.fillStyle = 'rgba(255, 184, 0, 0.36)';
        ctx.fillRect(w - wallW, 0, wallW, h);
        ctx.strokeStyle = '#ffb800';
        ctx.lineWidth = 4;
        ctx.strokeRect(w - wallW, 0, wallW, h);

        ctx.fillStyle = '#ffffff';
        ctx.font = `900 20px 'Kanit', sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText('โยกตัวไปขวา!', w - wallW * 0.5, h * 0.5);
      }

      ctx.restore();
    }
  }

  renderFlightEntities(ctx, w, h) {
    for (const gate of this.hazards) {
      const yPx = gate.y * h;
      const barH = 26;
      const halfGap = (gate.gapWidth * 0.5) * w;
      const gapLeft = gate.gapCenterX * w - halfGap;
      const gapRight = gate.gapCenterX * w + halfGap;

      ctx.save();
      ctx.fillStyle = 'rgba(255, 42, 133, 0.55)';
      ctx.strokeStyle = '#ff2a85';
      ctx.lineWidth = 3;

      if (gapLeft > 0) {
        ctx.fillRect(0, yPx - barH * 0.5, gapLeft, barH);
        ctx.strokeRect(0, yPx - barH * 0.5, gapLeft, barH);
      }

      if (gapRight < w) {
        ctx.fillRect(gapRight, yPx - barH * 0.5, w - gapRight, barH);
        ctx.strokeRect(gapRight, yPx - barH * 0.5, w - gapRight, barH);
      }

      if (gate.hasOrb && !gate.orbCollected) {
        const orbX = gate.gapCenterX * w;
        ctx.beginPath();
        ctx.arc(orbX, yPx, 18, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(0, 255, 136, 0.5)';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#00ff88';
        ctx.stroke();
      }
      ctx.restore();
    }

    const jx = this.jet.x * w;
    const jy = this.jet.y * h;

    ctx.save();
    ctx.translate(jx, jy);
    ctx.rotate(this.jet.angle);

    ctx.beginPath();
    ctx.moveTo(0, -36);
    ctx.lineTo(34, 24);
    ctx.lineTo(0, 12);
    ctx.lineTo(-34, 24);
    ctx.closePath();

    ctx.fillStyle = 'rgba(0, 240, 255, 0.45)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 18;
    ctx.stroke();

    ctx.restore();
  }

  syncHUD() {
    this.scoreEl.textContent = this.score.toLocaleString();
    this.waveEl.textContent = String(this.wave);
    this.kcalEl.textContent = this.caloriesBurned.toFixed(1);

    if (this.combo > 1) {
      this.comboBox.classList.remove('hidden');
      this.comboNumEl.textContent = `${this.combo}x`;
      const pct = Math.max(0, Math.min(100, (this.comboTimer / this.comboMaxTime) * 100));
      this.comboTimerBar.style.width = `${pct}%`;
    } else {
      this.comboBox.classList.add('hidden');
    }

    const hpPct = Math.max(0, Math.min(100, (this.hp / this.maxHp) * 100));
    this.hpTextEl.textContent = `${Math.round(this.hp)} / ${this.maxHp}`;
    this.hpBarEl.style.width = `${hpPct}%`;
    if (hpPct <= 35) {
      this.hpBarEl.classList.add('low');
    } else {
      this.hpBarEl.classList.remove('low');
    }

    const tel = window.cyberPose.telemetry;
    if (tel.detected) {
      this.poseDot.classList.add('active');
      this.poseText.textContent = 'POSE LOCKED';
    } else {
      this.poseDot.classList.remove('active');
      this.poseText.textContent = 'STEP BACK 1.5M';
    }

    if (this.selectedMode === 'flight') {
      this.stanceReadout.textContent = `ROLL ${tel.flightRoll.toFixed(2)}`;
    } else if (this.selectedMode === 'batter') {
      const laneName = ['LEFT', 'MID', 'RIGHT'][this.runnerLane];
      this.stanceReadout.textContent = `LANE ${laneName}`;
    } else if (this.selectedMode === 'fruit') {
      this.stanceReadout.textContent = `FRUITS ${this.fruits.length}`;
    } else {
      this.stanceReadout.textContent = tel.stance;
    }

    this.velocityReadout.textContent = (tel.peakPunchSpeed * 100).toFixed(1);
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.kinetixGame = new KinetixGameController();
});
