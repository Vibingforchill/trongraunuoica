/**
 * Pixel Garden v12 - 40x30 Scrolling World Map with Village Order Board & Companion Pet House with North Fish Pond & Wooden Pier with Street Lamps & Cozy Night Windows with Delivery Truck Dock & Shipping Bin with West Livestock Pasture, East Expansion & Village Market
 */
(() => {
  "use strict";

  const MAP_COLS = 40;
  const MAP_ROWS = 30;
  const TILE = 16;

  class FarmMap {
    constructor() {
      this.cols = MAP_COLS;
      this.rows = MAP_ROWS;
      this.tileSize = TILE;
      this.unlocked = new Set();
      this.graduated = false;
      this.startupLevel = 0;

      this.ground = [];
      this.solid = [];
      this.props = [];
      this.interactables = [];

      // Walkable pasture bounds for animals (tile coordinates)
      this.pastureBounds = {
        minX: 6.3,
        maxX: 11.7,
        minY: 12.2,
        maxY: 16.5,
      };

      // Swimming bounds inside North Fish Pond (cols 27..32, rows 4..6)
      this.pondBounds = {
        minX: 27.6,
        maxX: 32.3,
        minY: 4.55,
        maxY: 6.45,
      };

      this.streetLamps = [
        { col: 6, row: 20 },
        { col: 11, row: 20 },
        { col: 27, row: 20 },
        { col: 33, row: 20 },
      ];

      this.lanterns = [
        { col: 15, row: 11 },
        { col: 22, row: 11 },
        { col: 13, row: 12 },
        { col: 14, row: 7 },
        { col: 25, row: 4 },
        { col: 12, row: 23 },
        { col: 16, row: 23 },
        { col: 21, row: 23 },
        { col: 26, row: 23 },
      ];

      this.zones = [
        { name: "Nhà Kính", col: 7.0, row: 5.5, color: "#7de2d1" },
        { name: "Xưởng Bếp Quê", col: 12.5, row: 6.5, color: "#ffb85c" },
        { name: "Nhà Gỗ", col: 18.5, row: 6.5, color: "#ffd84d" },
        { name: "Ao Cá Bắc", col: 29.8, row: 5.2, color: "#5cc8ff" },
        { name: "Vườn Chính", col: 19, row: 13.5, color: "#b4f078" },
        { name: "Chuồng Trại Tây", col: 8.5, row: 14, color: "#ffccd4" },
        { name: "Khu Đông (Mở rộng)", col: 29, row: 14, color: "#ffe0a3" },
        { name: "Lễ Hội Làng", col: 15.5, row: 20.2, color: "#ffe66d" },
        { name: "Bến Xe Vận Chuyển", col: 23.5, row: 20.6, color: "#5cc8ff" },
        { name: "Chợ Làng (3 Sạp)", col: 19, row: 24.5, color: "#ffccd4" },
      ];

      this.buildWorld();
    }

    setGraduated(flag) {
      const next = !!flag;
      if (next === this.graduated) return false;
      this.graduated = next;
      this.buildWorld();
      return true;
    }

    setStartupLevel(lvl) {
      const next = Math.max(0, Math.min(3, parseInt(lvl || 0, 10)));
      if (next === this.startupLevel) return false;
      this.startupLevel = next;
      this.buildWorld();
      return true;
    }

    hasZone(key) {
      return this.unlocked.has(key);
    }

    applyUnlockedZones(zoneList) {
      const nextSet = new Set(zoneList || []);
      let changed = nextSet.size !== this.unlocked.size;
      if (!changed) {
        for (const z of nextSet) {
          if (!this.unlocked.has(z)) {
            changed = true;
            break;
          }
        }
      }
      if (!changed) return false;
      this.unlocked = nextSet;
      this.buildWorld();
      return true;
    }

    buildWorld() {
      this.ground = [];
      this.solid = [];
      this.props = [];
      this.interactables = [];

      const hasGreenhouse = this.hasZone("greenhouse");
      const hasWorkshop = this.hasZone("workshop");
      const hasPond = this.hasZone("north_pond");
      const hasWest = this.hasZone("west_pasture");
      const hasEast1 = this.hasZone("east_1");
      const hasEast2 = this.hasZone("east_2");
      const hasStoneRoad = this.hasZone("stone_road");

      for (let r = 0; r < MAP_ROWS; r++) {
        const gRow = [];
        const sRow = [];
        for (let c = 0; c < MAP_COLS; c++) {
          const h = (r * 37 + c * 19 + 7) % 17;
          let tile = "grass_0";
          if (h === 0) tile = "grass_flower_pink";
          else if (h === 4) tile = "grass_flower_daisy";
          else if (h === 8) tile = "grass_tuft";
          else if (h === 12) tile = "grass_pebble";
          else if (h % 2 === 0) tile = "grass_1";
          gRow.push(tile);
          sRow.push(false);
        }
        this.ground.push(gRow);
        this.solid.push(sRow);
      }

      // 1. Southern village road (rows 21..22)
      for (let r = 21; r <= 22; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
          if (hasStoneRoad) {
            this.ground[r][c] = (r + c) % 2 === 0 ? "stone_road_0" : "stone_road_1";
          } else {
            this.ground[r][c] = (r + c) % 2 === 0 ? "dirt_road_0" : "dirt_road_1";
          }
        }
      }

      // 2. Market Plaza cobblestone floor
      for (let r = 23; r <= 25; r++) {
        for (let c = 12; c <= 26; c++) {
          this.ground[r][c] = "market_tile";
        }
      }

      // 3. Stone pathways connecting Farmhouse -> Wardrobe -> Garden -> Pastures -> Market
      const stoneTiles = [
        [17, 8], [18, 8], [18, 9], [18, 10], [19, 9], [19, 10],
        [20, 8], [21, 8],
        [18, 11], [19, 11],
        [18, 15], [19, 15],
        [18, 16], [19, 16], [18, 17], [19, 17],
        [18, 18], [19, 18], [18, 19], [19, 19], [18, 20], [19, 20], [20, 20], [22, 20],
      ];
      if (hasWorkshop) {
        // Stone courtyard connecting Mailbox (16, 8) -> Artisan Workshop door (12, 8)
        for (let c = 12; c <= 15; c++) stoneTiles.push([c, 8]);
        stoneTiles.push([12, 9], [13, 9], [14, 9], [15, 9], [16, 9], [17, 9]);
      }
      if (hasGreenhouse) {
        // Stone path connecting Greenhouse doorway (6..7, 7) -> row 8 walkway -> Farmhouse
        for (let c = 6; c <= 16; c++) stoneTiles.push([c, 8]);
        stoneTiles.push([6, 7], [7, 7]);
      }
      if (hasPond) {
        // Stone path from Wardrobe (21, 8) -> North Pond Pier (24, 5)
        for (let c = 21; c <= 24; c++) stoneTiles.push([c, 8]);
        for (let r = 5; r <= 8; r++) stoneTiles.push([24, r]);
      }
      if (hasWest) {
        // Direct stone path from Starter Garden West Gate -> West Pasture Gate
        for (let c = 11; c <= 16; c++) stoneTiles.push([c, 13]);
        stoneTiles.push([12, 14], [13, 14]);
      }
      if (hasEast1) {
        for (let c = 21; c <= 26; c++) stoneTiles.push([c, 13]);
      }
      if (hasEast2) {
        for (let c = 27; c <= 30; c++) stoneTiles.push([c, 14]);
        stoneTiles.push([25, 14], [25, 15], [25, 16], [26, 16]);
      }
      for (const [c, r] of stoneTiles) {
        this.ground[r][c] = "path_stone";
      }

      // 4. Outer forest border
      for (let r = 0; r < MAP_ROWS; r++) {
        for (let c = 0; c < MAP_COLS; c++) {
          const isRoadExit = (r === 21 || r === 22) && (c <= 1 || c >= MAP_COLS - 2);
          if (isRoadExit) continue;

          if (r <= 1 || r >= MAP_ROWS - 2 || c <= 1 || c >= MAP_COLS - 2) {
            this.solid[r][c] = true;
            if ((r + c) % 2 === 0) {
              this.addProp("pine_tree", c, r, 1.5, true);
            } else {
              this.addProp("bush", c, r, 1, false);
            }
          }
        }
      }
      const extraTrees = [
        [3, 3], [5, 2], [9, 3], [13, 3], [24, 3], [35, 3], [35, 6],
        [3, 25], [6, 26], [10, 26], [28, 26], [33, 26], [36, 25],
      ];
      for (const [c, r] of extraTrees) {
        this.solid[r][c] = true;
        this.addProp("pine_tree", c, r, 1.5, true);
      }

      // 5. Farmhouse (cols 17..19, rows 6..7) — upgrades to Golden Roof at Startup Lv.2+!
      const roofPfx = this.startupLevel >= 2 ? "house_gold_roof" : "house_roof";
      this.addProp(`${roofPfx}_l`, 17, 6, 1, false, 7.9);
      this.addProp(`${roofPfx}_m`, 18, 6, 1, false, 7.9);
      this.addProp(`${roofPfx}_r`, 19, 6, 1, false, 7.9);
      this.addProp("house_wall_l", 17, 7, 1, false, 7.95);
      this.addProp("house_wall_door", 18, 7, 1, false, 7.95);
      this.addProp("house_wall_r", 19, 7, 1, false, 7.95);
      for (let r = 6; r <= 7; r++) {
        for (let c = 17; c <= 19; c++) this.solid[r][c] = true;
      }

      // 5.5 Companion Pet House next to Farmhouse (col 20, row 7) — V12!
      this.addProp("pet_house", 20, 7, 1, false);
      this.solid[7][20] = true;
      this.interactables.push({
        id: "pet_house",
        type: "pets",
        col: 20,
        row: 7,
        standCol: 20.5,
        standRow: 8.55,
        prompt: "[E] Ổ Thú Cưng — Cậu Vàng & Mèo Mướp [P]",
      });

      // 6. Wardrobe next to farmhouse
      this.addProp("wardrobe", 21, 7, 1, false);
      this.solid[7][21] = true;
      this.interactables.push({
        id: "wardrobe",
        type: "wardrobe",
        col: 21,
        row: 7,
        standCol: 21.5,
        standRow: 8.6,
        prompt: "[E] Tủ Đồ (Đổi Nam/Nữ)",
      });

      this.addProp("bush", 16, 7, 1, false);
      this.solid[7][16] = true;
      this.addProp("bush", 22, 7, 1, false);
      this.solid[7][22] = true;

      // 6.5 University Debt Mailbox in front yard (col 16, row 8) — V10!
      this.addProp(this.graduated ? "mailbox_done" : "mailbox_new", 16, 8, 1, false);
      this.solid[8][16] = true;
      this.interactables.push({
        id: "mailbox_debt",
        type: "debts",
        col: 16,
        row: 8,
        standCol: 17.25,
        standRow: 8.65,
        prompt: this.graduated
          ? "[E] Hòm Thư & Bằng Tốt Nghiệp 🎓"
          : "[E] Hòm Thư — Bảng Nợ Môn Đại Học [G]",
      });

      // 6.6 GREENHOUSE (V15 — cols 4..9, rows 4..7, inner plots cols 5..8, rows 5..6 = slots 36..43)
      for (let c = 4; c <= 9; c++) {
        const isCorner = c === 4 || c === 9;
        this.addProp(isCorner ? "greenhouse_corner" : "greenhouse_wall_h", c, 4, 1, false);
        this.solid[4][c] = true;

        const isDoor = hasGreenhouse && (c === 6 || c === 7);
        if (!isDoor) {
          this.addProp(isCorner ? "greenhouse_corner" : "greenhouse_wall_h", c, 7, 1, false);
          this.solid[7][c] = true;
        }
      }
      for (let r = 5; r <= 6; r++) {
        this.addProp("greenhouse_wall_v", 4, r, 1, false);
        this.solid[r][4] = true;
        this.addProp("greenhouse_wall_v", 9, r, 1, false);
        this.solid[r][9] = true;
      }
      if (!hasGreenhouse) {
        for (let r = 5; r <= 6; r++) {
          for (let c = 5; c <= 8; c++) {
            this.ground[r][c] = "weed_patch";
            this.solid[r][c] = true;
          }
        }
        this.addProp("for_sale_sign", 10, 7, 1, false);
        this.solid[7][10] = true;
        this.interactables.push({
          id: "unlock_greenhouse",
          type: "unlock_zone",
          zoneKey: "greenhouse",
          col: 10,
          row: 7,
          standCol: 10.5,
          standRow: 8.4,
          prompt: "[E] Xây Nhà Kính (+8 ô miễn sâu & thời tiết • 450 xu)",
        });
      }

      // 6.75 ARTISAN WORKSHOP & COUNTRY KITCHEN (V11 — cols 11..13, rows 6..7)
      if (hasWorkshop) {
        this.addProp("workshop_roof_l", 11, 6, 1, false, 7.9);
        this.addProp("workshop_roof_m", 12, 6, 1, false, 7.9);
        this.addProp("workshop_roof_r", 13, 6, 1, false, 7.9);
        this.addProp("workshop_wall_l", 11, 7, 1, false, 7.95);
        this.addProp("workshop_wall_door", 12, 7, 1, false, 7.95);
        this.addProp("workshop_wall_r", 13, 7, 1, false, 7.95);
        for (let r = 6; r <= 7; r++) {
          for (let c = 11; c <= 13; c++) this.solid[r][c] = true;
        }
        this.interactables.push({
          id: "artisan_workshop",
          type: "workshop",
          cols: [11, 12, 13],
          col: 12,
          row: 7,
          standCol: 12.5,
          standRow: 8.35,
          prompt: "[E] Xưởng Chế Biến & Bếp Quê [C]",
        });
      } else {
        this.addProp("for_sale_sign", 13, 7, 1, false);
        this.solid[7][13] = true;
        this.interactables.push({
          id: "unlock_workshop",
          type: "unlock_zone",
          zoneKey: "workshop",
          col: 13,
          row: 7,
          standCol: 13.5,
          standRow: 8.45,
          prompt: "[E] Xây Xưởng Chế Biến & Bếp Quê (260 xu • Tặng Canh Buff!)",
        });
      }

      // 7. Starter Garden Fence (cols 16..21, rows 11..15)
      for (let c = 16; c <= 21; c++) {
        const isGate = c === 18 || c === 19;
        const isPost = c === 16 || c === 21;
        this.addProp(isPost ? "fence_post" : (isGate ? "fence_gate" : "fence_h"), c, 11, 1, false);
        if (!isGate) this.solid[11][c] = true;
        this.addProp(isPost ? "fence_post" : (isGate ? "fence_gate" : "fence_h"), c, 15, 1, false);
        if (!isGate) this.solid[15][c] = true;
      }
      for (let r = 12; r <= 14; r++) {
        if (hasWest && r === 13) {
          // Open West gate towards Pasture!
        } else {
          this.addProp("fence_v", 16, r, 1, false);
          this.solid[r][16] = true;
        }
        if (hasEast1 && r === 13) {
          // Open East gate towards East Expansion!
        } else {
          this.addProp("fence_v", 21, r, 1, false);
          this.solid[r][21] = true;
        }
      }

      // Well & Water Barrel
      this.addProp("well", 15, 12, 1, false);
      this.solid[12][15] = true;
      this.addProp("water_barrel", 15, 14, 1, false);
      this.solid[14][15] = true;

      // 7.5 NORTH FISH POND & WOODEN PIER (V9 — cols 27..32, rows 4..6)
      const lilyCoords = new Set(["28,4", "31,6", "32,4"]);
      for (let r = 4; r <= 6; r++) {
        for (let c = 27; c <= 32; c++) {
          this.ground[r][c] = lilyCoords.has(`${c},${r}`) ? "water_lily" : ((r + c) % 2 === 0 ? "water_0" : "water_1");
          this.solid[r][c] = true;
        }
      }

      // Decorative natural border bushes & wooden fences around pond corners
      for (let c = 26; c <= 33; c++) {
        if (c === 26 || c === 33) {
          this.addProp("fence_post", c, 3, 1, false);
          this.solid[3][c] = true;
          this.addProp("fence_post", c, 7, 1, false);
          this.solid[7][c] = true;
        } else {
          this.addProp("fence_h", c, 3, 1, false);
          this.solid[3][c] = true;
          this.addProp("fence_h", c, 7, 1, false);
          this.solid[7][c] = true;
        }
      }
      for (let r = 4; r <= 6; r++) {
        this.addProp("fence_v", 33, r, 1, false);
        this.solid[r][33] = true;
        if (!hasPond) {
          this.addProp("fence_v", 26, r, 1, false);
          this.solid[r][26] = true;
        } else if (r !== 5) {
          this.addProp("fence_v", 26, r, 1, false);
          this.solid[r][26] = true;
        }
      }

      if (hasPond) {
        // Walkable Wooden Fishing Pier leading onto the pond (col 25..26, row 5)
        this.ground[5][25] = "pier_plank";
        this.ground[5][26] = "pier_plank";
        this.solid[5][25] = false;
        this.solid[5][26] = false;

        // Pier Fishing Spot (clicking water tile 27,5 or standing at 26,5 pressing E!)
        this.interactables.push({
          id: "fishing_spot",
          type: "fishing",
          cols: [27, 28],
          col: 27,
          row: 5,
          standCol: 26.35,
          standRow: 5.5,
          prompt: "[E] Quăng Cần Câu Cá (Mini-game)",
        });

        // Pond Feeder & Manager Box at (25, 6)
        this.addProp("pond_feeder", 25, 6, 1, false);
        this.solid[6][25] = true;
        this.interactables.push({
          id: "pond_feeder",
          type: "pond",
          col: 25,
          row: 6,
          standCol: 24.5,
          standRow: 6.5,
          prompt: "[E] Quản Lý Ao Cá & Rải Cám Cá",
        });
      } else {
        this.addProp("for_sale_sign", 25, 5, 1, false);
        this.solid[5][25] = true;
        this.interactables.push({
          id: "unlock_pond",
          type: "unlock_zone",
          zoneKey: "north_pond",
          col: 25,
          row: 5,
          standCol: 24.3,
          standRow: 5.5,
          prompt: "[E] Mở Ao Cá Bắc (180 xu • Nuôi cá & Câu cá!)",
        });
      }

      // 8. WEST LIVESTOCK PASTURE (V6 — cols 5..12, rows 10..17)
      // Red Barn at cols 6..8, rows 9..10 when unlocked!
      if (hasWest) {
        this.addProp("barn_roof_l", 6, 9, 1, false, 10.9);
        this.addProp("barn_roof_m", 7, 9, 1, false, 10.9);
        this.addProp("barn_roof_r", 8, 9, 1, false, 10.9);
        this.addProp("barn_wall_l", 6, 10, 1, false, 10.95);
        this.addProp("barn_wall_door", 7, 10, 1, false, 10.95);
        this.addProp("barn_wall_r", 8, 10, 1, false, 10.95);
        for (let r = 9; r <= 10; r++) {
          for (let c = 6; c <= 8; c++) this.solid[r][c] = true;
        }

        // Hay Trough (Interactable Barn Manager / Feed All!)
        this.addProp("hay_trough", 10, 11, 1, false);
        this.solid[11][10] = true;
        this.interactables.push({
          id: "barn_trough",
          type: "barn",
          col: 10,
          row: 11,
          standCol: 10.5,
          standRow: 12.3,
          prompt: "[E] Máng Cỏ & Quản Lý Chuồng Trại",
        });

        // Decorative hay bale
        this.addProp("hay_bale", 6, 16, 1, false);
        this.solid[16][6] = true;
      }

      // West Pasture Fence
      for (let c = 5; c <= 12; c++) {
        const post = c === 5 || c === 12;
        if (!(hasWest && c >= 6 && c <= 8)) {
          this.addProp(post ? "fence_post" : "fence_h", c, 10, 1, false);
          this.solid[10][c] = true;
        }
        this.addProp(post ? "fence_post" : "fence_h", c, 17, 1, false);
        this.solid[17][c] = true;
      }
      for (let r = 11; r <= 16; r++) {
        this.addProp("fence_v", 5, r, 1, false);
        this.solid[r][5] = true;
        // Open wide gate on East fence (col 12, rows 13..14) when unlocked
        if (hasWest && (r === 13 || r === 14)) {
          // Open entrance
        } else {
          this.addProp("fence_v", 12, r, 1, false);
          this.solid[r][12] = true;
        }
      }

      if (!hasWest) {
        this.addProp("for_sale_sign", 13, 14, 1, false);
        this.solid[14][13] = true;
        this.interactables.push({
          id: "unlock_west",
          type: "unlock_zone",
          zoneKey: "west_pasture",
          col: 13,
          row: 14,
          standCol: 14.0,
          standRow: 14.6,
          prompt: "[E] Mở Chuồng Trại Tây (150 xu • Tặng 1 Gà!)",
        });
      }

      // 9. East Expansion Plots (east_1: rows 11..13, east_2: rows 15..17, cols 27..30)
      for (let c = 26; c <= 31; c++) {
        const post = c === 26 || c === 31;
        this.addProp(post ? "fence_post" : "fence_h", c, 10, 1, false);
        this.solid[10][c] = true;
        this.addProp(post ? "fence_post" : "fence_h", c, 18, 1, false);
        this.solid[18][c] = true;
      }
      for (let r = 11; r <= 17; r++) {
        this.addProp(r === 14 ? "fence_post" : "fence_v", 31, r, 1, false);
        this.solid[r][31] = true;

        const openEast1Gate = hasEast1 && (r === 12 || r === 13);
        const openEast2Gate = hasEast2 && r === 16;
        if (!openEast1Gate && !openEast2Gate) {
          this.addProp(r === 14 ? "fence_post" : "fence_v", 26, r, 1, false);
          this.solid[r][26] = true;
        }
      }

      if (!hasEast2) {
        for (let c = 27; c <= 30; c++) {
          this.addProp("fence_h", c, 14, 1, false);
          this.solid[14][c] = true;
        }
      }

      if (!hasEast1) {
        for (let r = 11; r <= 13; r++) {
          for (let c = 27; c <= 30; c++) {
            this.ground[r][c] = "weed_patch";
            this.solid[r][c] = true;
          }
        }
        this.addProp("for_sale_sign", 25, 12, 1, false);
        this.solid[12][25] = true;
        this.interactables.push({
          id: "unlock_east_1",
          type: "unlock_zone",
          zoneKey: "east_1",
          col: 25,
          row: 12,
          standCol: 24.4,
          standRow: 12.6,
          prompt: "[E] Mở Lô Đất Đông 1 (+12 ô • 200 xu)",
        });
      }

      if (!hasEast2) {
        for (let r = 15; r <= 17; r++) {
          for (let c = 27; c <= 30; c++) {
            this.ground[r][c] = "weed_patch";
            this.solid[r][c] = true;
          }
        }
        this.addProp("for_sale_sign", 25, 16, 1, false);
        this.solid[16][25] = true;
        this.interactables.push({
          id: "unlock_east_2",
          type: "unlock_zone",
          zoneKey: "east_2",
          col: 25,
          row: 16,
          standCol: 24.4,
          standRow: 16.6,
          prompt: "[E] Mở Lô Đất Đông 2 (+12 ô • 500 xu)",
        });
      }

      // 9.4 SEASONAL HARVEST FESTIVAL BANNER (V13 — col 15, row 20)
      this.addProp("festival_banner", 15, 20, 1, false);
      this.solid[20][15] = true;
      this.interactables.push({
        id: "festival_banner",
        type: "festival",
        col: 15,
        row: 20,
        standCol: 15.5,
        standRow: 21.15,
        prompt: "[E] Trụ Lễ Hội Nông Sản Theo Mùa 🏆 [L]",
      });

      // 9.5 VILLAGE DAILY ORDER BOARD (V12 — col 17, row 20)
      this.addProp("order_board", 17, 20, 1, false);
      this.solid[20][17] = true;
      this.interactables.push({
        id: "order_board",
        type: "orders",
        col: 17,
        row: 20,
        standCol: 17.5,
        standRow: 21.15,
        prompt: "[E] Bảng Đơn Đặt Hàng Dân Làng (+40% Xu!) [Q]",
      });

      // 10. Delivery Truck Dock & Shipping Bin (V7)
      this.addProp("shipping_bin", 22, 20, 1, false);
      this.solid[20][22] = true;
      this.interactables.push({
        id: "shipping_bin",
        type: "shipping",
        col: 22,
        row: 20,
        standCol: 22.5,
        standRow: 21.15,
        prompt: "[E] Thùng Gửi Hàng & Xe Vận Chuyển (Bán sỉ +15%→25%)",
      });

      this.addProp("signpost", 24, 20, 1, false);
      this.solid[20][24] = true;
      this.interactables.push({
        id: "sign_road",
        type: "sign",
        col: 24,
        row: 20,
        standCol: 24.5,
        standRow: 21.2,
        prompt: "[E] Đọc biển báo Bến Xe",
        text: hasStoneRoad
          ? "🚚 Bến Xe Đường Đá: Xe Vận Chuyển chạy nhanh hơn 30% và thưởng bán sỉ lên tới +25%!"
          : "🚚 Bến Xe Vận Chuyển: Chất nông sản vào Thùng Gửi Hàng để nhận thưởng bán sỉ! Lát Đường Đá để xe chạy nhanh hơn 30%.",
      });

      // 11. VILLAGE MARKET PLAZA (3 Stalls at row 24)
      this.addProp("market_green_l", 13, 24, 1, false);
      this.addProp("market_green_m", 14, 24, 1, false);
      this.addProp("market_green_r", 15, 24, 1, false);
      for (let c = 13; c <= 15; c++) this.solid[24][c] = true;
      this.interactables.push({
        id: "stall_seeds",
        type: "market",
        tab: "buy",
        cols: [13, 14, 15],
        col: 14,
        row: 24,
        standCol: 14.5,
        standRow: 23.3,
        prompt: "[E] Sạp Hạt Giống, Cám & Vật Nuôi",
      });

      this.addProp("market_l", 18, 24, 1, false);
      this.addProp("market_m", 19, 24, 1, false);
      this.addProp("market_r", 20, 24, 1, false);
      for (let c = 18; c <= 20; c++) this.solid[24][c] = true;
      this.interactables.push({
        id: "stall_sell",
        type: "market",
        tab: "sell",
        cols: [18, 19, 20],
        col: 19,
        row: 24,
        standCol: 19.5,
        standRow: 23.3,
        prompt: "[E] Sạp Thu Mua Nông Sản (+25% Được Giá)",
      });

      this.addProp("market_gold_l", 23, 24, 1, false);
      this.addProp("market_gold_m", 24, 24, 1, false);
      this.addProp("market_gold_r", 25, 24, 1, false);
      for (let c = 23; c <= 25; c++) this.solid[24][c] = true;
      this.interactables.push({
        id: "stall_expand",
        type: "market",
        tab: "expand",
        cols: [23, 24, 25],
        col: 24,
        row: 24,
        standCol: 24.5,
        standRow: 23.3,
        prompt: "[E] Sạp Sổ Đỏ & Nâng Cấp Dụng Cụ",
      });

      const crates = [[12, 24], [16, 25], [21, 25], [26, 24]];
      for (const [c, r] of crates) {
        this.addProp("crate_veg", c, r, 1, false);
        this.solid[r][c] = true;
      }

      // 12. Lantern & Street Lamp posts
      for (const l of this.lanterns) {
        this.solid[l.row][l.col] = true;
      }
      for (const sl of this.streetLamps) {
        this.solid[sl.row][sl.col] = true;
      }

      // 13. Active Scarecrow poles (v15)
      for (const sc of this.getActiveScarecrows()) {
        this.solid[sc.row][sc.col] = true;
      }

      // 14. Unlocked Farm Decorations (v17)
      if (this.hasZone("decor_flower_arch")) {
        this.addProp("decor_flower_arch", 17, 11, 1, false, 11.96);
        this.addProp("decor_flower_arch", 20, 11, 1, false, 11.96);
      }
      if (this.hasZone("decor_pond_bench")) {
        this.addProp("decor_pond_bench", 24, 4, 1, false);
        this.solid[4][24] = true;
      }
      if (this.hasZone("decor_trophy_stand")) {
        this.addProp("decor_trophy_stand", 15, 8, 1, false);
        this.solid[8][15] = true;
      }
      if (this.hasZone("decor_windmill")) {
        this.addProp("decor_windmill_base", 22, 5, 1.5, true);
        this.solid[5][22] = true;
      }
    }

    addProp(sprite, col, row, hTiles = 1, isTall = false, customSortY = null) {
      this.props.push({
        sprite,
        col,
        row,
        hTiles,
        isTall,
        sortY: customSortY !== null ? customSortY : row + 0.92,
      });
    }

    slotToTile(slotIndex) {
      if (slotIndex < 12) {
        return {
          col: 17 + (slotIndex % 4),
          row: 12 + Math.floor(slotIndex / 4),
        };
      }
      if (slotIndex < 24) {
        const local = slotIndex - 12;
        return {
          col: 27 + (local % 4),
          row: 11 + Math.floor(local / 4),
        };
      }
      if (slotIndex < 36) {
        const local = slotIndex - 24;
        return {
          col: 27 + (local % 4),
          row: 15 + Math.floor(local / 4),
        };
      }
      const local = slotIndex - 36;
      return {
        col: 5 + (local % 4),
        row: 5 + Math.floor(local / 4),
      };
    }

    tileToSlot(col, row) {
      if (col >= 17 && col <= 20 && row >= 12 && row <= 14) {
        return (row - 12) * 4 + (col - 17);
      }
      if (this.hasZone("east_1") && col >= 27 && col <= 30 && row >= 11 && row <= 13) {
        return 12 + (row - 11) * 4 + (col - 27);
      }
      if (this.hasZone("east_2") && col >= 27 && col <= 30 && row >= 15 && row <= 17) {
        return 24 + (row - 15) * 4 + (col - 27);
      }
      if (this.hasZone("greenhouse") && col >= 5 && col <= 8 && row >= 5 && row <= 6) {
        return 36 + (row - 5) * 4 + (col - 5);
      }
      return -1;
    }

    isSolidTile(col, row) {
      if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return true;
      return this.solid[row][col];
    }

    isRoadTile(col, row) {
      if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return false;
      const g = this.ground[row][col];
      return g.startsWith("dirt_road") || g.startsWith("stone_road") || g === "path_stone" || g === "market_tile";
    }

    isFastRoadTile(col, row) {
      if (col < 0 || col >= MAP_COLS || row < 0 || row >= MAP_ROWS) return false;
      const g = this.ground[row][col];
      return g.startsWith("stone_road") || g === "market_tile";
    }

    isFootWalkable(tx, ty) {
      const halfW = 0.28;
      const halfH = 0.20;
      const corners = [
        [tx - halfW, ty - halfH],
        [tx + halfW, ty - halfH],
        [tx - halfW, ty + halfH],
        [tx + halfW, ty + halfH],
      ];
      for (const [cx, cy] of corners) {
        if (this.isSolidTile(Math.floor(cx), Math.floor(cy))) return false;
      }
      return true;
    }

    getInteractableAtTile(col, row) {
      for (const item of this.interactables) {
        if (item.cols && row === item.row && item.cols.includes(col)) return item;
        if (item.col === col && item.row === row) return item;
      }
      return null;
    }

    findNearbyInteractable(px, py) {
      let best = null;
      let bestDist = 2.05;
      for (const item of this.interactables) {
        const cx = item.col + 0.5;
        const cy = item.row + 0.5;
        const d = Math.hypot(px - cx, py - cy);
        if (d < bestDist) {
          bestDist = d;
          best = item;
        }
      }
      return best;
    }

    getActiveSprinklers() {
      const list = [];
      if (this.hasZone("sprinkler_main")) list.push({ key: "sprinkler_main", tx: 19.0, ty: 13.5 });
      if (this.hasZone("sprinkler_east_1") && this.hasZone("east_1")) list.push({ key: "sprinkler_east_1", tx: 29.0, ty: 12.5 });
      if (this.hasZone("sprinkler_east_2") && this.hasZone("east_2")) list.push({ key: "sprinkler_east_2", tx: 29.0, ty: 16.5 });
      return list;
    }

    getActiveScarecrows() {
      const list = [];
      if (this.hasZone("scarecrow_main")) list.push({ key: "scarecrow_main", col: 22, row: 12 });
      if (this.hasZone("scarecrow_east_1") && this.hasZone("east_1")) list.push({ key: "scarecrow_east_1", col: 32, row: 12 });
      if (this.hasZone("scarecrow_east_2") && this.hasZone("east_2")) list.push({ key: "scarecrow_east_2", col: 32, row: 16 });
      return list;
    }
  }

  window.FarmMap = FarmMap;
})();
