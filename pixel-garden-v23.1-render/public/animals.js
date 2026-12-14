/**
 * Pixel Garden v6 - Cute Wandering Livestock AI (Chicken, Sheep, Cow)
 */
(() => {
  "use strict";

  const PRODUCT_ICON = {
    chicken: "prod_egg",
    sheep: "prod_wool",
    cow: "prod_milk",
  };

  class AnimalHerd {
    constructor(farmMap) {
      this.map = farmMap;
      // Map<animalId, { id, animal_type, x, y, facing, state, timer, tx, ty, animTimer, hopPhase, hearts: [] }>
      this.entities = new Map();
    }

    syncFromServer(serverAnimals) {
      const activeIds = new Set();
      const b = this.map.pastureBounds;

      for (const a of (serverAnimals || [])) {
        activeIds.add(a.id);
        if (!this.entities.has(a.id)) {
          // Deterministic pleasant initial spread inside West Pasture
          const seed = (a.id * 97 + 13) % 100;
          const x = b.minX + 0.5 + ((seed % 10) / 10) * (b.maxX - b.minX - 1.0);
          const y = b.minY + 0.4 + ((Math.floor(seed / 10)) / 10) * (b.maxY - b.minY - 0.8);
          this.entities.set(a.id, {
            id: a.id,
            animal_type: a.animal_type,
            x,
            y,
            facing: seed % 2 === 0 ? "right" : "left",
            state: "idle",
            timer: 0.8 + (seed % 5) * 0.45,
            tx: x,
            ty: y,
            animTimer: 0,
            frame: 0,
            hearts: [],
          });
        }
      }

      for (const id of Array.from(this.entities.keys())) {
        if (!activeIds.has(id)) this.entities.delete(id);
      }
    }

    spawnHearts(animalId, count = 4) {
      const ent = this.entities.get(animalId);
      if (!ent) return;
      for (let i = 0; i < count; i++) {
        ent.hearts.push({
          ox: (Math.random() - 0.5) * 18,
          oy: -10 - Math.random() * 8,
          vy: -22 - Math.random() * 14,
          life: 0.85 + Math.random() * 0.35,
          maxLife: 1.2,
        });
      }
    }

    update(dt) {
      const b = this.map.pastureBounds;
      for (const ent of this.entities.values()) {
        // Update floating heart emojis/sprites
        for (let i = ent.hearts.length - 1; i >= 0; i--) {
          const h = ent.hearts[i];
          h.oy += h.vy * dt;
          h.life -= dt;
          if (h.life <= 0) ent.hearts.splice(i, 1);
        }

        ent.timer -= dt;
        const speed = ent.animal_type === "chicken" ? 1.25 : (ent.animal_type === "sheep" ? 0.95 : 0.78);

        if (ent.state === "idle") {
          ent.frame = 0;
          if (ent.timer <= 0) {
            // Pick a new random walkable target inside the pasture
            let nx = b.minX + Math.random() * (b.maxX - b.minX);
            let ny = b.minY + Math.random() * (b.maxY - b.minY);
            // Avoid hay bale at (6, 16)
            if (nx < 7.2 && ny > 15.2) nx = 7.6;
            ent.tx = nx;
            ent.ty = ny;
            ent.state = "walk";
            ent.timer = 2.0 + Math.random() * 2.5;
          }
        } else {
          const dx = ent.tx - ent.x;
          const dy = ent.ty - ent.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.12 || ent.timer <= 0) {
            ent.state = "idle";
            ent.timer = 1.6 + Math.random() * 3.0;
          } else {
            const vx = (dx / dist) * speed * dt;
            const vy = (dy / dist) * speed * dt;
            if (Math.abs(dx) > 0.02) ent.facing = dx >= 0 ? "right" : "left";
            if (this.map.isFootWalkable(ent.x + vx, ent.y + vy)) {
              ent.x += vx;
              ent.y += vy;
            } else {
              ent.state = "idle";
              ent.timer = 1.2;
            }
            ent.animTimer += dt;
            if (ent.animTimer >= 0.24) {
              ent.animTimer = 0;
              ent.frame = (ent.frame + 1) % 2;
            }
          }
        }
      }
    }

    findAtWorldTile(tx, ty) {
      let best = null;
      let bestDist = 0.72;
      for (const ent of this.entities.values()) {
        const d = Math.hypot(tx - ent.x, ty - (ent.y - 0.18));
        if (d < bestDist) {
          bestDist = d;
          best = ent;
        }
      }
      return best;
    }

    findNearestToPlayer(px, py, maxDist = 2.15) {
      let best = null;
      let bestDist = maxDist;
      for (const ent of this.entities.values()) {
        const d = Math.hypot(px - ent.x, py - ent.y);
        if (d < bestDist) {
          bestDist = d;
          best = ent;
        }
      }
      return best;
    }

    buildDrawItems(liveAnimalMap, atlas, tilePx, scale, cxOff, cyOff, now, hoveredAnimalId) {
      const items = [];
      for (const ent of this.entities.values()) {
        const live = liveAnimalMap.get(ent.id);
        if (!live) continue;

        items.push({
          sortY: ent.y,
          draw: (ctx) => {
            const spName = `${ent.animal_type}_${ent.frame}`;
            const sp = ent.facing === "left" ? atlas.getFlipped(spName) : atlas.get(spName);
            if (!sp) return;

            const drawSize = ent.animal_type === "cow" ? Math.round(tilePx * 1.15)
              : (ent.animal_type === "sheep" ? tilePx : Math.round(tilePx * 0.88));
            const sx = Math.round(ent.x * tilePx - drawSize / 2 - cxOff);
            const sy = Math.round(ent.y * tilePx - drawSize + 5 - cyOff);

            if (sx < -tilePx * 2 || sx > ctx.canvas.width + tilePx * 2 || sy < -tilePx * 2 || sy > ctx.canvas.height + tilePx * 2) {
              return;
            }

            // Subtle hover highlight ring under feet
            if (ent.id === hoveredAnimalId) {
              ctx.strokeStyle = "#fff6e3";
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.ellipse(
                Math.round(ent.x * tilePx - cxOff),
                Math.round(ent.y * tilePx - cyOff),
                Math.round(drawSize * 0.36),
                Math.round(drawSize * 0.16),
                0, 0, Math.PI * 2
              );
              ctx.stroke();
            }

            const bob = live.ready ? Math.round(Math.sin(now / 220 + ent.id) * 2) : 0;
            ctx.drawImage(sp, sx, sy + bob, drawSize, drawSize);

            // Status indicators above animal
            const cx = Math.round(ent.x * tilePx - cxOff);
            if (live.ready) {
              const prodIcon = atlas.get(PRODUCT_ICON[ent.animal_type]);
              const bubbleY = sy - 16 + Math.round(Math.sin(now / 240 + ent.id) * 2);
              // Cute golden speech bubble
              ctx.fillStyle = "#3d2314";
              ctx.fillRect(cx - 11, bubbleY - 1, 22, 20);
              ctx.fillStyle = "#fff6d1";
              ctx.fillRect(cx - 10, bubbleY, 20, 18);
              if (prodIcon) ctx.drawImage(prodIcon, cx - 8, bubbleY + 1, 16, 16);

              const spFrame = Math.floor(now / 280 + ent.id) % 2;
              const sparkle = atlas.get(spFrame === 0 ? "sparkle" : "sparkle_1");
              if (sparkle) ctx.drawImage(sparkle, cx + 6, bubbleY - 5, 13, 13);
            } else if (!live.is_fed) {
              const hungryIcon = atlas.get("icon_hungry");
              const bubbleY = sy - 14 + Math.round(Math.sin(now / 320 + ent.id) * 2);
              if (hungryIcon) ctx.drawImage(hungryIcon, cx - 10, bubbleY, 20, 20);
            } else {
              // Compact production progress bar under animal
              const barW = 30;
              const barH = 4;
              const bx = cx - barW / 2;
              const by = Math.round(ent.y * tilePx - cyOff + 3);
              ctx.fillStyle = "#3a2314";
              ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
              ctx.fillStyle = "#5c3b24";
              ctx.fillRect(bx, by, barW, barH);
              ctx.fillStyle = live.boosted ? "#b4f078" : "#ff8596";
              ctx.fillRect(bx, by, Math.round(barW * live.progress), barH);
            }

            // Floating hearts when fed!
            const heartSp = atlas.get("icon_heart");
            if (heartSp) {
              for (const h of ent.hearts) {
                ctx.save();
                ctx.globalAlpha = Math.max(0, h.life / h.maxLife);
                ctx.drawImage(heartSp, Math.round(cx + h.ox - 7), Math.round(sy + h.oy), 14, 14);
                ctx.restore();
              }
            }
          },
        });
      }
      return items;
    }
  }

  window.AnimalHerd = AnimalHerd;
})();
