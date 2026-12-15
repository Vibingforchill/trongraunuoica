(() => {
  "use strict";

  const atlas = new TextureAtlas();
  const sfx = new SoundFX();
  const farmMap = new FarmMap();
  const player = new FarmerPlayer(farmMap, sfx);
  const herd = new AnimalHerd(farmMap);
  const fishPond = new FishPondManager(farmMap);
  const companionPets = new CompanionPetsManager(farmMap);
  const truck = new DeliveryTruck(farmMap);
  const minimap = new MiniMapRenderer(farmMap);

  const PIXEL_SCALE = 3; // 48 px per tile
  const TILE_PX = farmMap.tileSize * PIXEL_SCALE;
  const WORLD_PX_W = farmMap.cols * TILE_PX;
  const WORLD_PX_H = farmMap.rows * TILE_PX;
  const REACH_TILES = 2.65;

  // DOM refs
  const titleScreen = document.getElementById("title-screen");
  const titleCanvas = document.getElementById("title-canvas");
  const btnTitleStart = document.getElementById("btn-title-start");
  const btnTitleSwitch = document.getElementById("btn-title-switch");
  const btnTitleSound = document.getElementById("btn-title-sound");
  const btnBackTitle = document.getElementById("btn-back-title");
  const titleScene = new TitleScreenScene(titleCanvas, atlas);
  let pendingSessionState = null;

  const authScreen = document.getElementById("auth-screen");
  const gameShell = document.getElementById("game-shell");
  const tabLogin = document.getElementById("tab-login");
  const tabRegister = document.getElementById("tab-register");
  const registerGenderWrap = document.getElementById("register-gender-wrap");
  const authForm = document.getElementById("auth-form");
  const authUser = document.getElementById("auth-username");
  const authPass = document.getElementById("auth-password");
  const authError = document.getElementById("auth-error");
  const authSubmit = document.getElementById("auth-submit");

  const hudUsername = document.getElementById("hud-username");
  const hudGenderIcon = document.getElementById("hud-gender-icon");
  const hudCoins = document.getElementById("hud-coins");
  const hudSeasonBadge = document.getElementById("hud-season-badge");
  const hudSeasonText = document.getElementById("hud-season-text");
  const hudWeatherBadge = document.getElementById("hud-weather-badge");
  const hudWeatherIcon = document.getElementById("hud-weather-icon");
  const hudWeatherText = document.getElementById("hud-weather-text");
  const hudHazardBadge = document.getElementById("hud-hazard-badge");
  const hudHotBadge = document.getElementById("hud-hot-badge");
  const hudFoodBuff = document.getElementById("hud-food-buff");
  const hudPestAlert = document.getElementById("hud-pest-alert");
  const hudEventBadge = document.getElementById("hud-event-badge");
  const hudFlashBadge = document.getElementById("hud-flash-badge");
  const hudLuckBadge = document.getElementById("hud-luck-badge");
  const btnFestival = document.getElementById("btn-festival");
  const hudFestivalText = document.getElementById("hud-festival-text");
  const btnOrders = document.getElementById("btn-orders");
  const hudOrderText = document.getElementById("hud-order-text");
  const btnNpcs = document.getElementById("btn-npcs");
  const hudNpcText = document.getElementById("hud-npc-text");
  const btnPets = document.getElementById("btn-pets");
  const hudPetText = document.getElementById("hud-pet-text");
  const btnWorkshop = document.getElementById("btn-workshop");
  const hudWorkshopText = document.getElementById("hud-workshop-text");
  const btnDebts = document.getElementById("btn-debts");
  const hudDebtText = document.getElementById("hud-debt-text");
  const btnTruck = document.getElementById("btn-truck");
  const hudTruckText = document.getElementById("hud-truck-text");
  const btnHire = document.getElementById("btn-hire");
  const hudHireText = document.getElementById("hud-hire-text");
  const hireModal = document.getElementById("hire-modal");
  const hireTopBanner = document.getElementById("hire-top-banner");
  const hireTabWageCnt = document.getElementById("hire-tab-wage-cnt");
  const hireNpcSeed = document.getElementById("hire-npc-seed");
  const hireNpcList = document.getElementById("hire-npc-list");
  const hirePlayerRole = document.getElementById("hire-player-role");
  const hirePlayerSeed = document.getElementById("hire-player-seed");
  const hirePlayerList = document.getElementById("hire-player-list");
  const hireActiveList = document.getElementById("hire-active-list");
  const btnClaimWages = document.getElementById("btn-claim-wages");
  const hireWageList = document.getElementById("hire-wage-list");
  let activeHireTab = "npc";
  const hiredWorkerSprites = new Map();
  const btnCompendium = document.getElementById("btn-compendium");
  const hudCompendiumText = document.getElementById("hud-compendium-text");
  const btnStats = document.getElementById("btn-stats");
  const shopBadge = document.getElementById("shop-badge");
  const btnOpenFair = document.getElementById("btn-open-fair");
  const fairBadge = document.getElementById("fair-badge");
  const hudTraderBadge = document.getElementById("hud-trader-badge");
  const fairModal = document.getElementById("fair-modal");
  const traderTimerBanner = document.getElementById("trader-timer-banner");
  const traderDealsList = document.getElementById("trader-deals-list");
  const fairMarketBanner = document.getElementById("fair-market-banner");
  const fairListItem = document.getElementById("fair-list-item");
  const fairListQty = document.getElementById("fair-list-qty");
  const fairListPrice = document.getElementById("fair-list-price");
  const fairPriceHint = document.getElementById("fair-price-hint");
  const fairListingsList = document.getElementById("fair-listings-list");
  const fairGiftBanner = document.getElementById("fair-gift-banner");
  const fairTabGiftCnt = document.getElementById("fair-tab-gift-cnt");
  const btnClaimAllGifts = document.getElementById("btn-claim-all-gifts");
  const fairInboxList = document.getElementById("fair-inbox-list");
  const giftTargetUser = document.getElementById("gift-target-user");
  const otherPlayersDatalist = document.getElementById("other-players-datalist");
  const giftItemSelect = document.getElementById("gift-item-select");
  const giftQtyInput = document.getElementById("gift-qty-input");
  const giftNoteInput = document.getElementById("gift-note-input");
  let activeFairTab = "trader";
  const btnOpenVisit = document.getElementById("btn-open-visit");
  const visitBadge = document.getElementById("visit-badge");
  const visitModal = document.getElementById("visit-modal");
  const visitTabLikesCnt = document.getElementById("visit-tab-likes-cnt");
  const visitDirBanner = document.getElementById("visit-dir-banner");
  const visitDirectoryList = document.getElementById("visit-directory-list");
  const visitFarmEmpty = document.getElementById("visit-farm-empty");
  const visitFarmContent = document.getElementById("visit-farm-content");
  const visitHostBanner = document.getElementById("visit-host-banner");
  const neighborFarmCanvas = document.getElementById("neighbor-farm-canvas");
  const neighborFarmCtx = neighborFarmCanvas.getContext("2d");
  const visitHostChips = document.getElementById("visit-host-chips");
  const visitNoteInput = document.getElementById("visit-note-input");
  const btnVisitWater = document.getElementById("btn-visit-water");
  const btnVisitPest = document.getElementById("btn-visit-pest");
  const btnVisitLike = document.getElementById("btn-visit-like");
  const btnVisitGiftJump = document.getElementById("btn-visit-gift-jump");
  const btnVisitRefresh = document.getElementById("btn-visit-refresh");
  const visitHostGuests = document.getElementById("visit-host-guests");
  const visitMyBanner = document.getElementById("visit-my-banner");
  const visitMyGuestbook = document.getElementById("visit-my-guestbook");
  let activeVisitTab = "directory";
  let currentNeighborSnap = null;
  const waterLevelTag = document.getElementById("water-level-tag");
  const basketLevelTag = document.getElementById("basket-level-tag");
  const rodLevelTag = document.getElementById("rod-level-tag");
  const btnSound = document.getElementById("btn-sound");
  const btnBackup = document.getElementById("btn-backup");
  const backupModal = document.getElementById("backup-modal");
  const backupStorageBanner = document.getElementById("backup-storage-banner");
  const backupLocalInfo = document.getElementById("backup-local-info");
  const btnBackupSaveNow = document.getElementById("btn-backup-save-now");
  const btnBackupRestoreLocal = document.getElementById("btn-backup-restore-local");
  const btnBackupDownload = document.getElementById("btn-backup-download");
  const btnBackupUploadTrigger = document.getElementById("btn-backup-upload-trigger");
  const backupFileInput = document.getElementById("backup-file-input");
  const authBackupNotice = document.getElementById("auth-backup-notice");
  const CLOUD_BACKUP_KEY = "pg_cloud_backup_v1";
  let backupTimer = null;
  const btnTime = document.getElementById("btn-time");
  const btnMap = document.getElementById("btn-map");
  const statusBar = document.getElementById("status-bar");

  const canvas = document.getElementById("garden-canvas");
  const ctx = canvas.getContext("2d");
  const weatherFX = new WeatherFX(canvas.width, canvas.height);

  const miniCanvas = document.getElementById("minimap-canvas");
  const miniCtx = miniCanvas.getContext("2d");
  const largeMapCanvas = document.getElementById("largemap-canvas");
  const largeMapCtx = largeMapCanvas.getContext("2d");

  const tooltip = document.getElementById("plot-tooltip");
  const interactPrompt = document.getElementById("interact-prompt");
  const comboBanner = document.getElementById("combo-banner");

  const shopModal = document.getElementById("shop-modal");
  const shopBuyList = document.getElementById("shop-buy-list");
  const shopLivestockList = document.getElementById("shop-livestock-list");
  const pastureStatusBanner = document.getElementById("pasture-status-banner");
  const pondStatusBanner = document.getElementById("pond-status-banner");
  const shopFishList = document.getElementById("shop-fish-list");
  const shopSellList = document.getElementById("shop-sell-list");
  const shopSellProdList = document.getElementById("shop-sell-prod-list");
  const shopSellFishList = document.getElementById("shop-sell-fish-list");
  const shopSellArtisanList = document.getElementById("shop-sell-artisan-list");
  const shopUpgradeList = document.getElementById("shop-upgrade-list");
  const shopExpandList = document.getElementById("shop-expand-list");
  const marketHotBanner = document.getElementById("market-hot-banner");

  const barnModal = document.getElementById("barn-modal");
  const barnSummary = document.getElementById("barn-summary");
  const barnAnimalList = document.getElementById("barn-animal-list");

  const pondModal = document.getElementById("pond-modal");
  const pondSummary = document.getElementById("pond-summary");
  const pondFishList = document.getElementById("pond-fish-list");

  const fishingModal = document.getElementById("fishing-modal");
  const fishingCanvas = document.getElementById("fishing-canvas");
  const fishingRodBanner = document.getElementById("fishing-rod-banner");
  const fishingStatus = document.getElementById("fishing-status");
  const fishingResultCard = document.getElementById("fishing-result-card");
  const btnFishingAction = document.getElementById("btn-fishing-action");

  const pestModal = document.getElementById("pest-modal");
  const pestCanvas = document.getElementById("pest-canvas");
  const pestStatus = document.getElementById("pest-status");
  const pestResultCard = document.getElementById("pest-result-card");
  const btnPestCatch = document.getElementById("btn-pest-catch");
  const btnPestSpray = document.getElementById("btn-pest-spray");
  const pestModalSprayCount = document.getElementById("pest-modal-spray-count");
  let prevPestCount = 0;

  const eventModal = document.getElementById("event-modal");
  const eventModalTitle = document.getElementById("event-modal-title");
  const eventTimerBanner = document.getElementById("event-timer-banner");
  const eventDescBox = document.getElementById("event-desc-box");
  const btnEventChoiceA = document.getElementById("btn-event-choice-a");
  const btnEventChoiceB = document.getElementById("btn-event-choice-b");
  const eventChoiceALabel = document.getElementById("event-choice-a-label");
  const eventChoiceADesc = document.getElementById("event-choice-a-desc");
  const eventChoiceBLabel = document.getElementById("event-choice-b-label");
  const eventChoiceBDesc = document.getElementById("event-choice-b-desc");
  const btnEventChoiceC = document.getElementById("btn-event-choice-c");
  const eventChoiceCLabel = document.getElementById("event-choice-c-label");
  const eventChoiceCDesc = document.getElementById("event-choice-c-desc");
  let lastNotifiedEventKey = null;

  const shippingModal = document.getElementById("shipping-modal");
  const shipTruckBanner = document.getElementById("ship-truck-banner");
  const shipReadyPanel = document.getElementById("ship-ready-panel");
  const shipTransitPanel = document.getElementById("ship-transit-panel");
  const shipArrivedPanel = document.getElementById("ship-arrived-panel");
  const shipItemList = document.getElementById("ship-item-list");
  const shipSummaryBox = document.getElementById("ship-summary-box");
  const btnDispatchTruck = document.getElementById("btn-dispatch-truck");
  const shipTransitTitle = document.getElementById("ship-transit-title");
  const shipTransitBar = document.getElementById("ship-transit-bar");
  const shipTransitMeta = document.getElementById("ship-transit-meta");
  const shipTransitManifest = document.getElementById("ship-transit-manifest");
  const shipArrivedMeta = document.getElementById("ship-arrived-meta");

  const festivalModal = document.getElementById("festival-modal");
  const festivalSeasonBanner = document.getElementById("festival-season-banner");
  const festivalResultBanner = document.getElementById("festival-result-banner");
  const festivalSubmitSection = document.getElementById("festival-submit-section");
  const festivalItemList = document.getElementById("festival-item-list");
  const festivalHistoryList = document.getElementById("festival-history-list");

  const ordersModal = document.getElementById("orders-modal");
  const ordersStreakBanner = document.getElementById("orders-streak-banner");
  const ordersList = document.getElementById("orders-list");

  const npcModal = document.getElementById("npc-modal");
  const npcSummaryBanner = document.getElementById("npc-summary-banner");
  const npcList = document.getElementById("npc-list");

  const petsModal = document.getElementById("pets-modal");
  const petsStatusBanner = document.getElementById("pets-status-banner");
  const petsList = document.getElementById("pets-list");

  const workshopModal = document.getElementById("workshop-modal");
  const workshopStatusBanner = document.getElementById("workshop-status-banner");
  const workshopQueueList = document.getElementById("workshop-queue-list");
  const btnCollectAllCrafts = document.getElementById("btn-collect-all-crafts");
  const workshopArtisanList = document.getElementById("workshop-artisan-list");
  const workshopDishBuffInfo = document.getElementById("workshop-dish-buff-info");
  const workshopDishList = document.getElementById("workshop-dish-list");
  let activeWorkshopTab = "artisan";
  let prevReadyCraftCount = 0;
  let prevReadyPetGiftCount = 0;
  let chimneySmoke = [];
  let chimneySmokeTimer = 0;

  const debtModal = document.getElementById("debt-modal");
  const debtProgressBox = document.getElementById("debt-progress-box");
  const debtDiplomaBox = document.getElementById("debt-diploma-box");
  const debtStartupBox = document.getElementById("debt-startup-box");
  const debtCourseList = document.getElementById("debt-course-list");
  let lastStampedCourse = null;

  const compendiumModal = document.getElementById("compendium-modal");
  const compendiumSummaryBanner = document.getElementById("compendium-summary-banner");
  const compCollectionGrid = document.getElementById("comp-collection-grid");
  const compAchList = document.getElementById("comp-ach-list");
  const compDecorList = document.getElementById("comp-decor-list");
  const compDailyList = document.getElementById("comp-daily-list");
  const dailyChestBox = document.getElementById("daily-chest-box");
  const hudHelperBadge = document.getElementById("hud-helper-badge");
  const btnSellAllNormal = document.getElementById("btn-sell-all-normal");
  const btnSellAllGolden = document.getElementById("btn-sell-all-golden");
  const leaderboardList = document.getElementById("leaderboard-list");
  let activeCompTab = "daily";
  let activeStatsTab = "stats";

  const statsModal = document.getElementById("stats-modal");
  const statsRankBox = document.getElementById("stats-rank-box");
  const statsGrid = document.getElementById("stats-grid");

  const wardrobeModal = document.getElementById("wardrobe-modal");
  const mapModal = document.getElementById("map-modal");

  const TIME_MODES = [
    { key: "auto", label: "🌤️ Tự động" },
    { key: "day", label: "☀️ Sáng" },
    { key: "dusk", label: "🌅 Chiều" },
    { key: "night", label: "🌙 Tối" },
  ];
  let timeModeIdx = parseInt(localStorage.getItem("pg_time_mode") || "0", 10) % TIME_MODES.length;

  let sunIconUrl = "";
  let rainIconUrl = "";
  const iconUrlCache = new Map();
  function escapeHtml(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\x22/g, "&quot;")
      .replace(/\x27/g, "&#39;");
  }

  let lastHudTickMs = 0;
  let lastMinimapTickMs = 0;
  let lastPromptText = "";
  let lastPromptHidden = true;
  let lastTooltipHtml = "";
  function setTooltipHtml(htmlStr) {
    if (htmlStr !== lastTooltipHtml) {
      tooltip.innerHTML = htmlStr;
      lastTooltipHtml = htmlStr;
    }
  }

  function getItemIconUrl(spriteName, isGolden = false) {
    const key = `${spriteName}_${isGolden ? "G" : "N"}`;
    if (!iconUrlCache.has(key)) {
      iconUrlCache.set(key, isGolden ? atlas.toGoldenDataURL(spriteName, 3) : atlas.toDataURL(spriteName, 3));
    }
    return iconUrlCache.get(key);
  }

  // App state
  let authMode = "login";
  let registerGender = "male";
  let activeMarketTab = "buy";
  let token = localStorage.getItem("pg_token") || "";
  let gameState = null;
  let lastSyncLocalMs = 0;
  let selectedTool = "seed_radish";
  const gardenHelper = {
    x: 18.5,
    y: 11.4,
    tx: 18.5,
    ty: 13.0,
    facing: "right",
    frame: 0,
    animTimer: 0,
    waitTimer: 0.8,
  };
  let hoveredSlot = -1;
  let hoveredAnimalId = -1;
  let hoveredFishId = -1;
  let hoveredPetType = null;
  let busyPets = new Set();
  let hoveredTruck = false;
  let isDragging = false;
  let draggedSlots = new Set();
  let busySlots = new Set();
  let busyAnimals = new Set();
  let busyFish = new Set();
  let shipDraft = {};
  let comboDisplayTimer = 0;
  let particles = [];
  let ripples = [];
  let floatingTexts = [];
  let syncTimer = null;

  let camX = Math.max(0, player.x * TILE_PX - canvas.width / 2);
  let camY = Math.max(0, player.y * TILE_PX - canvas.height / 2);

  const butterflies = [
    { x: 16 * TILE_PX, y: 12 * TILE_PX, vx: 22, vy: 10, phase: 0 },
    { x: 22 * TILE_PX, y: 16 * TILE_PX, vx: -18, vy: -12, phase: 2.1 },
    { x: 9 * TILE_PX, y: 14 * TILE_PX, vx: 16, vy: 9, phase: 4.0 },
    { x: 29 * TILE_PX, y: 13 * TILE_PX, vx: -20, vy: 11, phase: 1.4 },
  ];
  const fireflies = Array.from({ length: 16 }, (_, i) => ({
    x: (4 + ((i * 7) % 32)) * TILE_PX,
    y: (5 + ((i * 5) % 21)) * TILE_PX,
    vx: (i % 2 === 0 ? 1 : -1) * (10 + (i % 4) * 3),
    vy: (i % 3 === 0 ? 1 : -1) * (8 + (i % 3) * 2),
    phase: i * 1.1,
  }));
  const clouds = [
    { x: 120, y: 220, w: 160, h: 56, speed: 12 },
    { x: 760, y: 520, w: 190, h: 64, speed: 9 },
    { x: 1350, y: 880, w: 170, h: 58, speed: 11 },
  ];

  // Fishing Mini-game controller
  const fishingGame = new FishingMinigame(fishingCanvas, atlas, sfx, async (perfect) => {
    const res = await api("/api/fishing_catch", "POST", { perfect });
    applyState(res.state, res.message);
    return res;
  });

  fishingGame.onStatusChange = (phase, text, extra) => {
    fishingStatus.textContent = text;
    if (phase === "waiting") {
      fishingResultCard.classList.add("hidden");
      btnFishingAction.textContent = "⏳ Chờ cá cắn câu... (Đừng bấm sớm!)";
      btnFishingAction.disabled = false;
    } else if (phase === "reeling") {
      btnFishingAction.textContent = "🎣 KÉO CẦN NGAY! [SPACE]";
      btnFishingAction.disabled = false;
    } else if (phase === "submitting") {
      btnFishingAction.textContent = "🎣 Đang kéo cá lên...";
      btnFishingAction.disabled = true;
    } else if (phase === "result") {
      btnFishingAction.textContent = "🎣 Quăng cần câu tiếp [SPACE]";
      btnFishingAction.disabled = false;
      renderFishingResult(extra);
    }
  };

  function renderFishingResult(data) {
    if (!data) {
      fishingResultCard.classList.add("hidden");
      return;
    }
    if (data.missed) {
      fishingResultCard.innerHTML = `
        <div class="fishing-result-row">
          <img class="pixel-icon md" src="${getItemIconUrl("icon_rod", false)}" alt="rod" />
          <div>
            <div class="shop-item-title">${data.title}</div>
            <div class="shop-item-meta">${data.desc}</div>
          </div>
        </div>
      `;
      fishingResultCard.classList.remove("hidden");
      return;
    }

    const iconUrl = getItemIconUrl(`fish_${data.fish_type}_0`, data.is_golden);
    const goldTag = data.is_golden ? '<span class="gold-tag">✨ VÀNG ×2</span>' : "";
    const perfTag = data.perfect ? '<span class="hot-tag">🎯 HOÀN HẢO</span>' : "";
    let treasureHtml = "";
    if (data.treasure) {
      treasureHtml = `
        <div class="fishing-treasure-box">
          <img class="pixel-icon sm" src="${getItemIconUrl("icon_chest", true)}" alt="chest" />
          <span>🏴‍☠️ Rương Kho Báu trôi sông: ${data.treasure.label}</span>
        </div>
      `;
    }
    fishingResultCard.innerHTML = `
      <div class="fishing-result-row">
        <img class="pixel-icon md" src="${iconUrl}" alt="${data.fish_name}" />
        <div>
          <div class="shop-item-title">+1 ${data.fish_name} ${goldTag} ${perfTag}</div>
          <div class="shop-item-meta">Đã cho vào kho! Bạn có thể bán ở Chợ Làng hoặc chất lên Xe Vận Chuyển.</div>
        </div>
      </div>
      ${treasureHtml}
    `;
    fishingResultCard.classList.remove("hidden");
  }

  // v14 Pest Catching Mini-game controller
  const pestGame = new PestMinigame(pestCanvas, atlas, sfx, async (slotIndex, hit, perfect) => {
    const res = await api("/api/catch_pest", "POST", { slot_index: slotIndex, hit, perfect });
    applyState(res.state, res.message);
    if (res.caught) {
      spawnParticles(slotIndex, res.perfect ? "golden" : "harvest");
      spawnFloatingText(slotIndex, res.perfect ? "🎯 BẮT SÂU +5 XU!" : "✅ ĐÃ BẮT SÂU!", res.perfect ? "#ffe866" : "#82db4b");
    }
    return res;
  });

  pestGame.onStatusChange = (phase, text, extra) => {
    pestStatus.textContent = text;
    if (phase === "aiming") {
      pestResultCard.classList.add("hidden");
      btnPestCatch.textContent = "🎯 BẮT SÂU NGAY! [SPACE]";
      btnPestCatch.disabled = false;
      btnPestSpray.disabled = !gameState || (gameState.inventory.item_pesticide || 0) < 1;
    } else if (phase === "submitting") {
      btnPestCatch.textContent = "⏳ Đang kiểm tra...";
      btnPestCatch.disabled = true;
    } else if (phase === "result") {
      btnPestCatch.textContent = "✓ Đóng cửa sổ [ESC]";
      btnPestCatch.disabled = false;
      btnPestSpray.disabled = true;
      if (extra) {
        const iconName = extra.caught ? "icon_shield" : "pest_0";
        const badge = extra.perfect ? '<span class="gold-tag">🎯 HOÀN HẢO +5 XU</span>' : "";
        pestResultCard.innerHTML = `
          <div class="fishing-result-row">
            <img class="pixel-icon md" src="${getItemIconUrl(iconName, !!extra.perfect)}" alt="pest" />
            <div>
              <div class="shop-item-title">${extra.caught ? "🎉 Cứu cây thành công!" : "🥀 Không kịp rồi!"} ${badge}</div>
              <div class="shop-item-meta">${extra.message || ""}</div>
            </div>
          </div>
        `;
        pestResultCard.classList.remove("hidden");
      }
    }
  };

  pestGame.onExpired = () => {
    if (token) {
      api("/api/state").then((res) => applyState(res.state, "", false)).catch(() => {});
    }
  };

  function openPestModal(slotIndex) {
    if (!gameState) return;
    const raw = getPlotBySlot(slotIndex);
    if (!raw || !raw.crop_type || !raw.has_pest) {
      setStatus("Ô đất này không có sâu!");
      return;
    }
    const live = getLivePlot(raw, getLiveWeather(), getLiveSeason());
    const cfg = gameState.crops[raw.crop_type];
    const sprayHave = gameState.inventory.item_pesticide || 0;
    pestModalSprayCount.textContent = sprayHave;
    btnPestSpray.disabled = sprayHave < 1;
    pestResultCard.classList.add("hidden");
    pestModal.classList.remove("hidden");
    pestGame.start(slotIndex, raw.crop_type, cfg ? cfg.name : "Cây trồng", live.pest_remaining || 20);
  }

  function closePestModal() {
    pestGame.stop();
    pestModal.classList.add("hidden");
  }

  function initIcons() {
    sunIconUrl = atlas.toDataURL("icon_sun", 3);
    rainIconUrl = atlas.toDataURL("icon_rain", 3);
    document.getElementById("logo-icon").src = atlas.toGoldenDataURL("radish_3", 4);
    document.getElementById("title-icon-radish").src = atlas.toGoldenDataURL("radish_3", 3);
    document.getElementById("title-icon-chicken").src = atlas.toDataURL("fish_koi_0", 3);
    document.getElementById("title-icon-truck").src = atlas.toDataURL("icon_truck", 3);
    btnTitleSound.textContent = sfx.enabled ? "🔊" : "🔇";
    document.getElementById("hud-coin-icon").src = atlas.toDataURL("icon_coin", 3);
    document.getElementById("hud-shop-icon").src = atlas.toDataURL("icon_shop", 3);
    document.getElementById("hud-fair-icon").src = atlas.toGoldenDataURL("icon_chest", 3);
    document.getElementById("hud-visit-icon").src = atlas.toDataURL("house_wall_door", 3);
    document.getElementById("hud-festival-icon").src = atlas.toDataURL("icon_trophy", 3);
    document.getElementById("hud-order-icon").src = atlas.toDataURL("icon_order", 3);
    document.getElementById("hud-npc-icon").src = atlas.toDataURL("icon_heart", 3);
    document.getElementById("hud-pet-icon").src = atlas.toDataURL("icon_paw", 3);
    document.getElementById("hud-workshop-icon").src = atlas.toDataURL("dish_veggie_soup", 3);
    document.getElementById("hud-debt-icon").src = atlas.toDataURL("icon_diploma", 3);
    document.getElementById("hud-truck-icon").src = atlas.toDataURL("icon_truck", 3);
    document.getElementById("hud-hire-icon").src = atlas.toDataURL("helper_intern_0", 3);
    document.getElementById("hud-compendium-icon").src = atlas.toDataURL("icon_book", 3);
    document.getElementById("hud-stats-icon").src = atlas.toDataURL("icon_stats", 3);
    hudWeatherIcon.src = sunIconUrl;
    document.getElementById("icon-tool-radish").src = atlas.toDataURL("radish_3", 3);
    document.getElementById("icon-tool-carrot").src = atlas.toDataURL("carrot_3", 3);
    document.getElementById("icon-tool-strawberry").src = atlas.toDataURL("strawberry_3", 3);
    document.getElementById("icon-tool-pumpkin").src = atlas.toDataURL("pumpkin_3", 3);
    document.getElementById("icon-tool-water").src = atlas.toDataURL("icon_water", 3);
    document.getElementById("icon-tool-harvest").src = atlas.toDataURL("icon_harvest", 3);
    document.getElementById("icon-tool-fertilizer").src = atlas.toDataURL("icon_fertilizer", 3);
    document.getElementById("icon-tool-pesticide").src = atlas.toDataURL("icon_pesticide", 3);
    document.getElementById("icon-tool-shovel").src = atlas.toDataURL("icon_shovel", 3);
    document.getElementById("icon-tool-feed").src = atlas.toDataURL("icon_feed", 3);
    document.getElementById("icon-tool-rod").src = atlas.toDataURL("icon_rod", 3);
    btnSound.textContent = sfx.enabled ? "🔊" : "🔇";
    btnTime.textContent = TIME_MODES[timeModeIdx].label;
  }

  function anyModalOpen() {
    return (
      !titleScreen.classList.contains("hidden") ||
      !authScreen.classList.contains("hidden") ||
      !shopModal.classList.contains("hidden") ||
      !barnModal.classList.contains("hidden") ||
      !pondModal.classList.contains("hidden") ||
      !fishingModal.classList.contains("hidden") ||
      !pestModal.classList.contains("hidden") ||
      !eventModal.classList.contains("hidden") ||
      !shippingModal.classList.contains("hidden") ||
      !festivalModal.classList.contains("hidden") ||
      !ordersModal.classList.contains("hidden") ||
      !npcModal.classList.contains("hidden") ||
      !fairModal.classList.contains("hidden") ||
      !visitModal.classList.contains("hidden") ||
      !hireModal.classList.contains("hidden") ||
      !backupModal.classList.contains("hidden") ||
      !petsModal.classList.contains("hidden") ||
      !workshopModal.classList.contains("hidden") ||
      !debtModal.classList.contains("hidden") ||
      !compendiumModal.classList.contains("hidden") ||
      !statsModal.classList.contains("hidden") ||
      !wardrobeModal.classList.contains("hidden") ||
      !mapModal.classList.contains("hidden")
    );
  }

  async function api(path, method = "GET", body = null, retries = 2) {
    const headers = { "Content-Type": "application/json" };
    if (token) headers["Authorization"] = `Bearer ${token}`;
    for (let attempt = 0; attempt <= retries; attempt++) {
      let res;
      try {
        res = await fetch(path, {
          method,
          headers,
          body: body ? JSON.stringify(body) : null,
        });
      } catch (netErr) {
        if (attempt < retries) {
          setStatus("⏳ Đang kết nối lại máy chủ Render (có thể đang thức dậy sau giấc ngủ)...");
          await new Promise((r) => setTimeout(r, 1500 * (attempt + 1)));
          continue;
        }
        throw new Error("Không thể kết nối máy chủ. Nếu chạy trên Render Free, hãy chờ 15–30s rồi thử lại!");
      }
      if ((res.status === 502 || res.status === 503 || res.status === 504) && attempt < retries) {
        setStatus("⏳ Máy chủ Render đang khởi động lại, tự động thử lại...");
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        continue;
      }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status === 401 && path !== "/api/login") {
          handleLogout(false);
        }
        throw new Error(data.error || "Lỗi kết nối máy chủ.");
      }
      return data;
    }
  }

  // ==================== CLOUD SAVE / RENDER BACKUP HELPERS ====================
  function readLocalBackup() {
    try {
      const raw = localStorage.getItem(CLOUD_BACKUP_KEY);
      if (!raw) return null;
      const obj = JSON.parse(raw);
      if (obj && obj.format === "pixel_garden_save" && obj.payload && obj.checksum) return obj;
    } catch (_) {}
    return null;
  }

  function refreshAuthBackupNotice() {
    const bk = readLocalBackup();
    if (!bk || !authBackupNotice) {
      if (authBackupNotice) authBackupNotice.classList.add("hidden");
      return;
    }
    const p = bk.payload;
    const coins = (p.user && p.user.coins) || 0;
    const zones = (p.unlocked_zones || []).length;
    const when = p.exported_at ? new Date(p.exported_at * 1000).toLocaleString("vi-VN") : "";
    authBackupNotice.innerHTML = `💾 Phát hiện bản sao lưu của <strong>${escapeHtml(p.username || "---")}</strong> (${coins} xu, ${zones} khu • ${when}). Nếu Render Free vừa reset, hãy đăng ký/đăng nhập lại rồi bấm nút <strong>💾</strong> trên góc phải để khôi phục 100%!`;
    authBackupNotice.classList.remove("hidden");
  }

  async function saveCloudBackupToLocal(silent = true) {
    if (!token || !gameState) return false;
    try {
      const res = await api("/api/export_save", "GET", null, 0);
      if (res && res.save) {
        localStorage.setItem(CLOUD_BACKUP_KEY, JSON.stringify(res.save));
        if (!backupModal.classList.contains("hidden")) renderBackupModal();
        if (!silent) {
          sfx.playClick();
          setStatus("💾 Đã sao lưu toàn bộ nông trại an toàn vào trình duyệt!");
        }
        return true;
      }
    } catch (err) {
      if (!silent) {
        sfx.playError();
        setStatus(err.message);
      }
    }
    return false;
  }

  function renderBackupModal() {
    if (!gameState) return;
    const info = gameState.server_info || { runtime: "local", storage: "ephemeral" };
    if (info.storage === "persistent") {
      backupStorageBanner.innerHTML = `<span>🟢 Máy chủ đang dùng <strong>Ổ Đĩa Bền Vững (Persistent Disk)</strong></span><span>Dữ liệu được giữ lâu dài, bạn vẫn có thể tải file .json dự phòng!</span>`;
    } else if (info.runtime === "render") {
      backupStorageBanner.innerHTML = `<span>🟡 Đang chạy <strong>Render Free Tier</strong> (CSDL tự xóa khi ngủ 15p)</span><span>Game tự sao lưu vào trình duyệt mỗi 45s — luôn khôi phục được chỉ với 1 bấm!</span>`;
    } else {
      backupStorageBanner.innerHTML = `<span>🖥️ Đang chạy <strong>Máy Chủ Nội Bộ (garden.db)</strong></span><span>Bạn có thể xuất file <code>.json</code> để mang nông trại lên bản web Render!</span>`;
    }

    const bk = readLocalBackup();
    if (bk && bk.payload) {
      const p = bk.payload;
      const coins = (p.user && p.user.coins) || 0;
      const zones = (p.unlocked_zones || []).length;
      const debts = (p.debts || []).length;
      const when = p.exported_at ? new Date(p.exported_at * 1000).toLocaleString("vi-VN") : "vừa xong";
      backupLocalInfo.innerHTML = `✅ Bản lưu gần nhất trên máy: <strong>${escapeHtml(p.username || "---")}</strong> • 💰 <strong>${coins} xu</strong> • 🗺️ <strong>${zones} khu</strong> • 🎓 <strong>${debts}/5 môn</strong> • Lưu lúc: <strong>${when}</strong>`;
      btnBackupRestoreLocal.disabled = false;
    } else {
      backupLocalInfo.textContent = "Chưa có bản sao lưu tự động trên trình duyệt. Bấm 'Lưu Ngay Vào Máy' để tạo bản sao lưu đầu tiên!";
      btnBackupRestoreLocal.disabled = true;
    }
  }

  function openBackupModal() {
    if (!gameState) return;
    renderBackupModal();
    backupModal.classList.remove("hidden");
  }

  player.onSavePosition = async (x, y, facing) => {
    if (!token || !gameState) return;
    try {
      await api("/api/position", "POST", { pos_x: x, pos_y: y, facing });
    } catch (_) {}
  };

  truck.onJustArrived = (ship) => {
    sfx.playTruckHorn();
    setStatus(`🚚 Xe Vận Chuyển đã về bến! Bấm vào Xe hoặc nút [T] để nhận +${ship.total_payout} xu!`);
    if (!shippingModal.classList.contains("hidden")) renderShippingModal();
  };

  function applyState(state, message = "", syncPlayerPos = false) {
    gameState = state;
    lastSyncLocalMs = performance.now();

    let mapChanged = farmMap.applyUnlockedZones(state.unlocked_zones || []);
    if (state.debts && farmMap.setGraduated(state.debts.graduated)) {
      mapChanged = true;
    }
    if (typeof state.startup_level === "number" && farmMap.setStartupLevel(state.startup_level)) {
      mapChanged = true;
    }
    if (mapChanged) {
      minimap.rebuild();
    }
    player.setSpeedBuff((state.buffs && state.buffs.speed_mult) || 1.0);

    herd.syncFromServer(state.animals || []);
    fishPond.syncFromServer(state.pond_fish || []);
    companionPets.syncFromServer(state.pets || [], player.x, player.y);

    if (state.player) {
      player.setGender(state.player.gender);
      if (syncPlayerPos) {
        player.applyServerPlayer(state.player);
        snapCamera();
      }
    }

    lastHudTickMs = 0;
    renderHUD();
    if (!shopModal.classList.contains("hidden")) renderMarketModal();
    if (!barnModal.classList.contains("hidden")) renderBarnModal();
    if (!pondModal.classList.contains("hidden")) renderPondModal();
    if (!shippingModal.classList.contains("hidden")) renderShippingModal();
    if (!festivalModal.classList.contains("hidden")) renderFestivalModal();
    if (!ordersModal.classList.contains("hidden")) renderOrdersModal();
    if (!npcModal.classList.contains("hidden")) renderNpcModal();
    if (!fairModal.classList.contains("hidden")) renderFairModal();
    if (!visitModal.classList.contains("hidden")) renderVisitModal();
    if (!hireModal.classList.contains("hidden")) renderHireModal();
    syncHiredWorkerSprites((state.hired_workers && state.hired_workers.active) || []);
    if (!petsModal.classList.contains("hidden")) renderPetsModal();
    if (!workshopModal.classList.contains("hidden")) renderWorkshopModal();
    if (!debtModal.classList.contains("hidden")) renderDebtModal();
    if (!eventModal.classList.contains("hidden")) {
      if (state.active_event) renderEventModal();
      else eventModal.classList.add("hidden");
    }
    if (!compendiumModal.classList.contains("hidden")) renderCompendiumModal();
    if (!statsModal.classList.contains("hidden")) renderStatsModal();
    if (!wardrobeModal.classList.contains("hidden")) highlightWardrobeSelection();
    if (state.pest_alerts && state.pest_alerts.length > 0) {
      sfx.playPestAlert();
      if (!message) setStatus(state.pest_alerts[state.pest_alerts.length - 1]);
    }
    if (state.worker_alerts && state.worker_alerts.length > 0) {
      const wMsg = state.worker_alerts[state.worker_alerts.length - 1];
      sfx.playClick();
      if (!message) setStatus(wMsg);
    }
    if (state.helper_alerts && state.helper_alerts.length > 0) {
      const hMsg = state.helper_alerts[state.helper_alerts.length - 1];
      sfx.playSprinkler();
      spawnParticlesAt(gardenHelper.x * TILE_PX, gardenHelper.y * TILE_PX - 10, "water");
      spawnFloatingTextWorld(gardenHelper.x * TILE_PX, gardenHelper.y * TILE_PX - 18, state.helper && state.helper.type === "robot" ? "🤖 ĐÃ XỬ LÝ!" : "🧑‍🎓 BẮT SÂU!", "#b8ebff");
      if (!message) setStatus(hMsg);
    }
    if (message) setStatus(message);
  }

  function setStatus(text) {
    statusBar.textContent = text;
  }

  function showComboBanner(combo, bonus) {
    if (combo < 2) return;
    comboBanner.textContent = bonus > 0 ? `🔥 COMBO ×${combo}! (+${bonus} xu)` : `🔥 COMBO ×${combo}!`;
    comboBanner.classList.remove("hidden");
    comboDisplayTimer = 2.4;
  }

  function renderHUD() {
    if (!gameState) return;
    hudUsername.textContent = gameState.username;
    hudGenderIcon.textContent = player.gender === "female" ? "👧" : "👦";
    hudCoins.textContent = gameState.coins;

    document.getElementById("count-seed-radish").textContent = gameState.inventory.seed_radish || 0;
    document.getElementById("count-seed-carrot").textContent = gameState.inventory.seed_carrot || 0;
    document.getElementById("count-seed-strawberry").textContent = gameState.inventory.seed_strawberry || 0;
    document.getElementById("count-seed-pumpkin").textContent = gameState.inventory.seed_pumpkin || 0;
    document.getElementById("count-item-fertilizer").textContent = gameState.inventory.item_fertilizer || 0;
    document.getElementById("count-item-pesticide").textContent = gameState.inventory.item_pesticide || 0;
    pestModalSprayCount.textContent = gameState.inventory.item_pesticide || 0;
    document.getElementById("count-item-feed").textContent = gameState.inventory.item_feed || 0;

    const wLvl = (gameState.player && gameState.player.watering_level) || 1;
    waterLevelTag.textContent = wLvl === 3 ? "Lv.3 2×2" : `Lv.${wLvl}`;

    const bLvl = (gameState.player && gameState.player.basket_level) || 1;
    const baseGoldPct = gameState.basket_upgrades && gameState.basket_upgrades[String(bLvl)]
      ? gameState.basket_upgrades[String(bLvl)].golden_pct : 12;
    const bonusGoldPct = Math.round(((gameState.buffs && gameState.buffs.golden_bonus) || 0) * 100);
    basketLevelTag.textContent = `✨${baseGoldPct + bonusGoldPct}%`;

    if (gameState.debts) {
      const d = gameState.debts;
      btnDebts.classList.remove("ready-pay", "graduated");
      if (d.graduated) {
        hudDebtText.textContent = "Đã tốt nghiệp!";
        btnDebts.classList.add("graduated");
      } else if (d.ready_count > 0) {
        hudDebtText.textContent = `Qua môn ngay! (${d.ready_count})`;
        btnDebts.classList.add("ready-pay");
      } else {
        hudDebtText.textContent = `Nợ: ${d.remaining_count} môn`;
      }
    }

    if (gameState.compendium) {
      const cp = gameState.compendium;
      const dqClaim = (gameState.daily_quests && gameState.daily_quests.claimable_count) || 0;
      const totalClaim = (cp.claimable_count || 0) + dqClaim;
      btnCompendium.classList.remove("claimable");
      if (totalClaim > 0) {
        hudCompendiumText.textContent = `Nhận ${totalClaim}! 🏅`;
        btnCompendium.classList.add("claimable");
      } else {
        hudCompendiumText.textContent = `Sổ (${cp.discovered_count}/${cp.total_count})`;
      }
    }

    if (gameState.npc_friendship) {
      const nf = gameState.npc_friendship;
      btnNpcs.classList.remove("has-reward");
      if (nf.claimable_rewards > 0) {
        hudNpcText.textContent = `Quà ❤️ (${nf.claimable_rewards})`;
        btnNpcs.classList.add("has-reward");
      } else {
        hudNpcText.textContent = `Làng (${nf.total_hearts}❤️)`;
      }
    }

    if (gameState.fair) {
      const unread = gameState.fair.unread_gifts || 0;
      btnOpenFair.classList.toggle("has-gift", unread > 0);
      if (unread > 0) {
        fairBadge.textContent = `${unread}🎁`;
        fairBadge.classList.remove("hidden");
        fairTabGiftCnt.textContent = `(${unread})`;
      } else {
        fairBadge.classList.add("hidden");
        fairTabGiftCnt.textContent = "";
      }
    }

    if (gameState.neighbors) {
      const nb = gameState.neighbors;
      const pests = nb.pests_in_village || 0;
      btnOpenVisit.classList.toggle("has-alert", pests > 0);
      if (pests > 0) {
        visitBadge.textContent = `${pests}🐛`;
        visitBadge.classList.remove("hidden");
      } else {
        visitBadge.classList.add("hidden");
      }
      visitTabLikesCnt.textContent = nb.my_likes > 0 ? `(❤️${nb.my_likes})` : "";
    }

    if (gameState.hired_workers) {
      const hw = gameState.hired_workers;
      const actCnt = (hw.active || []).length;
      const unw = hw.unclaimed_wages || 0;
      btnHire.classList.toggle("has-wage", unw > 0);
      if (unw > 0) {
        hudHireText.textContent = `Lương +${unw}xu!`;
        hireTabWageCnt.textContent = `(+${unw}xu)`;
      } else if (actCnt > 0) {
        hudHireText.textContent = `Thuê (${actCnt}/${hw.max_workers})`;
        hireTabWageCnt.textContent = `(${actCnt})`;
      } else {
        hudHireText.textContent = "Thuê SV";
        hireTabWageCnt.textContent = "";
      }
    }

    const rLvl = (gameState.player && gameState.player.rod_level) || 1;
    rodLevelTag.textContent = farmMap.hasZone("north_pond") ? `Lv.${rLvl}` : "🔒";

    if (gameState.market && gameState.crops[gameState.market.hot_crop]) {
      const hotName = gameState.crops[gameState.market.hot_crop].name;
      const fishShort = { perch: "Cá Rô", carp: "Cá Chép", koi: "Cá Koi" };
      const hotFish = fishShort[gameState.market.hot_fish] || "";
      hudHotBadge.textContent = `🔥 ${hotName} & ${hotFish} +25%`;
    }

    const inv = gameState.inventory;
    const totalSellable =
      (inv.crop_radish || 0) + (inv.crop_carrot || 0) + (inv.crop_strawberry || 0) + (inv.crop_pumpkin || 0) +
      (inv.gold_crop_radish || 0) + (inv.gold_crop_carrot || 0) + (inv.gold_crop_strawberry || 0) + (inv.gold_crop_pumpkin || 0) +
      (inv.prod_egg || 0) + (inv.prod_wool || 0) + (inv.prod_milk || 0) +
      (inv.gold_prod_egg || 0) + (inv.gold_prod_wool || 0) + (inv.gold_prod_milk || 0) +
      (inv.fish_perch || 0) + (inv.fish_carp || 0) + (inv.fish_koi || 0) +
      (inv.gold_fish_perch || 0) + (inv.gold_fish_carp || 0) + (inv.gold_fish_koi || 0) +
      (inv.art_fish_sauce || 0) + (inv.art_fabric || 0) + (inv.art_cheese || 0) + (inv.art_pumpkin_pie || 0) +
      (inv.gold_art_fish_sauce || 0) + (inv.gold_art_fabric || 0) + (inv.gold_art_cheese || 0) + (inv.gold_art_pumpkin_pie || 0);
    if (totalSellable > 0) {
      shopBadge.textContent = totalSellable;
      shopBadge.classList.remove("hidden");
    } else {
      shopBadge.classList.add("hidden");
    }

    if (gameState.helper && gameState.helper.level > 0) {
      const hl = gameState.helper;
      hudHelperBadge.textContent = hl.type === "robot" ? "🤖 Robot LM358" : "🧑‍🎓 Thực tập sinh";
      hudHelperBadge.title = hl.type === "robot"
        ? "Robot Cảm Biến LM358: Tự tưới cây khô & diệt sâu định kỳ mỗi 12s!"
        : "Sinh Viên Thực Tập: Tự tuần vườn bắt sâu ăn lá định kỳ mỗi 18s!";
      hudHelperBadge.classList.remove("hidden");
    } else {
      hudHelperBadge.classList.add("hidden");
    }
  }

  function getLiveWeather() {
    if (!gameState || !gameState.weather) return { is_raining: false, remaining_sec: 120 };
    const w = gameState.weather;
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const rem = w.remaining_sec - elapsed;
    if (rem > 0) return { is_raining: w.is_raining, remaining_sec: rem };
    const cycle = w.cycle_sec || 180;
    const rainDur = w.rain_duration || 45;
    const nextIsRain = !w.is_raining;
    const nextRem = Math.max(1, (nextIsRain ? rainDur : cycle - rainDur) + rem);
    return { is_raining: nextIsRain, remaining_sec: nextRem };
  }

  function updateWeatherHUD(liveWeather) {
    const rem = Math.max(1, Math.ceil(liveWeather.remaining_sec));
    if (liveWeather.is_raining) {
      if (hudWeatherIcon.src !== rainIconUrl) hudWeatherIcon.src = rainIconUrl;
      hudWeatherText.textContent = `Mưa tự tưới (${rem}s)`;
      hudWeatherBadge.classList.add("raining");
    } else {
      if (hudWeatherIcon.src !== sunIconUrl) hudWeatherIcon.src = sunIconUrl;
      hudWeatherText.textContent = `Nắng (${rem}s)`;
      hudWeatherBadge.classList.remove("raining");
    }
  }

  const CLIENT_SEASON_ORDER = ["spring", "summer", "autumn", "winter"];
  const CLIENT_SEASON_META = {
    spring: { icon: "🌸", short: "Xuân", name: "Mùa Xuân", buff: "🌸 Xuân: Rau củ lớn nhanh +25% (Dâu Tây thêm +25%!)" },
    summer: { icon: "☀️", short: "Hạ", name: "Mùa Hạ", buff: "☀️ Hạ: Ao Cá & Chuồng Trại lớn nhanh +25%" },
    autumn: { icon: "🍂", short: "Thu", name: "Mùa Thu", buff: "🍂 Thu: +10% tỉ lệ Nông Sản Vàng (×2 giá)" },
    winter: { icon: "❄️", short: "Đông", name: "Mùa Đông", buff: "❄️ Đông: +20% Giá Bán toàn bộ Nông Sản & Đặc Sản!" },
  };
  let lastNotifiedSeasonKey = null;

  function getLiveSeason() {
    if (!gameState || !gameState.season) {
      return { key: "spring", icon: "🌸", short: "Xuân", name: "Mùa Xuân", remaining_sec: 180, buff_label: CLIENT_SEASON_META.spring.buff, year: 1 };
    }
    const s = gameState.season;
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const rem = s.remaining_sec - elapsed;
    if (rem > 0) return { ...s, remaining_sec: rem };
    const dur = s.duration_sec || 180;
    const steps = Math.floor((-rem) / dur) + 1;
    const curIdx = CLIENT_SEASON_ORDER.indexOf(s.key);
    const nextKey = CLIENT_SEASON_ORDER[(curIdx + steps) % 4];
    const meta = CLIENT_SEASON_META[nextKey];
    const nextRem = dur - ((-rem) % dur);
    return {
      ...s,
      key: nextKey,
      icon: meta.icon,
      short: meta.short,
      name: meta.name,
      buff_label: meta.buff,
      remaining_sec: nextRem,
    };
  }

  function updateSeasonHUD(liveSeason, liveWeather = null) {
    const rem = Math.max(1, Math.ceil(liveSeason.remaining_sec));
    hudSeasonText.textContent = `${liveSeason.icon} ${liveSeason.short} (${rem}s)`;
    hudSeasonBadge.title = liveSeason.buff_label;
    hudSeasonBadge.className = `badge season-badge season-${liveSeason.key}`;

    // v15 Seasonal Hazard HUD Badge
    const isRaining = !!(liveWeather && liveWeather.is_raining);
    if (liveSeason.key === "summer" && !isRaining) {
      hudHazardBadge.textContent = "🔥 Nắng gắt (khô ×2)";
      hudHazardBadge.title = "Nắng Gắt Mùa Hạ: Đất ngoài trời khô nhanh gấp đôi! Nhà Kính & Vòi Tưới miễn nhiễm.";
      hudHazardBadge.className = "badge hazard-badge hazard-heatwave";
    } else if (liveSeason.key === "winter") {
      hudHazardBadge.textContent = "🥶 Sương muối (-35%)";
      hudHazardBadge.title = "Sương Muối Mùa Đông: Cây ngoài trời lớn chậm -35%! Trồng trong Nhà Kính để giữ khí hậu Mùa Xuân.";
      hudHazardBadge.className = "badge hazard-badge hazard-frost";
    } else {
      hudHazardBadge.className = "badge hazard-badge hidden";
    }

    if (lastNotifiedSeasonKey && lastNotifiedSeasonKey !== liveSeason.key) {
      setStatus(`🗓️ Sang ${liveSeason.name} rồi! ${liveSeason.buff_label} — Lễ Hội mùa mới đã mở [L]!`);
      if (token) {
        api("/api/state").then((res) => applyState(res.state, "", false)).catch(() => {});
      }
    }
    lastNotifiedSeasonKey = liveSeason.key;

    if (gameState && gameState.festival) {
      const f = gameState.festival;
      btnFestival.classList.remove("open-fest");
      if (!f.submitted) {
        hudFestivalText.textContent = "Lễ Hội! 🏆";
        btnFestival.classList.add("open-fest");
      } else {
        hudFestivalText.textContent = f.gold_trophies > 0 ? `Lễ Hội (🥇${f.gold_trophies})` : "Lễ Hội ✓";
      }
    }
  }

  function getLivePlot(plot, liveWeather, liveSeason = null) {
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const autoW = !!plot.auto_watered;
    const inGH = !!plot.in_greenhouse;
    const isRaining = !!(liveWeather && liveWeather.is_raining);
    const isHeatwave = !inGH && !autoW && !isRaining && liveSeason && liveSeason.key === "summer";
    const drainRate = isHeatwave ? 2.0 : 1.0;

    let waterRem = autoW ? 999 : Math.max(0, plot.water_remaining - elapsed * drainRate);
    if (isRaining && !inGH) {
      waterRem = Math.max(waterRem, liveWeather.remaining_sec + 15);
    }
    const isWatered = autoW || waterRem > 0;
    let growthSec = plot.growth_sec;
    let progress = plot.progress;
    let ready = plot.ready;

    const hasPest = !inGH && !!plot.has_pest;
    const pestRem = hasPest ? Math.max(0, (plot.pest_remaining || 0) - elapsed) : 0;

    if (plot.crop_type && gameState && gameState.crops[plot.crop_type]) {
      const cfg = gameState.crops[plot.crop_type];
      const growTime = cfg.grow_time;
      if (!hasPest) {
        const wetElapsed = (autoW || (isRaining && !inGH)) ? elapsed : Math.min(elapsed, plot.water_remaining / drainRate);
        const baseGrow = (gameState && gameState.buffs && gameState.buffs.grow_mult) || 1.0;
        let effGrowBuff, favMult, hazardMult;
        if (inGH) {
          effGrowBuff = baseGrow * 1.25;
          favMult = cfg.favorite_season === "spring" ? 1.25 : 1.0;
          hazardMult = 1.0;
        } else {
          effGrowBuff = (gameState && gameState.buffs && gameState.buffs.crop_grow_mult) || baseGrow;
          favMult = (liveSeason && cfg.favorite_season === liveSeason.key) ? 1.25 : 1.0;
          hazardMult = (liveSeason && liveSeason.key === "winter") ? 0.65 : 1.0;
        }
        const mult = (plot.fertilized ? (gameState.fertilizer_mult || 2.0) : 1.0) * effGrowBuff * favMult * hazardMult;
        growthSec = Math.min(growTime, plot.growth_sec + wetElapsed * mult);
      }
      progress = Math.min(1, growthSec / growTime);
      ready = !hasPest && growthSec >= growTime - 0.01;
    }

    return {
      ...plot,
      water_remaining: waterRem,
      is_watered: isWatered,
      auto_watered: autoW,
      in_greenhouse: inGH,
      has_pest: hasPest,
      pest_remaining: pestRem,
      growth_sec: growthSec,
      progress,
      ready,
    };
  }

  function getLiveAnimal(animal) {
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const fedRem = Math.max(0, animal.fed_remaining - elapsed);
    const isFed = fedRem > 0;
    let prodSec = animal.prod_sec;
    let progress = animal.progress;
    let ready = animal.ready;

    if (gameState && gameState.animal_types && gameState.animal_types[animal.animal_type]) {
      const cfg = gameState.animal_types[animal.animal_type];
      const fedElapsed = Math.min(elapsed, animal.fed_remaining);
      const academicGrow = (gameState && gameState.buffs && gameState.buffs.animal_fish_grow_mult) || ((gameState && gameState.buffs && gameState.buffs.grow_mult) || 1.0);
      const mult = (animal.boosted ? (gameState.veg_feed_mult || 1.5) : 1.0) * academicGrow;
      prodSec = Math.min(cfg.prod_time, animal.prod_sec + fedElapsed * mult);
      progress = Math.min(1, prodSec / cfg.prod_time);
      ready = prodSec >= cfg.prod_time - 0.01;
    }

    return { ...animal, fed_remaining: fedRem, is_fed: isFed, prod_sec: prodSec, progress, ready };
  }

  function getLivePondFish(fish) {
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const fedRem = Math.max(0, fish.fed_remaining - elapsed);
    const isFed = fedRem > 0;
    let prodSec = fish.prod_sec;
    let progress = fish.progress;
    let ready = fish.ready;

    if (gameState && gameState.fish_types && gameState.fish_types[fish.fish_type]) {
      const cfg = gameState.fish_types[fish.fish_type];
      const fedElapsed = Math.min(elapsed, fish.fed_remaining);
      const academicGrow = (gameState && gameState.buffs && gameState.buffs.animal_fish_grow_mult) || ((gameState && gameState.buffs && gameState.buffs.grow_mult) || 1.0);
      const mult = (fish.boosted ? (gameState.veg_feed_mult || 1.5) : 1.0) * academicGrow;
      prodSec = Math.min(cfg.prod_time, fish.prod_sec + fedElapsed * mult);
      progress = Math.min(1, prodSec / cfg.prod_time);
      ready = prodSec >= cfg.prod_time - 0.01;
    }

    return { ...fish, fed_remaining: fedRem, is_fed: isFed, prod_sec: prodSec, progress, ready };
  }



  function getLivePets() {
    if (!gameState || !gameState.pets) return [];
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    return gameState.pets.map((p) => {
      const rem = Math.max(0, p.gift_remaining - elapsed);
      return { ...p, gift_remaining: rem, gift_ready: rem <= 0.02 };
    });
  }

  function updateV16HUD() {
    if (!gameState) return;
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);

    // 1. Active random event badge
    const ev = gameState.active_event;
    if (ev) {
      const rem = Math.max(0, ev.remaining_sec - elapsed);
      if (rem > 0) {
        const evId = `${ev.key}_${Math.round(ev.spawned_at || 0)}`;
        if (lastNotifiedEventKey !== evId) {
          lastNotifiedEventKey = evId;
          sfx.playEventAppear();
          setStatus(`${ev.icon} Sự kiện mới: ${ev.title} — Bấm badge trên HUD hoặc phím [V] để xử lý!`);
        }
        hudEventBadge.textContent = `${ev.icon} Sự kiện! (${Math.ceil(rem)}s) [V]`;
        hudEventBadge.classList.remove("hidden");
        if (!eventModal.classList.contains("hidden")) {
          eventTimerBanner.innerHTML = `<span>${ev.icon} Sự kiện ngẫu nhiên sinh viên</span><span>Hết hạn sau: <strong>${Math.ceil(rem)}s</strong></span>`;
        }
      } else {
        hudEventBadge.classList.add("hidden");
      }
    } else {
      hudEventBadge.classList.add("hidden");
      lastNotifiedEventKey = null;
    }

    // 2. Flash Trader x1.8 badge
    const fs = gameState.flash_sale;
    if (fs) {
      const rem = Math.max(0, fs.remaining_sec - elapsed);
      if (rem > 0) {
        hudFlashBadge.textContent = `⚡ ${fs.crop_name} ×${fs.mult} (${Math.ceil(rem)}s)`;
        hudFlashBadge.classList.remove("hidden");
      } else {
        hudFlashBadge.classList.add("hidden");
      }
    } else {
      hudFlashBadge.classList.add("hidden");
    }

    // 3. Luck Buff +15% Golden badge
    const lb = gameState.luck_buff;
    if (lb) {
      const rem = Math.max(0, lb.remaining_sec - elapsed);
      if (rem > 0) {
        hudLuckBadge.textContent = `🍀 +${lb.bonus_pct}% Vàng (${Math.ceil(rem)}s)`;
        hudLuckBadge.classList.remove("hidden");
      } else {
        hudLuckBadge.classList.add("hidden");
      }
    } else {
      hudLuckBadge.classList.add("hidden");
    }
  
    // 4. Mystery Wandering Trader countdown (v21)
    if (gameState.fair && gameState.fair.trader) {
      const tr = gameState.fair.trader;
      const cycle = tr.cycle_sec || 150;
      let rem = tr.remaining_sec - elapsed;
      if (rem <= 0) rem = cycle - ((-rem) % cycle);
      const sec = Math.max(1, Math.ceil(rem));
      hudTraderBadge.textContent = `🧙 Thương Lái (${sec}s)`;
      if (!fairModal.classList.contains("hidden") && activeFairTab === "trader") {
        const tmEl = traderTimerBanner.querySelector(".trader-countdown-sec");
        if (tmEl) tmEl.textContent = `${sec}s`;
      }
    }
  }

  function openEventModal() {
    if (!gameState || !gameState.active_event) {
      setStatus("Hiện chưa có sự kiện ngẫu nhiên nào. Hãy tiếp tục làm vườn nhé!");
      return;
    }
    renderEventModal();
    eventModal.classList.remove("hidden");
  }

  function renderEventModal() {
    if (!gameState || !gameState.active_event) {
      eventModal.classList.add("hidden");
      return;
    }
    const ev = gameState.active_event;
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const rem = Math.max(1, Math.ceil(ev.remaining_sec - elapsed));
    eventModalTitle.textContent = `${ev.icon} ${ev.title}`;
    eventTimerBanner.innerHTML = `<span>${ev.icon} Sự kiện ngẫu nhiên sinh viên</span><span>Hết hạn sau: <strong>${rem}s</strong></span>`;
    eventDescBox.textContent = ev.desc;
    eventChoiceALabel.textContent = ev.choice_a_label;
    eventChoiceADesc.textContent = ev.choice_a_desc;
    eventChoiceBLabel.textContent = ev.choice_b_label;
    eventChoiceBDesc.textContent = ev.choice_b_desc;
    if (ev.choice_c_label) {
      eventChoiceCLabel.textContent = ev.choice_c_label;
      eventChoiceCDesc.textContent = ev.choice_c_desc || "";
      btnEventChoiceC.classList.remove("hidden");
    } else {
      btnEventChoiceC.classList.add("hidden");
    }
  }

  async function submitEventChoice(choice) {
    if (!gameState || !gameState.active_event) return;
    try {
      const res = await api("/api/event_choice", "POST", { choice });
      sfx.playOrderComplete();
      eventModal.classList.add("hidden");
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  }

  function updateOrdersAndPetsHUD(livePets) {
    // 1. Orders button
    if (gameState && gameState.orders) {
      const o = gameState.orders;
      btnOrders.classList.remove("ready-order");
      if (o.ready_count > 0) {
        hudOrderText.textContent = `Giao ${o.ready_count} đơn!`;
        btnOrders.classList.add("ready-order");
      } else {
        hudOrderText.textContent = `Đơn (${(o.orders || []).length})`;
      }
    }

    // 2. Pets button
    const readyPets = livePets.filter((p) => p.gift_ready).length;
    if (readyPets > prevReadyPetGiftCount) {
      sfx.playClick();
      setStatus(`🐾 Thú cưng vừa nhặt được quà kho báu! Bấm vào bé hoặc phím [P] để nhận ngay!`);
      if (!petsModal.classList.contains("hidden")) renderPetsModal();
    }
    prevReadyPetGiftCount = readyPets;
    btnPets.classList.remove("gift-ready");
    if (livePets.length === 0) {
      hudPetText.textContent = "Thú Cưng";
    } else if (readyPets > 0) {
      hudPetText.textContent = `Quà Bé! (${readyPets})`;
      btnPets.classList.add("gift-ready");
    } else {
      const soonest = Math.max(1, Math.ceil(Math.min(...livePets.map((p) => p.gift_remaining))));
      hudPetText.textContent = `Bé (${soonest}s)`;
    }
  }

  function getLiveFoodBuff() {
    if (!gameState || !gameState.food_buff) return null;
    const fb = gameState.food_buff;
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const rem = fb.remaining_sec - elapsed;
    if (rem <= 0) return null;
    return { ...fb, remaining_sec: rem };
  }

  function getLiveCraftingJobs() {
    if (!gameState || !gameState.crafting_jobs) return [];
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    return gameState.crafting_jobs.map((j) => {
      const rem = Math.max(0, j.remaining_sec - elapsed);
      const dur = Math.max(1, j.duration);
      const prog = Math.min(1, Math.max(0, 1 - rem / dur));
      return { ...j, remaining_sec: rem, progress: prog, ready: rem <= 0.02 };
    });
  }

  function updateWorkshopAndFoodHUD(liveJobs, liveFoodBuff) {
    // 1. Live active meal buff pill on HUD & player speed buff sync
    const acadSpeed = (gameState && gameState.academic_buffs && gameState.academic_buffs.speed_mult) || 1.0;
    const foodSpeed = liveFoodBuff ? liveFoodBuff.speed_mult : 1.0;
    player.setSpeedBuff(acadSpeed * foodSpeed);

    if (liveFoodBuff) {
      const rem = Math.max(1, Math.ceil(liveFoodBuff.remaining_sec));
      hudFoodBuff.textContent = `🍲 ${liveFoodBuff.name} (${rem}s)`;
      hudFoodBuff.classList.remove("hidden");
    } else {
      hudFoodBuff.classList.add("hidden");
    }

    // 2. Workshop HUD button status
    const cap = (gameState && gameState.workshop_capacity) || 0;
    const readyCount = liveJobs.filter((j) => j.ready).length;
    if (readyCount > prevReadyCraftCount) {
      sfx.playCraftReady();
      setStatus(`🍳 Xưởng Bếp Quê đã chế biến xong ${readyCount} món! Bấm [C] hoặc ra Xưởng để nhận!`);
      if (!workshopModal.classList.contains("hidden")) renderWorkshopModal();
    }
    prevReadyCraftCount = readyCount;

    btnWorkshop.classList.remove("ready-craft");
    if (cap <= 0) {
      hudWorkshopText.textContent = "Bếp Quê 🔒";
    } else if (readyCount > 0) {
      hudWorkshopText.textContent = `Xong ${readyCount} món!`;
      btnWorkshop.classList.add("ready-craft");
    } else if (liveJobs.length > 0) {
      const soonest = Math.max(1, Math.ceil(Math.min(...liveJobs.map((j) => j.remaining_sec))));
      hudWorkshopText.textContent = `Đang nấu (${soonest}s)`;
    } else {
      hudWorkshopText.textContent = "Bếp Quê";
    }
  }

  function getLiveShipment() {
    if (!gameState || !gameState.shipment) return null;
    const s = gameState.shipment;
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const rem = Math.max(0, s.remaining_sec - elapsed);
    const tripSec = Math.max(1, s.trip_sec);
    const progress = Math.min(1, Math.max(0, 1 - rem / tripSec));
    const arrived = rem <= 0.02;
    return { ...s, remaining_sec: rem, progress, arrived };
  }

  function getLighting(now) {
    const mode = TIME_MODES[timeModeIdx].key;
    if (mode === "day") return { tint: null, darkness: 0, lanternOn: false };
    if (mode === "dusk") return { tint: "rgba(255, 140, 60, 0.18)", darkness: 0.14, lanternOn: true };
    if (mode === "night") return { tint: "rgba(18, 28, 68, 0.36)", darkness: 0.36, lanternOn: true };

    const t = (now / 90000) % 1;
    if (t < 0.55) return { tint: null, darkness: 0, lanternOn: false };
    if (t < 0.72) {
      const k = Math.sin(((t - 0.55) / 0.17) * Math.PI);
      return { tint: `rgba(255, 136, 56, ${(0.18 * k).toFixed(3)})`, darkness: 0.12 * k, lanternOn: k > 0.4 };
    }
    if (t < 0.92) {
      const k = Math.sin(((t - 0.72) / 0.20) * Math.PI);
      const d = 0.15 + 0.21 * k;
      return { tint: `rgba(18, 28, 68, ${d.toFixed(3)})`, darkness: d, lanternOn: true };
    }
    const k = 1 - (t - 0.92) / 0.08;
    return { tint: `rgba(255, 170, 95, ${(0.12 * k).toFixed(3)})`, darkness: 0.08 * k, lanternOn: k > 0.5 };
  }

  function snapCamera() {
    camX = Math.max(0, Math.min(WORLD_PX_W - canvas.width, player.x * TILE_PX - canvas.width / 2));
    camY = Math.max(0, Math.min(WORLD_PX_H - canvas.height, player.y * TILE_PX - canvas.height / 2));
  }

  function updateCamera() {
    const targetX = Math.max(0, Math.min(WORLD_PX_W - canvas.width, player.x * TILE_PX - canvas.width / 2));
    const targetY = Math.max(0, Math.min(WORLD_PX_H - canvas.height, player.y * TILE_PX - canvas.height / 2));
    camX += (targetX - camX) * 0.14;
    camY += (targetY - camY) * 0.14;
  }

  function slotToWorldCenter(slotIndex) {
    const { col, row } = farmMap.slotToTile(slotIndex);
    return { cx: col * TILE_PX + TILE_PX / 2, cy: row * TILE_PX + TILE_PX / 2 };
  }

  function spawnParticlesAt(cx, cy, type) {
    const count = type === "golden" ? 22 : (type === "water" ? 10 : 12);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (type === "golden" ? 30 : 20) + Math.random() * 58;
      let color = "#dba676";
      if (type === "water") color = i % 2 === 0 ? "#5cc8ff" : "#b8ebff";
      else if (type === "harvest") color = i % 2 === 0 ? "#ffd84d" : "#82db4b";
      else if (type === "golden") color = i % 3 === 0 ? "#ffffff" : (i % 3 === 1 ? "#ffe866" : "#ffaa1f");
      else if (type === "fertilizer") color = i % 2 === 0 ? "#b4f078" : "#5fb844";
      else if (type === "shovel") color = i % 2 === 0 ? "#9e673e" : "#7d4e2d";
      else if (type === "feed") color = i % 2 === 0 ? "#ffd84d" : "#ff8596";

      particles.push({
        x: cx + (Math.random() - 0.5) * 20,
        y: cy + (Math.random() - 0.5) * 14,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 40,
        life: (type === "golden" ? 0.7 : 0.45) + Math.random() * 0.25,
        maxLife: type === "golden" ? 0.95 : 0.7,
        size: 3 + Math.floor(Math.random() * 3),
        color,
      });
    }
    if (type === "water") {
      ripples.push({ x: cx, y: cy + 3, r: 5, maxR: 22, life: 0.42, maxLife: 0.42 });
    }
  }

  function spawnParticles(slotIndex, type) {
    const { cx, cy } = slotToWorldCenter(slotIndex);
    spawnParticlesAt(cx, cy, type);
  }

  function spawnFloatingTextWorld(wx, wy, text, color = "#fff6e3") {
    floatingTexts.push({ x: wx, y: wy, text, color, life: 1.35, maxLife: 1.35 });
  }

  function spawnFloatingText(slotIndex, text, color = "#fff6e3") {
    const { cx, cy } = slotToWorldCenter(slotIndex);
    spawnFloatingTextWorld(cx, cy - 10, text, color);
  }

  function clientToWorldTile(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const sx = ((clientX - rect.left) / rect.width) * canvas.width;
    const sy = ((clientY - rect.top) / rect.height) * canvas.height;
    const wx = sx + camX;
    const wy = sy + camY;
    return { col: Math.floor(wx / TILE_PX), row: Math.floor(wy / TILE_PX), tx: wx / TILE_PX, ty: wy / TILE_PX };
  }

  function isPlotInReach(slotIndex) {
    const { col, row } = farmMap.slotToTile(slotIndex);
    return Math.hypot(player.x - (col + 0.5), player.y - (row + 0.5)) <= REACH_TILES;
  }

  function getPlotBySlot(slotIndex) {
    if (!gameState) return null;
    return gameState.plots.find((p) => p.slot_index === slotIndex) || null;
  }

  function getAnimalById(animalId) {
    if (!gameState || !gameState.animals) return null;
    return gameState.animals.find((a) => a.id === animalId) || null;
  }

  function getPondFishById(fishId) {
    if (!gameState || !gameState.pond_fish) return null;
    return gameState.pond_fish.find((f) => f.id === fishId) || null;
  }

  // ==================== FISH INTERACTION (V9) ====================
  async function interactWithPondFish(fishId) {
    if (!gameState || busyFish.has(fishId)) return;
    const raw = getPondFishById(fishId);
    const ent = fishPond.entities.get(fishId);
    if (!raw || !ent) return;

    const live = getLivePondFish(raw);
    const wx = ent.x * TILE_PX;
    const wy = ent.y * TILE_PX - 10;

    busyFish.add(fishId);
    player.triggerAction(live.ready ? "harvest" : "feed", Math.floor(ent.x), Math.floor(ent.y));
    fishPond.spawnSplash(fishId);

    try {
      if (live.ready) {
        const res = await api("/api/collect_fish", "POST", { fish_id: fishId });
        applyState(res.state, res.message);
        sfx.playSplash();
        if (res.is_golden) {
          sfx.playGolden();
          spawnParticlesAt(wx, wy, "golden");
          spawnFloatingTextWorld(wx, wy - 10, "✨ CÁ VÀNG ×2!", "#ffe866");
        } else {
          sfx.playHarvest();
          spawnParticlesAt(wx, wy, "water");
          spawnFloatingTextWorld(wx, wy - 8, res.message, "#b8ebff");
        }
      } else if (!live.is_fed || selectedTool === "feed") {
        const res = await api("/api/feed_fish", "POST", { fish_id: fishId, food_type: "auto" });
        applyState(res.state, res.message);
        sfx.playSplash();
        spawnParticlesAt(wx, wy, "water");
        spawnFloatingTextWorld(wx, wy - 8, res.boosted ? "Ăn rau ×1.5! 🐟" : "Rải cám! 🐟", "#b8ebff");
      } else {
        const cfg = gameState.fish_types[raw.fish_type];
        const rem = Math.max(1, Math.ceil((cfg.prod_time - live.prod_sec) / (live.boosted ? 1.5 : 1)));
        sfx.playSplash();
        setStatus(`${cfg.name} đang bơi khỏe (~${rem}s nữa kéo lưới được)!`);
      }
    } catch (err) {
      setStatus(err.message);
      sfx.playError();
      spawnFloatingTextWorld(wx, wy - 8, "!", "#ff8594");
    } finally {
      busyFish.delete(fishId);
    }
  }


  // ==================== COMPANION PET INTERACTION (V12) ====================
  async function interactWithPet(petType) {
    if (!gameState || busyPets.has(petType)) return;
    const ent = companionPets.entities.get(petType);
    const wx = ent ? ent.x * TILE_PX : player.x * TILE_PX;
    const wy = ent ? ent.y * TILE_PX - 12 : player.y * TILE_PX - 12;

    busyPets.add(petType);
    try {
      const res = await api("/api/pet_interact", "POST", { pet_type: petType });
      if (petType === "dog") sfx.playBark();
      else sfx.playMeow();
      companionPets.spawnHearts(petType, res.claimed_gift ? 6 : 4);
      if (res.claimed_gift) {
        sfx.playCoin();
        spawnParticlesAt(wx, wy, "golden");
        spawnFloatingTextWorld(wx, wy - 10, "🐾 QUÀ THÚ CƯNG!", "#ffe866");
      } else {
        spawnFloatingTextWorld(wx, wy - 8, res.leveled_up ? "❤️ TĂNG TIM!" : "❤️", "#ff8596");
      }
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    } finally {
      busyPets.delete(petType);
    }
  }

  // ==================== ANIMAL INTERACTION ====================
  async function interactWithAnimal(animalId) {
    if (!gameState || busyAnimals.has(animalId)) return;
    const raw = getAnimalById(animalId);
    const ent = herd.entities.get(animalId);
    if (!raw || !ent) return;

    const live = getLiveAnimal(raw);
    const wx = ent.x * TILE_PX;
    const wy = ent.y * TILE_PX - 12;

    busyAnimals.add(animalId);
    player.triggerAction(live.ready ? "harvest" : "feed", Math.floor(ent.x), Math.floor(ent.y));

    try {
      if (live.ready) {
        const res = await api("/api/collect_animal", "POST", { animal_id: animalId });
        applyState(res.state, res.message);
        sfx.playAnimal(raw.animal_type);
        if (res.is_golden) {
          sfx.playGolden();
          spawnParticlesAt(wx, wy, "golden");
          spawnFloatingTextWorld(wx, wy - 10, "✨ VÀNG ×2!", "#ffe866");
        } else {
          sfx.playHarvest();
          spawnParticlesAt(wx, wy, "harvest");
          spawnFloatingTextWorld(wx, wy - 8, res.message, "#ffd84d");
        }
      } else if (!live.is_fed || selectedTool === "feed") {
        const res = await api("/api/feed_animal", "POST", { animal_id: animalId, food_type: "auto" });
        applyState(res.state, res.message);
        sfx.playFeed();
        sfx.playAnimal(raw.animal_type);
        herd.spawnHearts(animalId, 5);
        spawnParticlesAt(wx, wy, "feed");
        spawnFloatingTextWorld(wx, wy - 8, res.boosted ? "Ăn rau ×1.5! ❤️" : "No rồi! ❤️", "#ffccd4");
      } else {
        const cfg = gameState.animal_types[raw.animal_type];
        const rem = Math.max(1, Math.ceil((cfg.prod_time - live.prod_sec) / (live.boosted ? 1.5 : 1)));
        sfx.playAnimal(raw.animal_type);
        herd.spawnHearts(animalId, 2);
        setStatus(`${cfg.name} đang vui vẻ tạo ${cfg.product_name} (~${rem}s nữa)!`);
      }
    } catch (err) {
      setStatus(err.message);
      sfx.playError();
      spawnFloatingTextWorld(wx, wy - 8, "!", "#ff8594");
    } finally {
      busyAnimals.delete(animalId);
    }
  }

  // ==================== PLOT INTERACTION ====================
  async function executePlotAction(slotIndex, fromDrag = false) {
    if (!gameState || slotIndex < 0 || busySlots.has(slotIndex)) return;
    const rawPlot = getPlotBySlot(slotIndex);
    if (!rawPlot) return;
    const { col, row } = farmMap.slotToTile(slotIndex);
    const livePlot = getLivePlot(rawPlot, getLiveWeather(), getLiveSeason());

    if (fromDrag) {
      if (!isPlotInReach(slotIndex)) return;
      if (selectedTool.startsWith("seed_") && livePlot.crop_type !== null) return;
      if (selectedTool === "harvest" && (!livePlot.crop_type || !livePlot.ready)) return;
      if (selectedTool === "fertilizer" && (!livePlot.crop_type || livePlot.ready || livePlot.fertilized)) return;
      if (selectedTool === "pesticide" && (!livePlot.crop_type || (livePlot.protected && !livePlot.has_pest))) return;
      if (selectedTool === "shovel" && !livePlot.crop_type) return;
      if (selectedTool === "feed" || selectedTool === "rod") return;
    }

    if (selectedTool === "feed") {
      if (!fromDrag) setStatus("Hãy mang Cám sang Chuồng Trại phía Tây hoặc Ao Cá phía Bắc!");
      return;
    }
    if (selectedTool === "rod") {
      if (!fromDrag) setStatus("Hãy cầm Cần Câu ra Cầu Gỗ Ao Cá phía Bắc (hoặc bấm phím [F]) để câu cá!");
      return;
    }

    // If this plot has an active pest and player isn't using pesticide or shovel -> open Pest Catching Mini-game!
    if (livePlot.has_pest && selectedTool !== "pesticide" && selectedTool !== "shovel") {
      if (!fromDrag) {
        sfx.playPestAlert();
        openPestModal(slotIndex);
      }
      return;
    }

    busySlots.add(slotIndex);
    player.triggerAction(selectedTool, col, row);
    try {
      if (selectedTool.startsWith("seed_")) {
        const cropType = selectedTool.replace("seed_", "");
        const res = await api("/api/plant", "POST", { slot_index: slotIndex, crop_type: cropType });
        applyState(res.state, res.message);
        sfx.playPlant();
        spawnParticles(slotIndex, "plant");
        spawnFloatingText(slotIndex, "Gieo hạt!", "#e2ffbd");
      } else if (selectedTool === "water") {
        const res = await api("/api/water", "POST", { slot_index: slotIndex });
        applyState(res.state, res.message);
        sfx.playWater();
        const slots = res.watered_slots || [slotIndex];
        for (const s of slots) spawnParticles(s, "water");
        spawnFloatingText(slotIndex, slots.length > 1 ? `Tưới ${slots.length} ô!` : "Tưới nước!", "#b8ebff");
      } else if (selectedTool === "harvest") {
        if (!livePlot.crop_type) {
          if (!fromDrag) { setStatus("Ô đất này đang trống."); sfx.playError(); }
        } else if (!livePlot.ready) {
          if (!fromDrag) { setStatus("Cây chưa trưởng thành! Hãy tưới nước để cây lớn."); sfx.playError(); }
        } else {
          const res = await api("/api/harvest", "POST", { slot_index: slotIndex });
          applyState(res.state, res.message);
          if (res.combo >= 2) showComboBanner(res.combo, res.combo_bonus || 0);
          if (res.is_golden) {
            sfx.playGolden();
            spawnParticles(slotIndex, "golden");
            spawnFloatingText(slotIndex, "✨ VÀNG ×2!", "#ffe866");
          } else {
            sfx.playComboHarvest(res.combo || 1);
            spawnParticles(slotIndex, "harvest");
            const lbl = res.combo_bonus > 0 ? `×${res.combo} (+${res.combo_bonus} xu)` : res.message;
            spawnFloatingText(slotIndex, lbl, "#ffd84d");
          }
          if (res.bonus_seeds > 0) {
            sfx.playSeedDrop();
            const { cx, cy } = slotToWorldCenter(slotIndex);
            spawnFloatingTextWorld(cx, cy - 26, `+${res.bonus_seeds} Hạt giống! 🌱`, "#b4f078");
          }
        }
      } else if (selectedTool === "fertilizer") {
        const res = await api("/api/fertilize", "POST", { slot_index: slotIndex });
        applyState(res.state, res.message);
        sfx.playFertilize();
        spawnParticles(slotIndex, "fertilizer");
        spawnFloatingText(slotIndex, "Tốc độ ×2!", "#b4f078");
      } else if (selectedTool === "pesticide") {
        const res = await api("/api/pesticide", "POST", { slot_index: slotIndex });
        applyState(res.state, res.message);
        sfx.playSpray();
        spawnParticles(slotIndex, "water");
        spawnFloatingText(slotIndex, res.cured ? "🧴 Diệt sâu!" : "🛡️ Bảo vệ!", "#b8ebff");
      } else if (selectedTool === "shovel") {
        const res = await api("/api/clear", "POST", { slot_index: slotIndex });
        applyState(res.state, res.message);
        sfx.playShovel();
        spawnParticles(slotIndex, "shovel");
        spawnFloatingText(slotIndex, "Đã dọn!", "#f2c496");
      }
    } catch (err) {
      if (!fromDrag) {
        setStatus(err.message);
        sfx.playError();
        spawnFloatingText(slotIndex, "!", "#ff8594");
      }
    } finally {
      busySlots.delete(slotIndex);
    }
  }

  async function claimShipmentPayout() {
    try {
      const res = await api("/api/claim_shipment", "POST", {});
      sfx.playCoin();
      sfx.playUnlock();
      const wx = truck.dockX * TILE_PX;
      const wy = truck.roadY * TILE_PX - 16;
      spawnParticlesAt(wx, wy, "golden");
      spawnFloatingTextWorld(wx, wy - 8, `+${res.payout} xu!`, "#ffd84d");
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  }

  function openFishingModal() {
    if (!gameState) return;
    if (!farmMap.hasZone("north_pond")) {
      sfx.playError();
      setStatus("Bạn cần mở khóa Ao Cá Bắc (180 xu) ở Sạp Mở Rộng để nhận Cần Câu & câu cá!");
      openShopModal("expand");
      return;
    }
    const rLvl = (gameState.player && gameState.player.rod_level) || 1;
    const rCfg = gameState.rod_upgrades[String(rLvl)];
    fishingRodBanner.innerHTML = `
      <span>🎣 <strong>${rCfg.name}</strong> • Vùng câu: <strong>${rCfg.zone_pct}%</strong></span>
      <span>🏴‍☠️ Rương Kho Báu: <strong>${rCfg.treasure_pct}%</strong></span>
    `;
    fishingModal.classList.remove("hidden");
    player.triggerAction("rod", 27, 5);
    fishingGame.start(rLvl, gameState.rod_upgrades);
  }

  function closeFishingModal() {
    fishingGame.stop();
    fishingModal.classList.add("hidden");
  }

  function triggerInteractable(item) {
    if (!item) return;
    if (item.type === "festival") {
      sfx.playClick();
      openFestivalModal();
    } else if (item.type === "orders") {
      sfx.playClick();
      openOrdersModal();
    } else if (item.type === "pets") {
      sfx.playClick();
      openPetsModal();
    } else if (item.type === "workshop") {
      sfx.playClick();
      openWorkshopModal();
    } else if (item.type === "debts") {
      sfx.playClick();
      openDebtModal();
    } else if (item.type === "wardrobe") {
      sfx.playWardrobe();
      openWardrobeModal();
    } else if (item.type === "barn") {
      sfx.playClick();
      openBarnModal();
    } else if (item.type === "pond") {
      sfx.playClick();
      openPondModal();
    } else if (item.type === "fishing") {
      openFishingModal();
    } else if (item.type === "shipping") {
      const liveShip = getLiveShipment();
      if (liveShip && liveShip.arrived) claimShipmentPayout();
      else { sfx.playClick(); openShippingModal(); }
    } else if (item.type === "market") {
      sfx.playClick();
      openShopModal(item.tab || "buy");
    } else if (item.type === "unlock_zone") {
      sfx.playClick();
      openShopModal("expand");
    } else if (item.type === "sign") {
      sfx.playClick();
      setStatus(item.text);
      spawnFloatingTextWorld((item.col + 0.5) * TILE_PX, item.row * TILE_PX, "📋", "#ffe285");
    }
  }

  function handleKeyInteract() {
    if (!gameState || anyModalOpen()) return;
    const nearPet = companionPets.findNearestToPlayer(player.x, player.y, 1.75);
    if (nearPet) {
      const liveP = getLivePets().find((p) => p.pet_type === nearPet.pet_type);
      if (liveP && liveP.gift_ready) {
        interactWithPet(nearPet.pet_type);
        return;
      }
    }
    const nearAnimal = herd.findNearestToPlayer(player.x, player.y, 1.85);
    if (nearAnimal) {
      interactWithAnimal(nearAnimal.id);
      return;
    }
    if (truck.visible && (truck.state === "parked" || truck.state === "arrived")) {
      const distTruck = Math.hypot(player.x - truck.x, player.y - truck.y);
      if (distTruck <= 2.3) {
        if (truck.state === "arrived") claimShipmentPayout();
        else { sfx.playClick(); openShippingModal(); }
        return;
      }
    }
    const nearby = farmMap.findNearbyInteractable(player.x, player.y);
    if (nearby) {
      triggerInteractable(nearby);
      return;
    }
    const face = player.getFacingTile();
    let slot = farmMap.tileToSlot(face.col, face.row);
    if (slot < 0) slot = farmMap.tileToSlot(Math.floor(player.x), Math.floor(player.y));
    if (slot >= 0) executePlotAction(slot, false);
  }

  function handleWorldClick(clientX, clientY) {
    if (!gameState || anyModalOpen()) return;
    const { col, row, tx, ty } = clientToWorldTile(clientX, clientY);

    // 0.5 Clicked Companion Pet!
    const clickedPet = companionPets.findAtWorldTile(tx, ty);
    if (clickedPet) {
      interactWithPet(clickedPet.pet_type);
      return;
    }

    // 1. Delivery Truck
    if (truck.isPointInside(tx, ty)) {
      if (truck.state === "arrived") claimShipmentPayout();
      else { sfx.playTruckHorn(); openShippingModal(); }
      return;
    }

    // 2. Clicked a swimming fish inside North Pond!
    if (farmMap.hasZone("north_pond")) {
      const clickedFish = fishPond.findAtWorldTile(tx, ty);
      if (clickedFish && selectedTool !== "rod") {
        const distPier = Math.hypot(player.x - 26.35, player.y - 5.5);
        if (distPier <= 3.5) {
          interactWithPondFish(clickedFish.id);
        } else {
          player.setMoveTarget(26.35, 5.5, 0.55, () => interactWithPondFish(clickedFish.id));
          setStatus("Đang ra cầu gỗ chăm sóc đàn cá...");
        }
        return;
      }
    }

    // 3. Clicked an animal in West Pasture
    const clickedAnimal = herd.findAtWorldTile(tx, ty);
    if (clickedAnimal) {
      const dist = Math.hypot(player.x - clickedAnimal.x, player.y - clickedAnimal.y);
      if (dist <= REACH_TILES) {
        interactWithAnimal(clickedAnimal.id);
      } else {
        player.setMoveTarget(clickedAnimal.x, clickedAnimal.y, 1.5, () => interactWithAnimal(clickedAnimal.id));
        setStatus("Đang đi tới chăm sóc vật nuôi...");
      }
      return;
    }

    // 4. Clicked an interactable prop (including Pier Fishing Spot & Pond Feeder!)
    const inter = farmMap.getInteractableAtTile(col, row);
    if (inter) {
      const dist = Math.hypot(player.x - (inter.col + 0.5), player.y - (inter.row + 0.5));
      if (dist <= 2.3) {
        triggerInteractable(inter);
      } else {
        player.setMoveTarget(inter.standCol, inter.standRow, 0.45, () => triggerInteractable(inter));
        setStatus("Đang đi tới...");
      }
      return;
    }

    // 5. Clicking any pond water tile while pond is unlocked starts fishing at pier!
    if (farmMap.hasZone("north_pond") && col >= 27 && col <= 32 && row >= 4 && row <= 6) {
      const distPier = Math.hypot(player.x - 26.35, player.y - 5.5);
      if (distPier <= 1.8) openFishingModal();
      else {
        player.setMoveTarget(26.35, 5.5, 0.45, () => openFishingModal());
        setStatus("Đang ra cầu gỗ quăng cần câu...");
      }
      return;
    }

    // 6. Garden plot
    const slot = farmMap.tileToSlot(col, row);
    if (slot >= 0) {
      if (isPlotInReach(slot)) {
        executePlotAction(slot, false);
      } else {
        player.setMoveTarget(col + 0.5, row + 0.5, REACH_TILES - 0.45, () => executePlotAction(slot, false));
        setStatus("Nông dân đang đi tới ô đất...");
      }
      return;
    }

    // 7. Click-to-walk on open ground
    if (farmMap.isFootWalkable(tx, ty)) {
      player.setMoveTarget(tx, ty, 0.2);
    }
  }

  function drawFarmerPreview(canvasId, gender, now) {
    const el = document.getElementById(canvasId);
    if (!el) return;
    const pctx = el.getContext("2d");
    pctx.imageSmoothingEnabled = false;
    pctx.clearRect(0, 0, el.width, el.height);
    const walkFrame = Math.floor(now / 220) % 4;
    const sp = atlas.getFarmerFrame(gender, "down", "walk", walkFrame, false);
    pctx.drawImage(sp, 0, 0, el.width, el.height);
  }

  // Main 60 FPS Loop
  let prevFrame = performance.now();
  function loop(now) {
    const dt = Math.min(0.08, (now - prevFrame) / 1000);
    prevFrame = now;

    if (!titleScreen.classList.contains("hidden")) {
      titleScene.update(dt, now);
      titleScene.draw(now);
    }

    if (!authScreen.classList.contains("hidden") && authMode === "register") {
      drawFarmerPreview("preview-reg-male", "male", now);
      drawFarmerPreview("preview-reg-female", "female", now);
    }
    if (!wardrobeModal.classList.contains("hidden")) {
      drawFarmerPreview("preview-wardrobe-male", "male", now);
      drawFarmerPreview("preview-wardrobe-female", "female", now);
    }

    if (!fishingModal.classList.contains("hidden")) {
      fishingGame.update(dt);
      fishingGame.draw(now);
    }
    if (!pestModal.classList.contains("hidden")) {
      pestGame.update(dt);
      pestGame.draw(now);
    }

    if (comboDisplayTimer > 0) {
      comboDisplayTimer -= dt;
      if (comboDisplayTimer <= 0) comboBanner.classList.add("hidden");
    }

    if (gameState) {
      if (!anyModalOpen()) player.update(dt);
      herd.update(dt);
      fishPond.update(dt);
      companionPets.update(dt, player);
      const liveWeather = getLiveWeather();
      const liveSeason = getLiveSeason();
      const liveShipment = getLiveShipment();
      const liveJobs = getLiveCraftingJobs();
      const liveFoodBuff = getLiveFoodBuff();
      const livePets = getLivePets();
      truck.update(dt, liveShipment);
      const prevCamX = camX;
      const prevCamY = camY;
      updateCamera();
      const camDX = camX - prevCamX;
      const camDY = camY - prevCamY;
      weatherFX.update(dt, liveWeather.is_raining, () => {
        sfx.playRainStart();
        setStatus("🌧️ Trời đổ mưa rào! Toàn bộ các ô rau đang được tự động tưới ẩm!");
      }, liveSeason.key, camDX, camDY);
      updateEffects(dt, now, liveJobs);

      const livePlots = gameState.plots.map((p) => getLivePlot(p, liveWeather, liveSeason));
      updateGardenHelper(dt, livePlots);
      updateHiredWorkerSprites(dt, livePlots);
      const liveAnimals = (gameState.animals || []).map(getLiveAnimal);
      const livePondFish = (gameState.pond_fish || []).map(getLivePondFish);
      drawWorld(now, livePlots, liveAnimals, livePondFish, liveShipment, liveWeather, liveJobs, livePets, liveSeason);

      // Throttle HUD DOM updates to ~4Hz (every 250ms) to eliminate 60fps layout thrashing
      if (now - lastHudTickMs >= 250) {
        lastHudTickMs = now;
        updateWeatherHUD(liveWeather);
        updateSeasonHUD(liveSeason, liveWeather);
        updateTruckHUD(liveShipment);
        updateWorkshopAndFoodHUD(liveJobs, liveFoodBuff);
        updateOrdersAndPetsHUD(livePets);
        updateV16HUD();

        const pestPlots = livePlots.filter((p) => p.has_pest);
        if (pestPlots.length > 0) {
          if (pestPlots.length > prevPestCount) sfx.playPestAlert();
          const urgent = Math.max(1, Math.ceil(Math.min(...pestPlots.map((p) => p.pest_remaining))));
          hudPestAlert.textContent = `🐛 ${pestPlots.length} ô có sâu! (${urgent}s)`;
          hudPestAlert.classList.remove("hidden");
        } else {
          hudPestAlert.classList.add("hidden");
        }
        prevPestCount = pestPlots.length;

        if (!shopModal.classList.contains("hidden") && activeMarketTab === "sell") {
          updateMarketBannerCountdown();
        }
        if (!shippingModal.classList.contains("hidden") && liveShipment && !liveShipment.arrived) {
          updateTransitProgressUI(liveShipment);
        }
        if (!workshopModal.classList.contains("hidden")) {
          updateWorkshopLiveBars(liveJobs, liveFoodBuff);
        }
        if (!hireModal.classList.contains("hidden") && activeHireTab === "active") {
          updateHireActiveTimers();
        }
      }

      // Throttle Minimap redraw to ~10Hz (every 100ms)
      if (now - lastMinimapTickMs >= 100) {
        lastMinimapTickMs = now;
        const camRect = {
          col: camX / TILE_PX,
          row: camY / TILE_PX,
          cols: canvas.width / TILE_PX,
          rows: canvas.height / TILE_PX,
        };
        minimap.drawOverlay(miniCtx, minimap.smallScale, livePlots, liveAnimals, herd, livePondFish, fishPond, truck, liveShipment, player, camRect, now, false, companionPets);
        if (!mapModal.classList.contains("hidden")) {
          minimap.drawOverlay(largeMapCtx, minimap.largeScale, livePlots, liveAnimals, herd, livePondFish, fishPond, truck, liveShipment, player, camRect, now, true, companionPets);
        }
      }

      let nextPrompt = "";
      if (!anyModalOpen()) {
        const nearGiftPet = companionPets.findNearestToPlayer(player.x, player.y, 1.75);
        const liveNearPet = nearGiftPet ? livePets.find((p) => p.pet_type === nearGiftPet.pet_type) : null;
        if (liveNearPet && liveNearPet.gift_ready) {
          const pCfg = gameState.pet_types[liveNearPet.pet_type];
          nextPrompt = `[E] Nhận quà kho báu từ ${pCfg.short_name}! 🐾`;
        } else {
          const nearAnimal = herd.findNearestToPlayer(player.x, player.y, 1.85);
          if (nearAnimal) {
            const liveA = liveAnimals.find((a) => a.id === nearAnimal.id);
            const cfg = gameState.animal_types[nearAnimal.animal_type];
            if (liveA && liveA.ready) nextPrompt = `[E] Thu hoạch ${cfg.product_name} từ ${cfg.name}!`;
            else if (liveA && !liveA.is_fed) nextPrompt = `[E] Cho ${cfg.name} ăn`;
            else nextPrompt = `[E] Vuốt ve ${cfg.name}`;
          } else {
            const nearby = farmMap.findNearbyInteractable(player.x, player.y);
            if (nearby) {
              nextPrompt = (nearby.type === "shipping" && liveShipment && liveShipment.arrived)
                ? `[E] Nhận +${liveShipment.total_payout} xu từ Xe Vận Chuyển!`
                : nearby.prompt;
            }
          }
        }
      }
      if (nextPrompt) {
        if (nextPrompt !== lastPromptText) {
          interactPrompt.textContent = nextPrompt;
          lastPromptText = nextPrompt;
        }
        if (lastPromptHidden) {
          interactPrompt.classList.remove("hidden");
          lastPromptHidden = false;
        }
      } else if (!lastPromptHidden) {
        interactPrompt.classList.add("hidden");
        lastPromptHidden = true;
      }
    }

    requestAnimationFrame(loop);
  }

  function updateTruckHUD(liveShipment) {
    if (!liveShipment) {
      hudTruckText.textContent = "Xe: Sẵn sàng";
      btnTruck.classList.remove("ready-payout");
    } else if (liveShipment.arrived) {
      hudTruckText.textContent = `Nhận +${liveShipment.total_payout} xu!`;
      btnTruck.classList.add("ready-payout");
    } else {
      const rem = Math.max(1, Math.ceil(liveShipment.remaining_sec));
      hudTruckText.textContent = `Đang giao (${rem}s)`;
      btnTruck.classList.remove("ready-payout");
    }
  }

  function updateEffects(dt, now, liveJobs = []) {
    const hasActiveCraft = liveJobs.some((j) => !j.ready);
    if (farmMap.hasZone("workshop") && hasActiveCraft) {
      chimneySmokeTimer -= dt;
      if (chimneySmokeTimer <= 0) {
        chimneySmokeTimer = 0.28;
        chimneySmoke.push({
          x: 11.42 * TILE_PX + (Math.random() - 0.5) * 6,
          y: 6.08 * TILE_PX,
          vx: 8 + Math.random() * 8,
          vy: -18 - Math.random() * 10,
          size: 5 + Math.floor(Math.random() * 4),
          life: 1.4,
          maxLife: 1.4,
        });
      }
    }
    for (let i = chimneySmoke.length - 1; i >= 0; i--) {
      const sm = chimneySmoke[i];
      sm.x += sm.vx * dt;
      sm.y += sm.vy * dt;
      sm.size += 3.5 * dt;
      sm.life -= dt;
      if (sm.life <= 0) chimneySmoke.splice(i, 1);
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 140 * dt;
      p.life -= dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = ripples.length - 1; i >= 0; i--) {
      const r = ripples[i];
      r.life -= dt;
      const t = 1 - Math.max(0, r.life / r.maxLife);
      r.r = 5 + (r.maxR - 5) * t;
      if (r.life <= 0) ripples.splice(i, 1);
    }
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const f = floatingTexts[i];
      f.y -= 26 * dt;
      f.life -= dt;
      if (f.life <= 0) floatingTexts.splice(i, 1);
    }
    for (const b of butterflies) {
      b.x += b.vx * dt;
      b.y += (b.vy + Math.sin(now / 350 + b.phase) * 14) * dt;
      if (b.x < 3 * TILE_PX || b.x > (farmMap.cols - 3) * TILE_PX) b.vx *= -1;
      if (b.y < 3 * TILE_PX || b.y > (farmMap.rows - 3) * TILE_PX) b.vy *= -1;
    }
    for (const ff of fireflies) {
      ff.x += ff.vx * dt;
      ff.y += (ff.vy + Math.sin(now / 500 + ff.phase) * 10) * dt;
      if (ff.x < 3 * TILE_PX || ff.x > (farmMap.cols - 3) * TILE_PX) ff.vx *= -1;
      if (ff.y < 3 * TILE_PX || ff.y > (farmMap.rows - 3) * TILE_PX) ff.vy *= -1;
    }
    for (const cl of clouds) {
      cl.x += cl.speed * dt;
      if (cl.x > WORLD_PX_W + 80) cl.x = -cl.w - 80;
    }
  }

  function updateGardenHelper(dt, livePlots) {
    if (!gameState || !gameState.helper || gameState.helper.level <= 0) return;
    const isRobot = gameState.helper.type === "robot";
    const speed = isRobot ? 2.6 : 2.1;

    gardenHelper.animTimer += dt;
    if (gardenHelper.animTimer >= 0.22) {
      gardenHelper.animTimer = 0;
      gardenHelper.frame = (gardenHelper.frame + 1) % 2;
    }

    const dx = gardenHelper.tx - gardenHelper.x;
    const dy = gardenHelper.ty - gardenHelper.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 0.14) {
      if (Math.abs(dx) > 0.03) gardenHelper.facing = dx >= 0 ? "right" : "left";
      gardenHelper.x += (dx / dist) * Math.min(dist, speed * dt);
      gardenHelper.y += (dy / dist) * Math.min(dist, speed * dt);
    } else {
      gardenHelper.waitTimer -= dt;
      if (gardenHelper.waitTimer <= 0) {
        gardenHelper.waitTimer = isRobot ? 0.9 : 1.4;
        // Prefer walking towards pest plots, or dry plots (robot), otherwise patrol garden
        const targetPlot =
          livePlots.find((p) => p.has_pest) ||
          (isRobot ? livePlots.find((p) => p.crop_type && !p.ready && !p.is_watered) : null) ||
          (livePlots.length > 0 ? livePlots[Math.floor(Math.random() * livePlots.length)] : null);
        if (targetPlot) {
          const { col, row } = farmMap.slotToTile(targetPlot.slot_index);
          gardenHelper.tx = col + 0.5;
          gardenHelper.ty = row + 0.55;
        }
      }
    }
  }


  function syncHiredWorkerSprites(activeWorkers) {
    const keepIds = new Set();
    for (let i = 0; i < activeWorkers.length; i++) {
      const w = activeWorkers[i];
      keepIds.add(w.id);
      if (!hiredWorkerSprites.has(w.id)) {
        hiredWorkerSprites.set(w.id, {
          id: w.id,
          display_name: w.display_name,
          gender: w.gender || "male",
          role: w.role || "allround",
          worker_type: w.worker_type,
          x: 18.0 + i * 1.4,
          y: 11.4,
          tx: 18.0 + i * 1.4,
          ty: 13.0,
          facing: "down",
          frame: 0,
          animTimer: 0,
          waitTimer: 0.4 + i * 0.5,
          moving: false,
        });
      } else {
        const ent = hiredWorkerSprites.get(w.id);
        ent.display_name = w.display_name;
        ent.gender = w.gender || "male";
        ent.role = w.role || "allround";
      }
    }
    for (const id of Array.from(hiredWorkerSprites.keys())) {
      if (!keepIds.has(id)) hiredWorkerSprites.delete(id);
    }
  }

  function updateHiredWorkerSprites(dt, livePlots) {
    if (hiredWorkerSprites.size === 0) return;
    for (const ent of hiredWorkerSprites.values()) {
      const dx = ent.tx - ent.x;
      const dy = ent.ty - ent.y;
      const dist = Math.hypot(dx, dy);
      if (dist > 0.14) {
        ent.moving = true;
        const speed = 2.45;
        if (Math.abs(dx) > Math.abs(dy)) ent.facing = dx >= 0 ? "right" : "left";
        else ent.facing = dy >= 0 ? "down" : "up";
        ent.x += (dx / dist) * Math.min(dist, speed * dt);
        ent.y += (dy / dist) * Math.min(dist, speed * dt);
        ent.animTimer += dt;
        if (ent.animTimer >= 0.17) {
          ent.animTimer = 0;
          ent.frame = (ent.frame + 1) % 4;
        }
      } else {
        ent.moving = false;
        ent.frame = 0;
        ent.waitTimer -= dt;
        if (ent.waitTimer <= 0) {
          ent.waitTimer = 1.0 + Math.random() * 1.1;
          if (ent.role === "livestock" && farmMap.hasZone("west_pasture")) {
            const b = farmMap.pastureBounds;
            ent.tx = b.minX + 0.4 + Math.random() * (b.maxX - b.minX - 0.8);
            ent.ty = b.minY + 0.4 + Math.random() * (b.maxY - b.minY - 0.8);
          } else {
            let pick = null;
            if (ent.role === "water" || ent.role === "allround") {
              pick = livePlots.find((p) => p.has_pest) || livePlots.find((p) => p.crop_type && !p.ready && !p.is_watered);
            }
            if (!pick && (ent.role === "harvest" || ent.role === "allround")) {
              pick = livePlots.find((p) => p.crop_type && p.ready && !p.has_pest);
            }
            if (!pick && ent.role === "plant") {
              pick = livePlots.find((p) => !p.crop_type);
            }
            if (!pick && livePlots.length > 0) {
              pick = livePlots[Math.floor(Math.random() * livePlots.length)];
            }
            if (pick) {
              const { col, row } = farmMap.slotToTile(pick.slot_index);
              ent.tx = col + 0.5;
              ent.ty = row + 0.58;
            }
          }
        }
      }
    }
  }

  function drawWorld(now, livePlots, liveAnimals, livePondFish, liveShipment, liveWeather, liveJobs = [], livePets = [], liveSeason = null) {
    ctx.imageSmoothingEnabled = false;
    const lighting = getLighting(now);
    const lampsLit = lighting.lanternOn || liveWeather.is_raining;
    const cxOff = Math.round(camX);
    const cyOff = Math.round(camY);

    const startCol = Math.max(0, Math.floor(cxOff / TILE_PX) - 1);
    const endCol = Math.min(farmMap.cols - 1, Math.ceil((cxOff + canvas.width) / TILE_PX) + 1);
    const startRow = Math.max(0, Math.floor(cyOff / TILE_PX) - 1);
    const endRow = Math.min(farmMap.rows - 1, Math.ceil((cyOff + canvas.height) / TILE_PX) + 2);
    const waterFlip = Math.floor(now / 650) % 2;

    // 1. Ground tiles (with gentle animated pond water shimmer!)
    for (let r = startRow; r <= endRow; r++) {
      for (let c = startCol; c <= endCol; c++) {
        let gName = farmMap.ground[r][c];
        if (gName === "water_0" || gName === "water_1") {
          gName = (r + c + waterFlip) % 2 === 0 ? "water_0" : "water_1";
        }
        const sp = atlas.get(gName);
        if (sp) ctx.drawImage(sp, c * TILE_PX - cxOff, r * TILE_PX - cyOff, TILE_PX, TILE_PX);
      }
    }

    // 2. Soil plots
    const plotBySlot = new Map();
    for (const plot of livePlots) {
      plotBySlot.set(plot.slot_index, plot);
      const { col, row } = farmMap.slotToTile(plot.slot_index);
      if (col < startCol || col > endCol || row < startRow || row > endRow) continue;
      const sx = col * TILE_PX - cxOff;
      const sy = row * TILE_PX - cyOff;
      const soilSp = atlas.get(plot.is_watered ? "soil_wet" : "soil_dry");
      ctx.drawImage(soilSp, sx, sy, TILE_PX, TILE_PX);

      if (plot.is_watered) {
        const glintAlpha = 0.25 + 0.25 * Math.sin(now / 420 + plot.slot_index * 1.7);
        ctx.fillStyle = `rgba(184, 235, 255, ${glintAlpha.toFixed(2)})`;
        ctx.fillRect(sx + 9, sy + 10, 3, 3);
        ctx.fillRect(sx + 32, sy + 28, 3, 3);
      }
    }

    if (player.moveTarget) {
      const mx = Math.round(player.moveTarget.x * TILE_PX - cxOff);
      const my = Math.round(player.moveTarget.y * TILE_PX - cyOff);
      const pulse = 5 + Math.sin(now / 160) * 2;
      ctx.strokeStyle = "rgba(255, 246, 227, 0.85)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(mx, my, pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    let highlightSlot = hoveredSlot;
    if (highlightSlot < 0) {
      const f = player.getFacingTile();
      highlightSlot = farmMap.tileToSlot(f.col, f.row);
    }
    if (highlightSlot >= 0) {
      const inReach = isPlotInReach(highlightSlot);
      const wLvl = (gameState.player && gameState.player.watering_level) || 1;
      const previewSlots = (selectedTool === "water" && wLvl >= 3)
        ? getClientWaterArea(highlightSlot)
        : [highlightSlot];
      ctx.strokeStyle = inReach ? "#fff6e3" : "rgba(255, 224, 138, 0.55)";
      ctx.lineWidth = 3;
      for (const s of previewSlots) {
        const { col, row } = farmMap.slotToTile(s);
        ctx.strokeRect(col * TILE_PX - cxOff + 2, row * TILE_PX - cyOff + 2, TILE_PX - 4, TILE_PX - 4);
      }
    }

    // 3. Y-Sorted Render List
    const drawList = [];

    for (const p of farmMap.props) {
      if (p.col < startCol - 1 || p.col > endCol + 1 || p.row < startRow - 1 || p.row > endRow + 1) continue;
      drawList.push({
        sortY: p.sortY,
        draw: () => {
          const sp = atlas.get(p.sprite);
          if (!sp) return;
          const drawH = sp.height * PIXEL_SCALE;
          const sx = p.col * TILE_PX - cxOff;
          const sy = (p.row + 1) * TILE_PX - drawH - cyOff;
          ctx.drawImage(sp, sx, sy, TILE_PX, drawH);
        },
      });
    }

    for (const l of farmMap.lanterns) {
      if (l.col < startCol || l.col > endCol || l.row < startRow || l.row > endRow) continue;
      drawList.push({
        sortY: l.row + 0.9,
        draw: () => {
          const sp = atlas.get(lampsLit ? "lantern_on" : "lantern_off");
          ctx.drawImage(sp, l.col * TILE_PX - cxOff, l.row * TILE_PX - cyOff, TILE_PX, TILE_PX);
        },
      });
    }

    for (const sl of farmMap.streetLamps) {
      if (sl.col < startCol - 1 || sl.col > endCol + 1 || sl.row < startRow - 1 || sl.row > endRow + 1) continue;
      drawList.push({
        sortY: sl.row + 0.92,
        draw: () => {
          const sp = atlas.get(lampsLit ? "street_lamp_on" : "street_lamp_off");
          if (!sp) return;
          const drawH = sp.height * PIXEL_SCALE;
          ctx.drawImage(sp, sl.col * TILE_PX - cxOff, (sl.row + 1) * TILE_PX - drawH - cyOff, TILE_PX, drawH);
        },
      });
    }

    for (const sc of farmMap.getActiveScarecrows()) {
      if (sc.col < startCol - 1 || sc.col > endCol + 1 || sc.row < startRow - 1 || sc.row > endRow + 1) continue;
      drawList.push({
        sortY: sc.row + 0.92,
        draw: () => {
          const sp = atlas.get("scarecrow");
          if (!sp) return;
          const drawH = sp.height * PIXEL_SCALE;
          const sway = Math.round(Math.sin(now / 620 + sc.col) * 1.5);
          ctx.drawImage(sp, sc.col * TILE_PX - cxOff + sway, (sc.row + 1) * TILE_PX - drawH - cyOff, TILE_PX, drawH);
        },
      });
    }

    for (const plot of livePlots) {
      if (!plot.crop_type) continue;
      const { col, row } = farmMap.slotToTile(plot.slot_index);
      if (col < startCol || col > endCol || row < startRow || row > endRow) continue;
      drawList.push({
        sortY: row + 0.65,
        draw: () => {
          const sx = col * TILE_PX - cxOff;
          const sy = row * TILE_PX - cyOff;
          const sp = atlas.getCropSprite(plot.crop_type, plot.progress);
          if (sp) {
            const swayX = plot.progress >= 0.25 ? Math.round(Math.sin(now / 520 + plot.slot_index) * 1.2) : 0;
            const bobY = plot.ready ? Math.round(Math.sin(now / 240 + plot.slot_index) * 2) : 0;
            ctx.drawImage(sp, sx + swayX, sy - 3 + bobY, TILE_PX, TILE_PX);
          }

          if (plot.ready) {
            const spFrame = Math.floor(now / 280 + plot.slot_index) % 2;
            const sparkle = atlas.get(spFrame === 0 ? "sparkle" : "sparkle_1");
            ctx.drawImage(sparkle, sx + TILE_PX - 17, sy + 2, 15, 15);
          } else {
            const barW = TILE_PX - 10;
            const barH = 5;
            const bx = sx + 5;
            const by = sy + TILE_PX - 8;
            ctx.fillStyle = "#3a2314";
            ctx.fillRect(bx - 1, by - 1, barW + 2, barH + 2);
            ctx.fillStyle = "#5c3b24";
            ctx.fillRect(bx, by, barW, barH);
            ctx.fillStyle = plot.is_watered ? (plot.fertilized ? "#b4f078" : "#82db4b") : "#e0a11b";
            ctx.fillRect(bx, by, Math.round(barW * plot.progress), barH);

            if (plot.fertilized) {
              const boostIcon = atlas.get("icon_boost");
              if (boostIcon) ctx.drawImage(boostIcon, sx + 2, sy + 2, 13, 13);
            }
            if (!plot.is_watered && !plot.has_pest) {
              const dropBob = Math.round(Math.sin(now / 260 + plot.slot_index) * 2);
              const dryIcon = atlas.get("icon_dry");
              if (dryIcon) ctx.drawImage(dryIcon, sx + TILE_PX - 16, sy + 1 + dropBob, 14, 14);
            }
          }
          if (plot.protected && !plot.has_pest) {
            const shIcon = atlas.get("icon_shield");
            if (shIcon) ctx.drawImage(shIcon, sx + 2, sy + TILE_PX - 23, 13, 13);
          }
          if (plot.has_pest) {
            const pFrame = Math.floor(now / 180 + plot.slot_index) % 2;
            const pestSp = atlas.get(pFrame === 0 ? "pest_0" : "pest_1");
            const bobP = Math.round(Math.sin(now / 130 + plot.slot_index) * 2);
            if (pestSp) ctx.drawImage(pestSp, sx + 10, sy + 8 + bobP, 28, 28);
            const remP = Math.max(1, Math.ceil(plot.pest_remaining || 0));
            ctx.fillStyle = "#b02336";
            ctx.fillRect(sx + 3, sy - 9, TILE_PX - 6, 13);
            ctx.font = "bold 9px Courier New, monospace";
            ctx.textAlign = "center";
            ctx.fillStyle = "#ffe866";
            ctx.fillText(`🐛${remP}s`, sx + TILE_PX / 2, sy + 1);
          }
        },
      });
    }

    const liveAnimalMap = new Map(liveAnimals.map((a) => [a.id, a]));
    const animalItems = herd.buildDrawItems(liveAnimalMap, atlas, TILE_PX, PIXEL_SCALE, cxOff, cyOff, now, hoveredAnimalId);
    for (const ai of animalItems) drawList.push({ sortY: ai.sortY, draw: () => ai.draw(ctx) });

    // Swimming fish inside North Pond!
    const liveFishMap = new Map(livePondFish.map((f) => [f.id, f]));
    const fishItems = fishPond.buildDrawItems(liveFishMap, atlas, TILE_PX, PIXEL_SCALE, cxOff, cyOff, now, hoveredFishId);
    for (const fi of fishItems) drawList.push({ sortY: fi.sortY, draw: () => fi.draw(ctx) });

    drawList.push({
      sortY: truck.y,
      draw: () => truck.draw(ctx, atlas, TILE_PX, PIXEL_SCALE, cxOff, cyOff, now, liveShipment, hoveredTruck),
    });

    const livePetMap = new Map(livePets.map((p) => [p.pet_type, p]));
    const petItems = companionPets.buildDrawItems(livePetMap, atlas, TILE_PX, PIXEL_SCALE, cxOff, cyOff, now, hoveredPetType);
    for (const pi of petItems) drawList.push({ sortY: pi.sortY, draw: () => pi.draw(ctx) });

    if (gameState && gameState.helper && gameState.helper.level > 0) {
      drawList.push({
        sortY: gardenHelper.y,
        draw: () => {
          const isRobot = gameState.helper.type === "robot";
          const baseSp = isRobot ? `helper_robot_${gardenHelper.frame}` : `helper_intern_${gardenHelper.frame}`;
          const sp = gardenHelper.facing === "left" ? atlas.getFlipped(baseSp) : atlas.get(baseSp);
          if (!sp) return;
          const sz = Math.round(TILE_PX * 0.95);
          const hx = Math.round(gardenHelper.x * TILE_PX - sz / 2 - cxOff);
          const hy = Math.round(gardenHelper.y * TILE_PX - sz + 6 - cyOff);
          if (hx < -TILE_PX * 2 || hx > canvas.width + TILE_PX * 2 || hy < -TILE_PX * 2 || hy > canvas.height + TILE_PX * 2) return;

          if (isRobot) {
            // Subtle cyan sensor scan ring on ground
            const pulseR = 14 + Math.sin(now / 260) * 4;
            ctx.strokeStyle = "rgba(92, 200, 255, 0.55)";
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(Math.round(gardenHelper.x * TILE_PX - cxOff), Math.round(gardenHelper.y * TILE_PX - cyOff), pulseR, pulseR * 0.45, 0, 0, Math.PI * 2);
            ctx.stroke();
          }

          const bob = Math.round(Math.sin(now / 220) * 1.5);
          ctx.drawImage(sp, hx, hy + bob, sz, sz);

          const tag = isRobot ? "🤖 LM358" : "🧑‍🎓 Thực tập";
          ctx.font = "bold 9px Courier New, monospace";
          ctx.textAlign = "center";
          const tw = ctx.measureText(tag).width + 8;
          const cx = Math.round(gardenHelper.x * TILE_PX - cxOff);
          ctx.fillStyle = "rgba(22, 46, 66, 0.86)";
          ctx.fillRect(Math.round(cx - tw / 2), hy - 13, tw, 12);
          ctx.fillStyle = isRobot ? "#8ce8ff" : "#ffe866";
          ctx.fillText(tag, cx, hy - 4);
        },
      });
    }

    for (const ent of hiredWorkerSprites.values()) {
      drawList.push({
        sortY: ent.y,
        draw: () => {
          const sp = atlas.getFarmerFrame(ent.gender, ent.facing, ent.moving ? "walk" : "idle", ent.frame, false);
          if (!sp) return;
          const dw = 16 * PIXEL_SCALE;
          const dh = 24 * PIXEL_SCALE;
          const sx = Math.round(ent.x * TILE_PX - dw / 2 - cxOff);
          const sy = Math.round(ent.y * TILE_PX - dh + 3 * PIXEL_SCALE - cyOff);
          if (sx < -dw - 20 || sx > canvas.width + 20 || sy < -dh - 20 || sy > canvas.height + 20) return;

          // Subtle ground shadow ring so hired student stands out cleanly
          const cx = Math.round(ent.x * TILE_PX - cxOff);
          ctx.strokeStyle = ent.worker_type === "player" ? "rgba(255, 232, 102, 0.75)" : "rgba(125, 226, 209, 0.72)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.ellipse(cx, Math.round(ent.y * TILE_PX - cyOff), 14, 6, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.drawImage(sp, sx, sy, dw, dh);

          const tag = ent.display_name;
          ctx.font = "bold 9px Courier New, monospace";
          ctx.textAlign = "center";
          const tw = ctx.measureText(tag).width + 10;
          ctx.fillStyle = "rgba(18, 56, 66, 0.88)";
          ctx.fillRect(Math.round(cx - tw / 2), sy - 11, tw, 13);
          ctx.fillStyle = ent.worker_type === "player" ? "#ffe866" : "#a7f3d0";
          ctx.fillText(tag, cx, sy - 1);
        },
      });
    }

    drawList.push({
      sortY: player.y,
      draw: () => player.draw(ctx, atlas, PIXEL_SCALE, cxOff, cyOff),
    });

    drawList.sort((a, b) => a.sortY - b.sortY);
    for (const item of drawList) item.draw();

    // Translucent Glass Roof shimmer over unlocked Greenhouse (cols 5..8, rows 5..6)
    if (farmMap.hasZone("greenhouse")) {
      const gx = 5 * TILE_PX - cxOff;
      const gy = 5 * TILE_PX - cyOff;
      const gw = 4 * TILE_PX;
      const gh = 2 * TILE_PX;
      if (gx + gw > 0 && gx < canvas.width && gy + gh > 0 && gy < canvas.height) {
        ctx.save();
        ctx.fillStyle = "rgba(140, 235, 225, 0.14)";
        ctx.fillRect(gx, gy, gw, gh);
        // Subtle diagonal glass glare streaks
        ctx.strokeStyle = "rgba(255, 255, 255, 0.24)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const sx = gx + i * TILE_PX + 10;
          ctx.moveTo(sx, gy + 4);
          ctx.lineTo(sx - 8, gy + gh - 4);
        }
        ctx.stroke();
        ctx.restore();
      }
    }

    // Rotating Windmill Blades (v17 Decoration at col 22, row 5)
    if (farmMap.hasZone("decor_windmill")) {
      const wx = Math.round(22.5 * TILE_PX - cxOff);
      const wy = Math.round(5.15 * TILE_PX - cyOff);
      if (wx > -80 && wx < canvas.width + 80 && wy > -80 && wy < canvas.height + 80) {
        const ang = now / 950;
        ctx.save();
        ctx.translate(wx, wy);
        for (let i = 0; i < 4; i++) {
          ctx.save();
          ctx.rotate(ang + (i * Math.PI) / 2);
          ctx.fillStyle = "#422614";
          ctx.fillRect(-3, -2, 26, 5);
          ctx.fillStyle = "#fff6e3";
          ctx.fillRect(4, -5, 19, 6);
          ctx.fillStyle = "#dea471";
          ctx.fillRect(0, -1, 23, 2);
          ctx.restore();
        }
        ctx.fillStyle = "#3d2314";
        ctx.fillRect(-4, -4, 8, 8);
        ctx.fillStyle = "#ffd84d";
        ctx.fillRect(-2, -2, 4, 4);
        ctx.restore();
      }
    }

    // Auto-Sprinklers (v13) — spinning rotary nozzles & water mist over automated 4x3 patches!
    const activeSprinklers = farmMap.getActiveSprinklers();
    const sprSprite = atlas.get("sprinkler");
    for (const spObj of activeSprinklers) {
      const sx = Math.round(spObj.tx * TILE_PX - cxOff);
      const sy = Math.round(spObj.ty * TILE_PX - cyOff);
      if (sx < -120 || sx > canvas.width + 120 || sy < -120 || sy > canvas.height + 120) continue;

      if (sprSprite) {
        ctx.drawImage(sprSprite, sx - 16, sy - 20, 32, 32);
      }
      // 4 rotating sparkling water jets
      const baseAngle = now / 380;
      ctx.fillStyle = "rgba(150, 232, 255, 0.82)";
      for (let arm = 0; arm < 4; arm++) {
        const ang = baseAngle + (arm * Math.PI) / 2;
        for (let step = 1; step <= 4; step++) {
          const dist = step * 11 + ((now / 40) % 6);
          const dx = Math.round(sx + Math.cos(ang) * dist);
          const dy = Math.round(sy - 6 + Math.sin(ang) * dist * 0.65);
          ctx.fillRect(dx, dy, 3, 3);
        }
      }
    }

    // Floating Mailbox notification bubble at (col 16, row 8)
    if (gameState && gameState.debts) {
      const mx = Math.round(16.5 * TILE_PX - cxOff);
      const my = Math.round(7.65 * TILE_PX - cyOff);
      if (mx > -90 && mx < canvas.width + 90 && my > -40 && my < canvas.height + 40) {
        const d = gameState.debts;
        const bob = Math.round(Math.sin(now / 260) * 2.5);
        let mText = `📩 Nợ ${d.remaining_count} môn`;
        let mBg = "#b02336";
        let mFg = "#fff6e3";
        if (d.graduated) {
          mText = "🎓 BẰNG ĐỎ!";
          mBg = "#f5b82e";
          mFg = "#3d2314";
        } else if (d.ready_count > 0) {
          mText = "✨ TRẢ NỢ ĐƯỢC!";
          mBg = "#ffe066";
          mFg = "#3d2314";
        }
        ctx.font = "bold 10px Courier New, monospace";
        ctx.textAlign = "center";
        const mw = ctx.measureText(mText).width + 12;
        ctx.fillStyle = "#3d2314";
        ctx.fillRect(Math.round(mx - mw / 2) - 2, my - 14 + bob, mw + 4, 17);
        ctx.fillStyle = mBg;
        ctx.fillRect(Math.round(mx - mw / 2), my - 12 + bob, mw, 13);
        ctx.fillStyle = mFg;
        ctx.fillText(mText, mx, my - 2 + bob);

        if (d.graduated || d.ready_count > 0) {
          const spFrame = Math.floor(now / 260) % 2;
          const sparkle = atlas.get(spFrame === 0 ? "sparkle" : "sparkle_1");
          if (sparkle) ctx.drawImage(sparkle, Math.round(mx + mw / 2) - 5, my - 19 + bob, 14, 14);
        }
      }
    }

    // Cozy rising chimney smoke from Artisan Workshop
    for (const sm of chimneySmoke) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, sm.life / sm.maxLife) * 0.58;
      ctx.fillStyle = "#fff6e3";
      const s = Math.round(sm.size);
      ctx.fillRect(Math.round(sm.x - cxOff - s / 2), Math.round(sm.y - cyOff - s / 2), s, s);
      ctx.restore();
    }

    // Floating Workshop status bubble above (col 12.5, row 5.8)
    if (gameState) {
      const wx = Math.round(12.5 * TILE_PX - cxOff);
      const wy = Math.round(5.85 * TILE_PX - cyOff);
      if (wx > -120 && wx < canvas.width + 120 && wy > -40 && wy < canvas.height + 40) {
        const hasWs = farmMap.hasZone("workshop");
        const readyCnt = liveJobs.filter((j) => j.ready).length;
        const bob = Math.round(Math.sin(now / 260) * 2);
        let wText = "🔒 XƯỞNG BẾP (260 XU)";
        let wBg = "#a85414";
        let wFg = "#fff6e3";
        if (hasWs) {
          if (readyCnt > 0) {
            wText = `🍳 XONG ${readyCnt} MÓN! [C]`;
            wBg = "#ffe066";
            wFg = "#3d2314";
          } else if (liveJobs.length > 0) {
            const rem = Math.max(1, Math.ceil(Math.min(...liveJobs.map((j) => j.remaining_sec))));
            wText = `🔥 ĐANG NẤU (${rem}s)`;
            wBg = "#d96b18";
            wFg = "#fff6e3";
          } else {
            wText = "🍳 XƯỞNG BẾP QUÊ [C]";
            wBg = "#265999";
            wFg = "#fff6e3";
          }
        }
        ctx.font = "bold 10px Courier New, monospace";
        ctx.textAlign = "center";
        const ww = ctx.measureText(wText).width + 12;
        ctx.fillStyle = "#3d2314";
        ctx.fillRect(Math.round(wx - ww / 2) - 2, wy - 14 + bob, ww + 4, 17);
        ctx.fillStyle = wBg;
        ctx.fillRect(Math.round(wx - ww / 2), wy - 12 + bob, ww, 13);
        ctx.fillStyle = wFg;
        ctx.fillText(wText, wx, wy - 2 + bob);

        if (hasWs && readyCnt > 0) {
          const spFrame = Math.floor(now / 260) % 2;
          const sparkle = atlas.get(spFrame === 0 ? "sparkle" : "sparkle_1");
          if (sparkle) ctx.drawImage(sparkle, Math.round(wx + ww / 2) - 5, wy - 19 + bob, 14, 14);
        }
      }
    }

    // Floating Seasonal Festival Banner bubble at (col 15, row 20)
    if (gameState && gameState.festival) {
      const fx = Math.round(15.5 * TILE_PX - cxOff);
      const fy = Math.round(19.65 * TILE_PX - cyOff);
      if (fx > -120 && fx < canvas.width + 120 && fy > -40 && fy < canvas.height + 40) {
        const f = gameState.festival;
        const bob = Math.round(Math.sin(now / 240) * 2.5);
        const fText = f.submitted ? `🏆 ĐÃ DỰ THI [L]` : `🏆 LỄ HỘI MÙA! [L]`;
        const fBg = f.submitted ? "#5fb844" : "#ffe066";
        const fFg = f.submitted ? "#fff6e3" : "#3d2314";
        ctx.font = "bold 10px Courier New, monospace";
        ctx.textAlign = "center";
        const fw = ctx.measureText(fText).width + 12;
        ctx.fillStyle = "#3d2314";
        ctx.fillRect(Math.round(fx - fw / 2) - 2, fy - 14 + bob, fw + 4, 17);
        ctx.fillStyle = fBg;
        ctx.fillRect(Math.round(fx - fw / 2), fy - 12 + bob, fw, 13);
        ctx.fillStyle = fFg;
        ctx.fillText(fText, fx, fy - 2 + bob);
      }
    }

    // Floating Village Order Board bubble at (col 17, row 20)
    if (gameState && gameState.orders) {
      const ox = Math.round(17.5 * TILE_PX - cxOff);
      const oy = Math.round(19.65 * TILE_PX - cyOff);
      if (ox > -120 && ox < canvas.width + 120 && oy > -40 && oy < canvas.height + 40) {
        const o = gameState.orders;
        const bob = Math.round(Math.sin(now / 250 + 1.2) * 2);
        const oText = o.ready_count > 0 ? `✨ GIAO ${o.ready_count} ĐƠN! [Q]` : `📋 ĐƠN HÀNG (${(o.orders || []).length}) [Q]`;
        const oBg = o.ready_count > 0 ? "#ffe066" : "#b86812";
        const oFg = o.ready_count > 0 ? "#3d2314" : "#fff6e3";
        ctx.font = "bold 10px Courier New, monospace";
        ctx.textAlign = "center";
        const ow = ctx.measureText(oText).width + 12;
        ctx.fillStyle = "#3d2314";
        ctx.fillRect(Math.round(ox - ow / 2) - 2, oy - 14 + bob, ow + 4, 17);
        ctx.fillStyle = oBg;
        ctx.fillRect(Math.round(ox - ow / 2), oy - 12 + bob, ow, 13);
        ctx.fillStyle = oFg;
        ctx.fillText(oText, ox, oy - 2 + bob);
      }
    }

    // Floating banners
    const stallLabels = [
      { col: 7.0, row: 3.85, text: farmMap.hasZone("greenhouse") ? "🏡 NHÀ KÍNH • XUÂN QUANH NĂM" : "🔒 NHÀ KÍNH (450 XU)", bg: "#1a8a78" },
      { col: 29.8, row: 3.1, text: farmMap.hasZone("north_pond") ? "🎣 AO CÁ & CẦU CÂU [F]" : "🔒 AO CÁ BẮC (180 XU)", bg: "#1f6fb2" },
      { col: 22.5, row: 19.8, text: "BẾN XE BÁN SỈ", bg: "#265999" },
      { col: 14.5, row: 23.75, text: "HẠT & CÁM", bg: "#2a6620" },
      { col: 19.5, row: 23.75, text: "THU MUA +25%", bg: "#b02336" },
      { col: 24.5, row: 23.75, text: "MỞ RỘNG", bg: "#a86c14" },
    ];
    ctx.font = "bold 10px Courier New, monospace";
    ctx.textAlign = "center";
    for (const lb of stallLabels) {
      const lx = Math.round(lb.col * TILE_PX - cxOff);
      const ly = Math.round(lb.row * TILE_PX - cyOff);
      if (lx < -110 || lx > canvas.width + 110 || ly < -30 || ly > canvas.height + 30) continue;
      const w = ctx.measureText(lb.text).width + 10;
      ctx.fillStyle = "rgba(42, 24, 12, 0.85)";
      ctx.fillRect(lx - w / 2 - 1, ly - 11, w + 2, 15);
      ctx.fillStyle = lb.bg;
      ctx.fillRect(lx - w / 2, ly - 10, w, 13);
      ctx.fillStyle = "#fff6e3";
      ctx.fillText(lb.text, lx, ly);
    }

    // 4. Clouds, Ripples, Particles, Butterflies
    if (lighting.darkness < 0.22 && !liveWeather.is_raining) {
      ctx.fillStyle = "rgba(30, 58, 24, 0.08)";
      for (const cl of clouds) {
        const sx = Math.round(cl.x - cxOff);
        const sy = Math.round(cl.y - cyOff);
        if (sx + cl.w < 0 || sx > canvas.width || sy + cl.h < 0 || sy > canvas.height) continue;
        ctx.fillRect(sx, sy, cl.w, cl.h);
        ctx.fillRect(sx + 18, sy - 12, cl.w - 36, 12);
      }
    }

    for (const r of ripples) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, r.life / r.maxLife) * 0.7;
      ctx.strokeStyle = "#b8ebff";
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(Math.round(r.x - cxOff), Math.round(r.y - cyOff), Math.round(r.r), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x - cxOff), Math.round(p.y - cyOff), p.size, p.size);
      ctx.restore();
    }

    if (!lighting.lanternOn && !liveWeather.is_raining) {
      const flapFrame = Math.floor(now / 180) % 2;
      const bfSprite = atlas.get(flapFrame === 0 ? "butterfly_0" : "butterfly_1");
      if (bfSprite) {
        for (const b of butterflies) {
          const sx = Math.round(b.x - cxOff) - 12;
          const sy = Math.round(b.y - cyOff) - 12;
          if (sx < -24 || sx > canvas.width + 24 || sy < -24 || sy > canvas.height + 24) continue;
          ctx.drawImage(bfSprite, sx, sy, 24, 24);
        }
      }
    }

    // 5. Pixel Rain
    weatherFX.draw(ctx, liveSeason ? liveSeason.key : "spring");

    // 6. Ambient Lighting, Street Lamps, Cozy Windows & Truck Headlights
    if (lighting.tint) {
      ctx.fillStyle = lighting.tint;
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }

    if (lampsLit) {
      truck.drawHeadlights(ctx, TILE_PX, PIXEL_SCALE, cxOff, cyOff);

      const drawGlow = (gx, gy, radius, strength = 0.48) => {
        if (gx < -radius || gx > canvas.width + radius || gy < -radius || gy > canvas.height + radius) return;
        const grad = ctx.createRadialGradient(gx, gy, 4, gx, gy, radius);
        grad.addColorStop(0, `rgba(255, 224, 122, ${strength})`);
        grad.addColorStop(0.5, `rgba(255, 168, 60, ${(strength * 0.4).toFixed(2)})`);
        grad.addColorStop(1, "rgba(255, 168, 60, 0)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(gx, gy, radius, 0, Math.PI * 2);
        ctx.fill();
      };

      const glowStr = lighting.lanternOn ? 0.50 : 0.25;
      for (const l of farmMap.lanterns) {
        const pulse = 1 + Math.sin(now / 320 + l.col) * 0.07;
        drawGlow(l.col * TILE_PX + TILE_PX / 2 - cxOff, l.row * TILE_PX + TILE_PX * 0.36 - cyOff, 68 * pulse, glowStr);
      }
      for (const sl of farmMap.streetLamps) {
        const pulse = 1 + Math.sin(now / 350 + sl.col) * 0.06;
        drawGlow(sl.col * TILE_PX + TILE_PX / 2 - cxOff, sl.row * TILE_PX - TILE_PX * 0.2 - cyOff, 86 * pulse, glowStr * 1.05);
      }

      if (lighting.lanternOn) {
        drawGlow(17.5 * TILE_PX - cxOff, 7.45 * TILE_PX - cyOff, 54, 0.36);
        if (farmMap.hasZone("workshop")) {
          drawGlow(11.5 * TILE_PX - cxOff, 7.45 * TILE_PX - cyOff, 58, 0.42);
          drawGlow(13.5 * TILE_PX - cxOff, 7.45 * TILE_PX - cyOff, 58, 0.42);
        }
        drawGlow(19.5 * TILE_PX - cxOff, 7.45 * TILE_PX - cyOff, 54, 0.36);
        if (farmMap.hasZone("west_pasture")) {
          drawGlow(6.5 * TILE_PX - cxOff, 10.45 * TILE_PX - cyOff, 50, 0.34);
          drawGlow(8.5 * TILE_PX - cxOff, 10.45 * TILE_PX - cyOff, 50, 0.34);
        }
        if (!liveWeather.is_raining) {
          for (const ff of fireflies) {
            const sx = Math.round(ff.x - cxOff);
            const sy = Math.round(ff.y - cyOff);
            if (sx < 0 || sx > canvas.width || sy < 0 || sy > canvas.height) continue;
            const alpha = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now / 300 + ff.phase));
            ctx.fillStyle = `rgba(255, 238, 128, ${alpha.toFixed(2)})`;
            ctx.fillRect(sx, sy, 4, 4);
          }
        }
      }
    }

    ctx.font = "bold 13px Courier New, monospace";
    ctx.textAlign = "center";
    for (const f of floatingTexts) {
      const sx = Math.round(f.x - cxOff);
      const sy = Math.round(f.y - cyOff);
      ctx.save();
      ctx.globalAlpha = Math.max(0, f.life / f.maxLife);
      ctx.fillStyle = "#3a2314";
      ctx.fillText(f.text, sx + 2, sy + 2);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, sx, sy);
      ctx.restore();
    }

    if (hoveredPetType) {
      updatePetTooltip(livePetMap.get(hoveredPetType));
    } else if (hoveredTruck) {
      updateTruckTooltip(liveShipment);
    } else if (hoveredFishId >= 0) {
      updateFishTooltip(liveFishMap.get(hoveredFishId));
    } else if (hoveredAnimalId >= 0) {
      updateAnimalTooltip(liveAnimalMap.get(hoveredAnimalId));
    } else if (hoveredSlot >= 0) {
      updateTooltipText(plotBySlot.get(hoveredSlot));
    }
  }

  function getClientWaterArea(baseSlot) {
    if (baseSlot >= 36 && baseSlot <= 43) {
      const local = baseSlot - 36;
      const lc = local % 4;
      const lr = Math.floor(local / 4);
      const out = [];
      for (let dr = 0; dr <= 1; dr++) {
        for (let dc = 0; dc <= 1; dc++) {
          const nc = lc + dc;
          const nr = lr + dr;
          if (nc < 4 && nr < 2) out.push(36 + nr * 4 + nc);
        }
      }
      return out;
    }
    const blockIdx = Math.floor(baseSlot / 12);
    const local = baseSlot % 12;
    const lc = local % 4;
    const lr = Math.floor(local / 4);
    const out = [];
    for (let dr = 0; dr <= 1; dr++) {
      for (let dc = 0; dc <= 1; dc++) {
        const nc = lc + dc;
        const nr = lr + dr;
        if (nc < 4 && nr < 3) out.push(blockIdx * 12 + nr * 4 + nc);
      }
    }
    return out;
  }

  function updateTruckTooltip(liveShipment) {
    if (!gameState) return;
    const tLvl = (gameState.player && gameState.player.truck_level) || 1;
    const tCfg = gameState.truck_upgrades[String(tLvl)];
    if (liveShipment && liveShipment.arrived) {
      setTooltipHtml(`<strong>${tCfg.name}</strong> ✨<br/>Đã về bến! Bấm để nhận <strong>+${liveShipment.total_payout} xu</strong>.`);
    } else if (liveShipment) {
      const rem = Math.max(1, Math.ceil(liveShipment.remaining_sec));
      setTooltipHtml(`<strong>${tCfg.name}</strong><br/>Chở ${liveShipment.item_count} món • Còn ~${rem}s`);
    } else {
      setTooltipHtml(`<strong>${tCfg.name}</strong><br/>Sức chứa: ${tCfg.capacity} món • Thưởng sỉ <strong>+${tCfg.bonus_pct}%</strong>`);
    }
  }

  function updateFishTooltip(liveF) {
    if (!liveF || !gameState) return;
    const cfg = gameState.fish_types[liveF.fish_type];
    const pct = Math.round(liveF.progress * 100);
    const boostTag = liveF.boosted ? " ⚡×1.5" : "";
    if (liveF.ready) {
      setTooltipHtml(`<strong>${cfg.name}</strong> ✨<br/>Cá đã lớn béo! Bấm để kéo lưới thu hoạch.`);
    } else if (liveF.is_fed) {
      const afBuff = (gameState.buffs && gameState.buffs.animal_fish_grow_mult) || 1.0;
      const speed = (liveF.boosted ? (gameState.veg_feed_mult || 1.5) : 1) * afBuff;
      const rem = Math.max(1, Math.ceil((cfg.prod_time - liveF.prod_sec) / speed));
      setTooltipHtml(`<strong>${cfg.name}</strong> (${pct}%)${boostTag}<br/>Đang lớn (~${rem}s) • No: ${Math.ceil(liveF.fed_remaining)}s`);
    } else {
      setTooltipHtml(`<strong>${cfg.name}</strong> (${pct}%)<br/>💧 Đang đói — Bấm để rải cám cá!`);
    }
  }

  function updateAnimalTooltip(liveA) {
    if (!liveA || !gameState) return;
    const cfg = gameState.animal_types[liveA.animal_type];
    const pct = Math.round(liveA.progress * 100);
    const boostTag = liveA.boosted ? " ⚡×1.5" : "";
    if (liveA.ready) {
      setTooltipHtml(`<strong>${cfg.name}</strong> ✨<br/>Đã có <strong>${cfg.product_name}</strong>! Bấm để thu hoạch.`);
    } else if (liveA.is_fed) {
      const afBuff = (gameState.buffs && gameState.buffs.animal_fish_grow_mult) || 1.0;
      const speed = (liveA.boosted ? (gameState.veg_feed_mult || 1.5) : 1) * afBuff;
      const rem = Math.max(1, Math.ceil((cfg.prod_time - liveA.prod_sec) / speed));
      setTooltipHtml(`<strong>${cfg.name}</strong> (${pct}%)${boostTag}<br/>Đang tạo ${cfg.product_name} (~${rem}s) • No: ${Math.ceil(liveA.fed_remaining)}s`);
    } else {
      setTooltipHtml(`<strong>${cfg.name}</strong> (${pct}%)<br/>🌾 Đang đói — Bấm để cho ăn!`);
    }
  }

  function updateTooltipText(plot) {
    if (!plot) return;
    if (!plot.crop_type) {
      const ghTag = plot.in_greenhouse ? " 🏡 Nhà Kính (Miễn sâu & thiên tai)" : (plot.scarecrow_protected ? " 🌾 Bù nhìn (-65% sâu)" : "");
      setTooltipHtml(plot.auto_watered
        ? `<strong>Ô đất trống</strong> 💦${ghTag}<br/>Vòi Tưới Tự Động (ẩm 100%)`
        : (plot.is_watered
          ? `<strong>Ô đất trống</strong>${ghTag}<br/>Đất ẩm (${Math.ceil(plot.water_remaining)}s)`
          : `<strong>Ô đất trống</strong>${ghTag}<br/>Chọn hạt giống để gieo`));
      return;
    }
    const cfg = gameState.crops[plot.crop_type];
    const pct = Math.round(plot.progress * 100);
    const fertBadge = plot.fertilized ? " ⚡×2" : "";
    const shieldBadge = plot.protected ? " 🛡️" : "";
    if (plot.has_pest) {
      const remP = Math.max(1, Math.ceil(plot.pest_remaining || 0));
      setTooltipHtml(`<strong>${cfg.name}</strong> 🐛<br/><span style="color:#ff8596;">ĐANG BỊ SÂU ĂN (còn ${remP}s)!</span><br/>Bấm để bắt sâu hoặc xịt Thuốc Sâu!`);
      return;
    }
    if (plot.ready) {
      setTooltipHtml(`<strong>${cfg.name}</strong> ✨<br/>Đã trưởng thành! Thu hoạch ngay.`);
    } else if (plot.is_watered) {
      const liveS = getLiveSeason();
      const baseGrow = (gameState.buffs && gameState.buffs.grow_mult) || 1.0;
      const effGrow = plot.in_greenhouse ? (baseGrow * 1.25) : ((gameState.buffs && gameState.buffs.crop_grow_mult) || baseGrow);
      const favMult = plot.in_greenhouse
        ? (cfg.favorite_season === "spring" ? 1.25 : 1.0)
        : ((liveS && cfg.favorite_season === liveS.key) ? 1.25 : 1.0);
      const frostMult = (!plot.in_greenhouse && liveS && liveS.key === "winter") ? 0.65 : 1.0;
      const speed = (plot.fertilized ? (gameState.fertilizer_mult || 2) : 1) * effGrow * favMult * frostMult;
      const remGrow = Math.max(1, Math.ceil((cfg.grow_time - plot.growth_sec) / speed));
      const wStr = plot.auto_watered ? "💦 Tự tưới 100%" : `Nước: ${Math.ceil(plot.water_remaining)}s`;
      const envTag = plot.in_greenhouse ? " 🏡" : (plot.scarecrow_protected ? " 🌾" : "");
      const frostNote = frostMult < 1 ? " • 🥶 Sương muối" : "";
      setTooltipHtml(`<strong>${cfg.name}</strong> (${pct}%)${fertBadge}${shieldBadge}${envTag}<br/>Đang lớn (~${remGrow}s)${frostNote} • ${wStr}`);
    } else {
      setTooltipHtml(`<strong>${cfg.name}</strong> (${pct}%)${fertBadge}<br/>💧 Đất khô — Hãy tưới nước!`);
    }
  }

  // =========================================================================
  // SELLABLE CATALOG (CROPS + ANIMAL PRODUCTS + FISH — NORMAL & GOLDEN x2!)
  // =========================================================================
  function getAllSellableCatalog() {
    if (!gameState) return [];
    const mkt = gameState.market;
    const list = [];
    for (const [key, cfg] of Object.entries(gameState.crops)) {
      const baseUnit = mkt.sell_prices[key];
      const isHot = key === mkt.hot_crop;
      list.push({
        invKey: `crop_${key}`, category: "crop", name: cfg.name, icon: `${key}_3`,
        isGolden: false, unitPrice: baseUnit, basePrice: cfg.sell_price, isHot,
        have: gameState.inventory[`crop_${key}`] || 0,
      });
      list.push({
        invKey: `gold_crop_${key}`, category: "crop", name: `${cfg.name} Vàng`, icon: `${key}_3`,
        isGolden: true, unitPrice: baseUnit * 2, basePrice: cfg.sell_price * 2, isHot,
        have: gameState.inventory[`gold_crop_${key}`] || 0,
      });
    }
    for (const [aKey, cfg] of Object.entries(gameState.animal_types || {})) {
      const pKey = cfg.product_key;
      const baseUnit = mkt.product_prices[pKey];
      const isHot = pKey === mkt.hot_product;
      list.push({
        invKey: `prod_${pKey}`, category: "prod", name: cfg.product_name, icon: `prod_${pKey}`,
        isGolden: false, unitPrice: baseUnit, basePrice: cfg.sell_price, isHot,
        have: gameState.inventory[`prod_${pKey}`] || 0,
      });
      list.push({
        invKey: `gold_prod_${pKey}`, category: "prod", name: `${cfg.product_name} Vàng`, icon: `prod_${pKey}`,
        isGolden: true, unitPrice: baseUnit * 2, basePrice: cfg.sell_price * 2, isHot,
        have: gameState.inventory[`gold_prod_${pKey}`] || 0,
      });
    }
    for (const [fKey, cfg] of Object.entries(gameState.fish_types || {})) {
      const baseUnit = mkt.fish_prices[fKey];
      const isHot = fKey === mkt.hot_fish;
      list.push({
        invKey: `fish_${fKey}`, category: "fish", name: cfg.name, icon: `fish_${fKey}_0`,
        isGolden: false, unitPrice: baseUnit, basePrice: cfg.sell_price, isHot,
        have: gameState.inventory[`fish_${fKey}`] || 0,
      });
      list.push({
        invKey: `gold_fish_${fKey}`, category: "fish", name: `${cfg.name} Vàng`, icon: `fish_${fKey}_0`,
        isGolden: true, unitPrice: baseUnit * 2, basePrice: cfg.sell_price * 2, isHot,
        have: gameState.inventory[`gold_fish_${fKey}`] || 0,
      });
    }
    for (const rKey of (gameState.artisan_order || [])) {
      const cfg = (gameState.recipes || {})[rKey];
      if (!cfg) continue;
      const baseUnit = mkt.artisan_prices ? mkt.artisan_prices[rKey] : cfg.sell_price;
      const isHot = rKey === mkt.hot_artisan;
      list.push({
        invKey: `art_${rKey}`, category: "artisan", name: cfg.name, icon: `art_${rKey}`,
        isGolden: false, unitPrice: baseUnit, basePrice: cfg.sell_price, isHot,
        have: gameState.inventory[`art_${rKey}`] || 0,
      });
      list.push({
        invKey: `gold_art_${rKey}`, category: "artisan", name: `${cfg.name} Vàng`, icon: `art_${rKey}`,
        isGolden: true, unitPrice: baseUnit * 2, basePrice: cfg.sell_price * 2, isHot,
        have: gameState.inventory[`gold_art_${rKey}`] || 0,
      });
    }
    return list;
  }




  function updatePetTooltip(liveP) {
    if (!liveP || !gameState) return;
    const cfg = gameState.pet_types[liveP.pet_type];
    const stars = "❤️".repeat(liveP.hearts);
    if (liveP.gift_ready) {
      setTooltipHtml(`<strong>${cfg.short_name}</strong> ${stars}<br/>✨ Đang giữ quà kho báu! Bấm để nhận ngay!`);
    } else {
      const rem = Math.max(1, Math.ceil(liveP.gift_remaining));
      setTooltipHtml(`<strong>${cfg.short_name}</strong> ${stars}<br/>Bấm để vuốt ve • Nhặt quà mới sau ~${rem}s`);
    }
  }

  // =========================================================================
  // SEASONAL HARVEST FESTIVAL MODAL (Key L) — V13
  // =========================================================================
  function estimateFestivalScore(item, seasonKey) {
    let score = item.basePrice / (item.isGolden ? 2 : 1);
    if (item.isGolden) score *= 1.8;
    const rawKey = item.isGolden ? item.invKey.slice(5) : item.invKey;
    let themeMatch = false;
    if (seasonKey === "spring") themeMatch = item.category === "crop";
    else if (seasonKey === "summer") themeMatch = item.category === "fish" || item.category === "prod";
    else if (seasonKey === "autumn") themeMatch = item.isGolden || rawKey === "crop_pumpkin";
    else if (seasonKey === "winter") themeMatch = item.category === "artisan" || rawKey === "fish_koi" || rawKey === "prod_milk";

    if (themeMatch) score *= 1.4;
    if (seasonKey === "spring" && rawKey === "crop_strawberry") score += 25;
    const finalScore = Math.round(score);
    let medal = "🎖️ Khuyến Khích";
    if (finalScore >= 260) medal = "🥇 Cúp Vàng!";
    else if (finalScore >= 130) medal = "🥈 Huy Chương Bạc";
    else if (finalScore >= 50) medal = "🥉 Huy Chương Đồng";
    return { score: finalScore, themeMatch, medal };
  }

  function openFestivalModal() {
    renderFestivalModal();
    festivalModal.classList.remove("hidden");
  }

  function toggleFestivalModal() {
    if (!gameState) return;
    sfx.playClick();
    if (festivalModal.classList.contains("hidden")) openFestivalModal();
    else festivalModal.classList.add("hidden");
  }

  function renderFestivalModal() {
    if (!gameState || !gameState.festival) return;
    const f = gameState.festival;
    const liveS = getLiveSeason();
    const rem = Math.max(1, Math.ceil(liveS.remaining_sec));

    festivalSeasonBanner.innerHTML = `
      <span><strong>${f.title}</strong> • ${f.theme_desc}</span>
      <span>🏆 Tổng Cúp Vàng: <strong>${f.gold_trophies}</strong> • Mùa sau: <strong>${rem}s</strong></span>
    `;

    const medalLabels = {
      gold: "🥇 CÚP VÀNG QUÁN QUÂN",
      silver: "🥈 HUY CHƯƠNG BẠC",
      bronze: "🥉 HUY CHƯƠNG ĐỒNG",
      participant: "🎖️ GIẢI KHUYẾN KHÍCH",
    };

    if (f.submitted && f.current_entry) {
      const ce = f.current_entry;
      const meta = getReqItemMeta(ce.item_key.startsWith("gold_") ? ce.item_key.slice(5) : ce.item_key);
      const isG = ce.item_key.startsWith("gold_");
      festivalResultBanner.innerHTML = `
        <div class="diploma-heading">${medalLabels[ce.medal] || ce.medal}</div>
        <div class="diploma-sub">
          Món dự thi mùa này: <strong>${meta.name}${isG ? " ✨ Vàng" : ""}</strong> • Điểm giám khảo: <strong>${ce.score} điểm</strong><br/>
          Phần thưởng đã nhận: <strong>+${ce.reward_coins} xu</strong> &amp; quà Lễ Hội! Hãy quay lại tranh Cúp vào mùa kế tiếp!
        </div>
      `;
      festivalResultBanner.classList.remove("hidden");
      festivalSubmitSection.classList.add("hidden");
    } else {
      festivalResultBanner.classList.add("hidden");
      festivalSubmitSection.classList.remove("hidden");

      const catalog = getAllSellableCatalog().filter((i) => i.have > 0);
      festivalItemList.innerHTML = "";
      if (catalog.length === 0) {
        festivalItemList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Kho nông sản đang trống! Hãy thu hoạch Rau, Cá, Trứng/Sữa hoặc chế biến Đặc Sản Bếp Quê rồi quay lại dự thi nhé.</div></div>`;
      } else {
        const enriched = catalog.map((item) => ({ item, est: estimateFestivalScore(item, f.season_key) }));
        enriched.sort((a, b) => b.est.score - a.est.score);
        for (const { item, est } of enriched) {
          const row = document.createElement("div");
          row.className = `shop-item ${item.isGolden ? "golden-item" : ""}`;
          row.innerHTML = `
            <div class="shop-item-info">
              <img class="pixel-icon md" src="${getItemIconUrl(item.icon, item.isGolden)}" alt="${item.name}" />
              <div>
                <div class="shop-item-title">
                  ${item.name}
                  ${item.isGolden ? '<span class="gold-tag">✨ ×1.8đ</span>' : ""}
                  ${est.themeMatch ? '<span class="hot-tag">⭐ Đúng chủ đề +40%</span>' : ""}
                </div>
                <div class="shop-item-meta">
                  Dự kiến: <span class="festival-score-pill">${est.score} điểm</span> → <strong>${est.medal}</strong> • Kho: <strong>${item.have}</strong>
                </div>
              </div>
            </div>
            <div class="shop-item-actions">
              <button class="pixel-btn accent small" data-festival-submit="${item.invKey}">🏆 Nộp Dự Thi (1)</button>
            </div>
          `;
          festivalItemList.appendChild(row);
        }
      }
    }

    festivalHistoryList.innerHTML = "";
    const hist = f.history || [];
    if (hist.length === 0) {
      festivalHistoryList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chưa có thành tích nào. Hãy tham gia kỳ Lễ Hội đầu tiên để ghi danh lên Bảng Vàng!</div></div>`;
    } else {
      for (const h of hist) {
        const isG = h.item_key.startsWith("gold_");
        const meta = getReqItemMeta(isG ? h.item_key.slice(5) : h.item_key);
        const row = document.createElement("div");
        row.className = `shop-item ${h.medal === "gold" ? "golden-item" : ""}`;
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon sm" src="${getItemIconUrl(meta.icon, isG)}" alt="${meta.name}" />
            <div>
              <div class="shop-item-title">${medalLabels[h.medal] || h.medal} — ${h.season_name}</div>
              <div class="shop-item-meta">${meta.name}${isG ? " ✨ Vàng" : ""} • <strong>${h.score} điểm</strong> • +${h.reward_coins} xu</div>
            </div>
          </div>
        `;
        festivalHistoryList.appendChild(row);
      }
    }
  }

  festivalItemList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-festival-submit]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/festival_submit", "POST", { inv_key: btn.dataset.festivalSubmit });
      sfx.playFestivalWin();
      if (res.result && res.result.medal === "gold") sfx.playGolden();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      spawnFloatingTextWorld(player.x * TILE_PX, player.y * TILE_PX - 22, res.result.medal_label, "#ffe866");
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  });

  // =========================================================================
  // VILLAGE DAILY ORDERS BOARD MODAL (Key Q) — V12
  // =========================================================================
  function openOrdersModal() {
    renderOrdersModal();
    ordersModal.classList.remove("hidden");
  }

  function toggleOrdersModal() {
    if (!gameState) return;
    sfx.playClick();
    if (ordersModal.classList.contains("hidden")) openOrdersModal();
    else ordersModal.classList.add("hidden");
  }

  function renderOrdersModal() {
    if (!gameState || !gameState.orders) return;
    const o = gameState.orders;
    const dogBonusPct = Math.round(((gameState.buffs && gameState.buffs.order_bonus) || 0) * 100);
    const tierLabels = { easy: "Dễ • +40%", medium: "Vừa • +48%", hard: "Khó • +58%" };

    ordersStreakBanner.innerHTML = `
      <span>🔥 Chuỗi thưởng: <strong>${o.streak_progress} / ${o.streak_step}</strong> đơn (+${o.streak_bonus_coins} xu mỗi 3 đơn!) • Đã giao: <strong>${o.completed}</strong></span>
      <span>${dogBonusPct > 0 ? `🐕 Cậu Vàng: <strong>+${dogBonusPct}% xu</strong>` : "Mẹo: Đón Cậu Vàng [P] để +10% tiền thưởng đơn!"}</span>
    `;

    ordersList.innerHTML = "";
    for (const ord of (o.orders || [])) {
      const card = document.createElement("div");
      card.className = `order-card ${ord.can_fulfill ? "ready" : ""}`;

      const reqPills = [];
      for (const [itemK, need] of Object.entries(ord.items || {})) {
        const meta = getReqItemMeta(itemK);
        const have = gameState.inventory[itemK] || 0;
        const met = have >= need;
        reqPills.push(`
          <span class="req-pill ${met ? "met" : ""}">
            <img src="${getItemIconUrl(meta.icon, false)}" alt="${meta.name}" />
            ${meta.name}: ${Math.min(have, need)}/${need}
          </span>
        `);
      }

      const bonusMeta = ord.bonus_item_key ? getReqItemMeta(ord.bonus_item_key) : null;
      const bonusStr = bonusMeta && ord.bonus_item_qty > 0
        ? ` + 🎁 <strong>${ord.bonus_item_qty}× ${bonusMeta.name}</strong>`
        : "";
      const minsLeft = Math.max(1, Math.ceil((ord.remaining_sec || 0) / 60));

      card.innerHTML = `
        <div class="course-main">
          <div class="course-header-line">
            <span class="tier-tag ${ord.tier}">${tierLabels[ord.tier] || ord.tier}</span>
            <span class="course-name">${ord.npc_name}</span>
            <span class="course-tc">⏱️ ~${minsLeft}p</span>
          </div>
          <div class="course-quote">“${ord.npc_quote}”</div>
          <div class="course-reqs">${reqPills.join("")}</div>
          <div class="order-reward-line">💰 Thưởng: <strong>+${ord.reward_coins} xu</strong>${bonusStr}</div>
        </div>
        <div class="recipe-actions">
          <button class="pixel-btn ${ord.can_fulfill ? "accent" : "primary"} small" data-complete-order="${ord.id}" ${!ord.can_fulfill ? "disabled" : ""}>
            ${ord.can_fulfill ? "📦 Giao Đơn Ngay!" : "Chưa đủ hàng"}
          </button>
          <button class="pixel-btn small" data-reroll-order="${ord.id}" ${gameState.coins < o.reroll_cost ? "disabled" : ""}>
            🔄 Đổi đơn (${o.reroll_cost} xu)
          </button>
        </div>
      `;
      ordersList.appendChild(card);
    }
  }

  ordersList.addEventListener("click", async (e) => {
    const doneBtn = e.target.closest("button[data-complete-order]");
    if (doneBtn && !doneBtn.disabled) {
      try {
        const res = await api("/api/complete_order", "POST", { order_id: parseInt(doneBtn.dataset.completeOrder, 10) });
        sfx.playOrderComplete();
        if (res.streak_bonus > 0) sfx.playGolden();
        spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
        spawnFloatingTextWorld(player.x * TILE_PX, player.y * TILE_PX - 20, `+${res.reward_coins + (res.streak_bonus || 0)} xu!`, "#ffe866");
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }

    const rerollBtn = e.target.closest("button[data-reroll-order]");
    if (rerollBtn && !rerollBtn.disabled) {
      try {
        const res = await api("/api/reroll_order", "POST", { order_id: parseInt(rerollBtn.dataset.rerollOrder, 10) });
        sfx.playClick();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
    }
  });

  // =========================================================================
  // VILLAGE NPC FRIENDSHIP & GIFTING MODAL (Key N) — V20
  // =========================================================================
  function openNpcModal() {
    renderNpcModal();
    npcModal.classList.remove("hidden");
  }

  function toggleNpcModal() {
    if (!gameState) return;
    sfx.playClick();
    if (npcModal.classList.contains("hidden")) openNpcModal();
    else npcModal.classList.add("hidden");
  }

  function getGiftableInventoryItems() {
    if (!gameState || !gameState.inventory) return [];
    const out = [];
    for (const item of getAllSellableCatalog()) {
      if (item.have > 0) {
        out.push({
          key: item.invKey,
          rawKey: item.isGolden ? item.invKey.slice(5) : item.invKey,
          name: item.name,
          icon: item.icon,
          isGolden: item.isGolden,
          have: item.have,
        });
      }
    }
    for (const dKey of (gameState.dish_order || [])) {
      const ik = `dish_${dKey}`;
      const have = gameState.inventory[ik] || 0;
      const cfg = (gameState.recipes || {})[dKey];
      if (have > 0 && cfg) {
        out.push({
          key: ik,
          rawKey: ik,
          name: cfg.name,
          icon: ik,
          isGolden: false,
          have,
        });
      }
    }
    return out;
  }

  function renderNpcModal() {
    if (!gameState || !gameState.npc_friendship) return;
    const nf = gameState.npc_friendship;
    const b = nf.buffs || {};
    const buffBits = [];
    if (b.shop_discount > 0) buffBits.push(`🌱 -${Math.round(b.shop_discount * 100)}% Chợ`);
    if (b.golden_bonus > 0) buffBits.push(`✨ +${(b.golden_bonus * 100).toFixed(1)}% Vàng & Koi`);
    if (b.grow_mult > 1) buffBits.push(`🚀 +${Math.round((b.grow_mult - 1) * 100)}% Lớn nhanh`);
    if (b.sell_mult > 1) buffBits.push(`💰 +${Math.round((b.sell_mult - 1) * 100)}% Giá bán`);
    if (b.order_bonus > 0) buffBits.push(`📋 +${Math.round(b.order_bonus * 100)}% Đơn làng`);

    npcSummaryBanner.innerHTML = `
      <span>❤️ Tổng Thân Thiết: <strong>${nf.total_hearts} / ${nf.max_hearts} ❤️</strong></span>
      <span>${buffBits.length > 0 ? `Buff đang bật: <strong>${buffBits.join(" • ")}</strong>` : "Tặng quà (món tủ +25đ, món thường +10đ) hoặc giao Đơn Hàng để tăng tim!"}</span>
    `;

    const giftables = getGiftableInventoryItems();
    npcList.innerHTML = "";
    for (const npc of (nf.npcs || [])) {
      const card = document.createElement("div");
      card.className = `npc-card ${npc.hearts >= 5 ? "maxed" : ""}`;
      const heartsStr = "❤️".repeat(npc.hearts) + "🤍".repeat(Math.max(0, 5 - npc.hearts));
      const pct = Math.min(100, Math.round((npc.points / Math.max(1, npc.max_points)) * 100));

      // Sort giftables so favorites & golden favorites appear first
      const favSet = new Set(npc.fav_items || []);
      const sortedGifts = [...giftables].sort((a, bItem) => {
        const scoreA = (favSet.has(a.rawKey) ? 10 : 0) + (a.isGolden ? 2 : 0);
        const scoreB = (favSet.has(bItem.rawKey) ? 10 : 0) + (bItem.isGolden ? 2 : 0);
        return scoreB - scoreA;
      });

      let giftBarHtml = "";
      if (!npc.can_gift_today) {
        giftBarHtml = `<span class="shop-item-meta">✓ Đã tặng đủ ${npc.daily_limit}/${npc.daily_limit} quà hôm nay — Giao Đơn Hàng hoặc chờ ngày mai nhé!</span>`;
      } else if (sortedGifts.length === 0) {
        giftBarHtml = `<span class="shop-item-meta">Kho chưa có nông sản/cá/món ăn để tặng. Hãy thu hoạch rồi quay lại tặng nhé!</span>`;
      } else {
        const chips = sortedGifts.slice(0, 7).map((g) => {
          const isFav = favSet.has(g.rawKey);
          const ptsGain = isFav ? (g.isGolden ? 35 : 25) : (g.isGolden ? 18 : 10);
          return `
            <button type="button" class="npc-gift-chip ${isFav ? "fav" : ""}" data-gift-npc="${npc.key}" data-gift-item="${g.key}">
              <img src="${getItemIconUrl(g.icon, g.isGolden)}" alt="${g.name}" />
              <span>${g.name} (${g.have}) ${isFav ? "💖" : ""}+${ptsGain}</span>
            </button>
          `;
        });
        giftBarHtml = `<span class="shop-item-meta"><strong>🎁 Tặng nhanh (${npc.gifts_today}/${npc.daily_limit}):</strong></span>${chips.join("")}`;
      }

      const m3Html = npc.claimed_3
        ? `<span class="owned-tag">✓ 3❤️</span>`
        : npc.can_claim_3
          ? `<button class="pixel-btn accent small" data-claim-npc="${npc.key}" data-tier="3">🎁 Nhận 3❤️ (${npc.m3_label})</button>`
          : `<span class="course-tc">Mốc 3❤️: ${npc.m3_label}</span>`;
      const m5Html = npc.claimed_5
        ? `<span class="owned-tag">✓ 5❤️</span>`
        : npc.can_claim_5
          ? `<button class="pixel-btn accent small" data-claim-npc="${npc.key}" data-tier="5">👑 Nhận 5❤️ (${npc.m5_label})</button>`
          : `<span class="course-tc">Mốc 5❤️: ${npc.m5_label}</span>`;

      card.innerHTML = `
        <div class="npc-card-top">
          <div style="flex:1; min-width:250px;">
            <div class="course-header-line">
              <span class="course-name">${npc.name}</span>
              <span class="course-tc">${npc.role}</span>
            </div>
            <div class="pet-hearts">${heartsStr} <strong>(${npc.points}/${npc.max_points}đ)</strong></div>
            <div class="transit-bar-wrap" style="height:10px; margin:5px 0 6px;">
              <div class="transit-bar-fill" style="width:${pct}%;"></div>
            </div>
            <div class="shop-item-meta">💖 <strong>Món tủ (+25đ):</strong> ${npc.fav_label}</div>
            <div class="course-buff-line" style="margin-top:3px;">✨ Buff ẩn: ${npc.perk_label}</div>
          </div>
          <div class="recipe-actions" style="align-items:flex-end;">
            ${m3Html}
            ${m5Html}
          </div>
        </div>
        <div class="npc-story-box">${npc.story_quote}</div>
        <div class="npc-gift-bar">${giftBarHtml}</div>
      `;
      npcList.appendChild(card);
    }
  }

  npcList.addEventListener("click", async (e) => {
    const giftBtn = e.target.closest("button[data-gift-npc]");
    if (giftBtn && !giftBtn.disabled) {
      try {
        const res = await api("/api/gift_npc", "POST", {
          npc_key: giftBtn.dataset.giftNpc,
          item_key: giftBtn.dataset.giftItem,
        });
        if (res.leveled_up) sfx.playFestivalWin();
        else if (res.is_favorite) sfx.playOrderComplete();
        else sfx.playClick();
        spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, res.is_favorite ? "golden" : "feed");
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }

    const claimBtn = e.target.closest("button[data-claim-npc]");
    if (claimBtn && !claimBtn.disabled) {
      try {
        const res = await api("/api/claim_npc_reward", "POST", {
          npc_key: claimBtn.dataset.claimNpc,
          tier: parseInt(claimBtn.dataset.tier, 10),
        });
        sfx.playFestivalWin();
        spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
    }
  });

  // =========================================================================
  // INTER-VILLAGE FAIR, MYSTERY TRADER & PLAYER GIFTING MODAL (Key U) — V21
  // =========================================================================
  function setFairTab(tab) {
    activeFairTab = tab;
    document.querySelectorAll("[data-fair-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.fairTab === tab);
    });
    document.getElementById("fair-panel-trader").classList.toggle("hidden", tab !== "trader");
    document.getElementById("fair-panel-market").classList.toggle("hidden", tab !== "market");
    document.getElementById("fair-panel-gifts").classList.toggle("hidden", tab !== "gifts");
    renderFairModal();
  }

  function openFairModal(tab = null) {
    if (tab) activeFairTab = tab;
    setFairTab(activeFairTab);
    fairModal.classList.remove("hidden");
  }

  function toggleFairModal() {
    if (!gameState) return;
    sfx.playClick();
    if (fairModal.classList.contains("hidden")) openFairModal();
    else fairModal.classList.add("hidden");
  }

  function getTradeableInventoryList() {
    if (!gameState || !gameState.inventory) return [];
    const out = [];
    for (const item of getAllSellableCatalog()) {
      if (item.have > 0) {
        out.push({ key: item.invKey, name: `${item.name}${item.isGolden ? " ✨" : ""}`, refPrice: item.basePrice, have: item.have });
      }
    }
    for (const dKey of (gameState.dish_order || [])) {
      const ik = `dish_${dKey}`;
      const have = gameState.inventory[ik] || 0;
      const cfg = (gameState.recipes || {})[dKey];
      if (have > 0 && cfg) out.push({ key: ik, name: cfg.name, refPrice: 120, have });
    }
    for (const [k, cfg] of Object.entries(gameState.crops || {})) {
      const sk = `seed_${k}`;
      const have = gameState.inventory[sk] || 0;
      if (have > 0) out.push({ key: sk, name: `Hạt ${cfg.name}`, refPrice: cfg.base_seed_price || cfg.seed_price, have });
    }
    const extras = [
      ["item_fertilizer", "Phân Bón", 15],
      ["item_pesticide", "Thuốc Trừ Sâu", 18],
      ["item_feed", "Cám Chăn Nuôi", 10],
      ["item_fish_feed", "Cám Cá Viên", 12],
    ];
    for (const [ik, lbl, rp] of extras) {
      const have = gameState.inventory[ik] || 0;
      if (have > 0) out.push({ key: ik, name: lbl, refPrice: rp, have });
    }
    return out;
  }

  function syncFairPriceHint() {
    const list = getTradeableInventoryList();
    const sel = list.find((x) => x.key === fairListItem.value);
    if (!sel) {
      fairPriceHint.textContent = "Kho chưa có vật phẩm để đăng bán.";
      return;
    }
    const qty = Math.max(1, Math.min(sel.have, parseInt(fairListQty.value || "1", 10) || 1));
    const ref = sel.refPrice * qty;
    const minP = Math.max(5, Math.floor(ref * 0.5));
    const maxP = Math.max(minP + 10, Math.ceil(ref * 2.5));
    fairListQty.max = String(Math.min(50, sel.have));
    fairListPrice.min = String(minP);
    fairListPrice.max = String(maxP);
    const curP = parseInt(fairListPrice.value || "0", 10);
    if (!curP || curP < minP || curP > maxP) {
      fairListPrice.value = String(Math.max(minP, Math.min(maxP, Math.round(ref * 1.15))));
    }
    fairPriceHint.innerHTML = `Kho còn <strong>${sel.have}</strong> • Khung giá hợp lệ cho ×${qty}: <strong>${minP} – ${maxP} xu</strong> (Gợi ý: ${Math.round(ref * 1.15)} xu)`;
  }

  function renderFairModal() {
    if (!gameState || !gameState.fair) return;
    const f = gameState.fair;
    const tr = f.trader || { remaining_sec: 150, deals: [] };
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    const secLeft = Math.max(1, Math.ceil(Math.max(1, tr.remaining_sec - elapsed)));

    // Tab 1: Mystery Trader
    traderTimerBanner.innerHTML = `
      <span>🧙 <strong>Thương Lái Bí Ẩn</strong> mang hàng hiếm &amp; Hộp Mù từ chợ tỉnh ghé làng!</span>
      <span>Đổi chuyến hàng sau: <strong class="trader-countdown-sec">${secLeft}s</strong></span>
    `;
    traderDealsList.innerHTML = "";
    for (const d of (tr.deals || [])) {
      const soldOut = d.remaining_stock <= 0;
      const canBuy = !soldOut && gameState.coins >= d.price;
      const row = document.createElement("div");
      row.className = `shop-item ${d.is_golden ? "golden-item" : ""}`;
      row.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(d.icon, !!d.is_golden)}" alt="${d.title}" />
          <div>
            <div class="shop-item-title">${d.title}</div>
            <div class="shop-item-meta">${d.desc} • Còn lượt: <strong>${d.remaining_stock}/${d.limit}</strong></div>
          </div>
        </div>
        <div class="shop-item-actions">
          ${
            soldOut
              ? `<span class="owned-tag">✓ Hết lượt</span>`
              : `<button class="pixel-btn accent small" data-trader-buy="${d.deal_id}" ${!canBuy ? "disabled" : ""}>Mua (${d.price} xu)</button>`
          }
        </div>
      `;
      traderDealsList.appendChild(row);
    }

    // Tab 2: Player-to-Player Fair Market
    fairMarketBanner.innerHTML = `
      <span>🎪 Gian hàng của bạn: <strong>${f.my_listing_count}/${f.max_listings}</strong> • Tổng tin rao: <strong>${(f.listings || []).length}</strong></span>
      <span>Phí sàn khi bán thành công: <strong>${f.fee_pct}%</strong></span>
    `;

    const tradeItems = getTradeableInventoryList();
    const prevFairSel = fairListItem.value;
    fairListItem.innerHTML = tradeItems.length
      ? tradeItems.map((it) => `<option value="${it.key}">${it.name} (Có: ${it.have})</option>`).join("")
      : `<option value="">(Kho trống)</option>`;
    if (prevFairSel && tradeItems.some((x) => x.key === prevFairSel)) fairListItem.value = prevFairSel;
    syncFairPriceHint();

    fairListingsList.innerHTML = "";
    if (!f.listings || f.listings.length === 0) {
      fairListingsList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chợ Phiên hiện chưa có gian hàng nào. Hãy là người đầu tiên bày bán nông sản nhé!</div></div>`;
    } else {
      for (const ls of f.listings) {
        const isG = ls.item_key.startsWith("gold_");
        const rawK = isG ? ls.item_key.slice(5) : ls.item_key;
        const meta = getReqItemMeta(rawK);
        const row = document.createElement("div");
        row.className = `shop-item ${isG ? "golden-item" : ""}`;
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon md" src="${getItemIconUrl(meta.icon, isG)}" alt="${meta.name}" />
            <div>
              <div class="shop-item-title">${meta.name}${isG ? ' <span class="gold-tag">✨ Vàng</span>' : ""} <strong>×${ls.quantity}</strong></div>
              <div class="shop-item-meta">Người bán: <strong>${escapeHtml(ls.seller_name)}</strong>${ls.is_mine ? " (Của bạn)" : ""} • Giá lô: <strong>${ls.total_price} xu</strong></div>
            </div>
          </div>
          <div class="shop-item-actions">
            ${
              ls.is_mine
                ? `<button class="pixel-btn small" data-fair-cancel="${ls.id}">↩️ Thu hồi</button>`
                : `<button class="pixel-btn primary small" data-fair-buy="${ls.id}" ${gameState.coins < ls.total_price ? "disabled" : ""}>Mua (${ls.total_price} xu)</button>`
            }
          </div>
        `;
        fairListingsList.appendChild(row);
      }
    }

    // Tab 3: Player Gifting & Inbox
    fairGiftBanner.innerHTML = `
      <span>📬 Hộp quà chờ nhận: <strong>${f.unread_gifts}</strong> • Đã gửi hôm nay: <strong>${f.gifts_sent_today}/${f.gift_daily_limit}</strong></span>
      <span>Mỗi lần gửi quà tặng bạn bè nhận ngay <strong>+${f.gift_karma_coins} xu</strong> tương trợ!</span>
    `;
    btnClaimAllGifts.classList.toggle("hidden", (f.inbox || []).length <= 1);

    fairInboxList.innerHTML = "";
    if (!f.inbox || f.inbox.length === 0) {
      fairInboxList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chưa có hộp quà mới nào từ bạn bè.</div></div>`;
    } else {
      for (const gf of f.inbox) {
        const isG = gf.item_key.startsWith("gold_");
        const rawK = isG ? gf.item_key.slice(5) : gf.item_key;
        const meta = getReqItemMeta(rawK);
        const row = document.createElement("div");
        row.className = `shop-item ${isG ? "golden-item" : ""}`;
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon md" src="${getItemIconUrl(meta.icon, isG)}" alt="${meta.name}" />
            <div>
              <div class="shop-item-title">🎁 Quà từ <strong>${escapeHtml(gf.sender_name)}</strong>: ${meta.name}${isG ? " ✨" : ""} ×${gf.quantity}</div>
              <div class="gift-note-quote">“${escapeHtml(gf.note)}”</div>
            </div>
          </div>
          <div class="shop-item-actions">
            <button class="pixel-btn accent small" data-claim-gift="${gf.id}">🎁 Nhận Quà</button>
          </div>
        `;
        fairInboxList.appendChild(row);
      }
    }

    otherPlayersDatalist.innerHTML = (f.other_players || [])
      .map((u) => `<option value="${escapeHtml(u.username)}">${u.gender === "female" ? "👧" : "👦"} ${escapeHtml(u.username)}</option>`)
      .join("");
    const prevGiftSel = giftItemSelect.value;
    giftItemSelect.innerHTML = tradeItems.length
      ? tradeItems.map((it) => `<option value="${it.key}">${it.name} (Có: ${it.have})</option>`).join("")
      : `<option value="">(Kho trống)</option>`;
    if (prevGiftSel && tradeItems.some((x) => x.key === prevGiftSel)) giftItemSelect.value = prevGiftSel;
  }

  document.querySelectorAll("[data-fair-tab]").forEach((btn) => {
    btn.addEventListener("click", () => { sfx.playClick(); setFairTab(btn.dataset.fairTab); });
  });
  fairListItem.addEventListener("change", () => { fairListPrice.value = ""; syncFairPriceHint(); });
  fairListQty.addEventListener("input", () => { fairListPrice.value = ""; syncFairPriceHint(); });

  traderDealsList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-trader-buy]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/trader_buy", "POST", { deal_id: btn.dataset.traderBuy });
      if (res.is_mystery) sfx.playFestivalWin();
      else sfx.playCoin();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  document.getElementById("btn-fair-create").addEventListener("click", async () => {
    const item_key = fairListItem.value;
    const quantity = parseInt(fairListQty.value || "1", 10);
    const total_price = parseInt(fairListPrice.value || "0", 10);
    if (!item_key) { sfx.playError(); setStatus("Bạn chưa có vật phẩm để đăng bán!"); return; }
    try {
      const res = await api("/api/fair_list", "POST", { item_key, quantity, total_price });
      sfx.playClick();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  fairListingsList.addEventListener("click", async (e) => {
    const buyBtn = e.target.closest("button[data-fair-buy]");
    if (buyBtn && !buyBtn.disabled) {
      try {
        const res = await api("/api/fair_buy", "POST", { listing_id: parseInt(buyBtn.dataset.fairBuy, 10) });
        sfx.playCoin();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }
    const cancelBtn = e.target.closest("button[data-fair-cancel]");
    if (cancelBtn) {
      try {
        const res = await api("/api/fair_cancel", "POST", { listing_id: parseInt(cancelBtn.dataset.fairCancel, 10) });
        sfx.playClick();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
    }
  });

  document.getElementById("btn-send-player-gift").addEventListener("click", async () => {
    const target_username = giftTargetUser.value.trim();
    const item_key = giftItemSelect.value;
    const quantity = parseInt(giftQtyInput.value || "1", 10);
    const note = giftNoteInput.value.trim();
    if (!target_username || !item_key) {
      sfx.playError();
      setStatus("Hãy nhập tên nông dân nhận và chọn món quà trong kho!");
      return;
    }
    try {
      const res = await api("/api/send_player_gift", "POST", { target_username, item_key, quantity, note });
      sfx.playOrderComplete();
      giftNoteInput.value = "";
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  fairInboxList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-claim-gift]");
    if (!btn) return;
    try {
      const res = await api("/api/claim_player_gift", "POST", { gift_id: parseInt(btn.dataset.claimGift, 10) });
      sfx.playFestivalWin();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  btnClaimAllGifts.addEventListener("click", async () => {
    try {
      const res = await api("/api/claim_player_gift", "POST", { gift_id: "all" });
      sfx.playFestivalWin();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  // =========================================================================
  // NEIGHBOR FARM VISIT, LIVE PIXEL PREVIEW, HELPER & GUESTBOOK (Key Y) — V22
  // =========================================================================
  function setVisitTab(tab) {
    activeVisitTab = tab;
    document.querySelectorAll("[data-visit-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.visitTab === tab);
    });
    document.getElementById("visit-panel-directory").classList.toggle("hidden", tab !== "directory");
    document.getElementById("visit-panel-farm").classList.toggle("hidden", tab !== "farm");
    document.getElementById("visit-panel-guestbook").classList.toggle("hidden", tab !== "guestbook");
    renderVisitModal();
  }

  function openVisitModal(tab = null) {
    if (tab) activeVisitTab = tab;
    setVisitTab(activeVisitTab);
    visitModal.classList.remove("hidden");
  }

  function toggleVisitModal() {
    if (!gameState) return;
    sfx.playClick();
    if (visitModal.classList.contains("hidden")) openVisitModal();
    else visitModal.classList.add("hidden");
  }

  async function visitNeighborFarm(username) {
    if (!username) return;
    try {
      const res = await api(`/api/neighbor_farm?username=${encodeURIComponent(username)}`, "GET");
      currentNeighborSnap = res.neighbor;
      sfx.playClick();
      openVisitModal("farm");
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  }

  function drawNeighborFarmPreview(snap) {
    if (!snap || !neighborFarmCtx) return;
    const nctx = neighborFarmCtx;
    const W = neighborFarmCanvas.width;   // 360
    const H = neighborFarmCanvas.height;  // 210
    nctx.imageSmoothingEnabled = false;

    const zones = new Set(snap.unlocked_zones || []);

    // 1. Lush village grass backdrop
    nctx.fillStyle = "#7bc74d";
    nctx.fillRect(0, 0, W, H);
    nctx.fillStyle = "#69b53d";
    for (let y = 0; y < H; y += 16) {
      for (let x = ((y / 16) % 2) * 16; x < W; x += 32) {
        nctx.fillRect(x, y, 16, 16);
      }
    }

    // 2. Southern road (stone if unlocked, dirt otherwise)
    nctx.fillStyle = zones.has("stone_road") ? "#b5b0a6" : "#d9b37c";
    nctx.fillRect(0, H - 24, W, 18);
    nctx.fillStyle = "#5c3b24";
    nctx.fillRect(0, H - 25, W, 1);
    nctx.fillRect(0, H - 6, W, 1);

    const drawSp = (name, x, y, w = 16, h = 16) => {
      const sp = atlas.get(name);
      if (sp) nctx.drawImage(sp, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    };

    // 3. Farmhouse top-center (Normal or Golden Roof if Startup Lv.2+)
    const roofPfx = (snap.startup_level || 0) >= 2 ? "house_gold_roof" : "house_roof";
    drawSp(`${roofPfx}_l`, 144, 12, 24, 24);
    drawSp(`${roofPfx}_m`, 168, 12, 24, 24);
    drawSp(`${roofPfx}_r`, 192, 12, 24, 24);
    drawSp("house_wall_l", 144, 36, 24, 24);
    drawSp("house_wall_door", 168, 36, 24, 24);
    drawSp("house_wall_r", 192, 36, 24, 24);

    // Host farmer chibi standing in front of farmhouse!
    const hostFarmer = atlas.getFarmerFrame(snap.gender || "male", "down", "idle", 0, false);
    if (hostFarmer) nctx.drawImage(hostFarmer, 172, 52, 16, 24);

    // 4. Greenhouse top-left (slots 36..43)
    if (zones.has("greenhouse")) {
      nctx.fillStyle = "#2b6e68";
      nctx.fillRect(14, 16, 84, 52);
      nctx.fillStyle = "rgba(150, 238, 228, 0.45)";
      nctx.fillRect(18, 20, 76, 44);
    } else {
      nctx.fillStyle = "rgba(66, 38, 20, 0.22)";
      nctx.fillRect(14, 16, 84, 48);
      drawSp("for_sale_sign", 48, 32, 16, 16);
    }

    // 5. Artisan Workshop (next to house)
    if (zones.has("workshop")) {
      drawSp("workshop_roof_l", 104, 26, 14, 14);
      drawSp("workshop_roof_m", 118, 26, 14, 14);
      drawSp("workshop_roof_r", 132, 26, 14, 14);
      drawSp("workshop_wall_l", 104, 40, 14, 14);
      drawSp("workshop_wall_door", 118, 40, 14, 14);
      drawSp("workshop_wall_r", 132, 40, 14, 14);
    }

    // 6. North Fish Pond top-right
    nctx.fillStyle = "#5c3b24";
    nctx.fillRect(246, 14, 100, 50);
    nctx.fillStyle = "#298ad4";
    nctx.fillRect(249, 17, 94, 44);
    if (zones.has("north_pond")) {
      drawSp("water_lily", 262, 22, 14, 14);
      drawSp("water_lily", 316, 42, 14, 14);
      const fc = snap.fish_counts || {};
      if (fc.perch > 0) drawSp("fish_perch_0", 268, 36, 16, 16);
      if (fc.carp > 0) drawSp("fish_carp_0", 294, 24, 16, 16);
      if (fc.koi > 0) drawSp("fish_koi_0", 312, 30, 16, 16);
    } else {
      drawSp("for_sale_sign", 288, 30, 16, 16);
    }

    // 7. West Livestock Pasture bottom-left
    nctx.fillStyle = "#62a83b";
    nctx.fillRect(14, 96, 102, 76);
    nctx.strokeStyle = "#85522d";
    nctx.lineWidth = 2;
    nctx.strokeRect(14, 96, 102, 76);
    if (zones.has("west_pasture")) {
      drawSp("barn_roof_l", 20, 74, 18, 18);
      drawSp("barn_roof_m", 38, 74, 18, 18);
      drawSp("barn_roof_r", 56, 74, 18, 18);
      drawSp("barn_wall_l", 20, 92, 18, 18);
      drawSp("barn_wall_door", 38, 92, 18, 18);
      drawSp("barn_wall_r", 56, 92, 18, 18);
      const ac = snap.animal_counts || {};
      if (ac.chicken > 0) drawSp("chicken_0", 24, 126, 18, 18);
      if (ac.sheep > 0) drawSp("sheep_0", 54, 134, 20, 20);
      if (ac.cow > 0) drawSp("cow_0", 80, 122, 22, 22);
    } else {
      drawSp("for_sale_sign", 56, 124, 16, 16);
    }

    // 8. Draw all unlocked plots (Starter 0..11, East1 12..23, East2 24..35, Greenhouse 36..43)
    const slotRect = (idx) => {
      if (idx < 12) {
        return { x: 132 + (idx % 4) * 24, y: 92 + Math.floor(idx / 4) * 24, sz: 22 };
      }
      if (idx < 24) {
        const l = idx - 12;
        return { x: 246 + (l % 4) * 24, y: 74 + Math.floor(l / 4) * 18, sz: 18 };
      }
      if (idx < 36) {
        const l = idx - 24;
        return { x: 246 + (l % 4) * 24, y: 130 + Math.floor(l / 4) * 18, sz: 18 };
      }
      const l = idx - 36;
      return { x: 22 + (l % 4) * 17, y: 24 + Math.floor(l / 4) * 18, sz: 16 };
    };

    for (const p of (snap.plots || [])) {
      const r = slotRect(p.slot_index);
      drawSp(p.is_watered ? "soil_wet" : "soil_dry", r.x, r.y, r.sz, r.sz);
      if (p.crop_type) {
        const cropSp = atlas.getCropSprite(p.crop_type, p.progress);
        if (cropSp) nctx.drawImage(cropSp, r.x, r.y - 2, r.sz, r.sz);
        if (p.has_pest) {
          drawSp("pest_0", r.x + 2, r.y + 1, r.sz - 4, r.sz - 4);
        } else if (p.ready) {
          drawSp("sparkle", r.x + r.sz - 9, r.y - 2, 10, 10);
        }
      }
    }

    // 9. Decorations & Automation Helper
    if (zones.has("decor_windmill")) drawSp("decor_windmill_base", 220, 26, 18, 26);
    if (zones.has("decor_trophy_stand")) drawSp("decor_trophy_stand", 214, 52, 16, 16);
    if (zones.has("decor_flower_arch")) {
      drawSp("decor_flower_arch", 126, 74, 16, 16);
      drawSp("decor_flower_arch", 218, 74, 16, 16);
    }
    if (snap.helper_type === "robot") drawSp("helper_robot_0", 174, 162, 18, 18);
    else if (snap.helper_type === "intern") drawSp("helper_intern_0", 174, 162, 18, 18);

    // 10. Top-left host nameplate badge
    const tag = `${snap.gender === "female" ? "👧" : "👦"} Vườn ${snap.username} • ❤️ ${snap.likes_total}`;
    nctx.font = "bold 10px Courier New, monospace";
    const tw = nctx.measureText(tag).width + 12;
    nctx.fillStyle = "rgba(42, 24, 12, 0.85)";
    nctx.fillRect(6, H - 22, tw, 15);
    nctx.fillStyle = "#ffe866";
    nctx.fillText(tag, 12, H - 11);
  }

  function renderVisitModal() {
    if (!gameState || !gameState.neighbors) return;
    const nb = gameState.neighbors;

    // Tab 1: Directory
    visitDirBanner.innerHTML = `
      <span>🏘️ Nông dân khác trong làng: <strong>${(nb.directory || []).length}</strong> • Phụ vườn hôm nay: <strong>${nb.helps_today}/${nb.help_daily_limit}</strong></span>
      <span>Thả tim hôm nay: <strong>${nb.likes_today}/${nb.like_daily_limit}</strong> • Tưới hộ +${nb.water_reward}xu • Bắt sâu +${nb.pest_reward}xu</span>
    `;

    visitDirectoryList.innerHTML = "";
    if (!nb.directory || nb.directory.length === 0) {
      visitDirectoryList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chưa có hàng xóm nào khác trên máy chủ! Hãy mời bạn bè cùng chơi hoặc tạo thêm tài khoản thử nghiệm để ghé thăm nhau nhé.</div></div>`;
    } else {
      for (const u of nb.directory) {
        const row = document.createElement("div");
        row.className = `shop-item ${u.pest_count > 0 ? "golden-item" : ""}`;
        const pestTag = u.pest_count > 0 ? `<span class="hot-tag">🐛 ${u.pest_count} sâu cần cứu!</span>` : "";
        const dryTag = u.dry_count > 0 ? ` • 💧 ${u.dry_count} ô khô` : "";
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon md" src="${getItemIconUrl(u.startup_level >= 2 ? "house_gold_roof_m" : "house_wall_door", u.startup_level >= 2)}" alt="farm" />
            <div>
              <div class="shop-item-title">${u.gender === "female" ? "👧" : "👦"} <strong>${escapeHtml(u.username)}</strong> ${pestTag}</div>
              <div class="shop-item-meta">${u.title} • 🎓 ${u.courses_cleared}/5 • ❤️ ${u.likes} tim • 🌱 ${u.planted_count} cây${dryTag}</div>
            </div>
          </div>
          <div class="shop-item-actions">
            <button class="pixel-btn primary small" data-visit-user="${escapeHtml(u.username)}">👀 Thăm Vườn</button>
            <button class="pixel-btn fair-btn small" data-gift-user="${escapeHtml(u.username)}">💌 Quà</button>
          </div>
        `;
        visitDirectoryList.appendChild(row);
      }
    }

    // Tab 2: Active Visited Neighbor Farm
    if (!currentNeighborSnap) {
      visitFarmEmpty.classList.remove("hidden");
      visitFarmContent.classList.add("hidden");
    } else {
      visitFarmEmpty.classList.add("hidden");
      visitFarmContent.classList.remove("hidden");
      const s = currentNeighborSnap;
      visitHostBanner.innerHTML = `
        <span>🏡 Vườn của <strong>${escapeHtml(s.username)}</strong> (${s.academic_title})</span>
        <span>❤️ <strong>${s.likes_total}</strong> tim • 🏆 ${s.trophies} Cúp • 🌱 ${s.planted_count}/${s.total_plots} ô</span>
      `;
      drawNeighborFarmPreview(s);

      const chips = [
        `🎓 Qua ${s.courses_cleared}/5 môn`,
        `🌱 Chín: ${s.ripe_count} • Khô: ${s.dry_count}`,
        s.pest_count > 0 ? `🐛 ${s.pest_count} sâu đang ăn cây!` : `🛡️ Sạch sâu`,
        `🐄 Thú: ${s.animal_total}`,
        `🐟 Cá: ${s.fish_total}`,
        `🐾 Thú cưng: ${(s.pets_owned || []).length}`,
        `🌸 Trang trí: ${(s.decorations_owned || []).length}/4`,
      ];
      visitHostChips.innerHTML = chips.map((c) => `<span class="buff-chip">${c}</span>`).join("");

      const helpLimitHit = nb.helps_today >= nb.help_daily_limit;
      const likeLimitHit = nb.likes_today >= nb.like_daily_limit;
      btnVisitWater.disabled = helpLimitHit;
      btnVisitWater.textContent = helpLimitHit ? "💧 Hết lượt phụ hôm nay" : `💧 Tưới Hộ Vườn (+${nb.water_reward} xu)`;
      btnVisitPest.disabled = helpLimitHit || s.pest_count <= 0;
      btnVisitPest.textContent = s.pest_count > 0
        ? `🐛 Bắt Sâu Hộ (${s.pest_count} sâu • +${nb.pest_reward} xu)`
        : `🐛 Không có sâu`;
      btnVisitLike.disabled = s.liked_today_by_me || likeLimitHit;
      btnVisitLike.textContent = s.liked_today_by_me
        ? "❤️ Đã thả tim hôm nay"
        : `❤️ Thả Tim Vườn (+${nb.like_reward} xu)`;

      visitHostGuests.innerHTML = "";
      if (!s.recent_guests || s.recent_guests.length === 0) {
        visitHostGuests.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chưa có khách nào ghé thăm vườn này. Hãy là người đầu tiên lưu bút nhé!</div></div>`;
      } else {
        for (const g of s.recent_guests) {
          const ico = g.action_type === "pest" ? "🐛" : (g.action_type === "water" ? "💧" : "❤️");
          const row = document.createElement("div");
          row.className = "shop-item";
          row.innerHTML = `
            <div class="shop-item-info">
              <div style="font-size:18px;">${ico}</div>
              <div>
                <div class="shop-item-title"><strong>${escapeHtml(g.visitor_name)}</strong> • ${g.detail}</div>
                ${g.note ? `<div class="gift-note-quote">“${escapeHtml(g.note)}”</div>` : ""}
              </div>
            </div>
            <div class="shop-item-meta">${g.time_str}</div>
          `;
          visitHostGuests.appendChild(row);
        }
      }
    }

    // Tab 3: My Guestbook
    visitMyBanner.innerHTML = `
      <span>❤️ Tổng lượt thả tim vườn của bạn: <strong>${nb.my_likes} tim</strong></span>
      <span>📖 Sổ khách ghi nhận ${nb.my_guestbook.length} lượt ghé thăm gần nhất</span>
    `;
    visitMyGuestbook.innerHTML = "";
    if (!nb.my_guestbook || nb.my_guestbook.length === 0) {
      visitMyGuestbook.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chưa có hàng xóm nào ghé thăm vườn của bạn. Hãy đi thăm &amp; phụ vườn mọi người trước nhé!</div></div>`;
    } else {
      for (const g of nb.my_guestbook) {
        const ico = g.action_type === "pest" ? "🐛" : (g.action_type === "water" ? "💧" : "❤️");
        const row = document.createElement("div");
        row.className = "shop-item";
        row.innerHTML = `
          <div class="shop-item-info">
            <div style="font-size:18px;">${ico}</div>
            <div>
              <div class="shop-item-title"><strong>${escapeHtml(g.visitor_name)}</strong> • ${g.detail}</div>
              ${g.note ? `<div class="gift-note-quote">“${escapeHtml(g.note)}”</div>` : ""}
            </div>
          </div>
          <div class="shop-item-actions">
            <span class="shop-item-meta">${g.time_str}</span>
            <button class="pixel-btn primary small" data-visit-user="${escapeHtml(g.visitor_name)}">👀 Thăm lại</button>
          </div>
        `;
        visitMyGuestbook.appendChild(row);
      }
    }
  }

  document.querySelectorAll("[data-visit-tab]").forEach((btn) => {
    btn.addEventListener("click", () => { sfx.playClick(); setVisitTab(btn.dataset.visitTab); });
  });

  visitDirectoryList.addEventListener("click", (e) => {
    const vBtn = e.target.closest("button[data-visit-user]");
    if (vBtn) { visitNeighborFarm(vBtn.dataset.visitUser); return; }
    const gBtn = e.target.closest("button[data-gift-user]");
    if (gBtn) {
      sfx.playClick();
      visitModal.classList.add("hidden");
    hireModal.classList.add("hidden");
    hiredWorkerSprites.clear();
      hireModal.classList.add("hidden");
      backupModal.classList.add("hidden");
      giftTargetUser.value = gBtn.dataset.giftUser;
      openFairModal("gifts");
    }
  });

  visitMyGuestbook.addEventListener("click", (e) => {
    const vBtn = e.target.closest("button[data-visit-user]");
    if (vBtn) visitNeighborFarm(vBtn.dataset.visitUser);
  });

  async function doVisitHelp(action) {
    if (!currentNeighborSnap) return;
    try {
      const note = visitNoteInput.value.trim();
      const res = await api("/api/visit_help", "POST", {
        target_username: currentNeighborSnap.username,
        action,
        note,
      });
      currentNeighborSnap = res.neighbor;
      visitNoteInput.value = "";
      if (action === "pest") sfx.playPestSquish();
      else sfx.playWater();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "water");
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  }
  btnVisitWater.addEventListener("click", () => doVisitHelp("water"));
  btnVisitPest.addEventListener("click", () => doVisitHelp("pest"));

  btnVisitLike.addEventListener("click", async () => {
    if (!currentNeighborSnap) return;
    try {
      const note = visitNoteInput.value.trim();
      const res = await api("/api/visit_like", "POST", {
        target_username: currentNeighborSnap.username,
        note,
      });
      currentNeighborSnap = res.neighbor;
      visitNoteInput.value = "";
      sfx.playFestivalWin();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  });

  btnVisitGiftJump.addEventListener("click", () => {
    if (!currentNeighborSnap) return;
    sfx.playClick();
    visitModal.classList.add("hidden");
    giftTargetUser.value = currentNeighborSnap.username;
    openFairModal("gifts");
  });

  btnVisitRefresh.addEventListener("click", () => {
    if (currentNeighborSnap) visitNeighborFarm(currentNeighborSnap.username);
  });

  // =========================================================================
  // HIRED FARMERS & PART-TIME STUDENT WORKERS MODAL (Key H) — V23
  // =========================================================================
  function setHireTab(tab) {
    activeHireTab = tab;
    document.querySelectorAll("[data-hire-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.hireTab === tab);
    });
    document.getElementById("hire-panel-npc").classList.toggle("hidden", tab !== "npc");
    document.getElementById("hire-panel-player").classList.toggle("hidden", tab !== "player");
    document.getElementById("hire-panel-active").classList.toggle("hidden", tab !== "active");
    renderHireModal();
  }

  function openHireModal(tab = null) {
    if (tab) activeHireTab = tab;
    else if (gameState && gameState.hired_workers && gameState.hired_workers.unclaimed_wages > 0) {
      activeHireTab = "active";
    }
    setHireTab(activeHireTab);
    hireModal.classList.remove("hidden");
  }

  function toggleHireModal() {
    if (!gameState) return;
    sfx.playClick();
    if (hireModal.classList.contains("hidden")) openHireModal();
    else hireModal.classList.add("hidden");
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.ceil(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${r < 10 ? "0" : ""}${r}`;
  }

  function updateHireActiveTimers() {
    if (!gameState || !gameState.hired_workers) return;
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);
    for (const w of (gameState.hired_workers.active || [])) {
      const el = document.getElementById(`hire-rem-${w.id}`);
      if (el) el.textContent = formatMMSS(Math.max(0, w.remaining_sec - elapsed));
    }
  }

  function renderHireModal() {
    if (!gameState || !gameState.hired_workers) return;
    const hw = gameState.hired_workers;
    const activeList = hw.active || [];
    const activeRefs = new Set(activeList.map((w) => String(w.worker_ref || "").toLowerCase()));
    const slotsFull = activeList.length >= hw.max_workers;
    const elapsed = Math.max(0, (performance.now() - lastSyncLocalMs) / 1000);

    hireTopBanner.innerHTML = `
      <span>👷 Đang thuê: <strong>${activeList.length} / ${hw.max_workers}</strong> nhân công • Hộp lương làm thêm: <strong>+${hw.unclaimed_wages || 0} xu</strong></span>
      <span>Nhân công tự làm việc mỗi 10s &amp; chạy trực tiếp trên bản đồ vườn!</span>
    `;

    // Tab 1: NPC KTX Students
    hireNpcList.innerHTML = "";
    const roleIcons = { water: "icon_water", harvest: "icon_harvest", plant: "crop_sprout", livestock: "icon_feed" };
    for (const w of (hw.npc_catalog || [])) {
      const isHired = activeRefs.has(w.key.toLowerCase());
      const canShort = !isHired && !slotsFull && gameState.coins >= w.short_price;
      const canLong = !isHired && !slotsFull && gameState.coins >= w.long_price;
      const row = document.createElement("div");
      row.className = `shop-item ${isHired ? "golden-item" : ""}`;
      row.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(roleIcons[w.role] || "helper_intern_0", false)}" alt="${w.name}" />
          <div>
            <div class="shop-item-title">${w.name} ${isHired ? '<span class="gold-tag">✓ Đang làm</span>' : ""}</div>
            <div class="shop-item-meta">${w.desc}</div>
          </div>
        </div>
        <div class="shop-item-actions" style="flex-wrap:wrap; justify-content:flex-end;">
          ${
            isHired
              ? `<span class="owned-tag">Đang chạy ca</span>`
              : `<button class="pixel-btn primary small" data-hire-npc="${w.key}" data-dur="short" ${!canShort ? "disabled" : ""}>5p (${w.short_price}xu)</button>
                 <button class="pixel-btn accent small" data-hire-npc="${w.key}" data-dur="long" ${!canLong ? "disabled" : ""}>15p (${w.long_price}xu)</button>`
          }
        </div>
      `;
      hireNpcList.appendChild(row);
    }

    // Tab 2: Other Real Student Players
    hirePlayerList.innerHTML = "";
    const pShort = (hw.player_prices && hw.player_prices.short) || 90;
    const pLong = (hw.player_prices && hw.player_prices.long) || 220;
    const wShortShare = Math.round(pShort * ((hw.wage_share_pct || 60) / 100));
    const wLongShare = Math.round(pLong * ((hw.wage_share_pct || 60) / 100));
    const cands = hw.candidates || [];
    if (cands.length === 0) {
      hirePlayerList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chưa có sinh viên khác nào đăng ký trên máy chủ! Bạn vẫn có thể thuê <strong>🧑‍🌾 Đội Sinh Viên KTX</strong> ở Tab 1 hoặc mời bạn bè tạo tài khoản để thuê nhau kiếm lương làm thêm 60%!</div></div>`;
    } else {
      for (const u of cands) {
        const isHired = activeRefs.has(u.username.toLowerCase());
        const canShort = !isHired && !slotsFull && gameState.coins >= pShort;
        const canLong = !isHired && !slotsFull && gameState.coins >= pLong;
        const row = document.createElement("div");
        row.className = `shop-item ${isHired ? "golden-item" : ""}`;
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon md" src="${getItemIconUrl("helper_intern_0", isHired)}" alt="${escapeHtml(u.username)}" />
            <div>
              <div class="shop-item-title">${u.gender === "female" ? "👧" : "👦"} <strong>${escapeHtml(u.username)}</strong> ${isHired ? '<span class="gold-tag">✓ Đang làm</span>' : ""}</div>
              <div class="shop-item-meta">${u.title} • 🎓 ${u.courses_cleared}/5 • 🥕 Thu ${u.crops_harvested} cây • Bạn ấy nhận +${wShortShare}xu / +${wLongShare}xu!</div>
            </div>
          </div>
          <div class="shop-item-actions" style="flex-wrap:wrap; justify-content:flex-end;">
            ${
              isHired
                ? `<span class="owned-tag">Đang trong vườn</span>`
                : `<button class="pixel-btn primary small" data-hire-player="${escapeHtml(u.username)}" data-dur="short" ${!canShort ? "disabled" : ""}>5p (${pShort}xu)</button>
                   <button class="pixel-btn accent small" data-hire-player="${escapeHtml(u.username)}" data-dur="long" ${!canLong ? "disabled" : ""}>15p (${pLong}xu)</button>`
            }
          </div>
        `;
        hirePlayerList.appendChild(row);
      }
    }

    // Tab 3: Active Contracts & My Part-time Wages
    hireActiveList.innerHTML = "";
    if (activeList.length === 0) {
      hireActiveList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Hiện chưa thuê nông dân / sinh viên nào. Chọn gói ở Tab 1 hoặc Tab 2 để thuê người phụ vườn ngay!</div></div>`;
    } else {
      for (const w of activeList) {
        const rem = Math.max(0, w.remaining_sec - elapsed);
        const row = document.createElement("div");
        row.className = "shop-item golden-item";
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon md" src="${getItemIconUrl("helper_intern_0", w.worker_type === "player")}" alt="${escapeHtml(w.display_name)}" />
            <div>
              <div class="shop-item-title">${escapeHtml(w.display_name)} • <span class="course-tc">${w.role_label}</span></div>
              <div class="shop-item-meta">⏱️ Còn lại: <strong id="hire-rem-${w.id}">${formatMMSS(rem)}</strong> • Đã làm: <strong>${w.tasks_done}</strong> lượt việc</div>
            </div>
          </div>
          <div class="shop-item-actions">
            <button class="pixel-btn small" data-fire-worker="${w.id}">👋 Dừng ca</button>
          </div>
        `;
        hireActiveList.appendChild(row);
      }
    }

    btnClaimWages.classList.toggle("hidden", (hw.unclaimed_wages || 0) <= 0);
    if ((hw.unclaimed_wages || 0) > 0) {
      btnClaimWages.textContent = `💰 Nhận +${hw.unclaimed_wages} xu lương (${hw.unclaimed_count} ca)!`;
    }

    hireWageList.innerHTML = "";
    const wHist = hw.wage_history || [];
    if (wHist.length === 0) {
      hireWageList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Khi có bạn bè khác trên máy chủ thuê tài khoản của bạn làm thêm, 60% tiền công sẽ tự động gửi vào đây!</div></div>`;
    } else {
      for (const wh of wHist) {
        const row = document.createElement("div");
        row.className = `shop-item ${!wh.claimed ? "golden-item" : ""}`;
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon sm" src="${getItemIconUrl("icon_coin", !wh.claimed)}" alt="wage" />
            <div>
              <div class="shop-item-title">Chủ vườn <strong>${escapeHtml(wh.employer_name)}</strong> thuê bạn (${wh.duration_min}p)</div>
              <div class="shop-item-meta">${wh.role_label} • <strong>+${wh.earned_coins} xu</strong> • ${wh.time_str}</div>
            </div>
          </div>
          <div>${wh.claimed ? '<span class="owned-tag">✓ Đã nhận</span>' : '<span class="gold-tag">Chờ nhận!</span>'}</div>
        `;
        hireWageList.appendChild(row);
      }
    }
  }

  document.querySelectorAll("[data-hire-tab]").forEach((btn) => {
    btn.addEventListener("click", () => { sfx.playClick(); setHireTab(btn.dataset.hireTab); });
  });

  hireNpcList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-hire-npc]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/hire_worker", "POST", {
        worker_type: "npc",
        worker_ref: btn.dataset.hireNpc,
        duration_key: btn.dataset.dur,
        seed_crop: hireNpcSeed.value || "",
      });
      sfx.playUnlock();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  hirePlayerList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-hire-player]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/hire_worker", "POST", {
        worker_type: "player",
        worker_ref: btn.dataset.hirePlayer,
        duration_key: btn.dataset.dur,
        role: hirePlayerRole.value || "allround",
        seed_crop: hirePlayerSeed.value || "",
      });
      sfx.playFestivalWin();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  hireActiveList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-fire-worker]");
    if (!btn) return;
    try {
      const res = await api("/api/fire_worker", "POST", { worker_id: parseInt(btn.dataset.fireWorker, 10) });
      sfx.playClick();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  btnClaimWages.addEventListener("click", async () => {
    try {
      const res = await api("/api/claim_wages", "POST", {});
      sfx.playCoin();
      sfx.playGolden();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });


  // =========================================================================
  // COMPANION PET HOUSE MODAL (Key P) — V12
  // =========================================================================
  function openPetsModal() {
    renderPetsModal();
    petsModal.classList.remove("hidden");
  }

  function togglePetsModal() {
    if (!gameState) return;
    sfx.playClick();
    if (petsModal.classList.contains("hidden")) openPetsModal();
    else petsModal.classList.add("hidden");
  }

  function renderPetsModal() {
    if (!gameState) return;
    const livePets = getLivePets();
    const ownedMap = new Map(livePets.map((p) => [p.pet_type, p]));
    const activeCount = livePets.filter((p) => p.active).length;

    petsStatusBanner.innerHTML = `
      <span>🐾 Thú cưng đã nhận nuôi: <strong>${livePets.length} / 2</strong> (Đang đồng hành: <strong>${activeCount}</strong>)</span>
      <span>Mẹo: Vuốt ve để tăng tới 5 ❤️ (+15% xu quà mỗi tim)!</span>
    `;

    petsList.innerHTML = "";
    for (const pt of (gameState.pet_order || ["dog", "cat"])) {
      const cfg = gameState.pet_types[pt];
      const owned = ownedMap.get(pt);
      const card = document.createElement("div");
      card.className = `pet-card ${owned ? (owned.gift_ready ? "gift-ready" : "owned") : ""}`;

      let statusHtml = "";
      let actionHtml = "";
      if (!owned) {
        statusHtml = `<div class="shop-item-meta">${cfg.desc}</div><div class="course-buff-line" style="margin-top:4px;">🎁 ${cfg.perk_label}</div>`;
        actionHtml = `
          <button class="pixel-btn accent small" data-adopt-pet="${pt}" ${gameState.coins < cfg.buy_price ? "disabled" : ""}>
            🐾 Nhận nuôi (${cfg.buy_price} xu)
          </button>
        `;
      } else {
        const heartsStr = "❤️".repeat(owned.hearts) + "🤍".repeat(Math.max(0, 5 - owned.hearts));
        const giftText = owned.gift_ready
          ? "✨ Đang giữ quà kho báu! Bấm Nhận Quà ngay!"
          : `Nhặt quà mới sau ~${Math.max(1, Math.ceil(owned.gift_remaining))}s`;
        statusHtml = `
          <div class="pet-hearts">${heartsStr} (Cấp ${owned.hearts}/5 • +${(owned.hearts - 1) * 15}% xu quà)</div>
          <div class="shop-item-meta" style="margin-top:3px;">${owned.active ? "🏃 Đang chạy theo bạn" : "🏠 Đang ngủ trong ổ"} • ${giftText}</div>
          <div class="course-buff-line" style="margin-top:3px;">🎁 ${cfg.perk_label}</div>
        `;
        actionHtml = `
          <button class="pixel-btn ${owned.gift_ready ? "accent" : "primary"} small" data-pet-interact="${pt}">
            ${owned.gift_ready ? "🎁 Nhận Quà!" : "❤️ Vuốt ve"}
          </button>
          <button class="pixel-btn small" data-toggle-pet="${pt}">
            ${owned.active ? "🏠 Cho về ổ" : "🏃 Gọi đi cùng"}
          </button>
        `;
      }

      card.innerHTML = `
        <div class="shop-item-info recipe-main">
          <img class="pixel-icon md" src="${getItemIconUrl(`${pt}_0`, false)}" alt="${cfg.name}" />
          <div>
            <div class="shop-item-title">${cfg.name}</div>
            ${statusHtml}
          </div>
        </div>
        <div class="recipe-actions">
          ${actionHtml}
        </div>
      `;
      petsList.appendChild(card);
    }
  }

  petsList.addEventListener("click", async (e) => {
    const adoptBtn = e.target.closest("button[data-adopt-pet]");
    if (adoptBtn && !adoptBtn.disabled) {
      const pt = adoptBtn.dataset.adoptPet;
      try {
        const res = await api("/api/adopt_pet", "POST", { pet_type: pt });
        sfx.playUnlock();
        if (pt === "dog") sfx.playBark();
        else sfx.playMeow();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }

    const interactBtn = e.target.closest("button[data-pet-interact]");
    if (interactBtn) {
      await interactWithPet(interactBtn.dataset.petInteract);
      return;
    }

    const toggleBtn = e.target.closest("button[data-toggle-pet]");
    if (toggleBtn) {
      try {
        const res = await api("/api/toggle_pet", "POST", { pet_type: toggleBtn.dataset.togglePet });
        sfx.playClick();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
    }
  });

  // =========================================================================
  // ARTISAN WORKSHOP & COUNTRY KITCHEN MODAL (V11)
  // =========================================================================
  function setWorkshopTab(tab) {
    activeWorkshopTab = tab;
    document.querySelectorAll("[data-workshop-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.workshopTab === tab);
    });
    document.getElementById("workshop-panel-artisan").classList.toggle("hidden", tab !== "artisan");
    document.getElementById("workshop-panel-dish").classList.toggle("hidden", tab !== "dish");
    renderWorkshopModal();
  }

  function openWorkshopModal() {
    if (!gameState) return;
    if (!farmMap.hasZone("workshop")) {
      sfx.playError();
      setStatus("Bạn cần xây Xưởng Chế Biến & Bếp Quê (260 xu) tại Sạp Mở Rộng trước!");
      openShopModal("expand");
      return;
    }
    renderWorkshopModal();
    workshopModal.classList.remove("hidden");
  }

  function toggleWorkshopModal() {
    if (!gameState) return;
    sfx.playClick();
    if (workshopModal.classList.contains("hidden")) openWorkshopModal();
    else workshopModal.classList.add("hidden");
  }

  function updateWorkshopLiveBars(liveJobs, liveFoodBuff) {
    if (liveFoodBuff) {
      const rem = Math.max(1, Math.ceil(liveFoodBuff.remaining_sec));
      workshopDishBuffInfo.innerHTML = `<span>🍲 Đang hưởng Buff: <strong>${liveFoodBuff.name}</strong></span><span>Còn <strong>${rem}s</strong> • ${liveFoodBuff.label}</span>`;
    } else {
      workshopDishBuffInfo.innerHTML = `<span>🍲 Chưa ăn món Buff nào</span><span>Nấu Canh Rau, Lẩu Cá hoặc Mâm Cỗ rồi bấm <strong>🍽️ Ăn ngay</strong>!</span>`;
    }
    for (const j of liveJobs) {
      const fillEl = document.getElementById(`craft-bar-${j.id}`);
      const metaEl = document.getElementById(`craft-meta-${j.id}`);
      if (fillEl) fillEl.style.width = `${Math.round(j.progress * 100)}%`;
      if (metaEl) {
        if (j.ready) metaEl.textContent = "✨ Đã hoàn thành! Bấm Nhận ngay.";
        else metaEl.textContent = `Đang chế biến... còn ${Math.max(1, Math.ceil(j.remaining_sec))}s (${Math.round(j.progress * 100)}%)`;
      }
    }
  }

  function renderRecipeCard(rKey, cap, curJobCount) {
    const cfg = gameState.recipes[rKey];
    const isArtisan = cfg.category === "artisan";
    const haveNormal = gameState.inventory[cfg.output_key] || 0;
    const haveGold = isArtisan ? (gameState.inventory[cfg.gold_output_key] || 0) : 0;

    let canCraft = curJobCount < cap;
    const ingPills = [];
    for (const [itemK, need] of Object.entries(cfg.ingredients || {})) {
      const meta = getReqItemMeta(itemK);
      const have = gameState.inventory[itemK] || 0;
      const met = have >= need;
      if (!met) canCraft = false;
      ingPills.push(`
        <span class="req-pill ${met ? "met" : ""}">
          <img src="${getItemIconUrl(meta.icon, false)}" alt="${meta.name}" />
          ${meta.name}: ${Math.min(have, need)}/${need}
        </span>
      `);
    }

    let extraMeta = "";
    if (isArtisan) {
      const unitP = (gameState.market && gameState.market.artisan_prices && gameState.market.artisan_prices[rKey]) || cfg.sell_price;
      const isHot = gameState.market && gameState.market.hot_artisan === rKey;
      extraMeta = `Giá bán: <strong>${unitP} xu</strong>${isHot ? ' <span class="hot-tag">🔥 +25%</span>' : ""} • Thời gian: ${cfg.effective_craft_time}s • Kho: <strong>${haveNormal}</strong>${haveGold > 0 ? ` (+✨${haveGold} Vàng)` : ""}`;
    } else {
      extraMeta = `${cfg.buff_label} • Nấu: ${cfg.effective_craft_time}s • Có sẵn: <strong>${haveNormal}</strong>`;
    }

    const card = document.createElement("div");
    card.className = "recipe-card";
    card.innerHTML = `
      <div class="shop-item-info recipe-main">
        <img class="pixel-icon md" src="${getItemIconUrl(cfg.output_key, false)}" alt="${cfg.name}" />
        <div>
          <div class="shop-item-title">${cfg.name}</div>
          <div class="shop-item-meta">${extraMeta}</div>
          <div class="course-reqs" style="margin-top:5px; margin-bottom:0;">${ingPills.join("")}</div>
        </div>
      </div>
      <div class="recipe-actions">
        <button class="pixel-btn primary small" data-craft="${rKey}" ${!canCraft ? "disabled" : ""}>
          ${curJobCount >= cap ? "Lò đầy" : (isArtisan ? "🔥 Chế biến" : "🍲 Nấu ngay")}
        </button>
        ${
          !isArtisan
            ? `<button class="pixel-btn accent small" data-eat-dish="${rKey}" ${haveNormal < 1 ? "disabled" : ""}>🍽️ Ăn ngay (${haveNormal})</button>`
            : ""
        }
      </div>
    `;
    return card;
  }

  function renderWorkshopModal() {
    if (!gameState) return;
    const cap = gameState.workshop_capacity || 0;
    const liveJobs = getLiveCraftingJobs();
    const liveFoodBuff = getLiveFoodBuff();
    const readyCount = liveJobs.filter((j) => j.ready).length;
    const hasFast = farmMap.hasZone("workshop_2");

    workshopStatusBanner.innerHTML = `
      <span>🔥 Lò đang dùng: <strong>${liveJobs.length} / ${cap}</strong>${hasFast ? " (Bếp Nâng Cấp ⚡ nhanh +25%)" : ""}</span>
      <span>${hasFast ? "✓ Đã tối đa 4 lò" : "Mẹo: Nâng cấp Bếp Quê ở Chợ Làng lên 4 lò & nhanh +25%!"}</span>
    `;

    btnCollectAllCrafts.classList.toggle("hidden", readyCount <= 0);
    if (readyCount > 0) btnCollectAllCrafts.textContent = `🧺 Lấy hết ${readyCount} món xong!`;

    workshopQueueList.innerHTML = "";
    if (liveJobs.length === 0) {
      workshopQueueList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Các lò đang rảnh! Hãy chọn một Đặc Sản hoặc Món Quê bên dưới để bắt đầu chế biến.</div></div>`;
    } else {
      for (const j of liveJobs) {
        const cfg = gameState.recipes[j.recipe_key];
        const row = document.createElement("div");
        row.className = `craft-job-row ${j.ready ? "ready" : ""}`;
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon md" src="${getItemIconUrl(cfg.output_key, false)}" alt="${cfg.name}" />
            <div>
              <div class="shop-item-title">${cfg.name}</div>
              <div class="shop-item-meta" id="craft-meta-${j.id}">
                ${j.ready ? "✨ Đã hoàn thành! Bấm Nhận ngay." : `Đang chế biến... còn ${Math.max(1, Math.ceil(j.remaining_sec))}s (${Math.round(j.progress * 100)}%)`}
              </div>
              <div class="craft-job-bar-wrap">
                <div class="craft-job-bar-fill" id="craft-bar-${j.id}" style="width:${Math.round(j.progress * 100)}%;"></div>
              </div>
            </div>
          </div>
          <div>
            ${
              j.ready
                ? `<button class="pixel-btn accent small" data-collect-craft="${j.id}">🧺 Nhận ngay</button>`
                : `<span class="shop-item-meta">🔥 Đang đun...</span>`
            }
          </div>
        `;
        workshopQueueList.appendChild(row);
      }
    }

    updateWorkshopLiveBars(liveJobs, liveFoodBuff);

    workshopArtisanList.innerHTML = "";
    for (const rKey of (gameState.artisan_order || [])) {
      workshopArtisanList.appendChild(renderRecipeCard(rKey, cap, liveJobs.length));
    }

    workshopDishList.innerHTML = "";
    for (const dKey of (gameState.dish_order || [])) {
      workshopDishList.appendChild(renderRecipeCard(dKey, cap, liveJobs.length));
    }
  }

  document.querySelectorAll("[data-workshop-tab]").forEach((btn) => {
    btn.addEventListener("click", () => { sfx.playClick(); setWorkshopTab(btn.dataset.workshopTab); });
  });

  async function handleCraftClick(e) {
    const craftBtn = e.target.closest("button[data-craft]");
    if (craftBtn && !craftBtn.disabled) {
      try {
        const res = await api("/api/craft", "POST", { recipe_key: craftBtn.dataset.craft });
        sfx.playCraftStart();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }
    const eatBtn = e.target.closest("button[data-eat-dish]");
    if (eatBtn && !eatBtn.disabled) {
      try {
        const res = await api("/api/eat_dish", "POST", { dish_key: eatBtn.dataset.eatDish });
        sfx.playEat();
        spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
        spawnFloatingTextWorld(player.x * TILE_PX, player.y * TILE_PX - 22, "🍲 BUFF ĐÃ BẬT!", "#ffe866");
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
    }
  }
  workshopArtisanList.addEventListener("click", handleCraftClick);
  workshopDishList.addEventListener("click", handleCraftClick);

  workshopQueueList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-collect-craft]");
    if (!btn) return;
    try {
      const res = await api("/api/collect_craft", "POST", { job_id: parseInt(btn.dataset.collectCraft, 10) });
      if (res.is_golden) sfx.playGolden();
      else sfx.playHarvest();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  btnCollectAllCrafts.addEventListener("click", async () => {
    try {
      const res = await api("/api/collect_all_crafts", "POST", {});
      if (res.golden_count > 0) sfx.playGolden();
      else sfx.playHarvest();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  // =========================================================================
  // UNIVERSITY COURSE DEBTS & GRADUATION NOTEBOOK MODAL (V10)
  // =========================================================================
  function getReqItemMeta(itemKey) {
    if (!gameState) return { name: itemKey, icon: "icon_coin" };
    if (itemKey.startsWith("crop_")) {
      const k = itemKey.slice(5);
      const cfg = gameState.crops[k];
      return { name: cfg ? cfg.name : k, icon: `${k}_3` };
    }
    if (itemKey.startsWith("prod_")) {
      const pKey = itemKey.slice(5);
      for (const cfg of Object.values(gameState.animal_types || {})) {
        if (cfg.product_key === pKey) return { name: cfg.product_name, icon: `prod_${pKey}` };
      }
      return { name: pKey, icon: `prod_${pKey}` };
    }
    if (itemKey.startsWith("fish_")) {
      const k = itemKey.slice(5);
      const cfg = (gameState.fish_types || {})[k];
      return { name: cfg ? cfg.name : k, icon: `fish_${k}_0` };
    }
    if (itemKey.startsWith("art_")) {
      const k = itemKey.slice(4);
      const cfg = (gameState.recipes || {})[k];
      return { name: cfg ? cfg.name : k, icon: itemKey };
    }
    if (itemKey.startsWith("dish_")) {
      const k = itemKey.slice(5);
      const cfg = (gameState.recipes || {})[k];
      return { name: cfg ? cfg.name : k, icon: itemKey };
    }
    if (itemKey.startsWith("seed_")) {
      const k = itemKey.slice(5);
      const cfg = (gameState.crops || {})[k];
      return { name: cfg ? `Hạt ${cfg.name}` : k, icon: `${k}_3` };
    }
    if (itemKey === "item_fertilizer") return { name: "Phân Bón", icon: "icon_fertilizer" };
    if (itemKey === "item_pesticide") return { name: "Thuốc Trừ Sâu", icon: "icon_pesticide" };
    if (itemKey === "item_feed") return { name: "Cám Chăn Nuôi", icon: "icon_feed" };
    if (itemKey === "item_fish_feed") return { name: "Cám Cá Viên", icon: "icon_fish_feed" };
    return { name: itemKey, icon: "icon_coin" };
  }

  function openDebtModal() {
    lastStampedCourse = null;
    renderDebtModal();
    debtModal.classList.remove("hidden");
  }

  function toggleDebtModal() {
    if (!gameState) return;
    sfx.playClick();
    if (debtModal.classList.contains("hidden")) openDebtModal();
    else debtModal.classList.add("hidden");
  }

  function renderDebtModal() {
    if (!gameState || !gameState.debts) return;
    const d = gameState.debts;
    const pct = Math.round((d.cleared_count / Math.max(1, d.total_count)) * 100);

    const activeBuffs = [];
    if (d.buffs.shop_discount > 0) activeBuffs.push("🌱 -15% giá mua Chợ");
    if (d.buffs.speed_mult > 1) activeBuffs.push("⚡ +15% tốc độ chạy");
    if (d.buffs.grow_mult > 1) activeBuffs.push("🚀 +20% tốc độ lớn");
    if (d.buffs.golden_bonus > 0) activeBuffs.push("✨ +8% Nông sản Vàng");
    if (d.buffs.sell_mult > 1) activeBuffs.push("💰 +15% giá bán toàn bộ");
    if (d.tuition_discount > 0) activeBuffs.push(`👨‍🏫 Giảm -${Math.round(d.tuition_discount * 100)}% học phí môn tới!`);

    debtProgressBox.innerHTML = `
      <div class="debt-title-row">
        <span class="debt-academic-title">${d.academic_title}</span>
        <span><strong>${d.cleared_count} / ${d.total_count}</strong> môn đã qua (${pct}%)</span>
      </div>
      <div class="transit-bar-wrap" style="margin: 4px 0 8px;">
        <div class="transit-bar-fill" style="width:${pct}%;"></div>
      </div>
      <div class="debt-buff-chips">
        ${
          activeBuffs.length > 0
            ? activeBuffs.map((b) => `<span class="buff-chip">✓ ${b}</span>`).join("")
            : `<span class="buff-chip empty">Chưa kích hoạt Buff học phần nào — Đóng học phí từng môn để nhận thưởng vĩnh viễn!</span>`
        }
      </div>
    `;

    if (d.graduated) {
      debtDiplomaBox.innerHTML = `
        <div style="display:flex; align-items:center; justify-content:center; gap:10px; margin-bottom:6px;">
          <img class="pixel-icon md" src="${getItemIconUrl("icon_grad_cap", true)}" alt="cap" />
          <span class="diploma-heading">BẰNG TỐT NGHIỆP ĐẠI HỌC</span>
          <img class="pixel-icon md" src="${getItemIconUrl("icon_diploma", true)}" alt="diploma" />
        </div>
        <div class="diploma-sub">Chứng nhận sinh viên</div>
        <div class="diploma-name">${escapeHtml(gameState.username)}</div>
        <div class="diploma-sub">
          Đã xuất sắc trồng rau nuôi cá trả sạch <strong>5/5 môn nợ đại học</strong>!<br/>
          Danh hiệu vĩnh viễn: <strong>🎓 TÂN KỸ SƯ TRỒNG RAU NUÔI CÁ</strong> (+15% giá bán toàn nông trại)
        </div>
      `;
      debtDiplomaBox.classList.remove("hidden");
      const stLvl = d.startup_level || 0;
      const tiers = d.startup_tiers || {};
      const curTier = tiers[String(stLvl)] || { name: "Chưa khởi nghiệp", sell_bonus: 0, gold_bonus: 0, next_price: 1200 };
      const nextTier = stLvl < 3 ? tiers[String(stLvl + 1)] : null;
      const nextPrice = curTier.next_price;
      debtStartupBox.innerHTML = `
        <div>
          <div class="shop-item-title">🌿 ENDGAME: KHỞI NGHIỆP NÔNG TRẠI XANH (Cấp ${stLvl}/3)</div>
          <div class="shop-item-meta">
            Danh hiệu: <strong>${curTier.name}</strong> • Buff: <strong>+${Math.round((curTier.sell_bonus || 0) * 100)}% giá bán</strong>${curTier.gold_bonus > 0 ? ` • <strong>+${Math.round(curTier.gold_bonus * 100)}% Vàng</strong>` : ""}
            ${nextTier ? `<br/>Cấp tiếp theo: <strong>${nextTier.name}</strong> (+${Math.round(nextTier.sell_bonus * 100)}% giá bán${stLvl === 1 ? " + Mái Nhà Vàng Hoàng Gia!" : ""})` : "<br/>👑 Đã đạt đỉnh cao Khởi Nghiệp Nông Trại Xanh!"}
          </div>
        </div>
        <div>
          ${nextTier ? `<button class="pixel-btn accent small" id="btn-upgrade-startup" ${gameState.coins < nextPrice ? "disabled" : ""}>🚀 Nâng Cấp (${nextPrice} xu)</button>` : `<span class="owned-tag">👑 Tối Đa</span>`}
        </div>
      `;
      debtStartupBox.classList.remove("hidden");
    } else {
      debtDiplomaBox.classList.add("hidden");
      debtStartupBox.classList.add("hidden");
    }

    debtCourseList.innerHTML = "";
    for (const c of d.courses) {
      const isLocked = !c.paid && c.req_missing && c.req_missing.length > 0;
      const card = document.createElement("div");
      card.className = `course-card ${c.paid ? "paid" : (isLocked ? "locked" : "")}`;

      const coinMet = gameState.coins >= c.coins;
      const reqPills = [
        `<span class="req-pill ${coinMet || c.paid ? "met" : ""}">
          <img src="${getItemIconUrl("icon_coin", false)}" alt="xu" />
          ${c.paid ? `${c.coins} xu` : `${Math.min(gameState.coins, c.coins)}/${c.coins} xu`}
        </span>`,
      ];
      for (const [itemK, need] of Object.entries(c.items || {})) {
        const meta = getReqItemMeta(itemK);
        const have = gameState.inventory[itemK] || 0;
        const met = have >= need || c.paid;
        reqPills.push(`
          <span class="req-pill ${met ? "met" : ""}">
            <img src="${getItemIconUrl(meta.icon, false)}" alt="${meta.name}" />
            ${meta.name}: ${c.paid ? `${need}` : `${Math.min(have, need)}/${need}`}
          </span>
        `);
      }

      let actionHtml = "";
      if (c.paid) {
        const freshCls = lastStampedCourse === c.key ? "fresh" : "";
        actionHtml = `<span class="stamp-passed ${freshCls}">✓ ĐÃ QUA MÔN</span>`;
      } else if (isLocked) {
        actionHtml = `<button class="pixel-btn small" type="button" disabled>🔒 Qua 4 môn trước</button>`;
      } else {
        actionHtml = `
          <button class="pixel-btn ${c.can_pay ? "accent" : "primary"} small" data-pay-debt="${c.key}" ${!c.can_pay ? "disabled" : ""}>
            ${c.can_pay ? "🎓 Đóng Học Phí!" : "Chưa đủ yêu cầu"}
          </button>
        `;
      }

      card.innerHTML = `
        <div class="course-main">
          <div class="course-header-line">
            <span class="course-code">${c.code}</span>
            <span class="course-name">${c.name}</span>
            <span class="course-tc">${c.credits} TC</span>
          </div>
          <div class="course-quote">“${c.quote}”</div>
          <div class="course-reqs">${reqPills.join("")}</div>
          <div class="course-buff-line">🎁 Buff vĩnh viễn: ${c.buff_label}</div>
        </div>
        <div class="course-action-col">
          ${actionHtml}
        </div>
      `;
      debtCourseList.appendChild(card);
    }
  }

  debtCourseList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-pay-debt]");
    if (!btn || btn.disabled) return;
    const courseKey = btn.dataset.payDebt;
    try {
      const res = await api("/api/pay_debt", "POST", { course_key: courseKey });
      lastStampedCourse = courseKey;
      const wx = 16.5 * TILE_PX;
      const wy = 8.2 * TILE_PX;
      if (res.graduated_now) {
        sfx.playGraduation();
        spawnParticlesAt(wx, wy, "golden");
        spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
        spawnFloatingTextWorld(player.x * TILE_PX, player.y * TILE_PX - 20, "🎓 TỐT NGHIỆP RỒI!", "#ffe866");
      } else {
        sfx.playStamp();
        spawnParticlesAt(wx, wy, "golden");
        spawnFloatingTextWorld(player.x * TILE_PX, player.y * TILE_PX - 18, "✅ ĐÃ QUA MÔN!", "#82db4b");
      }
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  });

  // =========================================================================
  // V17 COLLECTION COMPENDIUM, ACHIEVEMENTS & FARM DECORATIONS MODAL (Key B)
  // =========================================================================
  function setCompTab(tab) {
    activeCompTab = tab;
    document.querySelectorAll("[data-comp-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.compTab === tab);
    });
    document.getElementById("comp-panel-daily").classList.toggle("hidden", tab !== "daily");
    document.getElementById("comp-panel-collection").classList.toggle("hidden", tab !== "collection");
    document.getElementById("comp-panel-achievements").classList.toggle("hidden", tab !== "achievements");
    document.getElementById("comp-panel-decorations").classList.toggle("hidden", tab !== "decorations");
    renderCompendiumModal();
  }

  function openCompendiumModal(tab = null) {
    if (tab) activeCompTab = tab;
    setCompTab(activeCompTab);
    compendiumModal.classList.remove("hidden");
  }

  function toggleCompendiumModal() {
    if (!gameState) return;
    sfx.playClick();
    if (compendiumModal.classList.contains("hidden")) openCompendiumModal();
    else compendiumModal.classList.add("hidden");
  }

  function renderCompendiumModal() {
    if (!gameState || !gameState.compendium) return;
    const cp = gameState.compendium;
    const pct = Math.round((cp.discovered_count / Math.max(1, cp.total_count)) * 100);
    compendiumSummaryBanner.innerHTML = `
      <span>📖 Đã sưu tập: <strong>${cp.discovered_count}/${cp.total_count}</strong> (${pct}%) • 🏅 Chờ nhận: <strong>${cp.claimable_count}</strong></span>
      <span>🌸 Trang trí: <strong>${(cp.decorations_owned || []).length}/${cp.decorations_total}</strong> (+${cp.decor_sell_bonus_pct}% giá bán)</span>
    `;

    // Tab 0: Daily Quests (v18)
    if (gameState.daily_quests) {
      const dq = gameState.daily_quests;
      dailyChestBox.innerHTML = `
        <div>
          <div class="shop-item-title">🎁 RƯƠNG QUÀ HẰNG NGÀY (${dq.day_key}) • ${dq.done_count}/${dq.total_count} xong</div>
          <div class="shop-item-meta">Hoàn thành đủ 3 nhiệm vụ hôm nay để mở Rương: <strong>${dq.chest_reward_label}</strong></div>
        </div>
        <div>
          ${
            dq.chest_claimed
              ? `<span class="owned-tag">✓ Đã mở hôm nay</span>`
              : dq.chest_can_claim
                ? `<button class="pixel-btn accent small" id="btn-claim-daily-chest">🎁 Mở Rương!</button>`
                : `<button class="pixel-btn small" disabled>Chưa đủ 3/3</button>`
          }
        </div>
      `;
      compDailyList.innerHTML = "";
      for (const q of (dq.quests || [])) {
        const card = document.createElement("div");
        card.className = `order-card ${q.can_claim ? "ready" : ""}`;
        card.innerHTML = `
          <div class="course-main">
            <div class="course-header-line">
              <span class="course-name">${q.icon} ${q.title}</span>
              <span class="course-tc">${q.progress} / ${q.target}</span>
            </div>
            <div class="shop-item-meta">${q.desc}</div>
            <div class="order-reward-line">🎁 Thưởng: <strong>${q.reward_label}</strong></div>
          </div>
          <div class="recipe-actions">
            ${
              q.claimed
                ? `<span class="owned-tag">✓ Đã nhận</span>`
                : q.can_claim
                  ? `<button class="pixel-btn accent small" data-claim-dq="${q.key}">📅 Nhận Quà!</button>`
                  : `<button class="pixel-btn small" disabled>Đang làm</button>`
            }
          </div>
        `;
        compDailyList.appendChild(card);
      }
    }

    // Tab 1: Collection Grid
    compCollectionGrid.innerHTML = "";
    for (const entry of (cp.catalog || [])) {
      const isG = entry.key.startsWith("gold_");
      const rawK = isG ? entry.key.slice(5) : entry.key;
      const meta = getReqItemMeta(rawK);
      const tile = document.createElement("div");
      tile.className = `comp-tile ${entry.discovered ? (isG ? "golden" : "") : "locked"}`;
      tile.innerHTML = `
        <img class="pixel-icon md" src="${getItemIconUrl(meta.icon, isG)}" alt="${meta.name}" />
        <div class="comp-tile-name">${entry.discovered ? `${meta.name}${isG ? " ✨" : ""}` : "???"}</div>
      `;
      compCollectionGrid.appendChild(tile);
    }

    // Tab 2: Achievements
    compAchList.innerHTML = "";
    for (const a of (cp.achievements || [])) {
      const card = document.createElement("div");
      card.className = `order-card ${a.can_claim ? "ready" : ""}`;
      card.innerHTML = `
        <div class="course-main">
          <div class="course-header-line">
            <span class="course-name">${a.icon} ${a.title}</span>
            <span class="course-tc">${a.current} / ${a.target}</span>
          </div>
          <div class="shop-item-meta">${a.desc}</div>
          <div class="order-reward-line">🎁 Thưởng: <strong>${a.reward_label}</strong></div>
        </div>
        <div class="recipe-actions">
          ${
            a.claimed
              ? `<span class="owned-tag">✓ Đã nhận</span>`
              : a.can_claim
                ? `<button class="pixel-btn accent small" data-claim-ach="${a.key}">🏅 Nhận Thưởng!</button>`
                : `<button class="pixel-btn small" disabled>Chưa đạt</button>`
          }
        </div>
      `;
      compAchList.appendChild(card);
    }

    // Tab 3: Farm Decorations
    compDecorList.innerHTML = "";
    const unlockedSet = new Set(gameState.unlocked_zones || []);
    const decorKeys = ["decor_flower_arch", "decor_pond_bench", "decor_trophy_stand", "decor_windmill"];
    for (const dk of decorKeys) {
      const zCfg = (gameState.expansion_zones || {})[dk];
      if (!zCfg) continue;
      const owned = unlockedSet.has(dk);
      const iconName = dk === "decor_windmill" ? "decor_windmill_base" : dk;
      const row = document.createElement("div");
      row.className = "shop-item";
      row.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(iconName, false)}" alt="${zCfg.name}" />
          <div>
            <div class="shop-item-title">${zCfg.name}</div>
            <div class="shop-item-meta">${zCfg.desc}</div>
          </div>
        </div>
        <div class="shop-item-actions">
          ${owned ? `<span class="owned-tag">✓ Đã đặt</span>` : `<button class="pixel-btn accent small" data-unlock-decor="${dk}" ${gameState.coins < zCfg.price ? "disabled" : ""}>Mua (${zCfg.price} xu)</button>`}
        </div>
      `;
      compDecorList.appendChild(row);
    }
  }

  document.querySelectorAll("[data-comp-tab]").forEach((btn) => {
    btn.addEventListener("click", () => { sfx.playClick(); setCompTab(btn.dataset.compTab); });
  });

  compAchList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-claim-ach]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/claim_achievement", "POST", { ach_key: btn.dataset.claimAch });
      sfx.playFestivalWin();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      spawnFloatingTextWorld(player.x * TILE_PX, player.y * TILE_PX - 22, "🏅 THÀNH TỰU!", "#ffe866");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  compDailyList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-claim-dq]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/claim_daily_quest", "POST", { quest_key: btn.dataset.claimDq });
      sfx.playOrderComplete();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  dailyChestBox.addEventListener("click", async (e) => {
    const btn = e.target.closest("#btn-claim-daily-chest");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/claim_daily_chest", "POST", {});
      sfx.playFestivalWin();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      spawnFloatingTextWorld(player.x * TILE_PX, player.y * TILE_PX - 22, "🎁 RƯƠNG HẰNG NGÀY!", "#ffe866");
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  compDecorList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-unlock-decor]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/unlock_zone", "POST", { zone_key: btn.dataset.unlockDecor });
      sfx.playUnlock();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  // =========================================================================
  // FARM STATISTICS & RANK MODAL
  // =========================================================================
  function openStatsModal() {
    renderStatsModal();
    statsModal.classList.remove("hidden");
  }

  function renderStatsModal() {
    if (!gameState || !gameState.stats) return;
    const st = gameState.stats;
    const rank = st.rank || { title: "🌱 Tân Binh Làm Vườn", next_threshold: 300, next_title: "🥕 Nông Dân Chăm Chỉ" };
    const pct = rank.next_threshold
      ? Math.min(100, Math.round((st.total_coins_earned / rank.next_threshold) * 100))
      : 100;

    statsRankBox.innerHTML = `
      <div class="rank-title">${rank.title}</div>
      <div class="rank-sub">
        ${
          rank.next_threshold
            ? `Tiến tới <strong>${rank.next_title}</strong>: ${st.total_coins_earned} / ${rank.next_threshold} xu (${pct}%)`
            : "🏆 Bạn đã đạt danh hiệu cao nhất của Nông Trại!"
        }
      </div>
      <div class="transit-bar-wrap" style="margin:0;">
        <div class="transit-bar-fill" style="width:${pct}%;"></div>
      </div>
    `;

    const unlockedZonesCount = (gameState.unlocked_zones || []).length;
    const totalZones = Object.keys(gameState.expansion_zones || {}).length;
    const tiles = [
      { label: "💰 Tổng xu đã kiếm", value: `${st.total_coins_earned} xu` },
      { label: "🥕 Rau đã thu hoạch", value: `${st.crops_harvested} cây` },
      { label: "✨ Nông sản Vàng (×2)", value: `${st.golden_harvested} món` },
      { label: "🥚 Sản phẩm chăn nuôi", value: `${st.products_collected} món` },
      { label: "🐟 Cá nuôi thu hoạch", value: `${st.fish_harvested || 0} con` },
      { label: "🎣 Cá câu được", value: `${st.fish_caught || 0} con` },
      { label: "🏴‍☠️ Rương kho báu", value: `${st.treasures_found || 0} rương` },
      { label: "🚚 Chuyến xe đã giao", value: `${st.shipments_completed} chuyến` },
      { label: "🔥 Combo cao nhất", value: `×${st.max_combo}` },
      { label: "🧀 Đặc sản chế biến", value: `${st.items_crafted || 0} món` },
      { label: "🍲 Món quê đã ăn", value: `${st.dishes_eaten || 0} lần` },
      { label: "📋 Đơn dân làng", value: `${st.orders_completed || 0} đơn` },
      { label: "🐾 Quà thú cưng", value: `${st.pet_gifts_claimed || 0} quà` },
      { label: "🏆 Cúp Vàng Lễ Hội", value: `${st.festival_trophies || 0} cúp (${st.festivals_joined || 0} kỳ)` },
      { label: "🐛 Sâu đã bắt cứu cây", value: `${st.pests_caught || 0} con` },
      { label: "🥀 Cây bị sâu ăn mất", value: `${st.crops_lost || 0} cây` },
      { label: "🌱 Hạt giống rớt thêm", value: `${st.bonus_seeds_found || 0} hạt` },
      { label: "✨ Sự kiện đã xử lý", value: `${st.events_resolved || 0} lần` },
      { label: "🤖 Trợ lý tự xử lý", value: `${st.helper_actions || 0} lượt` },
      { label: "❤️ Quà tặng dân làng", value: `${st.npc_gifts_given || 0} quà (${(gameState.npc_friendship && gameState.npc_friendship.total_hearts) || 0}❤️)` },
      { label: "🧙 Mua Thương Lái", value: `${st.trader_buys || 0} lượt` },
      { label: "🎪 Giao dịch Chợ Phiên", value: `${st.fair_trades || 0} lượt` },
      { label: "💌 Quà gửi bạn bè", value: `${st.player_gifts_sent || 0} hộp` },
      { label: "🏡 Phụ vườn hàng xóm", value: `${st.visits_helped || 0} lượt` },
      { label: "❤️ Tim vườn nhận được", value: `${st.farm_likes_received || 0} tim` },
      { label: "👷 Lượt thuê sinh viên", value: `${st.workers_hired || 0} ca` },
      { label: "💵 Lương làm thêm nhận", value: `${st.parttime_wages_earned || 0} xu` },
      { label: "🎓 Môn nợ đã qua", value: `${st.courses_cleared || 0} / ${st.courses_total || 5} môn` },
      { label: "🗺️ Khu vực đã mở", value: `${unlockedZonesCount} / ${totalZones}` },
    ];
    statsGrid.innerHTML = tiles.map((t) => `
      <div class="stat-tile">
        <span class="stat-label">${t.label}</span>
        <span class="stat-value">${t.value}</span>
      </div>
    `).join("");

    leaderboardList.innerHTML = "";
    const lb = gameState.leaderboard || [];
    if (lb.length === 0) {
      leaderboardList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chưa có dữ liệu bảng xếp hạng.</div></div>`;
    } else {
      const medals = { 1: "🥇", 2: "🥈", 3: "🥉" };
      for (const row of lb) {
        const el = document.createElement("div");
        el.className = `lb-row ${row.is_me ? "is-me" : ""}`;
        el.innerHTML = `
          <div class="shop-item-info">
            <span class="lb-rank-badge">${medals[row.rank] || `#${row.rank}`}</span>
            <div>
              <div class="shop-item-title">${row.gender === "female" ? "👧" : "👦"} ${escapeHtml(row.username)} ${row.is_me ? '<span class="gold-tag">BẠN</span>' : ""}</div>
              <div class="shop-item-meta">${row.title} • 🎓 ${row.courses_cleared}/5 • ✨ ${row.golden_harvested} • ❤️ ${row.farm_likes || 0}</div>
            </div>
          </div>
          <div style="display:flex; align-items:center; gap:8px;">
            <div style="text-align:right; font-weight:bold; color:#8f2d0c;">
              <div>💰 ${row.total_earned} xu</div>
              <div class="shop-item-meta">Hiện có: ${row.coins} xu</div>
            </div>
            ${!row.is_me ? `<button class="pixel-btn primary small" data-lb-visit="${escapeHtml(row.username)}">👀 Thăm</button>` : ""}
          </div>
        `;
        leaderboardList.appendChild(el);
      }
    }
  }

  leaderboardList.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-lb-visit]");
    if (!btn) return;
    statsModal.classList.add("hidden");
    visitNeighborFarm(btn.dataset.lbVisit);
  });

  document.querySelectorAll("[data-stats-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      sfx.playClick();
      activeStatsTab = btn.dataset.statsTab;
      document.querySelectorAll("[data-stats-tab]").forEach((b) => b.classList.toggle("active", b.dataset.statsTab === activeStatsTab));
      document.getElementById("stats-panel-stats").classList.toggle("hidden", activeStatsTab !== "stats");
      document.getElementById("stats-panel-leaderboard").classList.toggle("hidden", activeStatsTab !== "leaderboard");
      renderStatsModal();
    });
  });

  // =========================================================================
  // FISH POND MANAGER MODAL (V9)
  // =========================================================================
  function openPondModal() {
    renderPondModal();
    pondModal.classList.remove("hidden");
  }

  function renderPondModal() {
    if (!gameState) return;
    const liveFish = (gameState.pond_fish || []).map(getLivePondFish);
    const cap = gameState.pond_capacity || 0;
    const fishFeedQty = gameState.inventory.item_fish_feed || 0;
    const radishQty = gameState.inventory.crop_radish || 0;

    pondSummary.innerHTML = `
      <span>🐟 Đàn cá trong ao: <strong>${liveFish.length}/${cap}</strong></span>
      <span>💧 Cám Cá: <strong>${fishFeedQty}</strong> • 🥕 Củ Cải: <strong>${radishQty}</strong></span>
    `;

    pondFishList.innerHTML = "";
    if (liveFish.length === 0) {
      pondFishList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Ao đang trống! Hãy bấm "Thả thêm cá giống" hoặc "Quăng Cần Câu" ngay.</div></div>`;
      return;
    }

    for (const f of liveFish) {
      const cfg = gameState.fish_types[f.fish_type];
      const pct = Math.round(f.progress * 100);
      let statusText = "";
      if (f.ready) statusText = `✨ Cá đã lớn béo! Sẵn sàng kéo lưới thu hoạch.`;
      else if (f.is_fed) statusText = `💧 Đang no (${Math.ceil(f.fed_remaining)}s) • Tiến độ ${pct}%${f.boosted ? " ⚡×1.5" : ""}`;
      else statusText = `🐟 Đang đói • Tiến độ ${pct}%`;

      const row = document.createElement("div");
      row.className = "shop-item";
      row.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(`fish_${f.fish_type}_0`, false)}" alt="${cfg.name}" />
          <div>
            <div class="shop-item-title">${cfg.name} #${f.id}</div>
            <div class="shop-item-meta">${statusText}</div>
          </div>
        </div>
        <div class="shop-item-actions">
          ${
            f.ready
              ? `<button class="pixel-btn accent small" data-pond-collect="${f.id}">Kéo lưới</button>`
              : `<button class="pixel-btn primary small" data-pond-feed="${f.id}" data-food="fish_feed" ${fishFeedQty < 1 ? "disabled" : ""}>Rải Cám Cá</button>
                 <button class="pixel-btn primary small" data-pond-feed="${f.id}" data-food="radish" ${radishQty < 1 ? "disabled" : ""}>Củ Cải ×1.5</button>`
          }
        </div>
      `;
      pondFishList.appendChild(row);
    }
  }

  // =========================================================================
  // SHIPPING BIN & DELIVERY TRUCK MODAL
  // =========================================================================
  function openShippingModal() {
    shipDraft = {};
    renderShippingModal();
    shippingModal.classList.remove("hidden");
  }

  function updateTransitProgressUI(liveShip) {
    const pct = Math.round(liveShip.progress * 100);
    const rem = Math.max(0, Math.ceil(liveShip.remaining_sec));
    shipTransitBar.style.width = `${pct}%`;
    if (liveShip.progress < 0.42) shipTransitTitle.textContent = "🚚 Xe đang chở nông sản ra chợ tỉnh...";
    else if (liveShip.progress < 0.58) shipTransitTitle.textContent = "🏪 Đang giao hàng sỉ & nhận thanh toán...";
    else shipTransitTitle.textContent = "💰 Xe đang chạy ngược về bến nông trại...";
    shipTransitMeta.innerHTML = `Còn lại: <strong>${rem}s</strong> (${pct}%) • Dự kiến mang về: <strong>+${liveShip.total_payout} xu</strong> (thưởng sỉ +${liveShip.bonus_value} xu)`;
  }

  function renderShippingModal() {
    if (!gameState) return;
    const tLvl = (gameState.player && gameState.player.truck_level) || 1;
    const tCfg = gameState.truck_upgrades[String(tLvl)];
    const hasStone = farmMap.hasZone("stone_road");
    const tripSec = hasStone ? tCfg.stone_trip_sec : tCfg.trip_sec;
    const stats = gameState.shipment_stats || { completed: 0, total_earned: 0 };

    shipTruckBanner.innerHTML = `
      <span>🚚 <strong>${tCfg.name}</strong> • Sức chứa: <strong>${tCfg.capacity}</strong> món • Thưởng sỉ: <strong>+${tCfg.bonus_pct}%</strong></span>
      <span>Thời gian: <strong>${tripSec}s</strong>${hasStone ? " (Đường Đá ⚡)" : ""} • Đã giao: ${stats.completed} chuyến</span>
    `;

    const liveShip = getLiveShipment();
    if (liveShip && liveShip.arrived) {
      shipReadyPanel.classList.add("hidden");
      shipTransitPanel.classList.add("hidden");
      shipArrivedPanel.classList.remove("hidden");
      shipArrivedMeta.innerHTML = `
        Đã giao thành công <strong>${liveShip.item_count} món</strong> nông sản!<br/>
        Tiền hàng gốc: <strong>${liveShip.base_value} xu</strong> + Thưởng bán sỉ: <strong>+${liveShip.bonus_value} xu</strong><br/>
        Tổng nhận: <strong style="font-size:16px; color:#8f2d0c;">+${liveShip.total_payout} xu</strong>
      `;
      return;
    }

    if (liveShip) {
      shipReadyPanel.classList.add("hidden");
      shipArrivedPanel.classList.add("hidden");
      shipTransitPanel.classList.remove("hidden");
      updateTransitProgressUI(liveShip);

      const catalogMap = new Map(getAllSellableCatalog().map((c) => [c.invKey, c]));
      shipTransitManifest.innerHTML = "";
      for (const [invKey, qty] of Object.entries(liveShip.items || {})) {
        const info = catalogMap.get(invKey);
        if (!info) continue;
        const row = document.createElement("div");
        row.className = `shop-item ${info.isGolden ? "golden-item" : ""}`;
        row.innerHTML = `
          <div class="shop-item-info">
            <img class="pixel-icon md" src="${getItemIconUrl(info.icon, info.isGolden)}" alt="${info.name}" />
            <div class="shop-item-title">${info.name} ${info.isGolden ? '<span class="gold-tag">✨ ×2</span>' : ""}</div>
          </div>
          <div class="shop-item-meta"><strong>×${qty}</strong> trên xe</div>
        `;
        shipTransitManifest.appendChild(row);
      }
      return;
    }

    shipTransitPanel.classList.add("hidden");
    shipArrivedPanel.classList.add("hidden");
    shipReadyPanel.classList.remove("hidden");

    const catalog = getAllSellableCatalog();
    let totalDraft = 0;
    let baseVal = 0;
    for (const item of catalog) {
      const q = Math.max(0, Math.min(item.have, shipDraft[item.invKey] || 0));
      shipDraft[item.invKey] = q;
      totalDraft += q;
      baseVal += q * item.unitPrice;
    }

    shipItemList.innerHTML = "";
    const visibleItems = catalog.filter((item) => !item.isGolden || item.have > 0);
    for (const item of visibleItems) {
      const q = shipDraft[item.invKey] || 0;
      const canAdd = q < item.have && totalDraft < tCfg.capacity;
      const row = document.createElement("div");
      row.className = `shop-item ${item.isGolden ? "golden-item" : ""}`;
      row.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(item.icon, item.isGolden)}" alt="${item.name}" />
          <div>
            <div class="shop-item-title">
              ${item.name}
              ${item.isGolden ? '<span class="gold-tag">✨ ×2</span>' : ""}
              ${item.isHot ? '<span class="hot-tag">🔥 +25%</span>' : ""}
            </div>
            <div class="shop-item-meta">Giá chợ: <strong>${item.unitPrice} xu</strong> • Trong kho: <strong>${item.have}</strong></div>
          </div>
        </div>
        <div class="shop-item-actions">
          <button class="pixel-btn small" data-ship-delta="${item.invKey}" data-delta="-1" ${q <= 0 ? "disabled" : ""}>−</button>
          <span class="ship-qty-badge">${q}</span>
          <button class="pixel-btn primary small" data-ship-delta="${item.invKey}" data-delta="1" ${!canAdd ? "disabled" : ""}>+</button>
          <button class="pixel-btn accent small" data-ship-max="${item.invKey}" ${!canAdd ? "disabled" : ""}>Max</button>
        </div>
      `;
      shipItemList.appendChild(row);
    }

    const bonusVal = Math.round(baseVal * tCfg.bonus_rate);
    const totalPay = baseVal + bonusVal;
    shipSummaryBox.innerHTML = `
      📦 Đã chất lên thùng: <strong>${totalDraft} / ${tCfg.capacity}</strong> món<br/>
      💵 Giá trị chợ: <strong>${baseVal} xu</strong> + Thưởng bán sỉ (+${tCfg.bonus_pct}%): <strong style="color:#2a6620;">+${bonusVal} xu</strong><br/>
      🏆 Tổng tiền dự kiến: <strong style="font-size:15px; color:#8f2d0c;">${totalPay} xu</strong>
    `;
    btnDispatchTruck.disabled = totalDraft <= 0;
    btnDispatchTruck.textContent = totalDraft > 0
      ? `🚚 Xuất Phát Giao ${totalDraft} Món (+${totalPay} xu)`
      : "🚚 Chọn nông sản để xuất phát";
  }

  shipItemList.addEventListener("click", (e) => {
    const tLvl = (gameState.player && gameState.player.truck_level) || 1;
    const cap = gameState.truck_upgrades[String(tLvl)].capacity;
    const totalNow = Object.values(shipDraft).reduce((a, b) => a + b, 0);

    const deltaBtn = e.target.closest("button[data-ship-delta]");
    if (deltaBtn && !deltaBtn.disabled) {
      const k = deltaBtn.dataset.shipDelta;
      const d = parseInt(deltaBtn.dataset.delta, 10);
      const have = gameState.inventory[k] || 0;
      const cur = shipDraft[k] || 0;
      const next = Math.max(0, Math.min(have, cur + d));
      if (d > 0 && totalNow >= cap) return;
      shipDraft[k] = next;
      sfx.playClick();
      renderShippingModal();
      return;
    }

    const maxBtn = e.target.closest("button[data-ship-max]");
    if (maxBtn && !maxBtn.disabled) {
      const k = maxBtn.dataset.shipMax;
      const have = gameState.inventory[k] || 0;
      const cur = shipDraft[k] || 0;
      const room = Math.max(0, cap - totalNow);
      shipDraft[k] = Math.min(have, cur + room);
      sfx.playClick();
      renderShippingModal();
    }
  });

  document.getElementById("btn-ship-autofill").addEventListener("click", () => {
    if (!gameState) return;
    const tLvl = (gameState.player && gameState.player.truck_level) || 1;
    let remaining = gameState.truck_upgrades[String(tLvl)].capacity;
    shipDraft = {};
    const catalog = getAllSellableCatalog().sort((a, b) => b.unitPrice - a.unitPrice);
    for (const item of catalog) {
      if (remaining <= 0) break;
      const take = Math.min(item.have, remaining);
      if (take > 0) {
        shipDraft[item.invKey] = take;
        remaining -= take;
      }
    }
    sfx.playClick();
    renderShippingModal();
  });

  document.getElementById("btn-ship-clear").addEventListener("click", () => {
    shipDraft = {};
    sfx.playClick();
    renderShippingModal();
  });

  document.getElementById("btn-ship-upgrade-link").addEventListener("click", () => {
    sfx.playClick();
    shippingModal.classList.add("hidden");
    openShopModal("expand");
  });

  btnDispatchTruck.addEventListener("click", async () => {
    const items = {};
    for (const [k, q] of Object.entries(shipDraft)) {
      if (q > 0) items[k] = q;
    }
    if (Object.keys(items).length === 0) return;
    try {
      const res = await api("/api/ship", "POST", { items });
      shipDraft = {};
      sfx.playEngineStart();
      sfx.playTruckHorn();
      applyState(res.state, res.message);
      shippingModal.classList.add("hidden");
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  });

  document.getElementById("btn-claim-shipment").addEventListener("click", async () => {
    await claimShipmentPayout();
  });

  // =========================================================================
  // VILLAGE MARKET MODAL (4 TABS)
  // =========================================================================
  function setMarketTab(tab) {
    activeMarketTab = tab;
    document.querySelectorAll("[data-market-tab]").forEach((b) => {
      b.classList.toggle("active", b.dataset.marketTab === tab);
    });
    document.getElementById("market-panel-buy").classList.toggle("hidden", tab !== "buy");
    document.getElementById("market-panel-livestock").classList.toggle("hidden", tab !== "livestock");
    document.getElementById("market-panel-sell").classList.toggle("hidden", tab !== "sell");
    document.getElementById("market-panel-expand").classList.toggle("hidden", tab !== "expand");
    renderMarketModal();
  }

  function openShopModal(tab = "buy") {
    setMarketTab(tab);
    shopModal.classList.remove("hidden");
  }

  function updateMarketBannerCountdown() {
    if (!gameState || !gameState.market) return;
    const elapsed = (performance.now() - lastSyncLocalMs) / 1000;
    const rem = Math.max(0, Math.ceil(gameState.market.remaining_sec - elapsed));
    const hotCropName = gameState.crops[gameState.market.hot_crop].name;
    const prodNames = { egg: "Trứng Gà", wool: "Len Cừu", milk: "Sữa Tươi" };
    const hotProdName = prodNames[gameState.market.hot_product] || "";
    const hotFishName = (gameState.fish_types[gameState.market.hot_fish] || {}).name || "";
    const gradTag = (gameState.academic_buffs && gameState.academic_buffs.sell_mult > 1) ? ' <span class="gold-tag">🎓 +15%</span>' : "";
    const winterTag = (gameState.season && gameState.season.sell_mult > 1) ? ' <span class="gold-tag">❄️ Đông +20%</span>' : "";
    marketHotBanner.innerHTML = `
      <span>🔥 +25%: <strong>${hotCropName}</strong> • <strong>${hotProdName}</strong> • <strong>${hotFishName}</strong>${gradTag}${winterTag}</span>
      <span>Đổi giá sau: <strong>${rem}s</strong></span>
    `;
  }

  function renderSellRow(item) {
    const el = document.createElement("div");
    el.className = `shop-item ${item.isGolden ? "golden-item" : ""}`;
    el.innerHTML = `
      <div class="shop-item-info">
        <img class="pixel-icon md" src="${getItemIconUrl(item.icon, item.isGolden)}" alt="${item.name}" />
        <div>
          <div class="shop-item-title">
            ${item.name}
            ${item.isGolden ? '<span class="gold-tag">✨ ×2</span>' : ""}
            ${item.isHot ? '<span class="hot-tag">🔥 +25%</span>' : ""}
          </div>
          <div class="shop-item-meta">Giá bán: <strong>${item.unitPrice} xu</strong> ${item.isHot ? `(gốc ${item.basePrice})` : ""} • Kho: <strong>${item.have}</strong></div>
        </div>
      </div>
      <div class="shop-item-actions">
        <button class="pixel-btn accent small" data-sell-inv="${item.invKey}" data-qty="1" ${item.have < 1 ? "disabled" : ""}>Bán 1</button>
        <button class="pixel-btn accent small" data-sell-inv="${item.invKey}" data-qty="${item.have}" ${item.have < 1 ? "disabled" : ""}>Bán hết (${item.have * item.unitPrice} xu)</button>
      </div>
    `;
    return el;
  }

  function renderMarketModal() {
    if (!gameState) return;

    // 1. BUY TAB
    shopBuyList.innerHTML = "";
    for (const [key, cfg] of Object.entries(gameState.crops)) {
      const seedQty = gameState.inventory[`seed_${key}`] || 0;
      const buyEl = document.createElement("div");
      buyEl.className = "shop-item";
      buyEl.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(`${key}_3`, false)}" alt="${cfg.name}" />
          <div>
            <div class="shop-item-title">Hạt ${cfg.name}</div>
            <div class="shop-item-meta">${cfg.base_seed_price && cfg.base_seed_price > cfg.seed_price ? `<span class="price-old">${cfg.base_seed_price}</span>` : ""}<strong>${cfg.seed_price} xu</strong> • Lớn ${cfg.grow_time}s • Có: <strong>${seedQty}</strong></div>
          </div>
        </div>
        <div class="shop-item-actions">
          <button class="pixel-btn primary small" data-buy="${key}" data-qty="1" ${gameState.coins < cfg.seed_price ? "disabled" : ""}>Mua 1</button>
          <button class="pixel-btn primary small" data-buy="${key}" data-qty="5" ${gameState.coins < cfg.seed_price * 5 ? "disabled" : ""}>x5</button>
        </div>
      `;
      shopBuyList.appendChild(buyEl);
    }

    const consumables = [
      { key: "fertilizer", icon: "icon_fertilizer", title: "Túi Phân Bón ⚡", desc: "Cây lớn nhanh ×2", price: gameState.fertilizer_price || 15, basePrice: gameState.base_fertilizer_price || 15, qty: gameState.inventory.item_fertilizer || 0 },
      { key: "pesticide", icon: "icon_pesticide", title: "Thuốc Trừ Sâu 🛡️", desc: "Diệt sâu ngay & phòng sâu suốt vụ", price: gameState.pesticide_price || 18, basePrice: gameState.base_pesticide_price || 18, qty: gameState.inventory.item_pesticide || 0 },
      { key: "feed", icon: "icon_feed", title: "Túi Cám Chăn Nuôi 🌾", desc: "Cho Gà, Cừu, Bò ăn", price: gameState.feed_price || 10, basePrice: gameState.base_feed_price || 10, qty: gameState.inventory.item_feed || 0 },
      { key: "fish_feed", icon: "icon_fish_feed", title: "Túi Cám Cá Viên 💧", desc: "Cho Cá Rô, Cá Chép, Cá Koi ăn", price: gameState.fish_feed_price || 12, basePrice: gameState.base_fish_feed_price || 12, qty: gameState.inventory.item_fish_feed || 0 },
    ];
    for (const c of consumables) {
      const el = document.createElement("div");
      el.className = "shop-item";
      el.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(c.icon, false)}" alt="${c.title}" />
          <div>
            <div class="shop-item-title">${c.title}</div>
            <div class="shop-item-meta">${c.basePrice > c.price ? `<span class="price-old">${c.basePrice}</span>` : ""}<strong>${c.price} xu</strong> • ${c.desc} • Có: <strong>${c.qty}</strong></div>
          </div>
        </div>
        <div class="shop-item-actions">
          <button class="pixel-btn primary small" data-buy="${c.key}" data-qty="1" ${gameState.coins < c.price ? "disabled" : ""}>Mua 1</button>
          <button class="pixel-btn primary small" data-buy="${c.key}" data-qty="5" ${gameState.coins < c.price * 5 ? "disabled" : ""}>x5</button>
        </div>
      `;
      shopBuyList.appendChild(el);
    }

    // 2. LIVESTOCK & FISH FRY TAB
    const cap = gameState.pasture_capacity || 0;
    const curCount = (gameState.animals || []).length;
    if (cap <= 0) {
      pastureStatusBanner.innerHTML = `
        <span>🔒 Bạn chưa mở <strong>Khu Chuồng Trại phía Tây</strong> (150 xu • Tặng 1 Gà + 3 Cám)!</span>
        <button class="pixel-btn accent small" data-goto-expand="1" type="button">Mở ngay</button>
      `;
    } else {
      pastureStatusBanner.innerHTML = `
        <span>🐄 Sức chứa Chuồng Tây: <strong>${curCount} / ${cap}</strong> con</span>
        <span>Mẹo: Cho ăn bằng <strong>Củ Cải/Cà Rốt</strong> giúp tạo sản phẩm nhanh <strong>×1.5</strong>!</span>
      `;
    }

    shopLivestockList.innerHTML = "";
    for (const [aKey, cfg] of Object.entries(gameState.animal_types || {})) {
      const ownedCount = (gameState.animals || []).filter((a) => a.animal_type === aKey).length;
      const canBuy = cap > 0 && curCount < cap && gameState.coins >= cfg.buy_price;
      const aEl = document.createElement("div");
      aEl.className = "shop-item";
      aEl.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(`${aKey}_0`, false)}" alt="${cfg.name}" />
          <div>
            <div class="shop-item-title">${cfg.name} (Đang nuôi: ${ownedCount})</div>
            <div class="shop-item-meta">Tạo <strong>${cfg.product_name}</strong> (${cfg.sell_price} xu) mỗi ${cfg.prod_time}s • No ${cfg.fed_duration}s</div>
          </div>
        </div>
        <div class="shop-item-actions">
          <button class="pixel-btn primary small" data-buy-animal="${aKey}" ${!canBuy ? "disabled" : ""}>Mua (${cfg.buy_price} xu)</button>
        </div>
      `;
      shopLivestockList.appendChild(aEl);
    }

    // Pond Fish Fry section
    const pCap = gameState.pond_capacity || 0;
    const curFish = (gameState.pond_fish || []).length;
    if (pCap <= 0) {
      pondStatusBanner.innerHTML = `
        <span>🔒 Bạn chưa mở <strong>Ao Cá Bắc</strong> (180 xu • Tặng 1 Cá Rô + 3 Cám Cá + Cần Câu)!</span>
        <button class="pixel-btn accent small" data-goto-expand="1" type="button">Mở ngay</button>
      `;
    } else {
      pondStatusBanner.innerHTML = `
        <span>🐟 Sức chứa Ao Cá Bắc: <strong>${curFish} / ${pCap}</strong> đàn cá</span>
        <span>Mẹo: Ra Cầu Gỗ bấm <strong>[F]</strong> câu cá miễn phí &amp; săn Rương Kho Báu!</span>
      `;
    }

    shopFishList.innerHTML = "";
    for (const [fKey, cfg] of Object.entries(gameState.fish_types || {})) {
      const ownedFish = (gameState.pond_fish || []).filter((f) => f.fish_type === fKey).length;
      const canBuy = pCap > 0 && curFish < pCap && gameState.coins >= cfg.buy_price;
      const fEl = document.createElement("div");
      fEl.className = "shop-item";
      fEl.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(`fish_${fKey}_0`, false)}" alt="${cfg.name}" />
          <div>
            <div class="shop-item-title">${cfg.name} (Trong ao: ${ownedFish})</div>
            <div class="shop-item-meta">Bán <strong>${cfg.sell_price} xu</strong> • Thu hoạch mỗi ${cfg.prod_time}s • No ${cfg.fed_duration}s</div>
          </div>
        </div>
        <div class="shop-item-actions">
          <button class="pixel-btn primary small" data-buy-fish="${fKey}" ${!canBuy ? "disabled" : ""}>Thả (${cfg.buy_price} xu)</button>
        </div>
      `;
      shopFishList.appendChild(fEl);
    }

    // 3. SELL TAB (Crops + Products + Fish — Normal & Golden x2!)
    updateMarketBannerCountdown();
    const catalog = getAllSellableCatalog();
    let normQty = 0, normCoins = 0, allQty = 0, allCoins = 0;
    for (const item of catalog) {
      if (item.have <= 0) continue;
      allQty += item.have;
      allCoins += item.have * item.unitPrice;
      if (!item.isGolden) {
        normQty += item.have;
        normCoins += item.have * item.unitPrice;
      }
    }
    btnSellAllNormal.disabled = normQty <= 0;
    btnSellAllNormal.textContent = normQty > 0
      ? `💰 Bán Hàng Thường: ${normQty} món (+${normCoins} xu)`
      : "💰 Bán Hàng Thường (0 món)";
    btnSellAllGolden.disabled = allQty <= 0;
    btnSellAllGolden.textContent = allQty > 0
      ? `✨ Bán Sạch Cả Vàng: ${allQty} món (+${allCoins} xu)`
      : "✨ Bán Sạch Cả Vàng (0 món)";
    shopSellList.innerHTML = "";
    for (const item of catalog.filter((i) => i.category === "crop" && (!i.isGolden || i.have > 0))) {
      shopSellList.appendChild(renderSellRow(item));
    }

    shopSellProdList.innerHTML = "";
    for (const item of catalog.filter((i) => i.category === "prod" && (!i.isGolden || i.have > 0))) {
      shopSellProdList.appendChild(renderSellRow(item));
    }

    shopSellFishList.innerHTML = "";
    for (const item of catalog.filter((i) => i.category === "fish" && (!i.isGolden || i.have > 0))) {
      shopSellFishList.appendChild(renderSellRow(item));
    }

    shopSellArtisanList.innerHTML = "";
    for (const item of catalog.filter((i) => i.category === "artisan" && (!i.isGolden || i.have > 0))) {
      shopSellArtisanList.appendChild(renderSellRow(item));
    }

    // 4. EXPAND & UPGRADE TAB (Watering Can + Golden Basket + Fishing Rod + Delivery Truck)
    shopUpgradeList.innerHTML = "";

    const curWLvl = (gameState.player && gameState.player.watering_level) || 1;
    const wInfo = gameState.watering_upgrades[String(curWLvl)];
    const nextWLvl = curWLvl < 3 ? gameState.watering_upgrades[String(curWLvl + 1)] : null;
    const upgEl = document.createElement("div");
    upgEl.className = "shop-item";
    upgEl.innerHTML = `
      <div class="shop-item-info">
        <img class="pixel-icon md" src="${getItemIconUrl("icon_water", false)}" alt="Bình tưới" />
        <div>
          <div class="shop-item-title">${wInfo.name}</div>
          <div class="shop-item-meta">
            Hiện tại: ẩm ${wInfo.duration}s (${wInfo.area})
            ${nextWLvl ? ` → Lên cấp: ẩm <strong>${nextWLvl.duration}s (${nextWLvl.area})</strong>` : " • Đã đạt cấp tối đa!"}
          </div>
        </div>
      </div>
      <div class="shop-item-actions">
        ${nextWLvl ? `<button class="pixel-btn primary small" id="btn-upgrade-water" ${gameState.coins < wInfo.next_price ? "disabled" : ""}>Nâng (${wInfo.next_price} xu)</button>` : `<span class="owned-tag">✓ Tối đa</span>`}
      </div>
    `;
    shopUpgradeList.appendChild(upgEl);

    const curBLvl = (gameState.player && gameState.player.basket_level) || 1;
    const bInfo = gameState.basket_upgrades[String(curBLvl)];
    const nextBLvl = curBLvl < 3 ? gameState.basket_upgrades[String(curBLvl + 1)] : null;
    const basketUpgEl = document.createElement("div");
    basketUpgEl.className = "shop-item";
    basketUpgEl.innerHTML = `
      <div class="shop-item-info">
        <img class="pixel-icon md" src="${getItemIconUrl("icon_harvest", curBLvl >= 3)}" alt="Giỏ thu hoạch" />
        <div>
          <div class="shop-item-title">${bInfo.name}</div>
          <div class="shop-item-meta">
            Tỉ lệ ra Nông Sản Vàng (×2 giá): <strong>${bInfo.golden_pct}%</strong>
            ${nextBLvl ? ` → Lên cấp: <strong>${nextBLvl.golden_pct}%</strong>` : " • Đã đạt cấp tối đa!"}
          </div>
        </div>
      </div>
      <div class="shop-item-actions">
        ${nextBLvl ? `<button class="pixel-btn primary small" id="btn-upgrade-basket" ${gameState.coins < bInfo.next_price ? "disabled" : ""}>Nâng (${bInfo.next_price} xu)</button>` : `<span class="owned-tag">✓ Tối đa</span>`}
      </div>
    `;
    shopUpgradeList.appendChild(basketUpgEl);

    const curRLvl = (gameState.player && gameState.player.rod_level) || 1;
    const rInfo = gameState.rod_upgrades[String(curRLvl)];
    const nextRLvl = curRLvl < 3 ? gameState.rod_upgrades[String(curRLvl + 1)] : null;
    const rodUpgEl = document.createElement("div");
    rodUpgEl.className = "shop-item";
    rodUpgEl.innerHTML = `
      <div class="shop-item-info">
        <img class="pixel-icon md" src="${getItemIconUrl("icon_rod", curRLvl >= 3)}" alt="Cần câu cá" />
        <div>
          <div class="shop-item-title">${rInfo.name}</div>
          <div class="shop-item-meta">
            Vùng câu: <strong>${rInfo.zone_pct}%</strong> • Rương Kho Báu: <strong>${rInfo.treasure_pct}%</strong>
            ${nextRLvl ? ` → Lên cấp: <strong>${nextRLvl.zone_pct}% • ${nextRLvl.treasure_pct}%</strong>` : " • Đã đạt cấp tối đa!"}
          </div>
        </div>
      </div>
      <div class="shop-item-actions">
        ${nextRLvl ? `<button class="pixel-btn primary small" id="btn-upgrade-rod" ${gameState.coins < rInfo.next_price ? "disabled" : ""}>Nâng (${rInfo.next_price} xu)</button>` : `<span class="owned-tag">✓ Tối đa</span>`}
      </div>
    `;
    shopUpgradeList.appendChild(rodUpgEl);

    const curTLvl = (gameState.player && gameState.player.truck_level) || 1;
    const tInfo = gameState.truck_upgrades[String(curTLvl)];
    const nextTLvl = curTLvl < 3 ? gameState.truck_upgrades[String(curTLvl + 1)] : null;
    const truckUpgEl = document.createElement("div");
    truckUpgEl.className = "shop-item";
    truckUpgEl.innerHTML = `
      <div class="shop-item-info">
        <img class="pixel-icon md" src="${getItemIconUrl("icon_truck", false)}" alt="Xe vận chuyển" />
        <div>
          <div class="shop-item-title">${tInfo.name}</div>
          <div class="shop-item-meta">
            Hiện tại: ${tInfo.capacity} món • +${tInfo.bonus_pct}% sỉ • ${tInfo.trip_sec}s
            ${nextTLvl ? ` → Lên cấp: <strong>${nextTLvl.capacity} món • +${nextTLvl.bonus_pct}% • ${nextTLvl.trip_sec}s</strong>` : " • Đã đạt cấp tối đa!"}
          </div>
        </div>
      </div>
      <div class="shop-item-actions">
        ${nextTLvl ? `<button class="pixel-btn primary small" id="btn-upgrade-truck" ${gameState.coins < tInfo.next_price ? "disabled" : ""}>Nâng (${tInfo.next_price} xu)</button>` : `<span class="owned-tag">✓ Tối đa</span>`}
      </div>
    `;
    shopUpgradeList.appendChild(truckUpgEl);

    shopExpandList.innerHTML = "";
    const unlockedSet = new Set(gameState.unlocked_zones || []);
    for (const [zKey, zCfg] of Object.entries(gameState.expansion_zones || {})) {
      const owned = unlockedSet.has(zKey);
      const reqMissing = zCfg.requires && !unlockedSet.has(zCfg.requires);
      let iconName = "for_sale_sign";
      if (zKey === "stone_road") iconName = "stone_road_0";
      else if (zKey.startsWith("west_pasture")) iconName = "barn_wall_door";
      else if (zKey.startsWith("north_pond")) iconName = "water_lily";
      else if (zKey.startsWith("workshop")) iconName = "workshop_wall_door";
      else if (zKey.startsWith("sprinkler")) iconName = "sprinkler";
      else if (zKey === "greenhouse") iconName = "icon_greenhouse";
      else if (zKey.startsWith("scarecrow")) iconName = "icon_scarecrow";
      else if (zKey === "intern_helper") iconName = "helper_intern_0";
      else if (zKey === "farm_robot") iconName = "helper_robot_0";
      else if (zKey === "decor_windmill") iconName = "decor_windmill_base";
      else if (zKey.startsWith("decor_")) iconName = zKey;

      const zEl = document.createElement("div");
      zEl.className = "shop-item";
      zEl.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(iconName, false)}" alt="${zCfg.name}" />
          <div>
            <div class="shop-item-title">${zCfg.name}</div>
            <div class="shop-item-meta">${zCfg.desc}</div>
          </div>
        </div>
        <div class="shop-item-actions">
          ${owned ? `<span class="owned-tag">✓ Đã mở</span>` : `<button class="pixel-btn accent small" data-unlock="${zKey}" ${reqMissing || gameState.coins < zCfg.price ? "disabled" : ""}>${reqMissing ? "Cần mở cấp trước" : `Mở (${zCfg.price} xu)`}</button>`}
        </div>
      `;
      shopExpandList.appendChild(zEl);
    }
  }

  // =========================================================================
  // BARN MANAGER MODAL
  // =========================================================================
  function openBarnModal() {
    renderBarnModal();
    barnModal.classList.remove("hidden");
  }

  function renderBarnModal() {
    if (!gameState) return;
    const liveAnimals = (gameState.animals || []).map(getLiveAnimal);
    const cap = gameState.pasture_capacity || 0;
    const feedQty = gameState.inventory.item_feed || 0;
    const radishQty = gameState.inventory.crop_radish || 0;

    barnSummary.innerHTML = `
      <span>🐄 Đàn vật nuôi: <strong>${liveAnimals.length}/${cap}</strong></span>
      <span>🌾 Cám: <strong>${feedQty}</strong> • 🥕 Củ Cải: <strong>${radishQty}</strong></span>
    `;

    barnAnimalList.innerHTML = "";
    if (liveAnimals.length === 0) {
      barnAnimalList.innerHTML = `<div class="shop-item"><div class="shop-item-meta">Chuồng đang trống! Hãy bấm "Mua thêm con giống" để nuôi Gà, Cừu hoặc Bò Sữa.</div></div>`;
      return;
    }

    for (const a of liveAnimals) {
      const cfg = gameState.animal_types[a.animal_type];
      const pct = Math.round(a.progress * 100);
      let statusText = "";
      if (a.ready) statusText = `✨ Đã có <strong>${cfg.product_name}</strong> sẵn sàng!`;
      else if (a.is_fed) statusText = `❤️ Đang no (${Math.ceil(a.fed_remaining)}s) • Tiến độ ${pct}%${a.boosted ? " ⚡×1.5" : ""}`;
      else statusText = `🌾 Đang đói • Tiến độ ${pct}%`;

      const row = document.createElement("div");
      row.className = "shop-item";
      row.innerHTML = `
        <div class="shop-item-info">
          <img class="pixel-icon md" src="${getItemIconUrl(`${a.animal_type}_0`, false)}" alt="${cfg.name}" />
          <div>
            <div class="shop-item-title">${cfg.name} #${a.id}</div>
            <div class="shop-item-meta">${statusText}</div>
          </div>
        </div>
        <div class="shop-item-actions">
          ${
            a.ready
              ? `<button class="pixel-btn accent small" data-barn-collect="${a.id}">Thu ${cfg.product_name}</button>`
              : `<button class="pixel-btn primary small" data-barn-feed="${a.id}" data-food="feed" ${feedQty < 1 ? "disabled" : ""}>Cho Cám</button>
                 <button class="pixel-btn primary small" data-barn-feed="${a.id}" data-food="radish" ${radishQty < 1 ? "disabled" : ""}>Củ Cải ×1.5</button>`
          }
        </div>
      `;
      barnAnimalList.appendChild(row);
    }
  }

  // Event listeners
  document.querySelectorAll("[data-market-tab]").forEach((btn) => {
    btn.addEventListener("click", () => { sfx.playClick(); setMarketTab(btn.dataset.marketTab); });
  });

  document.getElementById("market-panel-livestock").addEventListener("click", (e) => {
    if (e.target.closest("[data-goto-expand]")) { sfx.playClick(); setMarketTab("expand"); }
  });

  shopBuyList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-buy]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/buy", "POST", { item: btn.dataset.buy, quantity: parseInt(btn.dataset.qty, 10) });
      sfx.playCoin();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  shopLivestockList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-buy-animal]");
    if (!btn || btn.disabled) return;
    try {
      const aType = btn.dataset.buyAnimal;
      const res = await api("/api/buy_animal", "POST", { animal_type: aType });
      sfx.playUnlock();
      sfx.playAnimal(aType);
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  shopFishList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-buy-fish]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/buy_fish", "POST", { fish_type: btn.dataset.buyFish });
      sfx.playUnlock();
      sfx.playSplash();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  async function handleSellClick(e) {
    const btn = e.target.closest("button[data-sell-inv]");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/sell", "POST", { inv_key: btn.dataset.sellInv, quantity: parseInt(btn.dataset.qty, 10) });
      sfx.playCoin();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  }
  shopSellList.addEventListener("click", handleSellClick);
  shopSellProdList.addEventListener("click", handleSellClick);
  shopSellFishList.addEventListener("click", handleSellClick);
  shopSellArtisanList.addEventListener("click", handleSellClick);

  async function sellAllInventory(includeGolden) {
    try {
      const res = await api("/api/sell_all", "POST", { include_golden: !!includeGolden });
      sfx.playCoin();
      if (includeGolden) sfx.playGolden();
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  }
  btnSellAllNormal.addEventListener("click", () => sellAllInventory(false));
  btnSellAllGolden.addEventListener("click", () => sellAllInventory(true));

  shopUpgradeList.addEventListener("click", async (e) => {
    const waterBtn = e.target.closest("#btn-upgrade-water");
    if (waterBtn && !waterBtn.disabled) {
      try {
        const res = await api("/api/upgrade_watering", "POST", {});
        sfx.playUnlock();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }
    const basketBtn = e.target.closest("#btn-upgrade-basket");
    if (basketBtn && !basketBtn.disabled) {
      try {
        const res = await api("/api/upgrade_basket", "POST", {});
        sfx.playGolden();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }
    const rodBtn = e.target.closest("#btn-upgrade-rod");
    if (rodBtn && !rodBtn.disabled) {
      try {
        const res = await api("/api/upgrade_rod", "POST", {});
        sfx.playUnlock();
        sfx.playSplash();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }
    const truckBtn = e.target.closest("#btn-upgrade-truck");
    if (truckBtn && !truckBtn.disabled) {
      try {
        const res = await api("/api/upgrade_truck", "POST", {});
        sfx.playUnlock();
        sfx.playTruckHorn();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
    }
  });

  shopExpandList.addEventListener("click", async (e) => {
    const btn = e.target.closest("button[data-unlock]");
    if (!btn || btn.disabled) return;
    try {
      const zKey = btn.dataset.unlock;
      const res = await api("/api/unlock_zone", "POST", { zone_key: zKey });
      sfx.playUnlock();
      if (zKey && zKey.startsWith("sprinkler")) sfx.playSprinkler();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });

  // Pond Modal actions
  document.getElementById("btn-pond-start-fishing").addEventListener("click", () => {
    pondModal.classList.add("hidden");
    openFishingModal();
  });
  document.getElementById("btn-feed-all-fish").addEventListener("click", async () => {
    try {
      const res = await api("/api/feed_all_fish", "POST", { food_type: "fish_feed" });
      sfx.playSplash();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });
  document.getElementById("btn-feed-all-fish-radish").addEventListener("click", async () => {
    try {
      const res = await api("/api/feed_all_fish", "POST", { food_type: "radish" });
      sfx.playSplash();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });
  document.getElementById("btn-collect-all-fish").addEventListener("click", async () => {
    try {
      const res = await api("/api/collect_all_fish", "POST", {});
      if (res.golden_count > 0) sfx.playGolden();
      else sfx.playHarvest();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });
  document.getElementById("btn-pond-buy-more").addEventListener("click", () => {
    sfx.playClick();
    pondModal.classList.add("hidden");
    openShopModal("livestock");
  });

  pondFishList.addEventListener("click", async (e) => {
    const collectBtn = e.target.closest("button[data-pond-collect]");
    if (collectBtn) {
      try {
        const res = await api("/api/collect_fish", "POST", { fish_id: parseInt(collectBtn.dataset.pondCollect, 10) });
        if (res.is_golden) sfx.playGolden();
        else sfx.playHarvest();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }
    const feedBtn = e.target.closest("button[data-pond-feed]");
    if (feedBtn && !feedBtn.disabled) {
      try {
        const id = parseInt(feedBtn.dataset.pondFeed, 10);
        const res = await api("/api/feed_fish", "POST", { fish_id: id, food_type: feedBtn.dataset.food });
        sfx.playSplash();
        fishPond.spawnSplash(id);
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
    }
  });

  // Pest Alert HUD badge click -> walk straight to first infested plot!
  hudPestAlert.addEventListener("click", () => {
    if (!gameState || anyModalOpen()) return;
    const infested = gameState.plots.find((p) => p.has_pest);
    if (!infested) return;
    const { col, row } = farmMap.slotToTile(infested.slot_index);
    sfx.playClick();
    if (isPlotInReach(infested.slot_index)) {
      openPestModal(infested.slot_index);
    } else {
      player.setMoveTarget(col + 0.5, row + 0.5, REACH_TILES - 0.5, () => openPestModal(infested.slot_index));
      setStatus(`🏃 Đang chạy tới ô #${infested.slot_index + 1} bắt sâu cứu cây!`);
    }
  });

  // Pest Modal actions
  btnPestCatch.addEventListener("click", () => {
    if (pestGame.phase === "result") closePestModal();
    else pestGame.triggerCatch();
  });

  btnPestSpray.addEventListener("click", async () => {
    if (!pestGame.active || pestGame.slotIndex < 0) return;
    try {
      const slot = pestGame.slotIndex;
      const res = await api("/api/pesticide", "POST", { slot_index: slot });
      sfx.playSpray();
      closePestModal();
      spawnParticles(slot, "water");
      spawnFloatingText(slot, "🧴 Diệt sâu!", "#b8ebff");
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  });

  // Fishing Modal actions
  btnFishingAction.addEventListener("click", () => {
    if (fishingGame.phase === "result") {
      const rLvl = (gameState && gameState.player && gameState.player.rod_level) || 1;
      fishingGame.start(rLvl, gameState && gameState.rod_upgrades);
    } else {
      fishingGame.triggerAction();
    }
  });

  // Barn actions
  document.getElementById("btn-feed-all-feed").addEventListener("click", async () => {
    try {
      const res = await api("/api/feed_all", "POST", { food_type: "feed" });
      sfx.playFeed();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });
  document.getElementById("btn-feed-all-radish").addEventListener("click", async () => {
    try {
      const res = await api("/api/feed_all", "POST", { food_type: "radish" });
      sfx.playFeed();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });
  document.getElementById("btn-collect-all-animals").addEventListener("click", async () => {
    try {
      const res = await api("/api/collect_all_animals", "POST", {});
      if (res.golden_count > 0) sfx.playGolden();
      else sfx.playHarvest();
      applyState(res.state, res.message);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });
  document.getElementById("btn-barn-buy-more").addEventListener("click", () => {
    sfx.playClick();
    barnModal.classList.add("hidden");
    openShopModal("livestock");
  });

  barnAnimalList.addEventListener("click", async (e) => {
    const collectBtn = e.target.closest("button[data-barn-collect]");
    if (collectBtn) {
      try {
        const res = await api("/api/collect_animal", "POST", { animal_id: parseInt(collectBtn.dataset.barnCollect, 10) });
        if (res.is_golden) sfx.playGolden();
        else sfx.playHarvest();
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
      return;
    }
    const feedBtn = e.target.closest("button[data-barn-feed]");
    if (feedBtn && !feedBtn.disabled) {
      try {
        const id = parseInt(feedBtn.dataset.barnFeed, 10);
        const res = await api("/api/feed_animal", "POST", { animal_id: id, food_type: feedBtn.dataset.food });
        sfx.playFeed();
        herd.spawnHearts(id, 4);
        applyState(res.state, res.message);
      } catch (err) { sfx.playError(); setStatus(err.message); }
    }
  });

  // Wardrobe
  function openWardrobeModal() {
    highlightWardrobeSelection();
    wardrobeModal.classList.remove("hidden");
  }
  function highlightWardrobeSelection() {
    document.querySelectorAll("[data-wardrobe-gender]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.wardrobeGender === player.gender);
    });
  }
  document.querySelectorAll("[data-wardrobe-gender]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        const res = await api("/api/profile", "POST", { gender: btn.dataset.wardrobeGender });
        sfx.playWardrobe();
        applyState(res.state, res.message);
        wardrobeModal.classList.add("hidden");
      } catch (err) { sfx.playError(); setStatus(err.message); }
    });
  });

  document.querySelectorAll("[data-gender]").forEach((btn) => {
    btn.addEventListener("click", () => {
      registerGender = btn.dataset.gender;
      document.querySelectorAll("[data-gender]").forEach((b) => {
        b.classList.toggle("active", b.dataset.gender === registerGender);
      });
    });
  });

  // Toolbar
  function selectTool(tool) {
    selectedTool = tool;
    sfx.playClick();
    document.querySelectorAll(".tool-btn").forEach((b) => {
      b.classList.toggle("active", b.dataset.tool === tool);
    });
  }
  document.querySelectorAll(".tool-btn").forEach((btn) => {
    btn.addEventListener("click", () => selectTool(btn.dataset.tool));
  });

  function toggleMapModal() {
    if (!gameState) return;
    sfx.playClick();
    mapModal.classList.toggle("hidden");
  }

  function toggleStatsModal() {
    if (!gameState) return;
    sfx.playClick();
    if (statsModal.classList.contains("hidden")) openStatsModal();
    else statsModal.classList.add("hidden");
  }

  btnTruck.addEventListener("click", () => {
    const liveShip = getLiveShipment();
    if (liveShip && liveShip.arrived) claimShipmentPayout();
    else { sfx.playClick(); openShippingModal(); }
  });
  btnFestival.addEventListener("click", toggleFestivalModal);
  btnOrders.addEventListener("click", toggleOrdersModal);
  btnNpcs.addEventListener("click", toggleNpcModal);
  btnPets.addEventListener("click", togglePetsModal);
  btnWorkshop.addEventListener("click", toggleWorkshopModal);
  btnDebts.addEventListener("click", toggleDebtModal);
  btnHire.addEventListener("click", toggleHireModal);
  btnCompendium.addEventListener("click", toggleCompendiumModal);
  btnStats.addEventListener("click", toggleStatsModal);

  function syncSoundButtons(on) {
    btnSound.textContent = on ? "🔊" : "🔇";
    btnTitleSound.textContent = on ? "🔊" : "🔇";
  }
  btnSound.addEventListener("click", () => syncSoundButtons(sfx.toggle()));
  btnTitleSound.addEventListener("click", () => syncSoundButtons(sfx.toggle()));

  function leaveTitleScreen(forceAuth = false) {
    if (titleScreen.classList.contains("hidden") || titleScreen.classList.contains("fade-out")) return;
    sfx.playStartJingle();
    titleScreen.classList.add("fade-out");
    setTimeout(() => {
      titleScreen.classList.add("hidden");
      titleScreen.classList.remove("fade-out");
      titleScene.active = false;
      if (!forceAuth && pendingSessionState) {
        const st = pendingSessionState;
        pendingSessionState = null;
        enterGame(st);
      } else {
        if (forceAuth) {
          pendingSessionState = null;
          token = "";
          localStorage.removeItem("pg_token");
        }
        refreshAuthBackupNotice();
        authScreen.classList.remove("hidden");
      }
    }, 300);
  }

  function showTitleScreen() {
    titleScene.active = true;
    authScreen.classList.add("hidden");
    gameShell.classList.add("hidden");
    titleScreen.classList.remove("fade-out");
    titleScreen.classList.remove("hidden");
    if (pendingSessionState) {
      btnTitleStart.textContent = `▶ TIẾP TỤC VỀ QUÊ (${pendingSessionState.username})`;
      btnTitleSwitch.classList.remove("hidden");
    } else {
      btnTitleStart.textContent = "▶ BẮT ĐẦU VỀ QUÊ";
      btnTitleSwitch.classList.add("hidden");
    }
  }

  btnTitleStart.addEventListener("click", () => leaveTitleScreen(false));
  btnTitleSwitch.addEventListener("click", () => leaveTitleScreen(true));
  btnBackTitle.addEventListener("click", () => { sfx.playClick(); showTitleScreen(); });

  btnTime.addEventListener("click", () => {
    timeModeIdx = (timeModeIdx + 1) % TIME_MODES.length;
    localStorage.setItem("pg_time_mode", String(timeModeIdx));
    btnTime.textContent = TIME_MODES[timeModeIdx].label;
    sfx.playClick();
  });
  btnMap.addEventListener("click", toggleMapModal);
  document.getElementById("minimap-box").addEventListener("click", toggleMapModal);
  btnOpenVisit.addEventListener("click", () => { sfx.playClick(); openVisitModal(); });
  btnOpenFair.addEventListener("click", () => { sfx.playClick(); openFairModal(); });
  hudTraderBadge.addEventListener("click", () => { sfx.playClick(); openFairModal("trader"); });
  document.getElementById("btn-open-shop").addEventListener("click", () => { sfx.playClick(); openShopModal(activeMarketTab); });
  document.getElementById("btn-close-shop").addEventListener("click", () => { sfx.playClick(); shopModal.classList.add("hidden"); });
  document.getElementById("btn-close-barn").addEventListener("click", () => { sfx.playClick(); barnModal.classList.add("hidden"); });
  document.getElementById("btn-close-pond").addEventListener("click", () => { sfx.playClick(); pondModal.classList.add("hidden"); });
  document.getElementById("btn-close-fishing").addEventListener("click", () => { sfx.playClick(); closeFishingModal(); });
  document.getElementById("btn-close-pest").addEventListener("click", () => { sfx.playClick(); closePestModal(); });
  hudEventBadge.addEventListener("click", () => { sfx.playClick(); openEventModal(); });
  document.getElementById("btn-close-event").addEventListener("click", () => { sfx.playClick(); eventModal.classList.add("hidden"); });
  eventModal.addEventListener("click", (e) => { if (e.target === eventModal) eventModal.classList.add("hidden"); });
  btnEventChoiceA.addEventListener("click", () => submitEventChoice("a"));
  btnEventChoiceB.addEventListener("click", () => submitEventChoice("b"));
  btnEventChoiceC.addEventListener("click", () => submitEventChoice("c"));

  debtStartupBox.addEventListener("click", async (e) => {
    const btn = e.target.closest("#btn-upgrade-startup");
    if (!btn || btn.disabled) return;
    try {
      const res = await api("/api/upgrade_startup", "POST", {});
      sfx.playStartupUpgrade();
      spawnParticlesAt(player.x * TILE_PX, player.y * TILE_PX - 12, "golden");
      spawnFloatingTextWorld(player.x * TILE_PX, player.y * TILE_PX - 22, "🚀 KHỞI NGHIỆP THĂNG HẠNG!", "#ffe866");
      applyState(res.state, res.message);
    } catch (err) {
      sfx.playError();
      setStatus(err.message);
    }
  });
  document.getElementById("btn-close-shipping").addEventListener("click", () => { sfx.playClick(); shippingModal.classList.add("hidden"); });
  document.getElementById("btn-close-festival").addEventListener("click", () => { sfx.playClick(); festivalModal.classList.add("hidden"); });
  document.getElementById("btn-close-orders").addEventListener("click", () => { sfx.playClick(); ordersModal.classList.add("hidden"); });
  document.getElementById("btn-close-npc").addEventListener("click", () => { sfx.playClick(); npcModal.classList.add("hidden"); });
  document.getElementById("btn-close-fair").addEventListener("click", () => { sfx.playClick(); fairModal.classList.add("hidden"); });
  document.getElementById("btn-close-visit").addEventListener("click", () => { sfx.playClick(); visitModal.classList.add("hidden"); });
  document.getElementById("btn-close-hire").addEventListener("click", () => { sfx.playClick(); hireModal.classList.add("hidden"); });
  btnBackup.addEventListener("click", () => { sfx.playClick(); openBackupModal(); });
  document.getElementById("btn-close-backup").addEventListener("click", () => { sfx.playClick(); backupModal.classList.add("hidden"); });
  backupModal.addEventListener("click", (e) => { if (e.target === backupModal) backupModal.classList.add("hidden"); });
  btnBackupSaveNow.addEventListener("click", () => saveCloudBackupToLocal(false));
  btnBackupRestoreLocal.addEventListener("click", async () => {
    const bk = readLocalBackup();
    if (!bk) { sfx.playError(); setStatus("Không tìm thấy bản sao lưu trong máy!"); return; }
    try {
      const res = await api("/api/import_save", "POST", { save: bk });
      sfx.playFestivalWin();
      backupModal.classList.add("hidden");
      applyState(res.state, res.message, true);
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });
  btnBackupDownload.addEventListener("click", async () => {
    try {
      const res = await api("/api/export_save", "GET");
      if (!res || !res.save) return;
      localStorage.setItem(CLOUD_BACKUP_KEY, JSON.stringify(res.save));
      const blob = new Blob([JSON.stringify(res.save, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `pixel-garden-${(gameState && gameState.username) || "save"}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      sfx.playCoin();
      renderBackupModal();
      setStatus("⬇️ Đã tải file sao lưu nông trại (.json) về máy!");
    } catch (err) { sfx.playError(); setStatus(err.message); }
  });
  btnBackupUploadTrigger.addEventListener("click", () => { backupFileInput.value = ""; backupFileInput.click(); });
  backupFileInput.addEventListener("change", async () => {
    const file = backupFileInput.files && backupFileInput.files[0];
    if (!file) return;
    try {
      const txt = (await file.text()).replace(/^\uFEFF/, "").trim();
      const saveObj = JSON.parse(txt);
      const res = await api("/api/import_save", "POST", { save: saveObj });
      localStorage.setItem(CLOUD_BACKUP_KEY, JSON.stringify(saveObj));
      sfx.playFestivalWin();
      backupModal.classList.add("hidden");
      applyState(res.state, res.message, true);
    } catch (err) {
      sfx.playError();
      setStatus(err.message || "File sao lưu không hợp lệ!");
    }
  });
  document.getElementById("btn-close-pets").addEventListener("click", () => { sfx.playClick(); petsModal.classList.add("hidden"); });
  document.getElementById("btn-close-workshop").addEventListener("click", () => { sfx.playClick(); workshopModal.classList.add("hidden"); });
  document.getElementById("btn-close-debt").addEventListener("click", () => { sfx.playClick(); debtModal.classList.add("hidden"); });
  document.getElementById("btn-close-compendium").addEventListener("click", () => { sfx.playClick(); compendiumModal.classList.add("hidden"); });
  compendiumModal.addEventListener("click", (e) => { if (e.target === compendiumModal) compendiumModal.classList.add("hidden"); });
  document.getElementById("btn-close-stats").addEventListener("click", () => { sfx.playClick(); statsModal.classList.add("hidden"); });
  document.getElementById("btn-close-wardrobe").addEventListener("click", () => { sfx.playClick(); wardrobeModal.classList.add("hidden"); });
  document.getElementById("btn-close-map").addEventListener("click", toggleMapModal);

  shopModal.addEventListener("click", (e) => { if (e.target === shopModal) shopModal.classList.add("hidden"); });
  barnModal.addEventListener("click", (e) => { if (e.target === barnModal) barnModal.classList.add("hidden"); });
  pondModal.addEventListener("click", (e) => { if (e.target === pondModal) pondModal.classList.add("hidden"); });
  fishingModal.addEventListener("click", (e) => { if (e.target === fishingModal) closeFishingModal(); });
  pestModal.addEventListener("click", (e) => { if (e.target === pestModal) closePestModal(); });
  shippingModal.addEventListener("click", (e) => { if (e.target === shippingModal) shippingModal.classList.add("hidden"); });
  festivalModal.addEventListener("click", (e) => { if (e.target === festivalModal) festivalModal.classList.add("hidden"); });
  ordersModal.addEventListener("click", (e) => { if (e.target === ordersModal) ordersModal.classList.add("hidden"); });
  npcModal.addEventListener("click", (e) => { if (e.target === npcModal) npcModal.classList.add("hidden"); });
  fairModal.addEventListener("click", (e) => { if (e.target === fairModal) fairModal.classList.add("hidden"); });
  visitModal.addEventListener("click", (e) => { if (e.target === visitModal) visitModal.classList.add("hidden"); });
  hireModal.addEventListener("click", (e) => { if (e.target === hireModal) hireModal.classList.add("hidden"); });
  petsModal.addEventListener("click", (e) => { if (e.target === petsModal) petsModal.classList.add("hidden"); });
  workshopModal.addEventListener("click", (e) => { if (e.target === workshopModal) workshopModal.classList.add("hidden"); });
  debtModal.addEventListener("click", (e) => { if (e.target === debtModal) debtModal.classList.add("hidden"); });
  statsModal.addEventListener("click", (e) => { if (e.target === statsModal) statsModal.classList.add("hidden"); });
  wardrobeModal.addEventListener("click", (e) => { if (e.target === wardrobeModal) wardrobeModal.classList.add("hidden"); });
  mapModal.addEventListener("click", (e) => { if (e.target === mapModal) mapModal.classList.add("hidden"); });

  window.addEventListener("keydown", (e) => {
    if (!titleScreen.classList.contains("hidden")) {
      if (e.code === "Enter" || e.code === "Space") {
        e.preventDefault();
        leaveTitleScreen(false);
      }
      return;
    }
    if (!authScreen.classList.contains("hidden")) return;

    // Never hijack hotkeys while typing inside an input/textarea/select!
    const activeTag = e.target && e.target.tagName;
    if (activeTag === "INPUT" || activeTag === "TEXTAREA" || activeTag === "SELECT") {
      if (e.key === "Escape") e.target.blur();
      return;
    }

    // Pest Mini-game active keys
    if (!pestModal.classList.contains("hidden")) {
      if (e.key === "Escape") {
        closePestModal();
        return;
      }
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (pestGame.phase === "result") closePestModal();
        else pestGame.triggerCatch();
      }
      return;
    }

    // Fishing Mini-game active keys
    if (!fishingModal.classList.contains("hidden")) {
      if (e.key === "Escape") {
        closeFishingModal();
        return;
      }
      if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        if (fishingGame.phase === "result") {
          const rLvl = (gameState && gameState.player && gameState.player.rod_level) || 1;
          fishingGame.start(rLvl, gameState && gameState.rod_upgrades);
        } else {
          fishingGame.triggerAction();
        }
      }
      return;
    }

    if (e.key === "Escape") {
      shopModal.classList.add("hidden");
      barnModal.classList.add("hidden");
      pondModal.classList.add("hidden");
      shippingModal.classList.add("hidden");
      festivalModal.classList.add("hidden");
      ordersModal.classList.add("hidden");
      npcModal.classList.add("hidden");
      fairModal.classList.add("hidden");
      visitModal.classList.add("hidden");
      petsModal.classList.add("hidden");
      workshopModal.classList.add("hidden");
      debtModal.classList.add("hidden");
      compendiumModal.classList.add("hidden");
      statsModal.classList.add("hidden");
      wardrobeModal.classList.add("hidden");
      eventModal.classList.add("hidden");
      mapModal.classList.add("hidden");
      return;
    }

    const noOtherModal = (skip) => {
      const list = [shopModal, barnModal, pondModal, shippingModal, festivalModal, ordersModal, npcModal, fairModal, visitModal, hireModal, backupModal, petsModal, workshopModal, debtModal, compendiumModal, eventModal, statsModal, wardrobeModal, mapModal];
      return list.every((m) => m === skip || m.classList.contains("hidden"));
    };

    if (e.code === "KeyM" && noOtherModal(mapModal)) {
      e.preventDefault();
      toggleMapModal();
      return;
    }
    if (e.code === "KeyL" && noOtherModal(festivalModal)) {
      e.preventDefault();
      toggleFestivalModal();
      return;
    }
    if (e.code === "KeyQ" && noOtherModal(ordersModal)) {
      e.preventDefault();
      toggleOrdersModal();
      return;
    }
    if (e.code === "KeyN" && noOtherModal(npcModal)) {
      e.preventDefault();
      toggleNpcModal();
      return;
    }
    if (e.code === "KeyU" && noOtherModal(fairModal)) {
      e.preventDefault();
      toggleFairModal();
      return;
    }
    if (e.code === "KeyY" && noOtherModal(visitModal)) {
      e.preventDefault();
      toggleVisitModal();
      return;
    }
    if (e.code === "KeyH" && noOtherModal(hireModal)) {
      e.preventDefault();
      toggleHireModal();
      return;
    }
    if (e.code === "KeyP" && noOtherModal(petsModal)) {
      e.preventDefault();
      togglePetsModal();
      return;
    }
    if (e.code === "KeyC" && noOtherModal(workshopModal)) {
      e.preventDefault();
      toggleWorkshopModal();
      return;
    }
    if (e.code === "KeyG" && noOtherModal(debtModal)) {
      e.preventDefault();
      toggleDebtModal();
      return;
    }
    if (e.code === "KeyB" && noOtherModal(compendiumModal)) {
      e.preventDefault();
      toggleCompendiumModal();
      return;
    }
    if (e.code === "KeyJ" && noOtherModal(compendiumModal)) {
      e.preventDefault();
      sfx.playClick();
      if (compendiumModal.classList.contains("hidden")) openCompendiumModal("daily");
      else if (activeCompTab !== "daily") setCompTab("daily");
      else compendiumModal.classList.add("hidden");
      return;
    }
    if (e.code === "KeyK" && noOtherModal(statsModal)) {
      e.preventDefault();
      toggleStatsModal();
      return;
    }
    if (e.code === "KeyT" && noOtherModal(shippingModal)) {
      e.preventDefault();
      if (!shippingModal.classList.contains("hidden")) shippingModal.classList.add("hidden");
      else { sfx.playClick(); openShippingModal(); }
      return;
    }
    if (e.code === "KeyV" && noOtherModal(eventModal)) {
      e.preventDefault();
      if (!eventModal.classList.contains("hidden")) eventModal.classList.add("hidden");
      else { sfx.playClick(); openEventModal(); }
      return;
    }
    if (e.code === "KeyF" && noOtherModal(null)) {
      e.preventDefault();
      openFishingModal();
      return;
    }

    if (anyModalOpen()) return;

    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) {
      e.preventDefault();
      player.keys.add(e.code);
      return;
    }

    if (e.code === "KeyE" || e.code === "Space") {
      e.preventDefault();
      handleKeyInteract();
      return;
    }

    if (e.key === "1") selectTool("seed_radish");
    if (e.key === "2") selectTool("seed_carrot");
    if (e.key === "3") selectTool("seed_strawberry");
    if (e.key === "4") selectTool("seed_pumpkin");
    if (e.key === "5") selectTool("water");
    if (e.key === "6") selectTool("harvest");
    if (e.key === "7") selectTool("fertilizer");
    if (e.key === "8") selectTool("shovel");
    if (e.key === "9") selectTool("feed");
    if (e.key === "0") selectTool("rod");
    if (e.code === "KeyX") selectTool("pesticide");
  });

  window.addEventListener("keyup", (e) => player.keys.delete(e.code));
  window.addEventListener("blur", () => player.keys.clear());

  canvas.addEventListener("mousedown", (e) => {
    if (e.button !== 0 || anyModalOpen()) return;
    isDragging = true;
    draggedSlots.clear();
    const { col, row } = clientToWorldTile(e.clientX, e.clientY);
    const slot = farmMap.tileToSlot(col, row);
    if (slot >= 0) draggedSlots.add(slot);
    handleWorldClick(e.clientX, e.clientY);
  });

  window.addEventListener("mouseup", () => {
    isDragging = false;
    draggedSlots.clear();
  });

  canvas.addEventListener("mousemove", (e) => {
    if (!gameState || anyModalOpen()) {
      tooltip.classList.add("hidden");
      hoveredTruck = false;
      hoveredFishId = -1;
      return;
    }
    const { col, row, tx, ty } = clientToWorldTile(e.clientX, e.clientY);
    const frameRect = canvas.parentElement.getBoundingClientRect();

    const hoveredP = companionPets.findAtWorldTile(tx, ty);
    if (hoveredP) {
      hoveredPetType = hoveredP.pet_type;
      hoveredTruck = false;
      hoveredFishId = -1;
      hoveredAnimalId = -1;
      hoveredSlot = -1;
      tooltip.style.left = `${Math.min(frameRect.width - 210, e.clientX - frameRect.left + 14)}px`;
      tooltip.style.top = `${Math.max(8, e.clientY - frameRect.top - 10)}px`;
      tooltip.classList.remove("hidden");
      return;
    }
    hoveredPetType = null;

    if (truck.isPointInside(tx, ty)) {
      hoveredTruck = true;
      hoveredFishId = -1;
      hoveredAnimalId = -1;
      hoveredSlot = -1;
      tooltip.style.left = `${Math.min(frameRect.width - 220, e.clientX - frameRect.left + 14)}px`;
      tooltip.style.top = `${Math.max(8, e.clientY - frameRect.top - 10)}px`;
      tooltip.classList.remove("hidden");
      return;
    }
    hoveredTruck = false;

    const hoveredF = fishPond.findAtWorldTile(tx, ty);
    if (hoveredF) {
      hoveredFishId = hoveredF.id;
      hoveredAnimalId = -1;
      hoveredSlot = -1;
      tooltip.style.left = `${Math.min(frameRect.width - 210, e.clientX - frameRect.left + 14)}px`;
      tooltip.style.top = `${Math.max(8, e.clientY - frameRect.top - 10)}px`;
      tooltip.classList.remove("hidden");
      return;
    }
    hoveredFishId = -1;

    const hoveredA = herd.findAtWorldTile(tx, ty);
    if (hoveredA) {
      hoveredAnimalId = hoveredA.id;
      hoveredSlot = -1;
      tooltip.style.left = `${Math.min(frameRect.width - 210, e.clientX - frameRect.left + 14)}px`;
      tooltip.style.top = `${Math.max(8, e.clientY - frameRect.top - 10)}px`;
      tooltip.classList.remove("hidden");
      return;
    }

    hoveredAnimalId = -1;
    hoveredSlot = farmMap.tileToSlot(col, row);

    if (hoveredSlot >= 0) {
      tooltip.style.left = `${Math.min(frameRect.width - 190, e.clientX - frameRect.left + 14)}px`;
      tooltip.style.top = `${Math.max(8, e.clientY - frameRect.top - 10)}px`;
      tooltip.classList.remove("hidden");

      if (isDragging && !draggedSlots.has(hoveredSlot) && isPlotInReach(hoveredSlot)) {
        draggedSlots.add(hoveredSlot);
        executePlotAction(hoveredSlot, true);
      }
    } else {
      tooltip.classList.add("hidden");
    }
  });

  canvas.addEventListener("mouseleave", () => {
    hoveredSlot = -1;
    hoveredAnimalId = -1;
    hoveredFishId = -1;
    hoveredPetType = null;
    hoveredTruck = false;
    tooltip.classList.add("hidden");
  });

  // Auth handlers
  function setAuthMode(mode) {
    authMode = mode;
    tabLogin.classList.toggle("active", mode === "login");
    tabRegister.classList.toggle("active", mode === "register");
    registerGenderWrap.classList.toggle("hidden", mode !== "register");
    authSubmit.textContent = mode === "login" ? "Vào Nông Trại" : "Tạo Tài Khoản & Vào Nông Trại";
    authError.classList.add("hidden");
  }

  tabLogin.addEventListener("click", () => setAuthMode("login"));
  tabRegister.addEventListener("click", () => setAuthMode("register"));

  authForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    authError.classList.add("hidden");
    const username = authUser.value.trim();
    const password = authPass.value;
    try {
      const endpoint = authMode === "login" ? "/api/login" : "/api/register";
      const payload = authMode === "register"
        ? { username, password, gender: registerGender }
        : { username, password };
      const res = await api(endpoint, "POST", payload);
      token = res.token;
      localStorage.setItem("pg_token", token);
      sfx.playHarvest();
      enterGame(res.state);
    } catch (err) {
      sfx.playError();
      authError.textContent = err.message;
      authError.classList.remove("hidden");
    }
  });

  async function handleLogout(callServer = true) {
    if (callServer && token) {
      try {
        await saveCloudBackupToLocal(true);
        await api("/api/position", "POST", { pos_x: player.x, pos_y: player.y, facing: player.facing });
        await api("/api/logout", "POST");
      } catch (_) {}
    }
    token = "";
    localStorage.removeItem("pg_token");
    gameState = null;
    player.keys.clear();
    player.clearMoveTarget();
    closeFishingModal();
    closePestModal();
    prevPestCount = 0;
    lastNotifiedEventKey = null;
    if (syncTimer) clearInterval(syncTimer);
    if (backupTimer) clearInterval(backupTimer);
    backupModal.classList.add("hidden");
    shopModal.classList.add("hidden");
    barnModal.classList.add("hidden");
    pondModal.classList.add("hidden");
    shippingModal.classList.add("hidden");
    festivalModal.classList.add("hidden");
    ordersModal.classList.add("hidden");
    npcModal.classList.add("hidden");
    fairModal.classList.add("hidden");
    visitModal.classList.add("hidden");
    petsModal.classList.add("hidden");
    currentNeighborSnap = null;
    workshopModal.classList.add("hidden");
    debtModal.classList.add("hidden");
    compendiumModal.classList.add("hidden");
    eventModal.classList.add("hidden");
    statsModal.classList.add("hidden");
    wardrobeModal.classList.add("hidden");
    mapModal.classList.add("hidden");
    prevReadyCraftCount = 0;
    prevReadyPetGiftCount = 0;
    lastNotifiedSeasonKey = null;
    pendingSessionState = null;
    showTitleScreen();
  }

  document.getElementById("btn-logout").addEventListener("click", () => handleLogout(true));

  function enterGame(state) {
    authScreen.classList.add("hidden");
    gameShell.classList.remove("hidden");
    applyState(state, `Chào mừng ${state.username} đến với v23.1 — Nhấn [H] Thuê Nông Dân / Sinh Viên Làm Thêm & Thanh Menu 5×2 Rộng Rãi!`, true);
    if (syncTimer) clearInterval(syncTimer);
    syncTimer = setInterval(async () => {
      if (!token) return;
      try {
        const res = await api("/api/state");
        applyState(res.state, "", false);
      } catch (_) {}
    }, 5000);
    if (backupTimer) clearInterval(backupTimer);
    backupTimer = setInterval(() => {
      if (token && gameState) saveCloudBackupToLocal(true);
    }, 45000);
  }

  async function boot() {
    initIcons();
    showTitleScreen();
    requestAnimationFrame(loop);

    if (token) {
      try {
        const res = await api("/api/state");
        pendingSessionState = res.state;
        if (!titleScreen.classList.contains("hidden")) {
          btnTitleStart.textContent = `▶ TIẾP TỤC VỀ QUÊ (${res.state.username})`;
          btnTitleSwitch.classList.remove("hidden");
        }
      } catch (_) {
        localStorage.removeItem("pg_token");
        token = "";
        pendingSessionState = null;
      }
    }
  }

  boot();
})();
