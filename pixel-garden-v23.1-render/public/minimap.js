/**
 * Pixel Garden v9 - Dynamic Offscreen Cached Mini-map (Plots, Livestock, Fish Pond & Delivery Truck) (Plots, Livestock & Delivery Truck) & Fullscreen Map (Key M)
 * Automatically rebuilds static terrain whenever land/road zones are unlocked!
 */
(() => {
  "use strict";

  class MiniMapRenderer {
    constructor(farmMap) {
      this.map = farmMap;
      this.smallScale = 4;  // 40x30 -> 160x120
      this.largeScale = 10; // 40x30 -> 400x300
      this.rebuild();
    }

    rebuild() {
      this.staticSmall = this.buildStaticLayer(this.smallScale);
      this.staticLarge = this.buildStaticLayer(this.largeScale);
    }

    getTileColor(col, row) {
      const inWestPasture = col >= 5 && col <= 12 && row >= 10 && row <= 17;
      const inEastArea = col >= 26 && col <= 31 && row >= 10 && row <= 18;
      const isHouse = col >= 17 && col <= 19 && row >= 6 && row <= 7;
      const isBarn = this.map.hasZone("west_pasture") && col >= 6 && col <= 8 && row >= 9 && row <= 10;
      const isGreenhouseWall = col >= 4 && col <= 9 && row >= 4 && row <= 7 && (col === 4 || col === 9 || row === 4 || row === 7);
      const isWorkshop = this.map.hasZone("workshop") && col >= 11 && col <= 13 && row >= 6 && row <= 7;
      const isWardrobe = col === 21 && row === 7;
      const isMailbox = col === 16 && row === 8;
      const isPetHouse = col === 20 && row === 7;
      const isFestival = col === 15 && row === 20;
      const isOrderBoard = col === 17 && row === 20;
      const isShippingBin = col === 22 && row === 20;
      const isGreenStall = row === 24 && col >= 13 && col <= 15;
      const isRedStall = row === 24 && col >= 18 && col <= 20;
      const isGoldStall = row === 24 && col >= 23 && col <= 25;

      if (isHouse || isBarn) return "#d94e45";
      if (isGreenhouseWall) return "#7de2d1";
      if (isWorkshop) return "#3b82d6";
      if (isGreenStall) return "#4eb842";
      if (isRedStall) return "#e85d52";
      if (isGoldStall) return "#f0b83a";
      if (isWardrobe || isPetHouse) return "#f0b84d";
      if (isFestival) return "#ffe64d";
      if (isOrderBoard) return "#ff8a1f";
      if (isMailbox) return this.map.graduated ? "#ffe64d" : "#e84558";
      if (isShippingBin) return "#3b82d6";

      const g = this.map.ground[row][col];
      if (g === "water_0" || g === "water_1" || g === "water_lily") return "#298ad4";
      if (g === "pier_plank") return "#d9a066";
      if (g.startsWith("stone_road")) return "#b5b0a6";
      if (g.startsWith("dirt_road")) return "#d9b37c";
      if (g === "market_tile") return "#c7c1b6";
      if (g === "path_stone") return "#b8b2a6";
      if (g === "weed_patch") return "#8a7a4f";

      if (this.map.isSolidTile(col, row)) {
        if (row <= 1 || row >= this.map.rows - 2 || col <= 1 || col >= this.map.cols - 2) {
          return "#2f6b24";
        }
        if (inWestPasture || inEastArea) return "#8c5c38";
        return "#4a8a35";
      }

      if (inWestPasture) return "#8cd461";
      return "#6eb846";
    }

    buildStaticLayer(px) {
      const c = document.createElement("canvas");
      c.width = this.map.cols * px;
      c.height = this.map.rows * px;
      const ctx = c.getContext("2d");
      ctx.imageSmoothingEnabled = false;

      for (let r = 0; r < this.map.rows; r++) {
        for (let col = 0; col < this.map.cols; col++) {
          ctx.fillStyle = this.getTileColor(col, r);
          ctx.fillRect(col * px, r * px, px, px);
        }
      }

      ctx.strokeStyle = "rgba(58, 35, 20, 0.55)";
      ctx.lineWidth = Math.max(1, Math.floor(px / 4));
      ctx.strokeRect(5 * px, 10 * px, 8 * px, 8 * px);
      ctx.strokeRect(26 * px, 10 * px, 6 * px, 9 * px);

      ctx.strokeStyle = "#5c361d";
      ctx.strokeRect(16 * px, 11 * px, 6 * px, 5 * px);

      return c;
    }

    drawOverlay(ctx, px, livePlots, liveAnimals, animalHerd, livePondFish, fishPond, truck, liveShipment, player, cameraRect, now, showLabels = false, companionPets = null) {
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(px === this.smallScale ? this.staticSmall : this.staticLarge, 0, 0);

      // 1. Live unlocked plots (12, 24, or 36 plots!)
      if (livePlots) {
        for (const plot of livePlots) {
          const { col, row } = this.map.slotToTile(plot.slot_index);
          ctx.fillStyle = plot.is_watered ? "#57361f" : "#b87e51";
          ctx.fillRect(col * px, row * px, px, px);

          if (plot.crop_type) {
            if (plot.has_pest) {
              const pulse = Math.floor(now / 150) % 2 === 0;
              ctx.fillStyle = pulse ? "#ff1744" : "#ffe64d";
              ctx.fillRect(col * px, row * px, px, px);
            } else if (plot.ready) {
              const pulse = Math.floor(now / 300) % 2 === 0;
              ctx.fillStyle = pulse ? "#ffe64d" : "#ffaa1f";
              ctx.fillRect(col * px + 1, row * px + 1, Math.max(2, px - 2), Math.max(2, px - 2));
            } else if (!plot.is_watered) {
              ctx.fillStyle = "#5cc8ff";
              ctx.fillRect(col * px + 1, row * px + 1, Math.max(2, px - 2), Math.max(2, px - 2));
            } else {
              ctx.fillStyle = plot.fertilized ? "#b4f078" : "#7ef048";
              ctx.fillRect(col * px + 1, row * px + 1, Math.max(2, px - 2), Math.max(2, px - 2));
            }
          }
        }
      }

      // 1.5 Live animals in West Pasture
      if (liveAnimals && animalHerd) {
        const dotSize = px === this.smallScale ? 3 : 6;
        for (const a of liveAnimals) {
          const ent = animalHerd.entities.get(a.id);
          if (!ent) continue;
          const ax = Math.round(ent.x * px - dotSize / 2);
          const ay = Math.round(ent.y * px - dotSize / 2);
          if (a.ready) {
            const pulse = Math.floor(now / 280) % 2 === 0;
            ctx.fillStyle = pulse ? "#ffe64d" : "#ff8c24";
          } else if (!a.is_fed) {
            ctx.fillStyle = "#ff8596";
          } else {
            ctx.fillStyle = "#fff6e3";
          }
          ctx.fillRect(ax, ay, dotSize, dotSize);
        }
      }

      // 1.65 Live swimming fish in North Pond
      if (livePondFish && fishPond) {
        const dotSize = px === this.smallScale ? 3 : 6;
        for (const f of livePondFish) {
          const ent = fishPond.entities.get(f.id);
          if (!ent) continue;
          const fx = Math.round(ent.x * px - dotSize / 2);
          const fy = Math.round(ent.y * px - dotSize / 2);
          if (f.ready) {
            const pulse = Math.floor(now / 260) % 2 === 0;
            ctx.fillStyle = pulse ? "#ffe64d" : "#ff8c24";
          } else if (!f.is_fed) {
            ctx.fillStyle = "#ff8596";
          } else {
            ctx.fillStyle = "#b8ebff";
          }
          ctx.fillRect(fx, fy, dotSize, dotSize);
        }
      }

      // 1.75 Delivery Truck moving blue marker along village road!
      if (truck && truck.visible) {
        const tw = px === this.smallScale ? 8 : 16;
        const th = px === this.smallScale ? 4 : 8;
        const tx = Math.round(truck.x * px - tw / 2);
        const ty = Math.round((truck.y - 0.3) * px - th / 2);
        ctx.fillStyle = "#1b2838";
        ctx.fillRect(tx - 1, ty - 1, tw + 2, th + 2);
        if (liveShipment && liveShipment.arrived) {
          const flash = Math.floor(now / 250) % 2 === 0;
          ctx.fillStyle = flash ? "#ffe64d" : "#38b6ff";
        } else {
          ctx.fillStyle = "#38b6ff";
        }
        ctx.fillRect(tx, ty, tw, th);
      }

      // 2. Camera viewport rectangle
      if (cameraRect) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.lineWidth = px === this.smallScale ? 1.5 : 2;
        ctx.strokeRect(
          Math.round(cameraRect.col * px),
          Math.round(cameraRect.row * px),
          Math.round(cameraRect.cols * px),
          Math.round(cameraRect.rows * px)
        );
      }

      // 2.5 Companion Pets bright amber dots
      if (companionPets && companionPets.entities) {
        const pSize = px === this.smallScale ? 3 : 6;
        for (const ent of companionPets.entities.values()) {
          const sx = Math.round(ent.x * px - pSize / 2);
          const sy = Math.round(ent.y * px - pSize / 2);
          ctx.fillStyle = "#3d2314";
          ctx.fillRect(sx - 1, sy - 1, pSize + 2, pSize + 2);
          ctx.fillStyle = ent.pet_type === "dog" ? "#ffb85c" : "#ff8596";
          ctx.fillRect(sx, sy, pSize, pSize);
        }
      }

      // 3. Player blinking dot
      if (player) {
        const blink = Math.floor(now / 360) % 2 === 0;
        const size = px === this.smallScale ? 5 : 8;
        const sx = Math.round(player.x * px - size / 2);
        const sy = Math.round(player.y * px - size / 2);
        ctx.fillStyle = "#2b170b";
        ctx.fillRect(sx - 1, sy - 1, size + 2, size + 2);
        ctx.fillStyle = blink ? "#ffffff" : (player.gender === "female" ? "#ff7aa8" : "#5cc8ff");
        ctx.fillRect(sx, sy, size, size);
      }

      // 4. Zone labels on Fullscreen Map
      if (showLabels) {
        ctx.font = "bold 12px Courier New, monospace";
        ctx.textAlign = "center";
        for (const z of this.map.zones) {
          const zx = Math.round(z.col * px);
          const zy = Math.round(z.row * px);
          ctx.fillStyle = "rgba(42, 24, 12, 0.82)";
          const w = ctx.measureText(z.name).width + 10;
          ctx.fillRect(zx - w / 2, zy - 12, w, 16);
          ctx.fillStyle = z.color;
          ctx.fillText(z.name, zx, zy);
        }
      }
    }
  }

  window.MiniMapRenderer = MiniMapRenderer;
})();
