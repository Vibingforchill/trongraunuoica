/**
 * Pixel Garden v13.2 - World-Anchored Pixel Rain & Clean Four-Season Atmosphere
 * Particles compensate for camera scroll (camDX, camDY) so they stay grounded
 * in the world instead of sticking to the player's screen.
 */
(() => {
  "use strict";

  const SEASON_PARTICLE_COLORS = {
    spring: ["#ff9ec4", "#ff7aa8", "#ffc4dc"],
    summer: [], // Clear sunny daylight (butterflies already fly in world space)
    autumn: ["#e85a2a", "#f5a623", "#d93848", "#ff9e2c"],
    winter: ["#dff4ff", "#bde8ff"],
  };

  const SEASON_PARTICLE_COUNTS = {
    spring: 14,
    summer: 0,
    autumn: 16,
    winter: 18,
  };

  class WeatherFX {
    constructor(viewW, viewH) {
      this.viewW = viewW;
      this.viewH = viewH;
      this.intensity = 0; // Smooth 0..1 rain fade
      this.wasRaining = false;

      this.drops = Array.from({ length: 72 }, () => ({
        x: Math.random() * (viewW + 120),
        y: Math.random() * viewH,
        len: 9 + Math.floor(Math.random() * 7),
        speed: 320 + Math.random() * 140,
      }));
      this.splashes = [];

      // Seasonal drifting ambient particles (petals, autumn leaves, winter snow)
      this.seasonParticles = Array.from({ length: 20 }, (_, i) => ({
        x: Math.random() * viewW,
        y: Math.random() * viewH,
        phase: i * 1.15,
        size: 2 + (i % 2),
        speedY: 16 + (i % 5) * 6,
        driftX: 12 + (i % 4) * 5,
        colorIdx: i,
      }));
    }

    wrapCoord(val, limit, pad = 12) {
      const span = limit + pad * 2;
      let v = val + pad;
      v = ((v % span) + span) % span;
      return v - pad;
    }

    update(dt, isRaining, onRainStarted = null, seasonKey = "spring", camDX = 0, camDY = 0) {
      if (isRaining && !this.wasRaining) {
        this.wasRaining = true;
        if (onRainStarted) onRainStarted();
      } else if (!isRaining) {
        this.wasRaining = false;
      }

      const target = isRaining ? 1 : 0;
      this.intensity += (target - this.intensity) * Math.min(1, dt * 2.2);

      // Ignore huge teleport camera snaps
      const shiftX = Math.abs(camDX) > 120 ? 0 : camDX;
      const shiftY = Math.abs(camDY) > 120 ? 0 : camDY;

      const activeCount = SEASON_PARTICLE_COUNTS[seasonKey] || 0;
      if (activeCount > 0) {
        const tNow = performance.now() / 1000;
        for (let i = 0; i < activeCount; i++) {
          const sp = this.seasonParticles[i];
          // Shift opposite to camera movement so particles stay anchored in world space!
          sp.x -= shiftX;
          sp.y -= shiftY;

          if (seasonKey === "winter") {
            sp.x += (Math.sin(tNow * 1.3 + sp.phase) * 14 - 7) * dt;
            sp.y += sp.speedY * 0.85 * dt;
          } else {
            const mult = seasonKey === "autumn" ? 1.2 : 0.95;
            sp.x += (sp.driftX + Math.sin(tNow * 2.0 + sp.phase) * 16) * dt;
            sp.y += sp.speedY * mult * dt;
          }

          sp.x = this.wrapCoord(sp.x, this.viewW, 14);
          sp.y = this.wrapCoord(sp.y, this.viewH, 14);
        }
      }

      if (this.intensity < 0.01) {
        this.splashes.length = 0;
        return;
      }

      for (const d of this.drops) {
        d.x -= shiftX * 0.85 + d.speed * 0.22 * dt;
        d.y -= shiftY * 0.85 - d.speed * dt;
        if (d.y > this.viewH + 10) {
          if (Math.random() < 0.30 * this.intensity && this.splashes.length < 36) {
            this.splashes.push({
              x: Math.max(8, Math.min(this.viewW - 8, d.x)),
              y: 24 + Math.random() * (this.viewH - 36),
              life: 0.28,
              maxLife: 0.28,
            });
          }
          d.y = -12 - Math.random() * 30;
          d.x = Math.random() * (this.viewW + 120);
        } else if (d.x < -20 || d.x > this.viewW + 140) {
          d.x = this.wrapCoord(d.x, this.viewW, 20);
        }
      }

      for (let i = this.splashes.length - 1; i >= 0; i--) {
        const s = this.splashes[i];
        s.x -= shiftX;
        s.y -= shiftY;
        s.life -= dt;
        if (s.life <= 0) this.splashes.splice(i, 1);
      }
    }

    draw(ctx, seasonKey = "spring") {
      // 1. Subtle 4-season color grade over the village
      if (seasonKey === "spring") {
        ctx.fillStyle = "rgba(255, 210, 228, 0.04)";
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      } else if (seasonKey === "summer") {
        // Summer heatwave warm glow when sunny
        const heatAlpha = this.intensity < 0.2 ? (0.09 + 0.03 * Math.sin(performance.now() / 650)) : 0.03;
        ctx.fillStyle = `rgba(255, 196, 68, ${heatAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      } else if (seasonKey === "autumn") {
        ctx.fillStyle = "rgba(218, 122, 34, 0.09)";
        ctx.fillRect(0, 0, this.viewW, this.viewH);
      } else if (seasonKey === "winter") {
        // Winter frost cool tint + subtle icy vignette
        ctx.fillStyle = "rgba(170, 220, 255, 0.14)";
        ctx.fillRect(0, 0, this.viewW, this.viewH);
        ctx.strokeStyle = "rgba(210, 240, 255, 0.26)";
        ctx.lineWidth = 8;
        ctx.strokeRect(4, 4, this.viewW - 8, this.viewH - 8);
      }

      // 2. World-anchored seasonal particles (none in Summer to keep screen clean!)
      const palette = SEASON_PARTICLE_COLORS[seasonKey] || [];
      const activeCount = Math.min(this.seasonParticles.length, SEASON_PARTICLE_COUNTS[seasonKey] || 0);
      if (palette.length > 0 && activeCount > 0) {
        const ambientAlpha = seasonKey === "winter" ? 0.52 : Math.max(0.25, 0.68 - this.intensity * 0.4);
        ctx.save();
        ctx.globalAlpha = ambientAlpha;
        for (let i = 0; i < activeCount; i++) {
          const sp = this.seasonParticles[i];
          ctx.fillStyle = palette[sp.colorIdx % palette.length];
          const px = Math.round(sp.x);
          const py = Math.round(sp.y);
          if (seasonKey === "autumn") {
            ctx.fillRect(px, py, sp.size + 2, sp.size);
            ctx.fillRect(px + 1, py + 1, sp.size, sp.size + 1);
          } else if (seasonKey === "spring") {
            ctx.fillRect(px, py, sp.size + 1, sp.size);
          } else {
            ctx.fillRect(px, py, sp.size, sp.size);
          }
        }
        ctx.restore();
      }

      if (this.intensity < 0.01) return;

      // 3. Soft cool rainy-day atmosphere tint
      ctx.fillStyle = `rgba(34, 68, 108, ${(0.14 * this.intensity).toFixed(3)})`;
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      // Ground pixel splashes
      for (const s of this.splashes) {
        const t = 1 - s.life / s.maxLife;
        const r = 2 + Math.round(t * 5);
        ctx.save();
        ctx.globalAlpha = Math.max(0, (1 - t) * 0.65 * this.intensity);
        ctx.fillStyle = "#b8ebff";
        ctx.fillRect(Math.round(s.x - r), Math.round(s.y), 2, 2);
        ctx.fillRect(Math.round(s.x + r), Math.round(s.y), 2, 2);
        ctx.fillRect(Math.round(s.x), Math.round(s.y - 1), 2, 2);
        ctx.restore();
      }

      // Crisp diagonal pixel rain streaks
      ctx.save();
      ctx.strokeStyle = `rgba(184, 235, 255, ${(0.62 * this.intensity).toFixed(3)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const d of this.drops) {
        const x0 = Math.round(d.x);
        const y0 = Math.round(d.y);
        ctx.moveTo(x0, y0);
        ctx.lineTo(x0 - Math.round(d.len * 0.22), y0 + d.len);
      }
      ctx.stroke();
      ctx.restore();
    }
  }

  window.WeatherFX = WeatherFX;
})();
