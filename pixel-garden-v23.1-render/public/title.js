/**
 * Pixel Garden v8.1 - Animated Pixel Art Title / Splash Screen
 * "Nợ môn đại học quá nhiều, tôi quyết định về quê trồng rau nuôi cá"
 */
(() => {
  "use strict";

  class TitleScreenScene {
    constructor(canvas, atlas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d");
      this.atlas = atlas;
      this.w = canvas.width;   // 320
      this.h = canvas.height;  // 180
      this.active = true;

      this.clouds = [
        { x: 24, y: 18, w: 38, speed: 5.5 },
        { x: 135, y: 12, w: 48, speed: 4.0 },
        { x: 245, y: 24, w: 34, speed: 6.2 },
      ];

      // Cute leaping fish in the pond
      this.fish = {
        timer: 1.6,
        jumping: false,
        t: 0,
        x: 242,
      };

      // Falling "exam paper" slips gently drifting away in the sky
      this.papers = [
        { x: 40, y: 30, vx: 11, vy: 5, phase: 0.4 },
        { x: 195, y: 20, vx: 9, vy: 4, phase: 2.1 },
      ];

      // Farmers strolling along the country road
      this.walkers = [
        { gender: "male", x: 64, dir: 1, speed: 16 },
        { gender: "female", x: 112, dir: 1, speed: 16 },
      ];

      // Pond sparkles
      this.ripples = [];
    }

    update(dt, now) {
      if (!this.active) return;

      for (const c of this.clouds) {
        c.x += c.speed * dt;
        if (c.x > this.w + 20) c.x = -c.w - 15;
      }

      for (const p of this.papers) {
        p.x += p.vx * dt;
        p.y += (p.vy + Math.sin(now / 420 + p.phase) * 7) * dt;
        if (p.x > this.w + 15 || p.y > 95) {
          p.x = -12;
          p.y = 14 + Math.random() * 32;
        }
      }

      for (const w of this.walkers) {
        w.x += w.speed * w.dir * dt;
        if (w.x > 195) {
          w.x = -20;
        }
      }

      // Fish jump arc
      if (!this.fish.jumping) {
        this.fish.timer -= dt;
        if (this.fish.timer <= 0) {
          this.fish.jumping = true;
          this.fish.t = 0;
          this.fish.x = 228 + Math.random() * 44;
          this.ripples.push({ x: this.fish.x, y: 146, r: 2, life: 0.55, maxLife: 0.55 });
        }
      } else {
        this.fish.t += dt * 1.45;
        if (this.fish.t >= 1) {
          this.fish.jumping = false;
          this.fish.timer = 2.0 + Math.random() * 2.2;
          this.ripples.push({ x: this.fish.x + 14, y: 146, r: 2, life: 0.6, maxLife: 0.6 });
        }
      }

      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const rp = this.ripples[i];
        rp.life -= dt;
        rp.r += 14 * dt;
        if (rp.life <= 0) this.ripples.splice(i, 1);
      }
    }

    drawCloud(ctx, x, y, w) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      ctx.fillStyle = "#e8f6ff";
      ctx.fillRect(ix + 4, iy + 6, w - 8, 6);
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ix + 2, iy + 3, w - 4, 6);
      ctx.fillRect(ix + 7, iy, Math.round(w * 0.55), 5);
      ctx.fillRect(ix + Math.round(w * 0.45), iy + 1, Math.round(w * 0.35), 4);
    }

    drawFish(ctx, x, y, goingDown) {
      const ix = Math.round(x);
      const iy = Math.round(y);
      // Cute 8x5 orange-gold pixel koi fish
      ctx.fillStyle = "#3d2314";
      ctx.fillRect(ix - 1, iy - 1, 9, 6);
      ctx.fillStyle = "#ff8a1f";
      ctx.fillRect(ix, iy, 6, 4);
      ctx.fillStyle = "#ffd84d";
      ctx.fillRect(ix + 2, iy + 1, 3, 2);
      // Tail
      ctx.fillStyle = "#e84558";
      ctx.fillRect(ix - 2, iy + (goingDown ? 0 : 1), 2, 3);
      // Eye
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(ix + 5, iy + 1, 1, 1);
    }

    draw(now) {
      if (!this.active) return;
      const ctx = this.ctx;
      ctx.imageSmoothingEnabled = false;

      // 1. Warm sunrise-morning pixel sky bands
      const skyBands = [
        [0, 26, "#66b8f2"],
        [26, 26, "#88ccf7"],
        [52, 24, "#b2e2fc"],
        [76, 20, "#ffeec2"],
      ];
      for (const [y, h, col] of skyBands) {
        ctx.fillStyle = col;
        ctx.fillRect(0, y, this.w, h);
      }

      // Warm pixel sun
      ctx.fillStyle = "rgba(255, 242, 168, 0.35)";
      ctx.fillRect(264, 14, 24, 24);
      ctx.fillStyle = "#ffe66d";
      ctx.fillRect(268, 18, 16, 16);
      ctx.fillStyle = "#fff9c4";
      ctx.fillRect(271, 21, 10, 10);

      // 2. Drifting pixel clouds
      for (const c of this.clouds) this.drawCloud(ctx, c.x, c.y, c.w);

      // Blowing exam slips ("F") drifting away from city life!
      for (const p of this.papers) {
        const px = Math.round(p.x);
        const py = Math.round(p.y);
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(px, py, 6, 7);
        ctx.fillStyle = "#e84558";
        ctx.fillRect(px + 2, py + 1, 2, 1);
        ctx.fillRect(px + 2, py + 2, 1, 3);
        ctx.fillRect(px + 2, py + 3, 2, 1);
      }

      // 3. Distant rolling hills
      ctx.fillStyle = "#5aa643";
      for (let x = 0; x < this.w; x += 2) {
        const hillY = 88 + Math.round(Math.sin(x / 36) * 8 + Math.cos(x / 19) * 4);
        ctx.fillRect(x, hillY, 2, 30);
      }
      ctx.fillStyle = "#72bf4d";
      ctx.fillRect(0, 98, this.w, 82);

      // 4. Midground pixel pine trees & cozy farmhouse + red barn
      const pine = this.atlas.get("pine_tree");
      if (pine) {
        for (const tx of [6, 22, 42, 128, 186, 294]) {
          ctx.drawImage(pine, tx, 78, 16, 24);
        }
      }

      // Farmhouse on left-mid
      const drawTile = (name, x, y) => {
        const sp = this.atlas.get(name);
        if (sp) ctx.drawImage(sp, x, y, sp.width, sp.height);
      };
      drawTile("house_roof_l", 64, 74);
      drawTile("house_roof_m", 80, 74);
      drawTile("house_roof_r", 96, 74);
      drawTile("house_wall_l", 64, 90);
      drawTile("house_wall_door", 80, 90);
      drawTile("house_wall_r", 96, 90);

      // Red Barn on right-mid
      drawTile("barn_roof_l", 224, 74);
      drawTile("barn_roof_m", 240, 74);
      drawTile("barn_roof_r", 256, 74);
      drawTile("barn_wall_l", 224, 90);
      drawTile("barn_wall_door", 240, 90);
      drawTile("barn_wall_r", 256, 90);

      // 5. Country dirt road across middle
      for (let x = 0; x < this.w; x += 16) {
        drawTile((x / 16) % 2 === 0 ? "dirt_road_0" : "dirt_road_1", x, 114);
      }

      // 6. Left foreground: Lush vegetable garden patch
      for (let c = 0; c < 4; c++) {
        drawTile("fence_h", 14 + c * 16, 128);
        drawTile("soil_wet", 14 + c * 16, 144);
        drawTile("soil_dry", 14 + c * 16, 160);
      }
      const bob = Math.round(Math.sin(now / 260));
      drawTile("radish_3", 14, 142 + bob);
      drawTile("carrot_3", 30, 142 - bob);
      drawTile("pumpkin_3", 46, 142 + bob);
      drawTile("radish_3", 62, 142 - bob);
      drawTile("carrot_3", 14, 158);
      drawTile("pumpkin_3", 30, 158);
      drawTile("radish_2", 46, 158);
      drawTile("crop_sprout", 62, 158);

      // Cute chicken & sheep near center grass
      const cf = Math.floor(now / 300) % 2;
      drawTile(`chicken_${cf}`, 110, 144);
      drawTile(`sheep_${(cf + 1) % 2}`, 144, 142);

      // 7. Right foreground: Sparkling Fish Pond ("Nuôi cá"!)
      ctx.fillStyle = "#5c3b24";
      ctx.fillRect(202, 134, 96, 36);
      ctx.fillStyle = "#7d4e2d";
      ctx.fillRect(204, 136, 92, 32);
      ctx.fillStyle = "#298ad4";
      ctx.fillRect(206, 138, 88, 28);
      ctx.fillStyle = "#48b2f0";
      ctx.fillRect(208, 140, 84, 22);

      // Water shimmer lines
      const shim = Math.floor(now / 360) % 2;
      ctx.fillStyle = "#b8ebff";
      ctx.fillRect(216 + shim * 4, 144, 10, 1);
      ctx.fillRect(256 - shim * 3, 156, 12, 1);
      ctx.fillRect(232 + shim * 2, 160, 8, 1);

      // Pond ripples
      for (const rp of this.ripples) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, rp.life / rp.maxLife) * 0.85;
        ctx.strokeStyle = "#d9f5ff";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(Math.round(rp.x), Math.round(rp.y), Math.round(rp.r), Math.round(rp.r * 0.45), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Jumping pixel fish!
      if (this.fish.jumping) {
        const t = this.fish.t;
        const fx = this.fish.x + t * 14;
        const fy = 146 - Math.sin(t * Math.PI) * 20;
        this.drawFish(ctx, fx, fy, t > 0.5);
      }

      // Wooden pier / fishing dock edge
      ctx.fillStyle = "#422614";
      ctx.fillRect(194, 146, 16, 10);
      ctx.fillStyle = "#b87a4b";
      ctx.fillRect(195, 147, 14, 8);
      ctx.fillStyle = "#dea471";
      ctx.fillRect(195, 147, 14, 2);

      // 8. Chibi Male & Female Farmers walking happily on the country road!
      const walkFrame = Math.floor(now / 190) % 4;
      for (const w of this.walkers) {
        const sp = this.atlas.getFarmerFrame(w.gender, "right", "walk", walkFrame, false);
        ctx.drawImage(sp, Math.round(w.x), 104, 16, 24);
      }

      // 9. Delivery Truck parked on the right road
      const truckSp = this.atlas.get("truck_loaded_r_0");
      if (truckSp) ctx.drawImage(truckSp, 268, 111, 32, 16);

      // Subtle vignette at top/bottom so the title panel pops cleanly
      const gradTop = ctx.createLinearGradient(0, 0, 0, 56);
      gradTop.addColorStop(0, "rgba(28, 18, 10, 0.35)");
      gradTop.addColorStop(1, "rgba(28, 18, 10, 0)");
      ctx.fillStyle = gradTop;
      ctx.fillRect(0, 0, this.w, 56);
    }
  }

  window.TitleScreenScene = TitleScreenScene;
})();
