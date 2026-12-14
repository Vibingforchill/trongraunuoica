/**
 * Pixel Garden v14 - Interactive Pest Catching Mini-game
 * Catch the crop-eating pest by hitting SPACE / button inside the green/gold timing zone!
 */
(() => {
  "use strict";

  class PestMinigame {
    constructor(canvas, atlas, sfx, onAttemptRequest) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.atlas = atlas;
      this.sfx = sfx;
      this.onAttemptRequest = onAttemptRequest;

      this.active = false;
      this.phase = "idle"; // 'aiming' | 'submitting' | 'result'
      this.slotIndex = -1;
      this.cropType = "radish";
      this.cropName = "Cây trồng";
      this.eatDeadlineMs = 0;

      this.cursor = 0.15;
      this.cursorDir = 1;
      this.cursorSpeed = 1.45;
      this.zoneCenter = 0.5;
      this.zoneWidth = 0.26;
      this.perfectWidth = 0.08;

      this.statusText = "";
      this.resultData = null;
      this.onStatusChange = null;
      this.onExpired = null;
    }

    start(slotIndex, cropType, cropName, remainingSec) {
      this.active = true;
      this.slotIndex = slotIndex;
      this.cropType = cropType || "radish";
      this.cropName = cropName || "Cây trồng";
      this.eatDeadlineMs = performance.now() + Math.max(1, remainingSec) * 1000;

      this.resetRound();
      this.emitStatus("aiming", `🐛 Nhấn [SPACE] hoặc nút BẮT SÂU đúng vùng xanh để cứu ${this.cropName}!`);
    }

    resetRound() {
      this.phase = "aiming";
      this.zoneCenter = 0.25 + Math.random() * 0.50;
      this.cursor = Math.random() < 0.5 ? 0.06 : 0.94;
      this.cursorDir = this.cursor < 0.5 ? 1 : -1;
      this.cursorSpeed = 1.42 + Math.random() * 0.28;
      this.resultData = null;
    }

    updateDeadline(remainingSec) {
      this.eatDeadlineMs = performance.now() + Math.max(0, remainingSec) * 1000;
    }

    getRemainingSec() {
      return Math.max(0, (this.eatDeadlineMs - performance.now()) / 1000);
    }

    stop() {
      this.active = false;
      this.phase = "idle";
    }

    emitStatus(phase, text, extra = null) {
      this.statusText = text;
      if (this.onStatusChange) this.onStatusChange(phase, text, extra);
    }

    async triggerCatch() {
      if (!this.active || this.phase !== "aiming") return;

      const dist = Math.abs(this.cursor - this.zoneCenter);
      const hit = dist <= this.zoneWidth / 2;
      const perfect = dist <= this.perfectWidth / 2;

      this.phase = "submitting";
      this.emitStatus("submitting", hit ? "🎯 Đang tóm cổ con sâu..." : "💨 Ối, trượt tay rồi...");

      try {
        const res = await this.onAttemptRequest(this.slotIndex, hit, perfect);
        if (res.caught) {
          this.phase = "result";
          this.resultData = { caught: true, perfect: !!res.perfect, bonus_coins: res.bonus_coins || 0, message: res.message };
          if (res.perfect) this.sfx.playGolden();
          else this.sfx.playPestSquish();
          this.emitStatus("result", res.message, this.resultData);
        } else {
          this.sfx.playError();
          if (typeof res.pest_remaining === "number") {
            this.updateDeadline(res.pest_remaining);
          }
          this.resetRound();
          this.emitStatus("aiming", res.message, { missed: true });
        }
      } catch (err) {
        this.sfx.playError();
        this.phase = "result";
        this.resultData = { caught: false, expired: true, message: err.message };
        this.emitStatus("result", err.message, this.resultData);
      }
    }

    update(dt) {
      if (!this.active) return;

      if (this.phase === "aiming") {
        if (this.getRemainingSec() <= 0) {
          this.phase = "result";
          this.resultData = { caught: false, expired: true, message: `🥀 Hết giờ! Sâu đã ăn mất cây ${this.cropName}!` };
          this.sfx.playError();
          this.emitStatus("result", this.resultData.message, this.resultData);
          if (this.onExpired) this.onExpired();
          return;
        }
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
      const w = this.canvas.width;  // 380
      const h = this.canvas.height; // 170
      ctx.imageSmoothingEnabled = false;

      // 1. Lush garden patch background
      ctx.fillStyle = "#4b9c34";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "#63ab3c";
      ctx.fillRect(0, 0, w, 108);

      // Soil bed in center
      ctx.fillStyle = "#4a2d18";
      ctx.fillRect(w / 2 - 58, 42, 116, 54);
      ctx.fillStyle = "#855938";
      ctx.fillRect(w / 2 - 54, 46, 108, 46);

      // Crop sprite in center
      const cropSp = this.atlas.get(`${this.cropType}_2`) || this.atlas.get(`${this.cropType}_3`) || this.atlas.get("crop_sprout");
      if (cropSp) {
        const shakeX = this.phase === "aiming" ? Math.round(Math.sin(now / 70) * 2) : 0;
        ctx.drawImage(cropSp, Math.round(w / 2 - 28 + shakeX), 26, 56, 56);
      }

      // Wiggling pest sprite moving over the crop
      if (this.phase !== "result" || !this.resultData || !this.resultData.caught) {
        const frame = Math.floor(now / 180) % 2;
        const pestSp = this.atlas.get(frame === 0 ? "pest_0" : "pest_1");
        if (pestSp) {
          const px = Math.round(w / 2 - 20 + (this.cursor - 0.5) * 90);
          const py = 46 + Math.round(Math.sin(now / 110) * 3);
          ctx.drawImage(pestSp, px, py, 40, 40);
        }
      }

      // Header countdown badge
      const rem = this.getRemainingSec();
      ctx.font = "bold 12px Courier New, monospace";
      ctx.textAlign = "left";
      ctx.fillStyle = "#3d2314";
      ctx.fillRect(10, 8, 175, 22);
      ctx.fillStyle = "#fff6e3";
      ctx.fillText(`🌱 Ô #${this.slotIndex + 1}: ${this.cropName}`, 16, 23);

      ctx.textAlign = "right";
      ctx.fillStyle = rem <= 12 ? "#b02336" : "#3d2314";
      ctx.fillRect(w - 122, 8, 112, 22);
      ctx.fillStyle = rem <= 12 ? "#ffe866" : "#b8ebff";
      ctx.fillText(`⏳ Còn ${rem.toFixed(1)}s`, w - 16, 23);

      // 2. Bottom Timing Bar Frame
      const barX = 20;
      const barY = 118;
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

      // Moving cursor indicator
      const curX = barX + Math.round(this.cursor * barW);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(curX - 3, barY - 3, 6, barH + 6);
      ctx.fillStyle = "#e84558";
      ctx.fillRect(curX - 2, barY - 1, 4, barH + 2);

      // Legend under bar
      ctx.font = "bold 11px Courier New, monospace";
      ctx.textAlign = "center";
      ctx.fillStyle = "#fff6e3";
      if (this.phase === "aiming") {
        ctx.fillText("Vùng Xanh = Bắt trúng • Vùng Vàng = HOÀN HẢO (+5 xu) ✨", w / 2, barY + 42);
      } else {
        ctx.fillText("Bấm Đóng hoặc ESC để quay lại nông trại!", w / 2, barY + 42);
      }
    }
  }

  window.PestMinigame = PestMinigame;
})();
