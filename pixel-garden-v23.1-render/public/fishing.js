/**
 * Pixel Garden v9 - Interactive Pixel Fishing Mini-game
 * Phases: 'waiting' (bobber ripples) -> 'reeling' (timing bar!) -> 'result'
 */
(() => {
  "use strict";

  class FishingMinigame {
    constructor(canvas, atlas, sfx, onCatchRequest) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.atlas = atlas;
      this.sfx = sfx;
      this.onCatchRequest = onCatchRequest;

      this.active = false;
      this.phase = "idle"; // 'waiting' | 'reeling' | 'submitting' | 'result'
      this.rodLevel = 1;
      this.zoneWidth = 0.24;

      this.waitTimer = 0;
      this.biteFlash = 0;
      this.cursor = 0.5;
      this.cursorDir = 1;
      this.cursorSpeed = 1.15;
      this.zoneCenter = 0.5;
      this.perfectWidth = 0.07;

      this.ripples = [];
      this.rippleTimer = 0;
      this.statusText = "";
      this.resultData = null;
      this.onStatusChange = null;
    }

    start(rodLevel = 1, rodUpgrades = null) {
      this.active = true;
      this.rodLevel = rodLevel;
      if (rodUpgrades) this.rodUpgrades = rodUpgrades;
      const upgs = rodUpgrades || this.rodUpgrades || null;
      const cfg = upgs && upgs[String(rodLevel)];
      this.zoneWidth = cfg ? cfg.zone_width : 0.24;
      this.perfectWidth = Math.max(0.06, this.zoneWidth * 0.28);

      this.phase = "waiting";
      this.waitTimer = 1.1 + Math.random() * 1.4;
      this.biteFlash = 0;
      this.zoneCenter = 0.26 + Math.random() * 0.48;
      this.cursor = Math.random() < 0.5 ? 0.08 : 0.92;
      this.cursorDir = this.cursor < 0.5 ? 1 : -1;
      this.cursorSpeed = 1.15 + Math.random() * 0.35;
      this.ripples = [{ r: 4, maxR: 28, life: 0.65, maxLife: 0.65 }];
      this.rippleTimer = 0.5;
      this.resultData = null;
      this.sfx.playCast();
      this.emitStatus("waiting", "🌊 Đang thả câu... Chờ cá cắn mồi nhé!");
    }

    stop() {
      this.active = false;
      this.phase = "idle";
    }

    emitStatus(phase, text, extra = null) {
      this.statusText = text;
      if (this.onStatusChange) this.onStatusChange(phase, text, extra);
    }

    async triggerAction() {
      if (!this.active) return;

      if (this.phase === "waiting") {
        // Pulled too early!
        this.sfx.playError();
        this.phase = "result";
        this.resultData = { missed: true, title: "😅 Giật sớm quá!", desc: "Cá chưa kịp cắn câu đã bơi mất rồi!" };
        this.emitStatus("result", "Giật sớm quá! Thử quăng cần lại nhé.", this.resultData);
        return;
      }

      if (this.phase === "reeling") {
        const dist = Math.abs(this.cursor - this.zoneCenter);
        const halfZone = this.zoneWidth / 2;
        const halfPerf = this.perfectWidth / 2;

        if (dist <= halfZone) {
          const perfect = dist <= halfPerf;
          this.phase = "submitting";
          this.sfx.playSplash();
          this.emitStatus("submitting", perfect ? "🎯 HOÀN HẢO! Đang kéo cá lên..." : "🎣 Trúng rồi! Đang kéo cá lên...");
          try {
            const res = await this.onCatchRequest(perfect);
            this.phase = "result";
            this.resultData = { missed: false, ...res };
            if (res.treasure) this.sfx.playTreasure();
            else if (res.is_golden) this.sfx.playGolden();
            else this.sfx.playHarvest();
            this.emitStatus("result", res.message, this.resultData);
          } catch (err) {
            this.sfx.playError();
            this.phase = "result";
            this.resultData = { missed: true, title: "⚠️ Chưa câu được", desc: err.message };
            this.emitStatus("result", err.message, this.resultData);
          }
        } else {
          this.sfx.playError();
          this.phase = "result";
          this.resultData = { missed: true, title: "💨 Hụt mất rồi!", desc: "Cá giật đứt mồi bơi mất! Hãy canh con trỏ vào vùng xanh lá." };
          this.emitStatus("result", "Hụt mất rồi! Thử lại nào.", this.resultData);
        }
        return;
      }

      if (this.phase === "result") {
        this.start(this.rodLevel, this.rodUpgrades || null);
      }
    }

    update(dt) {
      if (!this.active) return;

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.life -= dt;
        rp.r = 4 + (rp.maxR - 4) * (1 - Math.max(0, rp.life / rp.maxLife));
        if (rp.life <= 0) this.ripples.splice(i, 1);
      }

      this.rippleTimer -= dt;
      if (this.rippleTimer <= 0) {
        this.rippleTimer = this.phase === "reeling" ? 0.25 : 0.75;
        this.ripples.push({ r: 4, maxR: this.phase === "reeling" ? 36 : 24, life: 0.65, maxLife: 0.65 });
      }

      if (this.phase === "waiting") {
        this.waitTimer -= dt;
        if (this.waitTimer <= 0) {
          this.phase = "reeling";
          this.biteFlash = 0.6;
          this.sfx.playBite();
          this.emitStatus("reeling", "❗ CÁ CẮN CÂU! Bấm [SPACE] hoặc KÉO CẦN đúng vùng xanh!");
        }
      } else if (this.phase === "reeling") {
        if (this.biteFlash > 0) this.biteFlash -= dt;
        this.cursor += this.cursorDir * this.cursorSpeed * dt;
        if (this.cursor >= 0.98) {
          this.cursor = 0.98;
          this.cursorDir = -1;
        } else if (this.cursor <= 0.02) {
          this.cursor = 0.02;
          this.cursorDir = 1;
        }
      }
    }

    draw(now) {
      if (!this.active) return;
      const ctx = this.ctx;
      const w = this.canvas.width;   // 380
      const h = this.canvas.height;  // 170
      ctx.imageSmoothingEnabled = false;

      // 1. Scenic pond water background
      ctx.fillStyle = "#298ad4";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#3ba4eb";
      ctx.fillRect(0, 0, w, 108);

      // Animated water shimmer stripes
      const shim = Math.floor(now / 320) % 2;
      ctx.fillStyle = "#7dd4ff";
      for (let i = 0; i < 6; i++) {
        const sx = ((i * 68 + shim * 14) % (w - 30)) + 10;
        const sy = 16 + (i % 3) * 28;
        ctx.fillRect(sx, sy, 22, 3);
      }

      // Wooden pier edge on left
      ctx.fillStyle = "#422614";
      ctx.fillRect(0, 32, 46, 40);
      ctx.fillStyle = "#b87a4b";
      ctx.fillRect(0, 35, 43, 34);
      ctx.fillStyle = "#dea471";
      ctx.fillRect(0, 35, 43, 6);

      // Ripples around bobber
      const bx = Math.round(w * 0.56);
      const bobY = this.phase === "reeling"
        ? 58 + Math.round(Math.sin(now / 65) * 5)
        : 54 + Math.round(Math.sin(now / 260) * 2);

      for (const rp of this.ripples) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rp.life / rp.maxLife) * 0.75;
        ctx.strokeStyle = "#d9f5ff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(bx, 62, Math.round(rp.r), Math.round(rp.r * 0.38), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Fishing rod & line
      ctx.strokeStyle = "#5c361d";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(22, 46);
      ctx.lineTo(106, 12);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(106, 12);
      ctx.quadraticCurveTo(155, 34, bx, bobY - 4);
      ctx.stroke();

      // Cute red-and-white pixel bobber
      ctx.fillStyle = "#3d2314";
      ctx.fillRect(bx - 6, bobY - 6, 12, 12);
      ctx.fillStyle = "#e84558";
      ctx.fillRect(bx - 4, bobY - 4, 8, 4);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(bx - 4, bobY, 8, 4);

      if (this.phase === "reeling") {
        // Exclamation mark above bobber
        const pop = Math.round(Math.sin(now / 90) * 2);
        ctx.fillStyle = "#3d2314";
        ctx.fillRect(bx - 12, 14 + pop, 24, 24);
        ctx.fillStyle = "#ffe866";
        ctx.fillRect(bx - 10, 16 + pop, 20, 20);
        ctx.fillStyle = "#b02336";
        ctx.font = "bold 17px Courier New, monospace";
        ctx.textAlign = "center";
        ctx.fillText("!", bx, 32 + pop);
      }

      // 2. Bottom Timing Bar Frame
      const barX = 20;
      const barY = 122;
      const barW = w - 40;
      const barH = 26;

      ctx.fillStyle = "#3d2314";
      ctx.fillRect(barX - 4, barY - 4, barW + 8, barH + 8);
      ctx.fillStyle = "#5c3b24";
      ctx.fillRect(barX, barY, barW, barH);

      // Green catch zone
      const zLeft = barX + Math.round((this.zoneCenter - this.zoneWidth / 2) * barW);
      const zW = Math.round(this.zoneWidth * barW);
      ctx.fillStyle = "#5fb844";
      ctx.fillRect(zLeft, barY + 2, zW, barH - 4);

      // Gold perfect center zone
      const pLeft = barX + Math.round((this.zoneCenter - this.perfectWidth / 2) * barW);
      const pW = Math.max(8, Math.round(this.perfectWidth * barW));
      ctx.fillStyle = "#ffd84d";
      ctx.fillRect(pLeft, barY + 2, pW, barH - 4);

      // Moving fish cursor indicator
      const curX = barX + Math.round(this.cursor * barW);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(curX - 3, barY - 3, 6, barH + 6);
      ctx.fillStyle = "#e84558";
      ctx.fillRect(curX - 2, barY - 1, 4, barH + 2);

      // Small legend under bar
      ctx.font = "bold 11px Courier New, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff6e3";
      if (this.phase === "waiting") {
        ctx.fillText("Chờ dấu [!] bật lên rồi mới bấm SPACE...", w / 2, barY + 42);
      } else if (this.phase === "reeling") {
        ctx.fillText("Vùng Xanh = Câu trúng • Vùng Vàng = HOÀN HẢO ✨", w / 2, barY + 42);
      } else {
        ctx.fillText("Nhấn SPACE hoặc nút bên dưới để quăng cần tiếp!", w / 2, barY + 42);
      }
    }
  }

  window.FishingMinigame = FishingMinigame;
})();
