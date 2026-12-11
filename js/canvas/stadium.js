import { CLUB_MAP } from '../data/cards.js';

export class StadiumCanvasEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.scene = 'play';
    this.lowPower = false;
    this.striker = null;
    this.tick = 0;
    this.rafId = null;

    this.shot = null;
    this.particles = [];
    this.trail = [];

    this.handleResize = this.handleResize.bind(this);
    this.loop = this.loop.bind(this);
    window.addEventListener('resize', this.handleResize);
    this.handleResize();
    this.loop();
  }

  setScene(scene) {
    this.scene = scene;
  }

  setLowPower(lowPower) {
    this.lowPower = lowPower;
  }

  setStriker(card) {
    this.striker = card;
  }

  triggerShot(tierId) {
    const side = Math.random() < 0.5 ? -1 : 1; // -1 = left corner, +1 = right corner
    const missType = Math.random() < 0.55 ? 'saved' : 'bar';
    const isPanenka = tierId === 'rabona';

    // Suspenseful slow-motion timing (at 60fps: ~0.75s run-up + ~1.1s-1.55s slow-mo flight)
    const kickFrame = isPanenka ? 48 : 40;
    const flightFrames =
      tierId === 'rabona'
        ? 92
        : tierId === 'upper90'
        ? 78
        : tierId === 'volley'
        ? 70
        : tierId === 'lowdrive'
        ? 56
        : tierId === 'miss'
        ? 66
        : 64;

    this.shot = {
      tier: tierId,
      side,
      missType,
      isPanenka,
      frame: 0,
      kickFrame,
      flightFrames,
      duration: kickFrame + flightFrames + 75,
      impactTriggered: false,
      netRipple: 0,
      netImpactX: 0,
      netImpactY: 0,
      bannerText: '',
      bannerColor: '#ffffff',
    };
    this.particles = [];
    this.trail = [];
  }

  handleResize() {
    const scale = 3;
    const rect = this.canvas.parentElement
      ? this.canvas.parentElement.getBoundingClientRect()
      : { width: window.innerWidth, height: 280 };
    this.w = Math.max(220, Math.floor((rect.width || window.innerWidth) / scale));
    this.h = Math.max(96, Math.floor((rect.height || 260) / scale));
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx.imageSmoothingEnabled = false;
  }

  spawnParticles(x, y, color, count, spread = 3.2) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * spread,
        vy: -Math.random() * 2.4 - 0.5,
        life: 28 + Math.floor(Math.random() * 26),
        color: i % 3 === 0 ? '#ffb830' : i % 3 === 1 ? '#ffffff' : color,
      });
    }
  }

  drawSkyAndFloodlights(ctx, w, h) {
    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.45);
    grad.addColorStop(0, '#040b0a');
    grad.addColorStop(1, '#0d2621');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars
    ctx.fillStyle = 'rgba(230, 255, 245, 0.42)';
    for (let i = 0; i < 22; i++) {
      const sx = (i * 53 + 17) % w;
      const sy = (i * 29 + 7) % Math.floor(h * 0.16);
      ctx.fillRect(sx, sy, 1, 1);
    }

    // Floodlight flash on Upper 90 goal
    const flash =
      this.shot &&
      this.shot.tier === 'upper90' &&
      this.shot.impactTriggered &&
      this.shot.netRipple > 8;

    const towers = [Math.floor(w * 0.13), Math.floor(w * 0.87)];
    towers.forEach((tx, idx) => {
      ctx.fillStyle = '#18302b';
      ctx.fillRect(tx - 2, 16, 4, Math.floor(h * 0.19));
      ctx.fillStyle = '#d9f2e6';
      ctx.fillRect(tx - 8, 10, 16, 7);
      ctx.fillStyle = flash ? '#ffffff' : '#fff5c0';
      ctx.fillRect(tx - 6, 12, 12, 3);

      if (!this.lowPower) {
        const sway = Math.sin(this.tick * 0.02 + idx) * 7;
        ctx.fillStyle = flash ? 'rgba(255, 248, 210, 0.14)' : 'rgba(255, 244, 194, 0.06)';
        ctx.beginPath();
        ctx.moveTo(tx - 6, 17);
        ctx.lineTo(tx + 6, 17);
        ctx.lineTo(w * 0.5 + sway + (idx === 0 ? 42 : 62), h * 0.44);
        ctx.lineTo(w * 0.5 + sway - (idx === 0 ? 62 : 42), h * 0.44);
        ctx.closePath();
        ctx.fill();
      }
    });
  }

  drawPlayScene(ctx, w, h) {
    this.drawSkyAndFloodlights(ctx, w, h);

    // Center the goal, goalkeeper, and penalty spot cleanly inside the framed pitch card
    const horizonY = Math.max(26, Math.floor(h * 0.34));

    // Stadium stands
    ctx.fillStyle = '#0e221d';
    ctx.fillRect(0, horizonY - 22, w, 22);
    ctx.fillStyle = '#16352d';
    ctx.fillRect(0, horizonY - 15, w, 2);
    ctx.fillRect(0, horizonY - 8, w, 2);

    // Animated crowd
    const crowdColors = ['#34f5a8', '#ffb830', '#ff4d6d', '#38d9ff', '#e8faf2'];
    const crowdCelebrating =
      this.shot && this.shot.tier !== 'miss' && this.shot.impactTriggered;
    for (let x = 4; x < w - 4; x += 6) {
      for (let row = 0; row < 3; row++) {
        const wave = this.lowPower
          ? 0
          : Math.round(Math.sin(this.tick * (crowdCelebrating ? 0.24 : 0.08) + x * 0.14 + row) * (crowdCelebrating ? 2 : 1));
        ctx.fillStyle = crowdColors[(x + row * 7) % crowdColors.length];
        ctx.fillRect(x, horizonY - 19 + row * 5 + wave, 2, 2);
      }
    }

    // Advertising hoardings
    ctx.fillStyle = '#071512';
    ctx.fillRect(0, horizonY - 2, w, 5);
    ctx.fillStyle = '#ffb830';
    ctx.fillRect(10, horizonY, 26, 2);
    ctx.fillStyle = '#34f5a8';
    ctx.fillRect(w - 42, horizonY, 30, 2);

    // Pitch stripes
    const pitchH = h - horizonY;
    const stripeCount = 10;
    const stripeH = Math.ceil(pitchH / stripeCount);
    for (let i = 0; i < stripeCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#11442c' : '#165235';
      ctx.fillRect(0, horizonY + i * stripeH, w, stripeH);
    }

    // Goal dimensions
    const goalW = Math.min(118, Math.floor(w * 0.40));
    const goalH = Math.min(30, Math.max(22, Math.floor(h * 0.28)));
    const goalX = Math.floor((w - goalW) / 2);
    const goalY = horizonY - Math.floor(goalH * 0.42);
    const goalLineY = goalY + goalH;

    // Perspective penalty box lines
    const boxDepth = Math.min(40, Math.max(26, Math.floor(h * 0.36)));
    ctx.strokeStyle = 'rgba(235, 255, 245, 0.44)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(goalX - 24, goalLineY);
    ctx.lineTo(goalX - 42, goalLineY + boxDepth);
    ctx.lineTo(goalX + goalW + 42, goalLineY + boxDepth);
    ctx.lineTo(goalX + goalW + 24, goalLineY);
    ctx.stroke();

    // 6-yard box
    ctx.strokeRect(goalX - 8, goalLineY, goalW + 16, Math.floor(boxDepth * 0.32));

    // Penalty spot
    const spotX = Math.floor(w * 0.5);
    const spotY = goalLineY + Math.floor(boxDepth * 0.72);
    ctx.fillStyle = 'rgba(240, 255, 245, 0.85)';
    ctx.fillRect(spotX - 1, spotY, 3, 2);

    // Goal net with impact ripple
    ctx.fillStyle = 'rgba(255, 255, 255, 0.11)';
    ctx.fillRect(goalX, goalY, goalW, goalH);

    const ripple = this.shot ? this.shot.netRipple : 0;
    ctx.strokeStyle = 'rgba(230, 250, 240, 0.28)';
    ctx.lineWidth = 1;
    for (let nx = goalX + 6; nx < goalX + goalW; nx += 6) {
      const dist = ripple > 0 ? Math.max(0, 1 - Math.abs(nx - this.shot.netImpactX) / 24) : 0;
      const offset = ripple > 0 ? Math.sin(ripple * 0.6) * dist * 4 : 0;
      ctx.beginPath();
      ctx.moveTo(nx, goalY);
      ctx.quadraticCurveTo(nx + offset, goalY + goalH * 0.5, nx, goalLineY);
      ctx.stroke();
    }
    for (let ny = goalY + 6; ny < goalLineY; ny += 6) {
      const dist = ripple > 0 ? Math.max(0, 1 - Math.abs(ny - this.shot.netImpactY) / 18) : 0;
      const offset = ripple > 0 ? Math.sin(ripple * 0.6) * dist * 3 : 0;
      ctx.beginPath();
      ctx.moveTo(goalX, ny);
      ctx.quadraticCurveTo(goalX + goalW * 0.5, ny + offset, goalX + goalW, ny);
      ctx.stroke();
    }

    // Goalposts & crossbar
    const barShake =
      this.shot &&
      this.shot.tier === 'miss' &&
      this.shot.missType === 'bar' &&
      this.shot.netRipple > 0
        ? Math.round(Math.sin(this.shot.netRipple * 1.1) * 1.5)
        : 0;
    ctx.fillStyle = '#f2faf6';
    ctx.fillRect(goalX - 2, goalY + barShake, 3, goalH);
    ctx.fillRect(goalX + goalW - 1, goalY + barShake, 3, goalH);
    ctx.fillRect(goalX - 2, goalY - 2 + barShake, goalW + 4, 3);

    // Compute realistic ball & keeper & striker states
    let gkX = spotX;
    let gkY = goalLineY - 12;
    let gkDive = 0; // -1 diving left, +1 diving right, 0 standing

    let strikerX = spotX - 16;
    let strikerY = spotY + 14;
    let strikerPhase = 'idle'; // idle | run | kick | celebrate | dismay
    let strideFrame = 0;

    let ballX = spotX;
    let ballY = spotY;
    let ballZ = 0; // height off the turf for realistic shadow & Panenka arc
    let ballColor = '#ffffff';
    let ballSize = 4;

    if (this.shot) {
      const s = this.shot;
      const side = s.side; // -1 left, +1 right

      // Target inside/around goal
      let targetX = spotX + side * (goalW * 0.34);
      let targetY = goalLineY - 5;
      let peakZ = 6;
      let curveX = side * 6;
      let trailColor = '#38d9ff';

      if (s.tier === 'sidefoot') {
        targetX = spotX + side * (goalW * 0.30);
        targetY = goalLineY - 4;
        peakZ = 3;
        curveX = side * 3;
        trailColor = '#38d9ff';
      } else if (s.tier === 'lowdrive') {
        targetX = spotX + side * (goalW * 0.43);
        targetY = goalLineY - 3;
        peakZ = 2;
        curveX = side * 5;
        trailColor = '#34f5a8';
      } else if (s.tier === 'volley') {
        targetX = spotX + side * (goalW * 0.38);
        targetY = goalY + 11;
        peakZ = 14;
        curveX = side * 8;
        trailColor = '#ffb830';
      } else if (s.tier === 'rabona') {
        // Cheeky Panenka straight down the middle with high floating arc!
        targetX = spotX + side * 4;
        targetY = goalY + 14;
        peakZ = 28;
        curveX = 0;
        trailColor = '#b692ff';
      } else if (s.tier === 'upper90') {
        // Postage-stamp top corner curler!
        targetX = side < 0 ? goalX + 7 : goalX + goalW - 7;
        targetY = goalY + 5;
        peakZ = 19;
        curveX = side * 18;
        trailColor = '#ff4d6d';
      } else if (s.tier === 'miss') {
        if (s.missType === 'saved') {
          targetX = spotX + side * (goalW * 0.34);
          targetY = goalLineY - 9;
          peakZ = 7;
          curveX = side * 4;
          trailColor = '#9ec4b5';
        } else {
          // Clangs off the crossbar!
          targetX = spotX + side * (goalW * 0.28);
          targetY = goalY - 1;
          peakZ = 22;
          curveX = side * 6;
          trailColor = '#9ec4b5';
        }
      }

      // 1. Striker run-up and follow-through
      const startX = spotX - side * 14;
      const startY = spotY + 16;
      const kickPosX = spotX - side * 4;
      const kickPosY = spotY + 2;

      if (s.frame < s.kickFrame) {
        strikerPhase = 'run';
        const rawT = s.frame / s.kickFrame;
        // Dramatic slow-mo deceleration right before planting foot (extra stutter on Panenka)
        const runT = s.isPanenka
          ? rawT < 0.55
            ? rawT * 1.22
            : 0.671 + Math.pow((rawT - 0.55) / 0.45, 1.35) * 0.329
          : Math.pow(rawT, 0.85);
        strikerX = Math.round(startX + (kickPosX - startX) * runT);
        strikerY = Math.round(startY + (kickPosY - startY) * runT);
        strideFrame = Math.floor(s.frame / 6);
      } else if (s.frame < s.kickFrame + 18) {
        strikerPhase = 'kick';
        strikerX = kickPosX;
        strikerY = kickPosY;
        if (s.frame === s.kickFrame) {
          this.spawnParticles(spotX, spotY + 1, '#c5e86c', 10, 1.8);
        }
      } else if (s.impactTriggered) {
        strikerPhase = s.tier === 'miss' ? 'dismay' : 'celebrate';
        strikerX = kickPosX;
        strikerY = kickPosY;
        if (strikerPhase === 'celebrate') {
          const hop = Math.abs(Math.sin((s.frame - s.kickFrame) * 0.18)) * 5;
          strikerY -= Math.round(hop);
        }
      } else {
        strikerPhase = 'idle';
        strikerX = kickPosX;
        strikerY = kickPosY;
      }

      // 2. Slow-motion goalkeeper dive logic
      const keeperDir =
        s.tier === 'miss' && s.missType === 'saved'
          ? side
          : s.isPanenka
          ? side
          : -side;

      const diveStart = s.isPanenka ? s.kickFrame - 4 : s.kickFrame + 5;
      if (s.frame >= diveStart) {
        const diveDuration = Math.max(36, Math.floor(s.flightFrames * 0.85));
        const rawDiveT = Math.min(1, (s.frame - diveStart) / diveDuration);
        // Smooth ease-out glide through the air in slow-mo
        const diveT = 1 - Math.pow(1 - rawDiveT, 2.2);
        const reach = s.tier === 'miss' && s.missType === 'saved' ? goalW * 0.34 : goalW * 0.39;
        gkX = Math.round(spotX + keeperDir * diveT * reach);
        gkY = Math.round(goalLineY - 10 - Math.sin(diveT * Math.PI) * 6 + (diveT > 0.82 ? 3 : 0));
        gkDive = keeperDir;
      }

      // 3. Bullet-time slow-mo ball flight & post-impact bounce
      if (s.frame >= s.kickFrame) {
        const elapsed = s.frame - s.kickFrame;
        if (elapsed <= s.flightFrames) {
          const rawF = elapsed / s.flightFrames;
          // Bullet-time easing: crisp launch, lingers dramatically mid-flight, snaps into goal!
          const f = rawF + 0.12 * Math.sin(rawF * Math.PI * 2) * (1 - rawF);
          const clampedF = Math.max(0, Math.min(1, f));
          const curveOffset = Math.sin(clampedF * Math.PI) * curveX;
          const groundX = spotX + (targetX - spotX) * clampedF + curveOffset;
          const groundY = spotY + (targetY - spotY) * clampedF;
          ballZ = Math.sin(clampedF * Math.PI) * peakZ;
          ballX = groundX;
          ballY = groundY;
          ballColor = trailColor;
          ballSize = clampedF > 0.65 ? 3 : 4;

          if (!this.lowPower && elapsed % 2 === 0) {
            this.trail.push({
              x: ballX,
              y: ballY - ballZ,
              color: trailColor,
              life: 24,
            });
          }
        } else {
          if (!s.impactTriggered) {
            s.impactTriggered = true;
            s.netImpactX = targetX;
            s.netImpactY = targetY;
            s.netRipple = 20;

            if (s.tier === 'miss') {
              s.bannerText = s.missType === 'saved' ? 'SAVED!' : 'OFF THE BAR!';
              s.bannerColor = '#9ec4b5';
              this.spawnParticles(targetX, targetY, '#ffffff', 12, 2.6);
            } else {
              s.bannerText =
                s.tier === 'upper90'
                  ? 'UPPER 90!'
                  : s.tier === 'rabona'
                  ? 'PANENKA!'
                  : s.tier === 'volley'
                  ? 'VOLLEY!'
                  : s.tier === 'lowdrive'
                  ? 'LOW DRIVE!'
                  : 'GOAL!';
              s.bannerColor = trailColor;
              this.spawnParticles(
                targetX,
                targetY,
                trailColor,
                s.tier === 'upper90' ? 38 : s.tier === 'rabona' ? 24 : 16,
                s.tier === 'upper90' ? 4.2 : 3.0
              );
            }
          }

          const postElapsed = elapsed - s.flightFrames;
          if (s.tier === 'miss') {
            // Deflects away from goal on save or crossbar hit
            const reboundDir = s.missType === 'saved' ? side * 1.4 : side * 0.7;
            ballX = targetX + reboundDir * postElapsed * 1.1;
            ballY = targetY + postElapsed * (s.missType === 'saved' ? 0.9 : -0.8);
            ballZ = Math.max(0, 8 - postElapsed * 0.45);
            ballColor = '#e2e8f0';
            ballSize = 3;
          } else {
            // Settles inside the bottom of the net
            ballX = targetX;
            ballY = Math.min(goalLineY - 2, targetY + Math.min(14, postElapsed * 0.8));
            ballZ = Math.max(0, 4 - postElapsed * 0.35);
            ballColor = trailColor;
            ballSize = 3;
          }
        }
      }

      if (s.netRipple > 0) s.netRipple -= 1;
    } else if (!this.lowPower) {
      // Idle keeper bounce on goal line
      gkX += Math.round(Math.sin(this.tick * 0.065) * 6);
    }

    // Draw goalkeeper
    this.drawGoalkeeper(ctx, gkX, gkY, gkDive);

    // Draw ball trail
    for (let i = this.trail.length - 1; i >= 0; i--) {
      const tr = this.trail[i];
      ctx.fillStyle = tr.color;
      ctx.globalAlpha = Math.max(0, tr.life / 14);
      ctx.fillRect(Math.round(tr.x) - 1, Math.round(tr.y) - 1, 2, 2);
      ctx.globalAlpha = 1;
      tr.life -= 1;
      if (tr.life <= 0) this.trail.splice(i, 1);
    }

    // Draw ball ground shadow (shows true height of Panenka / curler!)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    ctx.fillRect(Math.round(ballX) - 2, Math.round(ballY) + 1, 4, 2);

    // Draw ball elevated by ballZ
    const bx = Math.round(ballX);
    const by = Math.round(ballY - ballZ);
    ctx.fillStyle = ballColor;
    ctx.fillRect(bx - Math.floor(ballSize / 2), by - Math.floor(ballSize / 2), ballSize, ballSize);
    ctx.fillStyle = '#071210';
    ctx.fillRect(bx - 1, by - 1, 1, 1);

    // Draw striker in foreground
    this.drawStriker(ctx, strikerX, strikerY, strikerPhase, strideFrame);

    // Draw celebration / save particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.09;
      p.life -= 1;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    // Subtle cinematic slow-mo letterbox bars during the kick & flight
    if (this.shot && !this.shot.impactTriggered) {
      const barH = 5;
      ctx.fillStyle = 'rgba(10, 14, 12, 0.72)';
      ctx.fillRect(0, 0, w, barH);
      ctx.fillRect(0, h - barH, w, barH);

      if (this.shot.frame >= this.shot.kickFrame) {
        ctx.font = 'bold 6px monospace';
        ctx.textAlign = 'right';
        ctx.fillStyle = 'rgba(255, 204, 128, 0.85)';
        ctx.fillText('SLOW-MO', w - 6, h - 7);
      }
    }

    // Shot callout banner above crossbar
    if (this.shot && this.shot.bannerText && this.shot.frame < this.shot.duration - 10) {
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      const label = this.shot.bannerText;
      const bw = label.length * 6 + 12;
      ctx.fillStyle = 'rgba(4, 14, 11, 0.86)';
      ctx.fillRect(spotX - Math.floor(bw / 2), goalY - 15, bw, 11);
      ctx.strokeStyle = this.shot.bannerColor;
      ctx.strokeRect(spotX - Math.floor(bw / 2), goalY - 15, bw, 11);
      ctx.fillStyle = this.shot.bannerColor;
      ctx.fillText(label, spotX, goalY - 7);
    }

    if (this.shot) {
      this.shot.frame += 1;
      if (this.shot.frame > this.shot.duration) {
        this.shot = null;
      }
    }
  }

  drawGoalkeeper(ctx, x, y, diveDir) {
    if (diveDir !== 0) {
      // Horizontal outstretched diving keeper!
      ctx.fillStyle = '#ffb830';
      ctx.fillRect(x - 5, y + 4, 10, 4);
      ctx.fillStyle = '#111827';
      ctx.fillRect(diveDir > 0 ? x - 9 : x + 5, y + 5, 4, 3);
      ctx.fillStyle = '#f2c7a2';
      ctx.fillRect(diveDir > 0 ? x + 5 : x - 8, y + 3, 3, 3);
      // Outstretched gloves
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(diveDir > 0 ? x + 8 : x - 11, y + 2, 3, 3);
      return;
    }

    // Standing ready stance
    ctx.fillStyle = '#ffb830';
    ctx.fillRect(x - 3, y + 3, 6, 7);
    ctx.fillStyle = '#111827';
    ctx.fillRect(x - 3, y + 10, 6, 3);
    ctx.fillStyle = '#f2c7a2';
    ctx.fillRect(x - 2, y - 1, 4, 4);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x - 5, y + 4, 2, 3);
    ctx.fillRect(x + 3, y + 4, 2, 3);
  }

  drawStriker(ctx, x, y, phase, stride) {
    const card = this.striker;
    const club = card ? CLUB_MAP[card.clubId] : null;
    const jersey = club ? club.primaryColor : '#d92638';
    const trim = club ? club.secondaryColor : '#ffffff';
    const skin = card ? card.skinTone : '#e8b48a';
    const hair = card ? card.hairColor : '#261b14';

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(x - 4, y + 14, 9, 2);

    // Legs (animated stride or kick follow-through)
    ctx.fillStyle = skin;
    if (phase === 'run') {
      const leftOff = stride % 2 === 0 ? -1 : 1;
      ctx.fillRect(x - 2, y + 10 + leftOff, 2, 4);
      ctx.fillRect(x + 1, y + 10 - leftOff, 2, 4);
    } else if (phase === 'kick') {
      ctx.fillRect(x - 2, y + 10, 2, 4);
      ctx.fillRect(x + 2, y + 8, 3, 3); // kicking leg swung forward
    } else {
      ctx.fillRect(x - 2, y + 10, 2, 4);
      ctx.fillRect(x + 1, y + 10, 2, 4);
    }

    // Shorts
    ctx.fillStyle = trim;
    ctx.fillRect(x - 3, y + 7, 7, 3);

    // Jersey + arms
    ctx.fillStyle = jersey;
    ctx.fillRect(x - 4, y + 1, 9, 6);
    if (phase === 'celebrate') {
      // Arms raised high!
      ctx.fillRect(x - 6, y - 2, 2, 5);
      ctx.fillRect(x + 5, y - 2, 2, 5);
    }

    // Head + Hair
    ctx.fillStyle = skin;
    ctx.fillRect(x - 2, y - 4, 5, 5);
    ctx.fillStyle = hair;
    ctx.fillRect(x - 2, y - 5, 5, 2);

    // Fictional Player Nameplate above striker
    if (card) {
      ctx.font = 'bold 6px monospace';
      ctx.textAlign = 'center';
      const tag = `${card.name.toUpperCase()} #${card.number}`;
      const tw = Math.min(96, tag.length * 4 + 6);
      ctx.fillStyle = 'rgba(4, 12, 10, 0.82)';
      ctx.fillRect(x - Math.floor(tw / 2), y - 16, tw, 8);
      ctx.fillStyle = '#ffb830';
      ctx.fillText(tag, x, y - 10);
    }
  }

  drawShopScene(ctx, w, h) {
    ctx.fillStyle = '#091815';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#122c25';
    ctx.fillRect(0, 22, w, 46);
    const colors = ['#cd7f32', '#c0c8d4', '#ffb830', '#ff4d6d'];
    for (let i = 0; i < 8; i++) {
      const px = Math.floor((w / 9) * (i + 1)) - 8;
      const bob = this.lowPower ? 0 : Math.round(Math.sin(this.tick * 0.05 + i) * 1.5);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(px, 28 + bob, 14, 20);
      ctx.fillStyle = 'rgba(255,255,255,0.4)';
      ctx.fillRect(px + 2, 31 + bob, 10, 3);
    }

    ctx.fillStyle = '#1b3d33';
    ctx.fillRect(0, 74, w, 12);
    ctx.fillStyle = '#0d221c';
    ctx.fillRect(0, 86, w, h - 86);
  }

  drawCardsScene(ctx, w, h) {
    ctx.fillStyle = '#071512';
    ctx.fillRect(0, 0, w, h);

    const lockerCount = Math.max(5, Math.floor(w / 46));
    const lockerW = Math.floor(w / lockerCount);
    const kitColors = ['#d92638', '#56b4e9', '#1d4ed8', '#f8fafc', '#e11d48'];

    for (let i = 0; i < lockerCount; i++) {
      const lx = i * lockerW + 3;
      ctx.fillStyle = '#132a23';
      ctx.fillRect(lx, 18, lockerW - 6, 62);
      ctx.strokeStyle = '#255044';
      ctx.strokeRect(lx, 18, lockerW - 6, 62);

      ctx.fillStyle = kitColors[i % kitColors.length];
      ctx.fillRect(lx + Math.floor((lockerW - 22) / 2), 30, 16, 20);
      ctx.fillStyle = '#071210';
      ctx.fillRect(lx + Math.floor((lockerW - 22) / 2) + 6, 36, 4, 8);
    }
  }

  loop() {
    this.tick += 1;
    const ctx = this.ctx;
    if (this.scene === 'shop') {
      this.drawShopScene(ctx, this.w, this.h);
    } else if (this.scene === 'cards') {
      this.drawCardsScene(ctx, this.w, this.h);
    } else {
      this.drawPlayScene(ctx, this.w, this.h);
    }
    this.rafId = window.requestAnimationFrame(this.loop);
  }
}
