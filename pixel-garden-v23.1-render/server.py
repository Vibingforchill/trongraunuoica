import argparse
import gzip
import hashlib
import json
import signal
import math
import mimetypes
import os
import random
import secrets
import shutil
import sqlite3
import sys
import threading
import time
import webbrowser
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
DATA_DIR = os.environ.get("DATA_DIR", "").strip()
if os.environ.get("DB_PATH", "").strip():
    DB_PATH = os.environ.get("DB_PATH", "").strip()
elif DATA_DIR:
    os.makedirs(DATA_DIR, exist_ok=True)
    DB_PATH = os.path.join(DATA_DIR, "garden.db")
else:
    DB_PATH = os.path.join(BASE_DIR, "garden.db")

IS_RENDER = bool(os.environ.get("RENDER") or os.environ.get("RENDER_EXTERNAL_URL"))
IS_PERSISTENT_STORAGE = bool(DATA_DIR or os.environ.get("DB_PATH", "").strip())
DB_WRITE_LOCK = threading.RLock()
SAVE_SCHEMA_VERSION = "v23.1"
SAVE_CHECKSUM_SALT = "pixel-garden-cloud-save-v23"

REQUIRED_PUBLIC_FILES = [
    "index.html",
    "style.css",
    "textures.js",
    "map.js",
    "player.js",
    "animals.js",
    "pond.js",
    "fishing.js",
    "pest.js",
    "pet.js",
    "truck.js",
    "weather.js",
    "title.js",
    "minimap.js",
    "sound.js",
    "game.js",
]

STARTER_PLOT_COUNT = 12
MAP_COLS = 40
MAP_ROWS = 30
DEFAULT_SPAWN_X = 18.5
DEFAULT_SPAWN_Y = 9.5
VALID_GENDERS = {"male", "female"}
VALID_FACINGS = {"down", "up", "left", "right"}

MARKET_CYCLE_SEC = 120.0
HOT_BONUS_RATE = 0.25
FERTILIZER_PRICE = 15
FERTILIZER_SPEED_MULT = 2.0
FEED_PRICE = 10
FISH_FEED_PRICE = 12
VEG_FEED_SPEED_MULT = 1.5

# v14 Pest Attack, Pesticide & Harvest Bonus Seed Drop
PESTICIDE_PRICE = 18
PEST_EAT_DURATION = 50.0
PEST_SPAWN_CHANCE_PER_SEC = 0.008
PEST_MISS_PENALTY_SEC = 10.0
BONUS_SEED_CHANCE = 0.06
FAST_PEST_MODE = False
PENDING_PEST_ALERTS = {}

# v15 Seasonal Hazards, Scarecrows & Greenhouse
HEATWAVE_WATER_DRAIN_MULT = 2.0   # Summer sunny dries outdoor soil 2x faster
WINTER_FROST_GROW_MULT = 0.65     # Winter frost slows outdoor crop growth by -35%
SCARECROW_PEST_REDUCTION = 0.65   # Scarecrow reduces pest spawn chance by 65%
GREENHOUSE_SLOTS = list(range(36, 44))

# v16 Random Student Story Events & Post-Graduation Green Startup (Endgame)
FAST_EVENT_MODE = False
EVENT_INTERVAL_MIN = 180.0
EVENT_INTERVAL_MAX = 250.0
EVENT_LIFETIME_SEC = 90.0
FLASH_TRADER_DURATION = 60.0
FLASH_TRADER_MULT = 1.8
LUCK_BUFF_DURATION = 120.0
LUCK_BUFF_BONUS = 0.15
ACTIVE_EVENTS = {}
NEXT_EVENT_AT = {}

STARTUP_TIERS = {
    0: {"name": "Chưa khởi nghiệp", "sell_bonus": 0.0, "gold_bonus": 0.0, "next_price": 1200},
    1: {"name": "🌿 CEO Nông Trại Xanh", "sell_bonus": 0.10, "gold_bonus": 0.0, "next_price": 2500},
    2: {"name": "🏡 Chủ Biệt Thự Mái Vàng", "sell_bonus": 0.20, "gold_bonus": 0.05, "next_price": 5000},
    3: {"name": "👑 Chủ Tịch Tập Đoàn Rau Cá", "sell_bonus": 0.30, "gold_bonus": 0.10, "next_price": None},
}

RANDOM_EVENT_POOL = [
    {
        "key": "ktx_friends",
        "icon": "🎒",
        "title": "Bạn Cùng Phòng KTX Về Quê Chơi!",
        "desc": "Mấy đứa bạn cùng phòng KTX vừa thi xong rủ nhau bắt xe về quê thăm vườn rau của bạn. Cả đám đang đói meo!",
        "choice_a_label": "🍲 Đãi bạn (3 Củ Cải Đỏ hoặc 40 xu)",
        "choice_a_desc": "Nhận +120 xu góp vui & 🍀 Buff May Mắn (+15% Vàng 120s)!",
        "choice_b_label": "🧊 Mời trà đá tâm sự chuyện học lại",
        "choice_b_desc": "Miễn phí • Nhận +35 xu & +2 túi Phân Bón.",
    },
    {
        "key": "flash_trader",
        "icon": "🚚",
        "title": "Thương Lái Tỉnh Ghé Cổng Làng!",
        "desc": "Một bác thương lái từ thành phố ghé ngang qua, muốn thu mua gấp một loại nông sản sạch với giá siêu cao!",
        "choice_a_label": "⚡ Mở phiên thu mua ×1.8 (60 giây)",
        "choice_a_desc": "1 loại rau bất kỳ được bán giá ×1.8 tại Chợ Làng trong 60s!",
        "choice_b_label": "🌱 Xin bác ít hạt giống mới",
        "choice_b_desc": "Nhận ngay +2 hạt Dâu Tây Ngọt & +1 bình Thuốc Trừ Sâu.",
    },
    {
        "key": "lecturer_visit",
        "icon": "👨‍🏫",
        "title": "Giảng Viên Gọi Điện Hỏi Thăm!",
        "desc": "Thầy chủ nhiệm gọi hỏi dạo này ở quê trồng rau nuôi cá thế nào, bao giờ quay lại trường trả nốt môn nợ.",
        "choice_a_label": "🎁 Gửi biếu thầy quà quê (2 Cà Rốt hoặc 50 xu)",
        "choice_a_desc": "Giảm 10% học phí cho môn nợ tiếp theo (nếu đã tốt nghiệp: +180 xu)!",
        "choice_b_label": "📚 Hứa cuối tuần em lên nộp bài",
        "choice_b_desc": "Miễn phí • Nhận +1 hạt Bí Ngô lấy động lực trả nợ.",
    },
    {
        "key": "meteor_shower",
        "icon": "🌠",
        "title": "Đêm Mưa Sao Băng Trên Đồng Quê!",
        "desc": "Bầu trời đêm nay trong vắt và có mưa sao băng hiếm gặp. Nghe đồn ước dưới sao băng sẽ gặp đại cát!",
        "choice_a_label": "✨ Mua bánh kẹo thức ngắm sao (20 xu)",
        "choice_a_desc": "Kích hoạt 🍀 Buff May Mắn (+15% Vàng 120s) & nhận +2 Phân Bón!",
        "choice_b_label": "😴 Đi ngủ sớm giữ sức làm vườn",
        "choice_b_desc": "Miễn phí • Tiết kiệm được +45 xu.",
    },
    {
        "key": "farmer_uncle",
        "icon": "👴",
        "title": "Bác Hàng Xóm Chia Sẻ Kinh Nghiệm!",
        "desc": "Bác Tư hàng xóm đi ngang qua thấy vườn rau của bạn xanh tốt, rủ bạn phụ dọn cỏ đầu ngõ rồi chỉ bí quyết diệt sâu.",
        "choice_a_label": "🤝 Phụ bác dọn cỏ (1 Phân Bón hoặc 15 xu)",
        "choice_a_desc": "Bác tặng lại +2 bình Thuốc Trừ Sâu & +60 xu!",
        "choice_b_label": "💬 Đứng nghe bác kể chuyện vụ mùa",
        "choice_b_desc": "Miễn phí • Bác dúi cho +3 hạt Củ Cải Đỏ.",
    },
    {
        "key": "typhoon_alert",
        "icon": "🌀",
        "title": "Cảnh Báo Bão Đổ Bộ Vào Làng!",
        "desc": "Đài phát thanh xã thông báo áp thấp nhiệt đới sắp đổ bộ, gió thổi vù vù ngoài cánh đồng. Bạn phải quyết định thật nhanh!",
        "choice_a_label": "🎋 Mua tre & bạt gia cố vườn (35 xu)",
        "choice_a_desc": "Tưới no 90s & bảo vệ phòng sâu cho toàn bộ cây đang trồng + tặng 1 Thuốc Sâu!",
        "choice_b_label": "🧺 Chạy ra đồng thu hoạch gấp",
        "choice_b_desc": "Miễn phí • Tự thu ngay toàn bộ rau chín (hoặc nhặt gỗ trôi +50 xu) & +2 Phân Bón!",
        "choice_c_label": "🏠 Sang phụ Bà Năm chằng lại mái nhà",
        "choice_c_desc": "Miễn phí • +20 thân thiết Bà Năm ❤️, +80 xu & +1 hạt Dâu Tây!",
    },
    {
        "key": "village_blackout",
        "icon": "⚡",
        "title": "Mất Điện Cả Xóm Giữa Đêm Hè!",
        "desc": "Trạm biến áp đầu làng nhảy aptomat, cả xóm tối om nóng hầm hập. Đúng lúc dân Kỹ thuật Máy tính thể hiện tay nghề!",
        "choice_a_label": "🔋 Đấu mạch LED ắc-quy tự chế (15 xu)",
        "choice_a_desc": "Cả xóm trầm trồ! Nhận +95 xu & +15 thân thiết Ông Bảy Sửa Xe ❤️!",
        "choice_b_label": "🏮 Rủ cả xóm ngồi hóng gió kể chuyện",
        "choice_b_desc": "Miễn phí • +10 thân thiết TẤT CẢ 5 dân làng ❤️ & 🍀 Buff May Mắn 90s!",
        "choice_c_label": "😴 Tranh thủ ngủ sớm lấy sức sáng làm vườn",
        "choice_c_desc": "Miễn phí • Tiết kiệm được +40 xu & nhận +2 túi Phân Bón.",
    },
    {
        "key": "pop_quiz_call",
        "icon": "💻",
        "title": "Thầy Gọi Vấn Đáp Online Bất Ngờ!",
        "desc": "Đang lấm lem bùn đất ngoài luống cải thì điện thoại réo: Thầy gọi kiểm tra tiến độ bài tập lớn qua video call!",
        "choice_a_label": "📶 Bật 4G giữa ruộng tự tin trả lời (Hên xui!)",
        "choice_a_desc": "65% trả lời mượt (-10% học phí / +150 xu); 35% rớt mạng nhẹ (+35 xu & +1 hạt Bí Ngô)!",
        "choice_b_label": "📱 Nhắn Bạn KTX nhắc bài qua Zalo",
        "choice_b_desc": "Miễn phí • +15 thân thiết Bạn KTX ❤️, nhận +75 xu & +1 Cà Rốt!",
        "choice_c_label": "📊 Xin thầy nộp báo cáo thực tế nông trại",
        "choice_c_desc": "Miễn phí • Thầy khen sáng tạo: +60 xu & +2 túi Phân Bón!",
    },
    {
        "key": "student_fair",
        "icon": "🎊",
        "title": "Hội Chợ Sinh Viên Khởi Nghiệp Nông Nghiệp!",
        "desc": "Trường đại học tổ chức ngày hội kết nối nông sản sạch, mời cựu sinh viên và các nhà vườn địa phương mang hàng lên giới thiệu.",
        "choice_a_label": "🧺 Mang đặc sản trưng bày (2 Cà Rốt hoặc 40 xu)",
        "choice_a_desc": "Mở phiên thu mua ×1.8 (75s) tại Chợ Làng & nhận +100 xu tài trợ!",
        "choice_b_label": "📣 Cùng Cô Giáo Thảo phát tờ rơi nông sản sạch",
        "choice_b_desc": "Miễn phí • +15 thân thiết Cô Giáo Thảo ❤️ & nhận +70 xu!",
        "choice_c_label": "🌱 Giao lưu xin mẫu hạt giống mới",
        "choice_c_desc": "Miễn phí • Nhận +2 hạt Dâu Tây Ngọt & +1 bình Thuốc Trừ Sâu!",
    },
]

# v20 Village NPC Friendship System (5 Hearts + Hidden Buffs + Branching Stories)
NPC_MAX_POINTS = 100
NPC_POINTS_PER_HEART = 20
NPC_DAILY_GIFT_LIMIT = 3
NPC_ORDER = ["ba_nam", "chu_tu", "co_thao", "ong_bay", "ban_ktx"]

NPC_PROFILES = {
    "ba_nam": {
        "name": "👵 Bà Năm Chợ Làng",
        "role": "Tiểu thương gạo cội Chợ Làng",
        "fav_items": ["crop_radish", "crop_strawberry", "dish_veggie_soup"],
        "fav_label": "Củ Cải Đỏ, Dâu Tây Ngọt, Canh Rau Củ",
        "perk_key": "shop_discount",
        "perk_per_heart": 0.02,
        "perk_label": "Giảm thêm giá mua Chợ Làng (-2% mỗi ❤️, tối đa -10%)",
        "m3_coins": 120, "m3_item": "seed_strawberry", "m3_qty": 2, "m3_label": "+120 xu & +2 hạt Dâu Tây",
        "m5_coins": 300, "m5_item": "dish_veggie_soup", "m5_qty": 2, "m5_label": "+300 xu & +2 Canh Rau Củ",
        "stories": {
            0: "“Cháu mới bỏ phố về quê hả? Cứ chịu khó vun đất, sạp bà lúc nào cũng để giá hữu nghị!”",
            1: "“Rau vườn cháu trồng giòn ngọt hẳn ra! Mấy bà trong xóm cứ hỏi bao giờ cháu cắt lứa mới.”",
            3: "“Cháu coi bà như người nhà đi. Hạt giống với phân bón bà bớt sát giá vốn cho cháu trả nợ môn!”",
            5: "“Cả cái chợ này ai cũng nể cháu! Mai mốt tốt nghiệp mở chuỗi rau sạch, nhớ cho bà làm cố vấn nha!”",
        },
    },
    "chu_tu": {
        "name": "🧑‍🍳 Chú Tư Quán Phở",
        "role": "Bếp trưởng quán phở & cao thủ câu cá",
        "fav_items": ["fish_carp", "fish_koi", "dish_fish_hotpot"],
        "fav_label": "Cá Chép Giòn, Cá Koi Vàng, Lẩu Cá Chép",
        "perk_key": "fishing_gold",
        "perk_per_heart": 0.015,
        "perk_label": "+1.5% Nông Sản Vàng & tăng tỉ lệ câu Cá Koi mỗi ❤️",
        "m3_coins": 150, "m3_item": "item_fish_feed", "m3_qty": 4, "m3_label": "+150 xu & +4 Cám Cá",
        "m5_coins": 350, "m5_item": "dish_fish_hotpot", "m5_qty": 2, "m5_label": "+350 xu & +2 Lẩu Cá Chép",
        "stories": {
            0: "“Hồi trẻ chú cũng mê câu cá ao Bắc lắm. Có con cá chép nào tươi nhớ ới quán chú nhé!”",
            1: "“Cá cháu nuôi thịt chắc ngọt quá trời! Chú chỉ cháu mẹo canh nhịp phao câu dễ trúng cá lớn.”",
            3: "“Quán chú nhờ mối cá vườn cháu mà đông nghịt khách! Chú truyền bí kíp chọn mồi gọi Cá Koi cho cháu luôn.”",
            5: "“Anh em chí cốt! Từ giờ hễ cháu ra cầu gỗ giật cần là cá vàng với kho báu tự tìm tới!”",
        },
    },
    "co_thao": {
        "name": "👩‍🏫 Cô Giáo Thảo",
        "role": "Giáo viên trường làng & cố vấn nông nghiệp",
        "fav_items": ["prod_milk", "art_cheese", "art_pumpkin_pie"],
        "fav_label": "Sữa Tươi, Phô Mai Sữa Bò, Bánh Bí Ngô",
        "perk_key": "grow_mult",
        "perk_per_heart": 0.03,
        "perk_label": "+3% tốc độ lớn Rau, Thú & Cá mỗi ❤️ (tối đa +15%)",
        "m3_coins": 150, "m3_item": "item_fertilizer", "m3_qty": 4, "m3_label": "+150 xu & +4 Phân Bón",
        "m5_coins": 360, "m5_item": "seed_pumpkin", "m5_qty": 3, "m5_label": "+360 xu & +3 hạt Bí Ngô",
        "stories": {
            0: "“Nghe nói cháu đang vừa làm vườn vừa ôn trả nợ môn? Cố gắng lên nhé, cô ủng hộ hết mình!”",
            1: "“Mấy em học sinh trường làng thích sữa và bánh bí ngô vườn cháu lắm. Cô có cuốn sách chăm cây tặng cháu nè.”",
            3: "“Cháu áp dụng khoa học vào làm nông bài bản ghê! Cả vườn rau lẫn chuồng trại đều lớn nhanh vượt trội.”",
            5: "“Cháu đúng là tấm gương vượt khó của cả xã! Trường làng muốn mời cháu về chia sẻ kinh nghiệm khởi nghiệp đó!”",
        },
    },
    "ong_bay": {
        "name": "🧔 Ông Bảy Sửa Xe",
        "role": "Thợ máy lão luyện & đầu mối xe tải chợ tỉnh",
        "fav_items": ["art_fish_sauce", "art_fabric", "prod_wool"],
        "fav_label": "Nước Mắm Cá Rô, Vải Len Cao Cấp, Len Cừu",
        "perk_key": "sell_mult",
        "perk_per_heart": 0.02,
        "perk_label": "+2% giá bán toàn bộ Nông Sản & Đặc Sản mỗi ❤️ (tối đa +10%)",
        "m3_coins": 160, "m3_item": "item_pesticide", "m3_qty": 3, "m3_label": "+160 xu & +3 Thuốc Trừ Sâu",
        "m5_coins": 400, "m5_item": "art_cheese", "m5_qty": 1, "m5_label": "+400 xu & +1 Phô Mai Sữa Bò",
        "stories": {
            0: "“Con xe tải của cháu máy móc còn ngon đấy! Khi nào rảnh ghé tiệm ông uống trà, bàn chuyện chở hàng tỉnh.”",
            1: "“Cháu học kỹ thuật có khác, chỉnh mạch robot với xe cộ gọn ơ! Ông giới thiệu mối lái trả giá cao cho.”",
            3: "“Mấy chủ vựa trên tỉnh khoái đặc sản vườn cháu lắm, ông bảo lãnh uy tín nên họ nâng giá thu mua liền!”",
            5: "“Ông coi cháu như truyền nhân! Nông sản vườn cháu giờ là thương hiệu VIP ở chợ tỉnh rồi!”",
        },
    },
    "ban_ktx": {
        "name": "🎒 Bạn Cùng Phòng KTX",
        "role": "Chiến hữu chạy deadline & Reviewer đơn hàng",
        "fav_items": ["crop_pumpkin", "crop_carrot", "dish_royal_feast"],
        "fav_label": "Bí Ngô, Cà Rốt, Mâm Cỗ Cá Koi",
        "perk_key": "order_bonus",
        "perk_per_heart": 0.03,
        "perk_label": "+3% tiền thưởng Đơn Đặt Hàng Dân Làng mỗi ❤️ (tối đa +15%)",
        "m3_coins": 140, "m3_item": "seed_carrot", "m3_qty": 4, "m3_label": "+140 xu & +4 hạt Cà Rốt",
        "m5_coins": 380, "m5_item": "dish_royal_feast", "m5_qty": 1, "m5_label": "+380 xu & +1 Mâm Cỗ Cá Koi",
        "stories": {
            0: "“Ê ông ơi, bỏ tui lại KTX gánh môn một mình mà về quê chill vậy hả? Gửi ít đồ ăn cứu đói coi!”",
            1: "“Cà rốt với bí ngô nhà ông ngon xỉu! Tui đăng review lên hội sinh viên, đơn hàng nổ ầm ầm luôn!”",
            3: "“Nhờ làm shipper gom đơn cho ông mà tui cũng có tiền đóng học phí rồi. Anh em mình cùng tốt nghiệp nhé!”",
            5: "“Huyền thoại KTX đây rồi! Ra trường nhớ tuyển tui làm Giám đốc Marketing cho Tập Đoàn Rau Cá nha bạn hiền!”",
        },
    },
}

# v21 Inter-Village Fair Market, Player-to-Player Gifting & Mystery Wandering Trader
TRADER_CYCLE_SEC = 150.0
FAIR_MAX_LISTINGS_PER_USER = 6
FAIR_FEE_RATE = 0.05
PLAYER_GIFT_DAILY_LIMIT = 5
PLAYER_GIFT_KARMA_COINS = 15

TRADER_DEAL_POOL = [
    {
        "deal_id": "bundle_fert_pest",
        "title": "🎒 Gói Vật Tư Thần Tốc",
        "desc": "3 túi Phân Bón ⚡ + 2 bình Thuốc Trừ Sâu 🛡️ (tiết kiệm 35%!)",
        "icon": "icon_fertilizer",
        "price": 52,
        "limit": 2,
        "rewards": [("item_fertilizer", 3), ("item_pesticide", 2)],
    },
    {
        "deal_id": "rare_strawberry_pack",
        "title": "🍓 Hạt Dâu Tây Tuyển Chọn (×4)",
        "desc": "Lô hạt giống Dâu Tây nhập vườn giá sỉ cực hời!",
        "icon": "strawberry_3",
        "price": 115,
        "limit": 2,
        "rewards": [("seed_strawberry", 4)],
    },
    {
        "deal_id": "rare_pumpkin_pack",
        "title": "🎃 Hạt Bí Ngô Khổng Lồ (×3)",
        "desc": "3 hạt Bí Ngô hạng nhất với giá ưu đãi thương lái.",
        "icon": "pumpkin_3",
        "price": 125,
        "limit": 2,
        "rewards": [("seed_pumpkin", 3)],
    },
    {
        "deal_id": "hotpot_special",
        "title": "🍲 Nồi Lẩu Cá Chép Bí Truyền",
        "desc": "Ăn ngay nhận +15% Nông Sản Vàng & +20% Tốc Độ Lớn (120s)!",
        "icon": "dish_fish_hotpot",
        "price": 135,
        "limit": 1,
        "rewards": [("dish_fish_hotpot", 1)],
    },
    {
        "deal_id": "royal_feast_special",
        "title": "👑 Mâm Cỗ Cá Koi Thượng Hạng",
        "desc": "Siêu buff +25% Chạy, +50% Lớn nhanh & +20% Vàng (150s)!",
        "icon": "dish_royal_feast",
        "price": 240,
        "limit": 1,
        "rewards": [("dish_royal_feast", 1)],
    },
    {
        "deal_id": "feed_combo",
        "title": "🌾 Combo Cám Chuồng & Cám Cá",
        "desc": "4 túi Cám Chăn Nuôi + 4 túi Cám Cá Viên giá hữu nghị!",
        "icon": "icon_fish_feed",
        "price": 62,
        "limit": 2,
        "rewards": [("item_feed", 4), ("item_fish_feed", 4)],
    },
    {
        "deal_id": "lucky_charm",
        "title": "🍀 Bùa May Mắn Thương Lái (120s)",
        "desc": "Kích hoạt ngay +15% tỉ lệ Nông Sản Vàng (×2 giá) trong 120 giây!",
        "icon": "icon_gold_star",
        "price": 90,
        "limit": 1,
        "luck_sec": 120.0,
        "rewards": [],
    },
    {
        "deal_id": "golden_radish_sample",
        "title": "✨ Củ Cải Đỏ Vàng Trưng Bày",
        "desc": "Món quý để dự thi Lễ Hội hoặc tặng Bà Năm (+35❤️ ngay lập tức)!",
        "icon": "radish_3",
        "is_golden": True,
        "price": 65,
        "limit": 2,
        "rewards": [("gold_crop_radish", 1)],
    },
]

TRADER_MYSTERY_BOX = {
    "deal_id": "mystery_box",
    "title": "🎁 Hộp Mù Thương Lái Bí Ẩn",
    "desc": "Mở ra quà ngẫu nhiên hiếm: Món Buff Bếp Quê, Hạt Bí Ngô/Dâu, Hàng Vàng ✨ hoặc Độc Đắc +180 xu!",
    "icon": "icon_chest",
    "is_golden": True,
    "price": 75,
    "limit": 2,
    "is_mystery": True,
}

# v22 Neighbor Farm Visiting, Helping & Guestbook Likes
VISIT_HELP_DAILY_LIMIT = 5
VISIT_LIKE_DAILY_LIMIT = 5
VISIT_WATER_REWARD = 20
VISIT_PEST_REWARD = 25
VISIT_LIKE_REWARD = 10
VISIT_WATER_MAX_SLOTS = 4

# v23 Hired Farmers & Part-time Student Workers (NPC + Real Players)
MAX_HIRED_WORKERS = 2
HIRED_WORKER_TICK_SEC = 10.0
HIRED_PLAYER_WAGE_SHARE = 0.60
PENDING_WORKER_ALERTS = {}

HIRED_DURATIONS = {
    "short": {"label": "Ca 5 phút", "sec": 300.0, "min": 5},
    "long": {"label": "Ca 15 phút", "sec": 900.0, "min": 15},
}

NPC_WORKER_CATALOG = {
    "sv_water": {
        "name": "💧 Đội Tưới Cây KTX",
        "short_name": "SV Tưới",
        "gender": "male",
        "role": "water",
        "role_label": "Tưới cây khô & Bắt sâu",
        "desc": "Tự động tưới ẩm tối đa 6 ô đất khô & diệt 1 con sâu mỗi 10 giây!",
        "short_price": 55,
        "long_price": 140,
    },
    "sv_harvest": {
        "name": "🧺 Team Gặt Đêm KTX",
        "short_name": "SV Gặt",
        "gender": "female",
        "role": "harvest",
        "role_label": "Thu hoạch rau chín vào kho",
        "desc": "Tự động thu hoạch tối đa 6 ô rau chín mỗi 10s (vẫn giữ tỉ lệ Vàng ✨ & rớt hạt 🌱)!",
        "short_price": 75,
        "long_price": 185,
    },
    "sv_plant": {
        "name": "🌱 CLB Nông Nghiệp Trẻ",
        "short_name": "SV Gieo",
        "gender": "female",
        "role": "plant",
        "role_label": "Gieo hạt vào ô trống",
        "desc": "Tự động lấy hạt trong kho gieo tối đa 6 ô đất trống mỗi 10 giây!",
        "short_price": 65,
        "long_price": 160,
    },
    "sv_livestock": {
        "name": "🐄 Tổ Chăn Nuôi & Ao Cá",
        "short_name": "SV Chuồng",
        "gender": "male",
        "role": "livestock",
        "role_label": "Cho thú/cá ăn & Thu sản phẩm",
        "desc": "Tự rải Cám cho thú/cá đói & thu Trứng, Len, Sữa, Cá chín vào kho mỗi 10s!",
        "short_price": 80,
        "long_price": 195,
    },
}
NPC_WORKER_ORDER = ["sv_water", "sv_harvest", "sv_plant", "sv_livestock"]

PLAYER_HIRE_PRICES = {"short": 90, "long": 220}
PLAYER_HIRE_ROLES = {
    "allround": "🌟 Đa Năng (Tưới + Thu hoạch + Bắt sâu)",
    "water": "💧 Chuyên Tưới Cây & Bắt Sâu",
    "harvest": "🧺 Chuyên Thu Hoạch Rau Chín",
    "plant": "🌱 Chuyên Gieo Hạt Ô Trống",
    "livestock": "🐄 Chuyên Chăm Chuồng & Ao Cá",
}

# v17 Collection Compendium, Achievements & Farm Decorations
DECORATION_KEYS = [
    "decor_flower_arch",
    "decor_pond_bench",
    "decor_windmill",
    "decor_trophy_stand",
]
DECOR_SELL_BONUS_EACH = 0.02

COLLECTION_CATALOG = [
    # Crops (4)
    ("crop_radish", "crop"), ("crop_carrot", "crop"), ("crop_strawberry", "crop"), ("crop_pumpkin", "crop"),
    # Livestock & Fish (6)
    ("prod_egg", "animal_fish"), ("prod_wool", "animal_fish"), ("prod_milk", "animal_fish"),
    ("fish_perch", "animal_fish"), ("fish_carp", "animal_fish"), ("fish_koi", "animal_fish"),
    # Artisan & Dishes (7)
    ("art_fish_sauce", "kitchen"), ("art_fabric", "kitchen"), ("art_cheese", "kitchen"), ("art_pumpkin_pie", "kitchen"),
    ("dish_veggie_soup", "kitchen"), ("dish_fish_hotpot", "kitchen"), ("dish_royal_feast", "kitchen"),
    # Golden Editions (14)
    ("gold_crop_radish", "golden"), ("gold_crop_carrot", "golden"), ("gold_crop_strawberry", "golden"), ("gold_crop_pumpkin", "golden"),
    ("gold_prod_egg", "golden"), ("gold_prod_wool", "golden"), ("gold_prod_milk", "golden"),
    ("gold_fish_perch", "golden"), ("gold_fish_carp", "golden"), ("gold_fish_koi", "golden"),
    ("gold_art_fish_sauce", "golden"), ("gold_art_fabric", "golden"), ("gold_art_cheese", "golden"), ("gold_art_pumpkin_pie", "golden"),
]
COLLECTION_KEYS_SET = {k for k, _ in COLLECTION_CATALOG}

ACHIEVEMENTS = [
    {
        "key": "first_harvest",
        "icon": "🌱",
        "title": "Nông Dân Tập Sự",
        "desc": "Thu hoạch tổng cộng 10 cây rau củ.",
        "metric": "crops_harvested",
        "target": 10,
        "reward_coins": 60,
        "bonus_item": "item_fertilizer",
        "bonus_qty": 2,
        "reward_label": "+60 xu & +2 Phân Bón",
    },
    {
        "key": "golden_hand",
        "icon": "✨",
        "title": "Bàn Tay Vàng",
        "desc": "Thu hoạch 5 Nông Sản Vàng (×2 giá).",
        "metric": "golden_harvested",
        "target": 5,
        "reward_coins": 150,
        "bonus_item": "seed_strawberry",
        "bonus_qty": 2,
        "reward_label": "+150 xu & +2 hạt Dâu Tây",
    },
    {
        "key": "pest_hunter",
        "icon": "🐛",
        "title": "Khắc Tinh Sâu Bọ",
        "desc": "Bắt hoặc diệt 5 con sâu ăn lá cứu cây.",
        "metric": "pests_caught",
        "target": 5,
        "reward_coins": 120,
        "bonus_item": "item_pesticide",
        "bonus_qty": 2,
        "reward_label": "+120 xu & +2 Thuốc Trừ Sâu",
    },
    {
        "key": "fisher_king",
        "icon": "🎣",
        "title": "Cần Thủ Ao Bắc",
        "desc": "Câu thành công 5 con cá ở Cầu Gỗ.",
        "metric": "fish_caught",
        "target": 5,
        "reward_coins": 150,
        "bonus_item": "item_fish_feed",
        "bonus_qty": 2,
        "reward_label": "+150 xu & +2 Cám Cá",
    },
    {
        "key": "chef_master",
        "icon": "🍳",
        "title": "Đầu Bếp Bếp Quê",
        "desc": "Chế biến hoặc nấu 5 món ở Xưởng Bếp Quê.",
        "metric": "items_crafted",
        "target": 5,
        "reward_coins": 180,
        "bonus_item": "dish_veggie_soup",
        "bonus_qty": 1,
        "reward_label": "+180 xu & +1 Canh Rau Củ",
    },
    {
        "key": "order_hero",
        "icon": "📋",
        "title": "Shipper Cả Xóm",
        "desc": "Giao hoàn thành 5 đơn đặt hàng dân làng.",
        "metric": "orders_completed",
        "target": 5,
        "reward_coins": 200,
        "bonus_item": "seed_pumpkin",
        "bonus_qty": 2,
        "reward_label": "+200 xu & +2 hạt Bí Ngô",
    },
    {
        "key": "event_social",
        "icon": "✨",
        "title": "Sinh Viên Hòa Đồng",
        "desc": "Xử lý 3 Sự Kiện Ngẫu Nhiên của sinh viên.",
        "metric": "events_resolved",
        "target": 3,
        "reward_coins": 150,
        "bonus_item": "item_fertilizer",
        "bonus_qty": 2,
        "reward_label": "+150 xu & +2 Phân Bón",
    },
    {
        "key": "collector_10",
        "icon": "📖",
        "title": "Nhà Sưu Tập Nông Sản",
        "desc": "Khám phá ít nhất 10 món trong Sổ Tay Bộ Sưu Tập.",
        "metric": "collection_count",
        "target": 10,
        "reward_coins": 250,
        "bonus_item": "seed_pumpkin",
        "bonus_qty": 3,
        "reward_label": "+250 xu & +3 hạt Bí Ngô",
    },
]
ACHIEVEMENT_MAP = {a["key"]: a for a in ACHIEVEMENTS}

# v18 Daily Quests & Daily Bonus Chest
DAILY_QUEST_TEMPLATES = [
    {
        "key": "dq_harvest",
        "icon": "🥕",
        "title": "Thu Hoạch Trong Ngày",
        "desc": "Thu hoạch tổng cộng 6 cây rau củ bất kỳ.",
        "target": 6,
        "reward_coins": 80,
        "bonus_item": "item_fertilizer",
        "bonus_qty": 2,
        "reward_label": "+80 xu & +2 Phân Bón",
    },
    {
        "key": "dq_care",
        "icon": "💧",
        "title": "Chăm Chỉ Làm Vườn",
        "desc": "Tưới nước, cho thú/cá ăn hoặc chế biến bếp 4 lần.",
        "target": 4,
        "reward_coins": 90,
        "bonus_item": "seed_carrot",
        "bonus_qty": 2,
        "reward_label": "+90 xu & +2 hạt Cà Rốt",
    },
    {
        "key": "dq_earn",
        "icon": "💰",
        "title": "Doanh Thu Hôm Nay",
        "desc": "Kiếm tổng cộng 150 xu từ bán hàng, đơn làng hoặc lễ hội.",
        "target": 150,
        "reward_coins": 100,
        "bonus_item": "item_pesticide",
        "bonus_qty": 1,
        "reward_label": "+100 xu & +1 Thuốc Trừ Sâu",
    },
]
DAILY_QUEST_MAP = {q["key"]: q for q in DAILY_QUEST_TEMPLATES}
DAILY_CHEST_COINS = 200
DAILY_CHEST_ITEM = "dish_veggie_soup"
DAILY_CHEST_QTY = 1

# v19 Automation Helpers (Intern & LM358 Sensor Robot)
INTERN_INTERVAL_SEC = 18.0
ROBOT_INTERVAL_SEC = 12.0
ROBOT_MAX_WATER_PER_TICK = 4
PENDING_HELPER_ALERTS = {}

# v8 Weather Cycle: 135s Sunny + 45s Gentle Rain (auto-waters all plots!)
WEATHER_CYCLE_SEC = 180.0
RAIN_START_SEC = 135.0
RAIN_DURATION_SEC = WEATHER_CYCLE_SEC - RAIN_START_SEC
WEATHER_TIME_OFFSET = 0.0

# v8 Harvest Combo tracker
COMBO_WINDOW_SEC = 3.5
COMBO_STATE = {}

# v9 Fishing Mini-game anti-spam cooldown
FISHING_COOLDOWN_SEC = 2.0
LAST_FISH_CATCH = {}

# v12 Village Orders & Companion Pets constants
MAX_ACTIVE_ORDERS = 3
ORDER_DURATION_SEC = 600.0
ORDER_REROLL_COST = 20
ORDER_STREAK_STEP = 3
ORDER_STREAK_BONUS_COINS = 80
PET_GIFT_INTERVAL_SEC = 45.0
PET_PAT_COOLDOWN_SEC = 8.0
PET_MAX_HEARTS = 5

# v13 Four Seasons & Seasonal Harvest Festival
SEASON_DURATION_SEC = 180.0
SEASON_TIME_OFFSET = 0.0
SEASON_ORDER = ["spring", "summer", "autumn", "winter"]
SEASONS = {
    "spring": {
        "name": "Mùa Xuân",
        "short": "Xuân",
        "icon": "🌸",
        "buff_label": "🌸 Xuân: Rau củ lớn nhanh +25% (Dâu Tây thêm +25%!)",
        "crop_grow_mult": 1.25,
        "animal_fish_grow_mult": 1.0,
        "golden_bonus": 0.0,
        "sell_mult": 1.0,
        "festival_title": "🌸 Hội Hoa Xuân & Dâu Tây",
        "festival_theme_desc": "Ưu tiên Rau Củ (+40% điểm • Dâu Tây thưởng thêm +25 điểm!)",
    },
    "summer": {
        "name": "Mùa Hạ",
        "short": "Hạ",
        "icon": "☀️",
        "buff_label": "☀️ Hạ: Ao Cá & Chuồng Trại lớn nhanh +25%",
        "crop_grow_mult": 1.0,
        "animal_fish_grow_mult": 1.25,
        "golden_bonus": 0.0,
        "sell_mult": 1.0,
        "festival_title": "☀️ Lễ Hội Thủy Sản & Chăn Nuôi",
        "festival_theme_desc": "Ưu tiên Cá Tươi & Trứng/Len/Sữa (+40% điểm!)",
    },
    "autumn": {
        "name": "Mùa Thu",
        "short": "Thu",
        "icon": "🍂",
        "buff_label": "🍂 Thu: +10% tỉ lệ Nông Sản Vàng (×2 giá)",
        "crop_grow_mult": 1.0,
        "animal_fish_grow_mult": 1.0,
        "golden_bonus": 0.10,
        "sell_mult": 1.0,
        "festival_title": "🍂 Hội Thu Hoạch Vàng",
        "festival_theme_desc": "Ưu tiên Nông Sản Vàng (✨) hoặc Bí Ngô (+40% điểm!)",
    },
    "winter": {
        "name": "Mùa Đông",
        "short": "Đông",
        "icon": "❄️",
        "buff_label": "❄️ Đông: +20% Giá Bán toàn bộ Nông Sản & Đặc Sản!",
        "crop_grow_mult": 1.0,
        "animal_fish_grow_mult": 1.0,
        "golden_bonus": 0.0,
        "sell_mult": 1.20,
        "festival_title": "❄️ Tiệc Bếp Quê Mùa Đông",
        "festival_theme_desc": "Ưu tiên Đặc Sản Bếp Quê (Phô Mai, Bánh Bí Ngô, Vải Len, Nước Mắm) hoặc Cá Koi/Sữa (+40% điểm!)",
    },
}

CROPS = {
    "radish": {
        "name": "Củ Cải Đỏ",
        "seed_price": 10,
        "sell_price": 22,
        "grow_time": 20.0,
    },
    "carrot": {
        "name": "Cà Rốt",
        "seed_price": 25,
        "sell_price": 55,
        "grow_time": 45.0,
    },
    "strawberry": {
        "name": "Dâu Tây Ngọt",
        "seed_price": 40,
        "sell_price": 95,
        "grow_time": 60.0,
        "favorite_season": "spring",
    },
    "pumpkin": {
        "name": "Bí Ngô",
        "seed_price": 60,
        "sell_price": 140,
        "grow_time": 90.0,
    },
}

CROP_ORDER = ["radish", "carrot", "strawberry", "pumpkin"]

ANIMALS = {
    "chicken": {
        "name": "Gà Mái",
        "buy_price": 80,
        "product_key": "egg",
        "product_name": "Trứng Gà",
        "sell_price": 30,
        "prod_time": 30.0,
        "fed_duration": 60.0,
    },
    "sheep": {
        "name": "Cừu Trắng",
        "buy_price": 180,
        "product_key": "wool",
        "product_name": "Len Cừu",
        "sell_price": 75,
        "prod_time": 55.0,
        "fed_duration": 80.0,
    },
    "cow": {
        "name": "Bò Sữa",
        "buy_price": 320,
        "product_key": "milk",
        "product_name": "Sữa Tươi",
        "sell_price": 145,
        "prod_time": 85.0,
        "fed_duration": 100.0,
    },
}

PRODUCT_TO_ANIMAL = {cfg["product_key"]: k for k, cfg in ANIMALS.items()}
PRODUCT_ORDER = ["egg", "wool", "milk"]

FISH_TYPES = {
    "perch": {
        "name": "Cá Rô Đồng",
        "buy_price": 75,
        "sell_price": 35,
        "prod_time": 32.0,
        "fed_duration": 65.0,
        "catch_weight": 55,
    },
    "carp": {
        "name": "Cá Chép Giòn",
        "buy_price": 170,
        "sell_price": 82,
        "prod_time": 55.0,
        "fed_duration": 85.0,
        "catch_weight": 32,
    },
    "koi": {
        "name": "Cá Koi Vàng",
        "buy_price": 340,
        "sell_price": 165,
        "prod_time": 85.0,
        "fed_duration": 105.0,
        "catch_weight": 13,
    },
}

FISH_ORDER = ["perch", "carp", "koi"]

# v11 ARTISAN WORKSHOP & COUNTRY KITCHEN RECIPES
RECIPES = {
    "fish_sauce": {
        "name": "Nước Mắm Cá Rô",
        "category": "artisan",
        "output_key": "art_fish_sauce",
        "gold_output_key": "gold_art_fish_sauce",
        "sell_price": 155,
        "craft_time": 18.0,
        "ingredients": {"fish_perch": 2, "crop_radish": 1},
        "desc": "Ủ chượp truyền thống thơm lừng, bán rất được giá ở chợ tỉnh.",
    },
    "fabric": {
        "name": "Vải Len Cao Cấp",
        "category": "artisan",
        "output_key": "art_fabric",
        "gold_output_key": "gold_art_fabric",
        "sell_price": 225,
        "craft_time": 22.0,
        "ingredients": {"prod_wool": 2},
        "desc": "Dệt từ len cừu trắng mịn màng, tăng mạnh lợi nhuận chăn nuôi.",
    },
    "cheese": {
        "name": "Phô Mai Sữa Bò",
        "category": "artisan",
        "output_key": "art_cheese",
        "gold_output_key": "gold_art_cheese",
        "sell_price": 260,
        "craft_time": 25.0,
        "ingredients": {"prod_milk": 1, "prod_egg": 1},
        "desc": "Phô mai ủ vàng béo ngậy — đặc sản bán chạy số 1 trên Xe Vận Chuyển.",
    },
    "pumpkin_pie": {
        "name": "Bánh Bí Ngô Mật Ong",
        "category": "artisan",
        "output_key": "art_pumpkin_pie",
        "gold_output_key": "gold_art_pumpkin_pie",
        "sell_price": 460,
        "craft_time": 32.0,
        "ingredients": {"crop_pumpkin": 1, "prod_egg": 1, "prod_milk": 1},
        "desc": "Nướng thơm nức xóm, giá trị cao ngất ngưởng khi đạt phẩm chất Vàng ×2!",
    },
    "veggie_soup": {
        "name": "Canh Rau Củ Nóng",
        "category": "dish",
        "output_key": "dish_veggie_soup",
        "craft_time": 12.0,
        "ingredients": {"crop_radish": 2, "crop_carrot": 1},
        "desc": "Bát canh ngọt thanh giúp làm vườn thoăn thoắt không biết mệt.",
        "buff_duration": 90.0,
        "buff_label": "⚡ +25% Chạy Nhanh & 🚀 +35% Tốc Độ Lớn (90s)",
        "buff": {"speed_mult": 1.25, "grow_mult": 1.35, "golden_bonus": 0.0},
    },
    "fish_hotpot": {
        "name": "Lẩu Cá Chép Quê Hương",
        "category": "dish",
        "output_key": "dish_fish_hotpot",
        "craft_time": 16.0,
        "ingredients": {"fish_carp": 1, "crop_carrot": 1, "crop_radish": 1},
        "desc": "Nồi lẩu cá chép giòn đậm đà tăng vận may thu hoạch Vàng!",
        "buff_duration": 120.0,
        "buff_label": "✨ +15% Nông Sản Vàng & 🚀 +20% Tốc Độ Lớn (120s)",
        "buff": {"speed_mult": 1.10, "grow_mult": 1.20, "golden_bonus": 0.15},
    },
    "royal_feast": {
        "name": "Mâm Cỗ Cá Koi Đại Gia",
        "category": "dish",
        "output_key": "dish_royal_feast",
        "craft_time": 22.0,
        "ingredients": {"fish_koi": 1, "crop_pumpkin": 1, "prod_milk": 1},
        "desc": "Bữa tiệc hoàng gia siêu buff toàn diện cho cả nông trại!",
        "buff_duration": 150.0,
        "buff_label": "👑 +25% Chạy, +50% Tốc Độ Lớn & +20% Vàng (150s)",
        "buff": {"speed_mult": 1.25, "grow_mult": 1.50, "golden_bonus": 0.20},
    },
}

ARTISAN_ORDER = ["fish_sauce", "fabric", "cheese", "pumpkin_pie"]
DISH_ORDER = ["veggie_soup", "fish_hotpot", "royal_feast"]
RECIPE_ORDER = ARTISAN_ORDER + DISH_ORDER

# v12 COMPANION PETS
PET_TYPES = {
    "dog": {
        "name": "Cậu Vàng (Chó Giữ Vườn)",
        "short_name": "Cậu Vàng",
        "buy_price": 240,
        "perk_label": "📋 +10% Tiền thưởng Đơn Hàng Dân Làng & đào Kho Báu mỗi 45s",
        "desc": "Trung thành chạy theo khắp nông trại, đánh hơi đào xu & Phân Bón/hạt giống hiếm!",
        "order_bonus": 0.10,
        "golden_bonus": 0.0,
    },
    "cat": {
        "name": "Mèo Mướp (Mèo Chiêu Tài)",
        "short_name": "Mèo Mướp",
        "buy_price": 280,
        "perk_label": "✨ +5% Nông Sản Vàng (×2) & chiêu tài nhặt xu/cá mỗi 45s",
        "desc": "Mèo tam thể đáng yêu mang may mắn, tự vẫy tay gọi xu & bắt cá con tặng chủ!",
        "order_bonus": 0.0,
        "golden_bonus": 0.05,
    },
}
PET_ORDER = ["dog", "cat"]

# v12 VILLAGER NPCS FOR DAILY ORDERS
VILLAGER_NPCS = {
    "ba_nam": {"name": "👵 Bà Năm Chợ Làng", "quote": "Bà cần ít đồ tươi nấu bữa trưa cho mấy đứa cháu!"},
    "chu_tu": {"name": "🧑‍🍳 Chú Tư Quán Phở", "quote": "Quán chú hôm nay đông khách quá, giao gấp giùm chú nha!"},
    "co_thao": {"name": "👩‍🏫 Cô Giáo Thảo", "quote": "Trường làng chuẩn bị liên hoan cuối tuần, nhờ vườn cháu nhé!"},
    "ong_bay": {"name": "🧔 Ông Bảy Sửa Xe", "quote": "Sửa xong con xe tải rồi, để phần cho ông ít đặc sản quê!"},
    "ban_ktx": {"name": "🎒 Bạn Cùng Phòng KTX", "quote": "Cứu bồ mùa thi cuối kỳ với! Gửi lên ít nông sản chống đói đi bạn ơi!"},
}

# v10 UNIVERSITY COURSE DEBTS & PERMANENT BUFFS
COURSE_DEBTS = {
    "gt1": {
        "code": "MAT101",
        "name": "Giải Tích 1",
        "credits": 4,
        "quote": "Đạo hàm tới đâu, củ cải nảy mầm tới đó!",
        "coins": 300,
        "items": {"crop_radish": 5},
        "requires": [],
        "buff_label": "Giảm 15% giá Hạt Giống, Phân Bón & Cám",
        "buff_key": "shop_discount",
        "buff_value": 0.15,
    },
    "vldc": {
        "code": "PHY102",
        "name": "Vật Lý Đại Cương",
        "credits": 3,
        "quote": "Áp dụng định luật Newton để chạy thu hoạch nhanh hơn!",
        "coins": 700,
        "items": {"crop_carrot": 4, "prod_egg": 3},
        "requires": [],
        "buff_label": "Tốc độ chạy nhân vật +15% vĩnh viễn",
        "buff_key": "speed_mult",
        "buff_value": 1.15,
    },
    "nmlt": {
        "code": "CSE103",
        "name": "Nhập Môn Lập Trình",
        "credits": 3,
        "quote": "Tối ưu vòng lặp O(n) giúp cả vườn lớn nhanh bất ngờ!",
        "coins": 1500,
        "items": {"fish_perch": 4, "prod_wool": 3},
        "requires": [],
        "buff_label": "Tốc độ lớn Rau, Thú & Cá +20% vĩnh viễn",
        "buff_key": "grow_mult",
        "buff_value": 1.20,
    },
    "dtcb": {
        "code": "EEE201",
        "name": "Điện Tử Cơ Bản",
        "credits": 3,
        "quote": "Hàn mạch cảm biến độ ẩm & đèn chiếu sáng chuẩn xác!",
        "coins": 3200,
        "items": {"crop_pumpkin": 3, "prod_milk": 3, "fish_carp": 3},
        "requires": [],
        "buff_label": "Cộng +8% tỉ lệ Nông Sản Vàng (×2 giá)",
        "buff_key": "golden_bonus",
        "buff_value": 0.08,
    },
    "datn": {
        "code": "PRJ499",
        "name": "Đồ Án Tốt Nghiệp",
        "credits": 10,
        "quote": "Bảo vệ đồ án thành công — Cầm bằng đỏ về khoe cả xóm!",
        "coins": 6500,
        "items": {"fish_koi": 2, "crop_pumpkin": 5, "prod_milk": 3},
        "requires": ["gt1", "vldc", "nmlt", "dtcb"],
        "buff_label": "+15% Giá Bán Toàn Bộ Nông Sản & Bằng Tốt Nghiệp!",
        "buff_key": "sell_mult",
        "buff_value": 1.15,
    },
}

COURSE_ORDER = ["gt1", "vldc", "nmlt", "dtcb", "datn"]

ACADEMIC_TITLES = {
    0: "😰 Nợ 5 môn — Đang trốn về quê",
    1: "😅 Còn 4 môn nữa thôi",
    2: "💪 Còn 3 môn — Đang vào guồng",
    3: "🔥 Còn 2 môn — Thấy bờ rồi!",
    4: "📚 Chỉ còn Đồ Án Tốt Nghiệp!",
    5: "🎓 TÂN KỸ SƯ TRỒNG RAU NUÔI CÁ",
}

EXPANSION_ZONES = {
    "workshop": {
        "name": "Xưởng Chế Biến & Bếp Quê (2 Lò)",
        "desc": "Xây xưởng chế biến Phô Mai, Vải Len, Nước Mắm, Bánh Bí Ngô giá cao & nấu Canh Quê buff tốc độ (tặng 1 Canh Rau Nóng)!",
        "price": 260,
        "requires": None,
        "slots": [],
    },
    "workshop_2": {
        "name": "Nâng Cấp Bếp Quê (4 Lò • Nhanh +25%)",
        "desc": "Mở rộng Xưởng Bếp Quê lên 4 lò chế biến song song và rút ngắn 25% thời gian nấu/chế biến!",
        "price": 480,
        "requires": "workshop",
        "slots": [],
    },
    "north_pond": {
        "name": "Ao Cá Bắc (+6 cá & Mở Cần Câu)",
        "desc": "Cải tạo ao cá phía Bắc kèm cầu gỗ câu cá, tặng sẵn 1 Cá Rô Đồng + 3 túi Cám Cá & Cần Câu Tre!",
        "price": 180,
        "requires": None,
        "slots": [],
    },
    "north_pond_2": {
        "name": "Mở Rộng Ao Cá Bắc (Tối đa 12 cá)",
        "desc": "Đào sâu mở rộng Ao Cá phía Bắc, nâng sức chứa từ 6 lên 12 đàn cá.",
        "price": 420,
        "requires": "north_pond",
        "slots": [],
    },
    "west_pasture": {
        "name": "Chuồng Trại Tây (+6 thú & Tặng 1 Gà)",
        "desc": "Mở cổng sang bãi cỏ phía Tây, xây chuồng gỗ, máng cỏ và tặng kèm 1 Gà Mái + 3 túi Cám!",
        "price": 150,
        "requires": None,
        "slots": [],
    },
    "west_pasture_2": {
        "name": "Mở Rộng Chuồng Tây (Tối đa 12 thú)",
        "desc": "Nâng sức chứa Khu Chuồng Trại phía Tây từ 6 lên 12 con vật.",
        "price": 400,
        "requires": "west_pasture",
        "slots": [],
    },
    "east_1": {
        "name": "Lô Đất Đông 1 (+12 ô rau)",
        "desc": "Dỡ rào cỏ dại phía Đông, mở thêm 12 ô đất trồng rau mới (tổng 24 ô).",
        "price": 200,
        "requires": None,
        "slots": list(range(12, 24)),
    },
    "east_2": {
        "name": "Lô Đất Đông 2 (+12 ô rau)",
        "desc": "Mở rộng trọn vẹn khu Đông với thêm 12 ô đất trồng rau (tổng 36 ô).",
        "price": 500,
        "requires": "east_1",
        "slots": list(range(24, 36)),
    },
    "sprinkler_main": {
        "name": "💦 Vòi Tưới Tự Động — Vườn Chính",
        "desc": "Lắp vòi phun xoay tự động giữ ẩm 100% cho toàn bộ 12 ô Vườn Chính (kể cả khi thoát game)!",
        "price": 160,
        "requires": None,
        "slots": [],
    },
    "sprinkler_east_1": {
        "name": "💦 Vòi Tưới Tự Động — Lô Đông 1",
        "desc": "Lắp vòi phun xoay tự động giữ ẩm 100% cho toàn bộ 12 ô Lô Đất Đông 1!",
        "price": 240,
        "requires": "east_1",
        "slots": [],
    },
    "sprinkler_east_2": {
        "name": "💦 Vòi Tưới Tự Động — Lô Đông 2",
        "desc": "Lắp vòi phun xoay tự động giữ ẩm 100% cho toàn bộ 12 ô Lô Đất Đông 2!",
        "price": 320,
        "requires": "east_2",
        "slots": [],
    },
    "greenhouse": {
        "name": "🏡 Nhà Kính (+8 ô • Miễn sâu & thời tiết)",
        "desc": "Xây khu Nhà Kính phía Tây Bắc gồm 8 ô đất: miễn 100% sâu bệnh, chống Nắng Gắt & Sương Muối, luôn giữ khí hậu Mùa Xuân (+25% lớn, Dâu Tây thêm +25%)!",
        "price": 450,
        "requires": None,
        "slots": list(range(36, 44)),
    },
    "scarecrow_main": {
        "name": "🌾 Bù Nhìn Rơm — Vườn Chính",
        "desc": "Đặt Bù Nhìn Rơm cạnh Vườn Chính giúp giảm 65% tỉ lệ sâu ăn lá xuất hiện trên cả 12 ô!",
        "price": 150,
        "requires": None,
        "slots": [],
    },
    "scarecrow_east_1": {
        "name": "🌾 Bù Nhìn Rơm — Lô Đông 1",
        "desc": "Đặt Bù Nhìn Rơm cạnh Lô Đất Đông 1 giúp giảm 65% tỉ lệ sâu ăn lá xuất hiện!",
        "price": 210,
        "requires": "east_1",
        "slots": [],
    },
    "scarecrow_east_2": {
        "name": "🌾 Bù Nhìn Rơm — Lô Đông 2",
        "desc": "Đặt Bù Nhìn Rơm cạnh Lô Đất Đông 2 giúp giảm 65% tỉ lệ sâu ăn lá xuất hiện!",
        "price": 280,
        "requires": "east_2",
        "slots": [],
    },
    "intern_helper": {
        "name": "🧑‍🎓 Sinh Viên Thực Tập (Tự Bắt Sâu)",
        "desc": "Tuyển đàn em năm nhất về quê thực tập: định kỳ mỗi 18s tự động tuần vườn bắt 1 con sâu ăn lá giúp bạn!",
        "price": 320,
        "requires": None,
        "slots": [],
    },
    "farm_robot": {
        "name": "🤖 Robot Cảm Biến LM358 (Tự Tưới & Diệt Sâu)",
        "desc": "Nâng cấp thành Robot mạch LM358 tuần vườn mỗi 12s: tự tưới tới 4 ô cây khô & diệt sạch toàn bộ sâu ăn lá!",
        "price": 550,
        "requires": "intern_helper",
        "slots": [],
    },
    "stone_road": {
        "name": "Lát Đá Đường Làng",
        "desc": "Nâng cấp đường làng thành đường lát đá: chạy nhanh +22% và Xe Vận Chuyển giao hàng nhanh hơn 30%!",
        "price": 350,
        "requires": None,
        "slots": [],
    },
    "decor_flower_arch": {
        "name": "🌸 Trang Trí: Trụ Hoa Cổng Vườn",
        "desc": "Đặt 2 trụ hoa hồng rực rỡ hai bên cổng vào Vườn Chính (+2% giá bán toàn nông trại vĩnh viễn!).",
        "price": 180,
        "requires": None,
        "slots": [],
    },
    "decor_pond_bench": {
        "name": "🪑 Trang Trí: Ghế Gỗ Nghỉ Mát Ao Cá",
        "desc": "Đặt ghế gỗ thư giãn cạnh Cầu Gỗ Ao Cá Bắc (+2% giá bán toàn nông trại vĩnh viễn!).",
        "price": 220,
        "requires": None,
        "slots": [],
    },
    "decor_trophy_stand": {
        "name": "🏆 Trang Trí: Đài Cúp Vinh Danh",
        "desc": "Đặt Đài Cúp Vàng lấp lánh trước sân Nhà Gỗ (+2% giá bán toàn nông trại vĩnh viễn!).",
        "price": 300,
        "requires": None,
        "slots": [],
    },
    "decor_windmill": {
        "name": "🌬️ Trang Trí: Cối Xay Gió Mini",
        "desc": "Dựng Cối Xay Gió quay cánh hoạt hình trên đồi cỏ phía Bắc (+2% giá bán toàn nông trại vĩnh viễn!).",
        "price": 380,
        "requires": None,
        "slots": [],
    },
}

WATERING_UPGRADES = {
    1: {"name": "Bình Tưới Cấp 1", "duration": 30.0, "area": "1x1", "next_price": 150},
    2: {"name": "Bình Tưới Cấp 2", "duration": 50.0, "area": "1x1", "next_price": 380},
    3: {"name": "Bình Tưới Cấp 3 (2×2)", "duration": 65.0, "area": "2x2", "next_price": None},
}

BASKET_UPGRADES = {
    1: {"name": "Giỏ Thu Hoạch Cấp 1", "golden_chance": 0.12, "golden_pct": 12, "next_price": 220},
    2: {"name": "Giỏ Thu Hoạch Bạc Cấp 2", "golden_chance": 0.22, "golden_pct": 22, "next_price": 520},
    3: {"name": "Giỏ Thu Hoạch Vàng Cấp 3", "golden_chance": 0.35, "golden_pct": 35, "next_price": None},
}

ROD_UPGRADES = {
    1: {
        "name": "Cần Câu Tre Cấp 1",
        "zone_width": 0.24,
        "zone_pct": 24,
        "treasure_chance": 0.14,
        "treasure_pct": 14,
        "gold_bonus": 0.0,
        "next_price": 200,
    },
    2: {
        "name": "Cần Câu Carbon Cấp 2",
        "zone_width": 0.32,
        "zone_pct": 32,
        "treasure_chance": 0.24,
        "treasure_pct": 24,
        "gold_bonus": 0.10,
        "next_price": 480,
    },
    3: {
        "name": "Cần Câu Thần Cấp 3",
        "zone_width": 0.40,
        "zone_pct": 40,
        "treasure_chance": 0.36,
        "treasure_pct": 36,
        "gold_bonus": 0.20,
        "next_price": None,
    },
}

TRUCK_UPGRADES = {
    1: {
        "name": "Xe Tải Nông Trại Cấp 1",
        "capacity": 10,
        "bonus_rate": 0.15,
        "bonus_pct": 15,
        "trip_sec": 26.0,
        "stone_trip_sec": 18.0,
        "next_price": 300,
    },
    2: {
        "name": "Xe Tải Thùng Lớn Cấp 2",
        "capacity": 25,
        "bonus_rate": 0.20,
        "bonus_pct": 20,
        "trip_sec": 20.0,
        "stone_trip_sec": 14.0,
        "next_price": 650,
    },
    3: {
        "name": "Xe Tải Siêu Tốc Cấp 3",
        "capacity": 50,
        "bonus_rate": 0.25,
        "bonus_pct": 25,
        "trip_sec": 14.0,
        "stone_trip_sec": 10.0,
        "next_price": None,
    },
}

FARM_RANKS = [
    (0, "🌱 Tân Binh Làm Vườn"),
    (300, "🥕 Nông Dân Chăm Chỉ"),
    (1200, "🎣 Ngư Dân Vườn Rau"),
    (3500, "🧀 Nghệ Nhân Nông Sản"),
    (8000, "👑 Đại Gia Trồng Rau Nuôi Cá"),
]


def get_farm_rank(total_earned: int):
    cur_title = FARM_RANKS[0][1]
    next_threshold = None
    next_title = None
    for i, (thr, title) in enumerate(FARM_RANKS):
        if total_earned >= thr:
            cur_title = title
            if i + 1 < len(FARM_RANKS):
                next_threshold, next_title = FARM_RANKS[i + 1]
            else:
                next_threshold, next_title = None, None
    return {
        "title": cur_title,
        "next_threshold": next_threshold,
        "next_title": next_title,
    }


def get_weather_info(now: float):
    t = (now + WEATHER_TIME_OFFSET) % WEATHER_CYCLE_SEC
    is_raining = t >= RAIN_START_SEC
    if is_raining:
        remaining = round(WEATHER_CYCLE_SEC - t, 1)
        next_rain = 0.0
    else:
        remaining = round(RAIN_START_SEC - t, 1)
        next_rain = remaining
    return {
        "type": "rain" if is_raining else "sunny",
        "is_raining": is_raining,
        "remaining_sec": remaining,
        "next_rain_sec": next_rain,
        "cycle_sec": WEATHER_CYCLE_SEC,
        "rain_duration": RAIN_DURATION_SEC,
    }


def get_season_info(now: float):
    shifted = max(0.0, now + SEASON_TIME_OFFSET)
    season_index = int(shifted // SEASON_DURATION_SEC)
    key = SEASON_ORDER[season_index % 4]
    cfg = SEASONS[key]
    elapsed_in_season = shifted % SEASON_DURATION_SEC
    remaining = round(SEASON_DURATION_SEC - elapsed_in_season, 1)
    return {
        "key": key,
        "name": cfg["name"],
        "short": cfg["short"],
        "icon": cfg["icon"],
        "season_index": season_index,
        "year": (season_index // 4) + 1,
        "remaining_sec": remaining,
        "duration_sec": SEASON_DURATION_SEC,
        "buff_label": cfg["buff_label"],
        "crop_grow_mult": cfg["crop_grow_mult"],
        "animal_fish_grow_mult": cfg["animal_fish_grow_mult"],
        "golden_bonus": cfg["golden_bonus"],
        "sell_mult": cfg["sell_mult"],
        "festival_title": cfg["festival_title"],
        "festival_theme_desc": cfg["festival_theme_desc"],
    }


def calc_wet_seconds(t0: float, t1: float, water_until: float) -> float:
    if t1 <= t0:
        return 0.0
    wet_intervals = []
    if water_until > t0:
        wet_intervals.append((t0, min(t1, water_until)))

    scan_start = max(t0, t1 - 86400.0)
    k_start = int((scan_start + WEATHER_TIME_OFFSET) // WEATHER_CYCLE_SEC) - 1
    k_end = int((t1 + WEATHER_TIME_OFFSET) // WEATHER_CYCLE_SEC) + 1
    for k in range(k_start, k_end + 1):
        r_start = k * WEATHER_CYCLE_SEC + RAIN_START_SEC - WEATHER_TIME_OFFSET
        r_end = (k + 1) * WEATHER_CYCLE_SEC - WEATHER_TIME_OFFSET
        a = max(t0, r_start)
        b = min(t1, r_end)
        if b > a:
            wet_intervals.append((a, b))

    if not wet_intervals:
        return 0.0

    wet_intervals.sort()
    merged = [wet_intervals[0]]
    for a, b in wet_intervals[1:]:
        prev_a, prev_b = merged[-1]
        if a <= prev_b:
            merged[-1] = (prev_a, max(prev_b, b))
        else:
            merged.append((a, b))
    return sum(b - a for a, b in merged)


def get_db():
    db_dir = os.path.dirname(os.path.abspath(DB_PATH))
    if db_dir:
        os.makedirs(db_dir, exist_ok=True)
    conn = sqlite3.connect(DB_PATH, timeout=15.0)
    conn.row_factory = sqlite3.Row
    try:
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=5000")
    except Exception:
        pass
    return conn


def is_strict_int(val) -> bool:
    return isinstance(val, int) and not isinstance(val, bool)


def verify_public_files():
    missing = [
        name for name in REQUIRED_PUBLIC_FILES
        if not os.path.isfile(os.path.join(PUBLIC_DIR, name))
    ]
    if missing:
        print("[LOI] Thieu file giao dien trong thu muc 'public':", ", ".join(missing))
        print("Hay giai nen day du file .zip truoc khi chay game.")
        return False
    return True


def migrate_schema(conn):
    """Safely upgrade garden.db from v1..v11 to v12 without losing progress."""
    user_cols = {row["name"] for row in conn.execute("PRAGMA table_info(users)").fetchall()}
    user_migrations = [
        ("gender", "TEXT NOT NULL DEFAULT 'male'"),
        ("pos_x", f"REAL NOT NULL DEFAULT {DEFAULT_SPAWN_X}"),
        ("pos_y", f"REAL NOT NULL DEFAULT {DEFAULT_SPAWN_Y}"),
        ("facing", "TEXT NOT NULL DEFAULT 'down'"),
        ("watering_level", "INTEGER NOT NULL DEFAULT 1"),
        ("truck_level", "INTEGER NOT NULL DEFAULT 1"),
        ("basket_level", "INTEGER NOT NULL DEFAULT 1"),
        ("rod_level", "INTEGER NOT NULL DEFAULT 1"),
        ("food_buff_key", "TEXT DEFAULT NULL"),
        ("food_buff_until", "REAL NOT NULL DEFAULT 0"),
        ("tuition_discount", "REAL NOT NULL DEFAULT 0"),
        ("flash_item", "TEXT DEFAULT NULL"),
        ("flash_until", "REAL NOT NULL DEFAULT 0"),
        ("luck_buff_until", "REAL NOT NULL DEFAULT 0"),
        ("startup_level", "INTEGER NOT NULL DEFAULT 0"),
        ("helper_last_at", "REAL NOT NULL DEFAULT 0"),
    ]
    for col_name, col_def in user_migrations:
        if col_name not in user_cols:
            conn.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_def}")
            print(f"[MIGRATE] Da them cot '{col_name}' vao bang users (nang cap len v23.1).")

    plot_cols = {row["name"] for row in conn.execute("PRAGMA table_info(plots)").fetchall()}
    plot_migrations = [
        ("fertilized", "INTEGER NOT NULL DEFAULT 0"),
        ("protected", "INTEGER NOT NULL DEFAULT 0"),
        ("has_pest", "INTEGER NOT NULL DEFAULT 0"),
        ("pest_eat_at", "REAL NOT NULL DEFAULT 0"),
    ]
    for col_name, col_def in plot_migrations:
        if col_name not in plot_cols:
            conn.execute(f"ALTER TABLE plots ADD COLUMN {col_name} {col_def}")
            print(f"[MIGRATE] Da them cot '{col_name}' vao bang plots (nang cap len v23.1).")

    stat_cols = {row["name"] for row in conn.execute("PRAGMA table_info(user_stats)").fetchall()}
    stat_migrations = [
        ("fish_harvested", "INTEGER NOT NULL DEFAULT 0"),
        ("fish_caught", "INTEGER NOT NULL DEFAULT 0"),
        ("treasures_found", "INTEGER NOT NULL DEFAULT 0"),
        ("items_crafted", "INTEGER NOT NULL DEFAULT 0"),
        ("dishes_eaten", "INTEGER NOT NULL DEFAULT 0"),
        ("orders_completed", "INTEGER NOT NULL DEFAULT 0"),
        ("order_streak", "INTEGER NOT NULL DEFAULT 0"),
        ("pet_gifts_claimed", "INTEGER NOT NULL DEFAULT 0"),
        ("festival_trophies", "INTEGER NOT NULL DEFAULT 0"),
        ("festivals_joined", "INTEGER NOT NULL DEFAULT 0"),
        ("pests_caught", "INTEGER NOT NULL DEFAULT 0"),
        ("crops_lost", "INTEGER NOT NULL DEFAULT 0"),
        ("bonus_seeds_found", "INTEGER NOT NULL DEFAULT 0"),
        ("events_resolved", "INTEGER NOT NULL DEFAULT 0"),
        ("helper_actions", "INTEGER NOT NULL DEFAULT 0"),
        ("npc_gifts_given", "INTEGER NOT NULL DEFAULT 0"),
        ("fair_trades", "INTEGER NOT NULL DEFAULT 0"),
        ("player_gifts_sent", "INTEGER NOT NULL DEFAULT 0"),
        ("trader_buys", "INTEGER NOT NULL DEFAULT 0"),
        ("visits_helped", "INTEGER NOT NULL DEFAULT 0"),
        ("farm_likes_received", "INTEGER NOT NULL DEFAULT 0"),
        ("workers_hired", "INTEGER NOT NULL DEFAULT 0"),
        ("parttime_wages_earned", "INTEGER NOT NULL DEFAULT 0"),
    ]
    for col_name, col_def in stat_migrations:
        if col_name not in stat_cols:
            conn.execute(f"ALTER TABLE user_stats ADD COLUMN {col_name} {col_def}")
            print(f"[MIGRATE] Da them cot '{col_name}' vao bang user_stats (nang cap len v23.1).")

    conn.commit()


def init_db():
    conn = get_db()
    cur = conn.cursor()
    cur.executescript(
        f"""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            salt TEXT NOT NULL,
            coins INTEGER NOT NULL DEFAULT 50,
            gender TEXT NOT NULL DEFAULT 'male',
            pos_x REAL NOT NULL DEFAULT {DEFAULT_SPAWN_X},
            pos_y REAL NOT NULL DEFAULT {DEFAULT_SPAWN_Y},
            facing TEXT NOT NULL DEFAULT 'down',
            watering_level INTEGER NOT NULL DEFAULT 1,
            truck_level INTEGER NOT NULL DEFAULT 1,
            basket_level INTEGER NOT NULL DEFAULT 1,
            rod_level INTEGER NOT NULL DEFAULT 1,
            food_buff_key TEXT DEFAULT NULL,
            food_buff_until REAL NOT NULL DEFAULT 0,
            tuition_discount REAL NOT NULL DEFAULT 0,
            flash_item TEXT DEFAULT NULL,
            flash_until REAL NOT NULL DEFAULT 0,
            luck_buff_until REAL NOT NULL DEFAULT 0,
            startup_level INTEGER NOT NULL DEFAULT 0,
            helper_last_at REAL NOT NULL DEFAULT 0,
            created_at REAL NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL,
            created_at REAL NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS inventory (
            user_id INTEGER NOT NULL,
            item_key TEXT NOT NULL,
            quantity INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(user_id, item_key),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS plots (
            user_id INTEGER NOT NULL,
            slot_index INTEGER NOT NULL,
            crop_type TEXT,
            growth_sec REAL NOT NULL DEFAULT 0,
            water_until REAL NOT NULL DEFAULT 0,
            fertilized INTEGER NOT NULL DEFAULT 0,
            protected INTEGER NOT NULL DEFAULT 0,
            has_pest INTEGER NOT NULL DEFAULT 0,
            pest_eat_at REAL NOT NULL DEFAULT 0,
            last_updated REAL NOT NULL,
            PRIMARY KEY(user_id, slot_index),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS unlocked_zones (
            user_id INTEGER NOT NULL,
            zone_key TEXT NOT NULL,
            unlocked_at REAL NOT NULL,
            PRIMARY KEY(user_id, zone_key),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS animals (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            animal_type TEXT NOT NULL,
            prod_sec REAL NOT NULL DEFAULT 0,
            fed_until REAL NOT NULL DEFAULT 0,
            boosted INTEGER NOT NULL DEFAULT 0,
            last_updated REAL NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS fish_pond (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            fish_type TEXT NOT NULL,
            prod_sec REAL NOT NULL DEFAULT 0,
            fed_until REAL NOT NULL DEFAULT 0,
            boosted INTEGER NOT NULL DEFAULT 0,
            last_updated REAL NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS shipments (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            items_json TEXT NOT NULL,
            item_count INTEGER NOT NULL,
            base_value INTEGER NOT NULL,
            bonus_value INTEGER NOT NULL,
            total_payout INTEGER NOT NULL,
            depart_at REAL NOT NULL,
            return_at REAL NOT NULL,
            claimed INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS debts (
            user_id INTEGER NOT NULL,
            course_key TEXT NOT NULL,
            paid_at REAL NOT NULL,
            PRIMARY KEY(user_id, course_key),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS crafting_jobs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            recipe_key TEXT NOT NULL,
            started_at REAL NOT NULL,
            finish_at REAL NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS village_orders (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER NOT NULL,
            npc_key TEXT NOT NULL,
            tier TEXT NOT NULL,
            items_json TEXT NOT NULL,
            reward_coins INTEGER NOT NULL,
            bonus_item_key TEXT DEFAULT NULL,
            bonus_item_qty INTEGER NOT NULL DEFAULT 0,
            created_at REAL NOT NULL,
            expires_at REAL NOT NULL,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS pets (
            user_id INTEGER NOT NULL,
            pet_type TEXT NOT NULL,
            active INTEGER NOT NULL DEFAULT 1,
            hearts INTEGER NOT NULL DEFAULT 1,
            last_pet_at REAL NOT NULL DEFAULT 0,
            gift_ready_at REAL NOT NULL DEFAULT 0,
            PRIMARY KEY(user_id, pet_type),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS collections (
            user_id INTEGER NOT NULL,
            item_key TEXT NOT NULL,
            discovered_at REAL NOT NULL,
            PRIMARY KEY(user_id, item_key),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS daily_quests (
            user_id INTEGER NOT NULL,
            day_key TEXT NOT NULL,
            quest_key TEXT NOT NULL,
            progress INTEGER NOT NULL DEFAULT 0,
            claimed INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(user_id, day_key, quest_key),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS daily_chests (
            user_id INTEGER NOT NULL,
            day_key TEXT NOT NULL,
            claimed_at REAL NOT NULL,
            PRIMARY KEY(user_id, day_key),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS achievements (
            user_id INTEGER NOT NULL,
            ach_key TEXT NOT NULL,
            claimed_at REAL NOT NULL,
            PRIMARY KEY(user_id, ach_key),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS npc_friendship (
            user_id INTEGER NOT NULL,
            npc_key TEXT NOT NULL,
            points INTEGER NOT NULL DEFAULT 0,
            gifts_today INTEGER NOT NULL DEFAULT 0,
            last_gift_day TEXT NOT NULL DEFAULT '',
            claimed_3 INTEGER NOT NULL DEFAULT 0,
            claimed_5 INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(user_id, npc_key),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS trader_purchases (
            user_id INTEGER NOT NULL,
            cycle_id INTEGER NOT NULL,
            deal_id TEXT NOT NULL,
            count INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(user_id, cycle_id, deal_id),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS fair_listings (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            seller_id INTEGER NOT NULL,
            seller_name TEXT NOT NULL,
            item_key TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            total_price INTEGER NOT NULL,
            created_at REAL NOT NULL,
            FOREIGN KEY(seller_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS player_gifts (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            sender_id INTEGER NOT NULL,
            sender_name TEXT NOT NULL,
            receiver_id INTEGER NOT NULL,
            receiver_name TEXT NOT NULL,
            item_key TEXT NOT NULL,
            quantity INTEGER NOT NULL,
            note TEXT NOT NULL DEFAULT '',
            day_key TEXT NOT NULL DEFAULT '',
            claimed INTEGER NOT NULL DEFAULT 0,
            created_at REAL NOT NULL,
            FOREIGN KEY(sender_id) REFERENCES users(id),
            FOREIGN KEY(receiver_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS farm_likes (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            liker_id INTEGER NOT NULL,
            liker_name TEXT NOT NULL,
            target_id INTEGER NOT NULL,
            day_key TEXT NOT NULL,
            created_at REAL NOT NULL,
            UNIQUE(liker_id, target_id, day_key),
            FOREIGN KEY(liker_id) REFERENCES users(id),
            FOREIGN KEY(target_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS visit_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            visitor_id INTEGER NOT NULL,
            visitor_name TEXT NOT NULL,
            host_id INTEGER NOT NULL,
            action_type TEXT NOT NULL,
            detail TEXT NOT NULL DEFAULT '',
            note TEXT NOT NULL DEFAULT '',
            day_key TEXT NOT NULL DEFAULT '',
            created_at REAL NOT NULL,
            FOREIGN KEY(visitor_id) REFERENCES users(id),
            FOREIGN KEY(host_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS hired_workers (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            employer_id INTEGER NOT NULL,
            worker_type TEXT NOT NULL,
            worker_ref TEXT NOT NULL,
            worker_user_id INTEGER DEFAULT NULL,
            display_name TEXT NOT NULL,
            gender TEXT NOT NULL DEFAULT 'male',
            role TEXT NOT NULL,
            seed_crop TEXT DEFAULT NULL,
            started_at REAL NOT NULL,
            expires_at REAL NOT NULL,
            last_tick_at REAL NOT NULL,
            tasks_done INTEGER NOT NULL DEFAULT 0,
            wage_paid INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(employer_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS wage_logs (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            worker_user_id INTEGER NOT NULL,
            employer_name TEXT NOT NULL,
            role TEXT NOT NULL,
            duration_min INTEGER NOT NULL,
            earned_coins INTEGER NOT NULL,
            claimed INTEGER NOT NULL DEFAULT 0,
            created_at REAL NOT NULL,
            FOREIGN KEY(worker_user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS festival_entries (
            user_id INTEGER NOT NULL,
            season_index INTEGER NOT NULL,
            season_key TEXT NOT NULL,
            item_key TEXT NOT NULL,
            score INTEGER NOT NULL,
            medal TEXT NOT NULL,
            reward_coins INTEGER NOT NULL,
            submitted_at REAL NOT NULL,
            PRIMARY KEY(user_id, season_index),
            FOREIGN KEY(user_id) REFERENCES users(id)
        );

        CREATE TABLE IF NOT EXISTS user_stats (
            user_id INTEGER PRIMARY KEY,
            crops_harvested INTEGER NOT NULL DEFAULT 0,
            golden_harvested INTEGER NOT NULL DEFAULT 0,
            products_collected INTEGER NOT NULL DEFAULT 0,
            fish_harvested INTEGER NOT NULL DEFAULT 0,
            fish_caught INTEGER NOT NULL DEFAULT 0,
            treasures_found INTEGER NOT NULL DEFAULT 0,
            items_crafted INTEGER NOT NULL DEFAULT 0,
            dishes_eaten INTEGER NOT NULL DEFAULT 0,
            orders_completed INTEGER NOT NULL DEFAULT 0,
            order_streak INTEGER NOT NULL DEFAULT 0,
            pet_gifts_claimed INTEGER NOT NULL DEFAULT 0,
            festival_trophies INTEGER NOT NULL DEFAULT 0,
            festivals_joined INTEGER NOT NULL DEFAULT 0,
            pests_caught INTEGER NOT NULL DEFAULT 0,
            crops_lost INTEGER NOT NULL DEFAULT 0,
            bonus_seeds_found INTEGER NOT NULL DEFAULT 0,
            events_resolved INTEGER NOT NULL DEFAULT 0,
            helper_actions INTEGER NOT NULL DEFAULT 0,
            npc_gifts_given INTEGER NOT NULL DEFAULT 0,
            fair_trades INTEGER NOT NULL DEFAULT 0,
            player_gifts_sent INTEGER NOT NULL DEFAULT 0,
            trader_buys INTEGER NOT NULL DEFAULT 0,
            visits_helped INTEGER NOT NULL DEFAULT 0,
            farm_likes_received INTEGER NOT NULL DEFAULT 0,
            workers_hired INTEGER NOT NULL DEFAULT 0,
            parttime_wages_earned INTEGER NOT NULL DEFAULT 0,
            total_coins_earned INTEGER NOT NULL DEFAULT 0,
            max_combo INTEGER NOT NULL DEFAULT 0,
            FOREIGN KEY(user_id) REFERENCES users(id)
        );
        """
    )
    conn.commit()
    migrate_schema(conn)
    conn.close()


def ensure_user_stats(conn, user_id: int):
    conn.execute("INSERT OR IGNORE INTO user_stats (user_id) VALUES (?)", (user_id,))


def bump_stats(
    conn,
    user_id: int,
    crops=0,
    golden=0,
    products=0,
    fish_harvested=0,
    fish_caught=0,
    treasures=0,
    crafted=0,
    eaten=0,
    orders=0,
    pet_gifts=0,
    trophies=0,
    festivals=0,
    pests_caught=0,
    crops_lost=0,
    bonus_seeds=0,
    events=0,
    helper_actions=0,
    npc_gifts=0,
    fair_trades=0,
    player_gifts=0,
    trader_buys=0,
    visits_helped=0,
    farm_likes=0,
    workers_hired=0,
    parttime_wages=0,
    coins=0,
    combo=0,
):
    ensure_user_stats(conn, user_id)
    conn.execute(
        """
        UPDATE user_stats
        SET crops_harvested = crops_harvested + ?,
            golden_harvested = golden_harvested + ?,
            products_collected = products_collected + ?,
            fish_harvested = fish_harvested + ?,
            fish_caught = fish_caught + ?,
            treasures_found = treasures_found + ?,
            items_crafted = items_crafted + ?,
            dishes_eaten = dishes_eaten + ?,
            orders_completed = orders_completed + ?,
            order_streak = order_streak + ?,
            pet_gifts_claimed = pet_gifts_claimed + ?,
            festival_trophies = festival_trophies + ?,
            festivals_joined = festivals_joined + ?,
            pests_caught = pests_caught + ?,
            crops_lost = crops_lost + ?,
            bonus_seeds_found = bonus_seeds_found + ?,
            events_resolved = events_resolved + ?,
            helper_actions = helper_actions + ?,
            npc_gifts_given = npc_gifts_given + ?,
            fair_trades = fair_trades + ?,
            player_gifts_sent = player_gifts_sent + ?,
            trader_buys = trader_buys + ?,
            visits_helped = visits_helped + ?,
            farm_likes_received = farm_likes_received + ?,
            workers_hired = workers_hired + ?,
            parttime_wages_earned = parttime_wages_earned + ?,
            total_coins_earned = total_coins_earned + ?,
            max_combo = MAX(max_combo, ?)
        WHERE user_id = ?
        """,
        (
            crops,
            golden,
            products,
            fish_harvested,
            fish_caught,
            treasures,
            crafted,
            eaten,
            orders,
            orders,
            pet_gifts,
            trophies,
            festivals,
            pests_caught,
            crops_lost,
            bonus_seeds,
            events,
            helper_actions,
            npc_gifts,
            fair_trades,
            player_gifts,
            trader_buys,
            visits_helped,
            farm_likes,
            workers_hired,
            parttime_wages,
            coins,
            combo,
            user_id,
        ),
    )
    now_ts = time.time()
    if crops > 0:
        bump_daily_quest(conn, user_id, "dq_harvest", crops, now_ts)
    if coins > 0:
        bump_daily_quest(conn, user_id, "dq_earn", coins, now_ts)


def get_cleared_courses(conn, user_id: int):
    rows = conn.execute("SELECT course_key, paid_at FROM debts WHERE user_id = ?", (user_id,)).fetchall()
    return {r["course_key"]: float(r["paid_at"]) for r in rows}


def get_academic_buffs(cleared_courses: dict):
    return {
        "shop_discount": 0.15 if "gt1" in cleared_courses else 0.0,
        "speed_mult": 1.15 if "vldc" in cleared_courses else 1.0,
        "grow_mult": 1.20 if "nmlt" in cleared_courses else 1.0,
        "golden_bonus": 0.08 if "dtcb" in cleared_courses else 0.0,
        "sell_mult": 1.15 if "datn" in cleared_courses else 1.0,
    }


def get_active_food_buff(user_row, now: float):
    f_key = user_row["food_buff_key"] if user_row else None
    f_until = float(user_row["food_buff_until"] or 0.0) if user_row else 0.0
    if f_key and f_key in RECIPES and RECIPES[f_key]["category"] == "dish" and f_until > now:
        cfg = RECIPES[f_key]
        b = cfg["buff"]
        return {
            "key": f_key,
            "name": cfg["name"],
            "remaining_sec": round(f_until - now, 2),
            "duration": cfg["buff_duration"],
            "speed_mult": b["speed_mult"],
            "grow_mult": b["grow_mult"],
            "golden_bonus": b["golden_bonus"],
            "label": cfg["buff_label"],
        }
    return None


def get_user_pets(conn, user_id: int, now: float):
    rows = conn.execute(
        "SELECT pet_type, active, hearts, last_pet_at, gift_ready_at FROM pets WHERE user_id = ? ORDER BY pet_type ASC",
        (user_id,),
    ).fetchall()
    out = []
    for r in rows:
        pt = r["pet_type"]
        if pt not in PET_TYPES:
            continue
        gift_at = float(r["gift_ready_at"] or 0.0)
        rem = max(0.0, gift_at - now)
        out.append(
            {
                "pet_type": pt,
                "active": bool(r["active"]),
                "hearts": max(1, min(PET_MAX_HEARTS, int(r["hearts"] or 1))),
                "last_pet_at": float(r["last_pet_at"] or 0.0),
                "gift_remaining": round(rem, 2),
                "gift_ready": now >= gift_at - 1e-6,
            }
        )
    return out


def get_pet_buffs(pets_list: list):
    order_bonus = 0.0
    golden_bonus = 0.0
    for p in pets_list:
        if not p["active"]:
            continue
        cfg = PET_TYPES.get(p["pet_type"])
        if cfg:
            order_bonus += cfg["order_bonus"]
            golden_bonus += cfg["golden_bonus"]
    return {"order_bonus": round(order_bonus, 4), "golden_bonus": round(golden_bonus, 4)}


def get_or_spawn_random_event(user_id: int, now: float):
    ev = ACTIVE_EVENTS.get(user_id)
    if ev:
        if now >= ev["expires_at"]:
            ACTIVE_EVENTS.pop(user_id, None)
            lo = 10.0 if FAST_EVENT_MODE else EVENT_INTERVAL_MIN
            hi = 14.0 if FAST_EVENT_MODE else EVENT_INTERVAL_MAX
            NEXT_EVENT_AT[user_id] = now + random.uniform(lo, hi)
            return None
        return {
            **ev,
            "remaining_sec": round(max(0.0, ev["expires_at"] - now), 1),
        }

    nxt = NEXT_EVENT_AT.get(user_id)
    if nxt is None:
        lo = 8.0 if FAST_EVENT_MODE else 65.0
        hi = 12.0 if FAST_EVENT_MODE else 110.0
        NEXT_EVENT_AT[user_id] = now + random.uniform(lo, hi)
        return None

    if now >= nxt:
        tpl = random.choice(RANDOM_EVENT_POOL)
        ev = {
            **tpl,
            "spawned_at": now,
            "expires_at": now + EVENT_LIFETIME_SEC,
        }
        ACTIVE_EVENTS[user_id] = ev
        return {
            **ev,
            "remaining_sec": round(EVENT_LIFETIME_SEC, 1),
        }
    return None


def ensure_npc_friendship(conn, user_id: int):
    for nk in NPC_ORDER:
        conn.execute(
            "INSERT OR IGNORE INTO npc_friendship (user_id, npc_key, points, gifts_today, last_gift_day, claimed_3, claimed_5) "
            "VALUES (?, ?, 0, 0, '', 0, 0)",
            (user_id, nk),
        )


def add_npc_friendship(conn, user_id: int, npc_key: str, delta: int):
    if npc_key not in NPC_PROFILES or delta == 0:
        return 0, 0, 0
    ensure_npc_friendship(conn, user_id)
    row = conn.execute(
        "SELECT points FROM npc_friendship WHERE user_id = ? AND npc_key = ?",
        (user_id, npc_key),
    ).fetchone()
    old_pts = int(row["points"]) if row else 0
    new_pts = max(0, min(NPC_MAX_POINTS, old_pts + delta))
    conn.execute(
        "UPDATE npc_friendship SET points = ? WHERE user_id = ? AND npc_key = ?",
        (new_pts, user_id, npc_key),
    )
    return new_pts, old_pts // NPC_POINTS_PER_HEART, new_pts // NPC_POINTS_PER_HEART


def get_npc_buffs(conn, user_id: int):
    ensure_npc_friendship(conn, user_id)
    rows = conn.execute(
        "SELECT npc_key, points FROM npc_friendship WHERE user_id = ?",
        (user_id,),
    ).fetchall()
    hearts_map = {r["npc_key"]: min(5, int(r["points"] or 0) // NPC_POINTS_PER_HEART) for r in rows}
    return {
        "shop_discount": round(hearts_map.get("ba_nam", 0) * 0.02, 4),
        "golden_bonus": round(hearts_map.get("chu_tu", 0) * 0.015, 4),
        "koi_weight_bonus": hearts_map.get("chu_tu", 0) * 4,
        "grow_mult": round(1.0 + hearts_map.get("co_thao", 0) * 0.03, 4),
        "sell_mult": round(1.0 + hearts_map.get("ong_bay", 0) * 0.02, 4),
        "order_bonus": round(hearts_map.get("ban_ktx", 0) * 0.03, 4),
    }


def build_npc_friendship_payload(conn, user_id: int, now: float):
    ensure_npc_friendship(conn, user_id)
    day_key = get_day_key(now)
    rows = conn.execute(
        "SELECT npc_key, points, gifts_today, last_gift_day, claimed_3, claimed_5 FROM npc_friendship WHERE user_id = ?",
        (user_id,),
    ).fetchall()
    row_map = {r["npc_key"]: r for r in rows}
    npcs = []
    total_hearts = 0
    claimable_rewards = 0
    for nk in NPC_ORDER:
        cfg = NPC_PROFILES[nk]
        r = row_map.get(nk)
        pts = min(NPC_MAX_POINTS, int(r["points"]) if r else 0)
        hearts = pts // NPC_POINTS_PER_HEART
        total_hearts += hearts
        gifts_today = int(r["gifts_today"]) if (r and r["last_gift_day"] == day_key) else 0
        claimed_3 = bool(r["claimed_3"]) if r else False
        claimed_5 = bool(r["claimed_5"]) if r else False
        can_claim_3 = hearts >= 3 and not claimed_3
        can_claim_5 = hearts >= 5 and not claimed_5
        if can_claim_3:
            claimable_rewards += 1
        if can_claim_5:
            claimable_rewards += 1

        # Pick highest unlocked story quote
        story_quote = cfg["stories"][0]
        for thr in (1, 3, 5):
            if hearts >= thr:
                story_quote = cfg["stories"][thr]

        npcs.append(
            {
                "key": nk,
                "name": cfg["name"],
                "role": cfg["role"],
                "points": pts,
                "max_points": NPC_MAX_POINTS,
                "hearts": hearts,
                "gifts_today": gifts_today,
                "daily_limit": NPC_DAILY_GIFT_LIMIT,
                "can_gift_today": gifts_today < NPC_DAILY_GIFT_LIMIT,
                "fav_items": cfg["fav_items"],
                "fav_label": cfg["fav_label"],
                "perk_label": cfg["perk_label"],
                "story_quote": story_quote,
                "m3_label": cfg["m3_label"],
                "m5_label": cfg["m5_label"],
                "claimed_3": claimed_3,
                "claimed_5": claimed_5,
                "can_claim_3": can_claim_3,
                "can_claim_5": can_claim_5,
            }
        )
    return {
        "npcs": npcs,
        "total_hearts": total_hearts,
        "max_hearts": len(NPC_ORDER) * 5,
        "claimable_rewards": claimable_rewards,
        "buffs": get_npc_buffs(conn, user_id),
    }


def combine_buffs(
    academic: dict,
    food_buff,
    pet_buffs: dict = None,
    season_info: dict = None,
    luck_active: bool = False,
    startup_level: int = 0,
    decor_count: int = 0,
    npc_buffs: dict = None,
):
    f_speed = food_buff["speed_mult"] if food_buff else 1.0
    f_grow = food_buff["grow_mult"] if food_buff else 1.0
    f_gold = food_buff["golden_bonus"] if food_buff else 0.0
    p_gold = (pet_buffs or {}).get("golden_bonus", 0.0)
    p_order = (pet_buffs or {}).get("order_bonus", 0.0)
    s_crop = (season_info or {}).get("crop_grow_mult", 1.0)
    s_af = (season_info or {}).get("animal_fish_grow_mult", 1.0)
    s_gold = (season_info or {}).get("golden_bonus", 0.0)
    s_sell = (season_info or {}).get("sell_mult", 1.0)
    l_gold = LUCK_BUFF_BONUS if luck_active else 0.0
    st_cfg = STARTUP_TIERS.get(max(0, min(3, int(startup_level or 0))), STARTUP_TIERS[0])
    st_sell = 1.0 + st_cfg["sell_bonus"]
    st_gold = st_cfg["gold_bonus"]
    nb = npc_buffs or {}
    n_disc = nb.get("shop_discount", 0.0)
    n_gold = nb.get("golden_bonus", 0.0)
    n_grow = nb.get("grow_mult", 1.0)
    n_sell = nb.get("sell_mult", 1.0)
    n_order = nb.get("order_bonus", 0.0)
    base_grow = academic["grow_mult"] * f_grow * n_grow
    return {
        "shop_discount": round(min(0.40, academic["shop_discount"] + n_disc), 4),
        "speed_mult": round(academic["speed_mult"] * f_speed, 4),
        "grow_mult": round(base_grow, 4),
        "crop_grow_mult": round(base_grow * s_crop, 4),
        "animal_fish_grow_mult": round(base_grow * s_af, 4),
        "golden_bonus": round(academic["golden_bonus"] + f_gold + p_gold + s_gold + l_gold + st_gold + n_gold, 4),
        "sell_mult": round(academic["sell_mult"] * s_sell * st_sell * n_sell * (1.0 + max(0, int(decor_count or 0)) * DECOR_SELL_BONUS_EACH), 4),
        "order_bonus": round(p_order + n_order, 4),
        "koi_weight_bonus": int(nb.get("koi_weight_bonus", 0)),
    }


def apply_shop_discount(base_price: int, buffs: dict) -> int:
    disc = buffs.get("shop_discount", 0.0)
    if disc <= 0:
        return base_price
    return max(1, int(math.floor(base_price * (1.0 - disc) + 1e-6)))


def get_unlocked_zones(conn, user_id: int):
    rows = conn.execute("SELECT zone_key FROM unlocked_zones WHERE user_id = ?", (user_id,)).fetchall()
    return [r["zone_key"] for r in rows]


def get_pasture_capacity(unlocked_zones):
    if "west_pasture_2" in unlocked_zones:
        return 12
    if "west_pasture" in unlocked_zones:
        return 6
    return 0


def get_pond_capacity(unlocked_zones):
    if "north_pond_2" in unlocked_zones:
        return 12
    if "north_pond" in unlocked_zones:
        return 6
    return 0


def get_workshop_capacity(unlocked_zones):
    if "workshop_2" in unlocked_zones:
        return 4
    if "workshop" in unlocked_zones:
        return 2
    return 0


def get_allowed_slots(unlocked_zones):
    slots = set(range(STARTER_PLOT_COUNT))
    for z in unlocked_zones:
        if z in EXPANSION_ZONES:
            slots.update(EXPANSION_ZONES[z]["slots"])
    return slots


def get_sprinkler_slots(unlocked_zones):
    slots = set()
    if "sprinkler_main" in unlocked_zones:
        slots.update(range(0, 12))
    if "sprinkler_east_1" in unlocked_zones:
        slots.update(range(12, 24))
    if "sprinkler_east_2" in unlocked_zones:
        slots.update(range(24, 36))
    return slots


def get_scarecrow_slots(unlocked_zones):
    slots = set()
    if "scarecrow_main" in unlocked_zones:
        slots.update(range(0, 12))
    if "scarecrow_east_1" in unlocked_zones:
        slots.update(range(12, 24))
    if "scarecrow_east_2" in unlocked_zones:
        slots.update(range(24, 36))
    return slots


def get_greenhouse_slots(unlocked_zones):
    if "greenhouse" in unlocked_zones:
        return set(GREENHOUSE_SLOTS)
    return set()


def get_seasonal_hazard(season_key: str, is_raining: bool):
    if season_key == "summer" and not is_raining:
        return {
            "key": "heatwave",
            "icon": "🔥",
            "short": "Nắng gắt (khô ×2)",
            "label": "🔥 Nắng Gắt Mùa Hạ: Đất ngoài trời khô nhanh gấp đôi (Nhà Kính & Vòi Tưới miễn nhiễm!)",
            "water_drain_mult": HEATWAVE_WATER_DRAIN_MULT,
            "outdoor_grow_mult": 1.0,
        }
    if season_key == "winter":
        return {
            "key": "frost",
            "icon": "🥶",
            "short": "Sương muối (-35% lớn)",
            "label": "🥶 Sương Muối Mùa Đông: Cây ngoài trời lớn chậm -35% (Trồng trong Nhà Kính để tránh rét!)",
            "water_drain_mult": 1.0,
            "outdoor_grow_mult": WINTER_FROST_GROW_MULT,
        }
    return None


def score_festival_item(inv_key: str, season_key: str):
    is_gold = inv_key.startswith("gold_")
    raw_key = inv_key[5:] if is_gold else inv_key

    base_val = 0
    category = None
    if raw_key.startswith("crop_") and raw_key[5:] in CROPS:
        base_val = CROPS[raw_key[5:]]["sell_price"]
        category = "crop"
    elif raw_key.startswith("prod_") and raw_key[5:] in PRODUCT_TO_ANIMAL:
        a_k = PRODUCT_TO_ANIMAL[raw_key[5:]]
        base_val = ANIMALS[a_k]["sell_price"]
        category = "prod"
    elif raw_key.startswith("fish_") and raw_key[5:] in FISH_TYPES:
        base_val = FISH_TYPES[raw_key[5:]]["sell_price"]
        category = "fish"
    elif raw_key.startswith("art_") and raw_key[4:] in RECIPES and RECIPES[raw_key[4:]]["category"] == "artisan":
        base_val = RECIPES[raw_key[4:]]["sell_price"]
        category = "artisan"
    else:
        return None

    score = float(base_val)
    if is_gold:
        score *= 1.8

    theme_match = False
    if season_key == "spring":
        theme_match = (category == "crop")
    elif season_key == "summer":
        theme_match = category in ("fish", "prod")
    elif season_key == "autumn":
        theme_match = is_gold or (raw_key == "crop_pumpkin")
    elif season_key == "winter":
        theme_match = (category == "artisan") or raw_key in ("fish_koi", "prod_milk")

    if theme_match:
        score *= 1.40
    if season_key == "spring" and raw_key == "crop_strawberry":
        score += 25.0

    final_score = int(round(score))
    if final_score >= 260:
        medal = "gold"
        medal_label = "🥇 Cúp Vàng Quán Quân"
        reward_coins = 500
        bonus_item, bonus_qty = "seed_pumpkin", 3
    elif final_score >= 130:
        medal = "silver"
        medal_label = "🥈 Huy Chương Bạc"
        reward_coins = 260
        bonus_item, bonus_qty = "seed_strawberry", 2
    elif final_score >= 50:
        medal = "bronze"
        medal_label = "🥉 Huy Chương Đồng"
        reward_coins = 120
        bonus_item, bonus_qty = "item_fertilizer", 2
    else:
        medal = "participant"
        medal_label = "🎖️ Giải Khuyến Khích"
        reward_coins = 50
        bonus_item, bonus_qty = "item_fertilizer", 1

    return {
        "score": final_score,
        "theme_match": theme_match,
        "is_golden": is_gold,
        "medal": medal,
        "medal_label": medal_label,
        "reward_coins": reward_coins,
        "bonus_item": bonus_item,
        "bonus_qty": bonus_qty,
    }


def build_festival_payload(conn, user_id: int, season_info: dict):
    cur_row = conn.execute(
        "SELECT season_index, season_key, item_key, score, medal, reward_coins, submitted_at "
        "FROM festival_entries WHERE user_id = ? AND season_index = ?",
        (user_id, season_info["season_index"]),
    ).fetchone()
    history_rows = conn.execute(
        "SELECT season_index, season_key, item_key, score, medal, reward_coins, submitted_at "
        "FROM festival_entries WHERE user_id = ? ORDER BY season_index DESC LIMIT 8",
        (user_id,),
    ).fetchall()
    gold_count = conn.execute(
        "SELECT COUNT(*) AS c FROM festival_entries WHERE user_id = ? AND medal = 'gold'",
        (user_id,),
    ).fetchone()["c"]

    def row_to_dict(r):
        if not r:
            return None
        return {
            "season_index": r["season_index"],
            "season_key": r["season_key"],
            "season_name": SEASONS.get(r["season_key"], SEASONS["spring"])["name"],
            "item_key": r["item_key"],
            "score": r["score"],
            "medal": r["medal"],
            "reward_coins": r["reward_coins"],
        }

    return {
        "season_index": season_info["season_index"],
        "season_key": season_info["key"],
        "title": season_info["festival_title"],
        "theme_desc": season_info["festival_theme_desc"],
        "submitted": cur_row is not None,
        "current_entry": row_to_dict(cur_row),
        "gold_trophies": int(gold_count),
        "history": [row_to_dict(r) for r in history_rows],
    }


def ensure_user_plots(conn, user_id: int, now: float):
    unlocked = get_unlocked_zones(conn, user_id)
    allowed = sorted(get_allowed_slots(unlocked))
    for slot in allowed:
        conn.execute(
            "INSERT OR IGNORE INTO plots (user_id, slot_index, crop_type, growth_sec, water_until, fertilized, last_updated) "
            "VALUES (?, ?, NULL, 0, 0, 0, ?)",
            (user_id, slot, now),
        )


def get_item_base_value(inv_key: str) -> int:
    if inv_key.startswith("crop_"):
        return CROPS.get(inv_key[5:], {}).get("sell_price", 20)
    if inv_key.startswith("prod_"):
        a_k = PRODUCT_TO_ANIMAL.get(inv_key[5:])
        return ANIMALS[a_k]["sell_price"] if a_k else 30
    if inv_key.startswith("fish_"):
        return FISH_TYPES.get(inv_key[5:], {}).get("sell_price", 35)
    if inv_key.startswith("art_"):
        return RECIPES.get(inv_key[4:], {}).get("sell_price", 160)
    return 25


def generate_single_order(conn, user_id: int, unlocked_zones: list, tier: str, now: float):
    has_pasture = "west_pasture" in unlocked_zones
    has_pond = "north_pond" in unlocked_zones
    has_workshop = "workshop" in unlocked_zones

    easy_pool = [("crop_radish", 3, 5), ("crop_carrot", 2, 3)]
    med_pool = [("crop_carrot", 3, 4), ("crop_strawberry", 2, 3), ("crop_pumpkin", 1, 2)]
    hard_pool = [("crop_pumpkin", 2, 3), ("crop_strawberry", 3, 4), ("crop_carrot", 3, 5)]

    if has_pasture:
        easy_pool.append(("prod_egg", 2, 3))
        med_pool.extend([("prod_egg", 2, 4), ("prod_wool", 1, 2)])
        hard_pool.extend([("prod_wool", 2, 3), ("prod_milk", 1, 2)])

    if has_pond:
        easy_pool.append(("fish_perch", 2, 3))
        med_pool.extend([("fish_perch", 2, 3), ("fish_carp", 1, 2)])
        hard_pool.extend([("fish_carp", 2, 3), ("fish_koi", 1, 1)])

    if has_workshop:
        if has_pond:
            med_pool.append(("art_fish_sauce", 1, 1))
            hard_pool.append(("art_fish_sauce", 1, 2))
        if has_pasture:
            med_pool.append(("art_fabric", 1, 1))
            hard_pool.extend([("art_cheese", 1, 1), ("art_pumpkin_pie", 1, 1)])

    items = {}
    if tier == "easy":
        k, lo, hi = random.choice(easy_pool)
        items[k] = random.randint(lo, hi)
        mult = 1.40
        bonus_choices = [("item_fertilizer", 1), ("seed_carrot", 2)]
        if has_pasture:
            bonus_choices.append(("item_feed", 2))
        if has_pond:
            bonus_choices.append(("item_fish_feed", 2))
    elif tier == "medium":
        picks = random.sample(med_pool, k=min(2, len(med_pool)))
        for k, lo, hi in picks:
            items[k] = random.randint(lo, hi)
        mult = 1.48
        bonus_choices = [("item_fertilizer", 2), ("seed_pumpkin", 1)]
        if has_workshop:
            bonus_choices.append(("dish_veggie_soup", 1))
    else:
        picks = random.sample(hard_pool, k=min(2, len(hard_pool)))
        for k, lo, hi in picks:
            items[k] = random.randint(lo, hi)
        mult = 1.58
        bonus_choices = [("item_fertilizer", 2), ("seed_pumpkin", 2)]
        if has_workshop:
            bonus_choices.append(("dish_veggie_soup", 1))

    base_val = sum(get_item_base_value(k) * q for k, q in items.items())
    reward_coins = int(round(base_val * mult))
    bonus_key, bonus_qty = random.choice(bonus_choices)
    npc_key = random.choice(list(VILLAGER_NPCS.keys()))

    conn.execute(
        "INSERT INTO village_orders (user_id, npc_key, tier, items_json, reward_coins, bonus_item_key, bonus_item_qty, created_at, expires_at) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (user_id, npc_key, tier, json.dumps(items), reward_coins, bonus_key, bonus_qty, now, now + ORDER_DURATION_SEC),
    )


def ensure_village_orders(conn, user_id: int, unlocked_zones: list, now: float):
    # Remove expired orders automatically
    conn.execute("DELETE FROM village_orders WHERE user_id = ? AND expires_at <= ?", (user_id, now))
    rows = conn.execute(
        "SELECT id, tier FROM village_orders WHERE user_id = ? ORDER BY id ASC",
        (user_id,),
    ).fetchall()
    existing_tiers = [r["tier"] for r in rows]
    needed = MAX_ACTIVE_ORDERS - len(rows)
    if needed > 0:
        desired_tiers = ["easy", "medium", "hard"]
        for t in desired_tiers:
            if needed <= 0:
                break
            if t not in existing_tiers:
                generate_single_order(conn, user_id, unlocked_zones, t, now)
                existing_tiers.append(t)
                needed -= 1
        while needed > 0:
            generate_single_order(conn, user_id, unlocked_zones, random.choice(desired_tiers), now)
            needed -= 1


def build_village_orders_payload(conn, user_id: int, unlocked_zones: list, inventory: dict, buffs: dict, now: float):
    ensure_village_orders(conn, user_id, unlocked_zones, now)
    rows = conn.execute(
        "SELECT * FROM village_orders WHERE user_id = ? ORDER BY id ASC",
        (user_id,),
    ).fetchall()
    order_bonus = buffs.get("order_bonus", 0.0)
    orders = []
    ready_count = 0
    for r in rows:
        try:
            items = json.loads(r["items_json"])
        except Exception:
            items = {}
        can_fulfill = all(inventory.get(k, 0) >= q for k, q in items.items())
        if can_fulfill:
            ready_count += 1
        base_coins = int(r["reward_coins"])
        final_coins = int(round(base_coins * (1.0 + order_bonus)))
        npc = VILLAGER_NPCS.get(r["npc_key"], VILLAGER_NPCS["ba_nam"])
        orders.append(
            {
                "id": r["id"],
                "npc_key": r["npc_key"],
                "npc_name": npc["name"],
                "npc_quote": npc["quote"],
                "tier": r["tier"],
                "items": items,
                "base_reward_coins": base_coins,
                "reward_coins": final_coins,
                "bonus_item_key": r["bonus_item_key"],
                "bonus_item_qty": int(r["bonus_item_qty"] or 0),
                "remaining_sec": round(max(0.0, float(r["expires_at"]) - now), 1),
                "can_fulfill": can_fulfill,
            }
        )

    st = conn.execute("SELECT orders_completed, order_streak FROM user_stats WHERE user_id = ?", (user_id,)).fetchone()
    completed = int(st["orders_completed"]) if st else 0
    streak = int(st["order_streak"]) if st else 0
    return {
        "orders": orders,
        "ready_count": ready_count,
        "reroll_cost": ORDER_REROLL_COST,
        "completed": completed,
        "streak": streak,
        "streak_step": ORDER_STREAK_STEP,
        "streak_progress": streak % ORDER_STREAK_STEP,
        "streak_bonus_coins": ORDER_STREAK_BONUS_COINS,
    }


def check_and_repair_db(reset_missing_plots: bool = False):
    if os.path.exists(DB_PATH):
        corrupted = False
        try:
            conn = sqlite3.connect(DB_PATH)
            res = conn.execute("PRAGMA integrity_check").fetchone()
            conn.close()
            if not res or res[0] != "ok":
                corrupted = True
        except Exception:
            corrupted = True

        if corrupted:
            backup = f"{DB_PATH}.bak.{int(time.time())}"
            shutil.move(DB_PATH, backup)
            print(f"[REBUILD] Phat hien garden.db loi -> da sao luu sang {os.path.basename(backup)} va tao moi.")

    init_db()

    if reset_missing_plots:
        conn = get_db()
        try:
            users = conn.execute("SELECT id FROM users").fetchall()
            now = time.time()
            for u in users:
                ensure_user_plots(conn, u["id"], now)
                ensure_user_stats(conn, u["id"])
            conn.commit()
        finally:
            conn.close()


def hash_password(password: str, salt: str) -> str:
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return dk.hex()


def get_market_info(now: float, sell_mult: float = 1.0, flash_crop: str = None):
    bucket = int(now // MARKET_CYCLE_SEC)
    hot_crop = CROP_ORDER[bucket % len(CROP_ORDER)]
    hot_product = PRODUCT_ORDER[(bucket + 1) % len(PRODUCT_ORDER)]
    hot_fish = FISH_ORDER[(bucket + 2) % len(FISH_ORDER)]
    hot_artisan = ARTISAN_ORDER[(bucket + 3) % len(ARTISAN_ORDER)]
    remaining = round(MARKET_CYCLE_SEC - (now % MARKET_CYCLE_SEC), 1)

    sell_prices = {}
    for key, cfg in CROPS.items():
        base = cfg["sell_price"] * sell_mult
        if key == hot_crop:
            base *= (1.0 + HOT_BONUS_RATE)
        if flash_crop and key == flash_crop:
            base *= FLASH_TRADER_MULT
        sell_prices[key] = int(round(base))

    product_prices = {}
    for a_key, cfg in ANIMALS.items():
        p_key = cfg["product_key"]
        base = cfg["sell_price"] * sell_mult
        product_prices[p_key] = int(round(base * (1.0 + HOT_BONUS_RATE))) if p_key == hot_product else int(round(base))

    fish_prices = {}
    for f_key, cfg in FISH_TYPES.items():
        base = cfg["sell_price"] * sell_mult
        fish_prices[f_key] = int(round(base * (1.0 + HOT_BONUS_RATE))) if f_key == hot_fish else int(round(base))

    artisan_prices = {}
    for r_key in ARTISAN_ORDER:
        cfg = RECIPES[r_key]
        base = cfg["sell_price"] * sell_mult
        artisan_prices[r_key] = int(round(base * (1.0 + HOT_BONUS_RATE))) if r_key == hot_artisan else int(round(base))

    return {
        "hot_crop": hot_crop,
        "hot_product": hot_product,
        "hot_fish": hot_fish,
        "hot_artisan": hot_artisan,
        "hot_bonus_pct": int(HOT_BONUS_RATE * 100),
        "remaining_sec": remaining,
        "cycle_sec": MARKET_CYCLE_SEC,
        "sell_mult": sell_mult,
        "sell_prices": sell_prices,
        "product_prices": product_prices,
        "fish_prices": fish_prices,
        "artisan_prices": artisan_prices,
    }


def get_sellable_unit_price(inv_key: str, market: dict):
    """Returns (unit_price, is_hot, is_golden) or None if not sellable."""
    if inv_key.startswith("gold_crop_"):
        c_key = inv_key[10:]
        if c_key in CROPS:
            return market["sell_prices"][c_key] * 2, (c_key == market["hot_crop"]), True
    elif inv_key.startswith("gold_prod_"):
        p_key = inv_key[10:]
        if p_key in PRODUCT_TO_ANIMAL:
            return market["product_prices"][p_key] * 2, (p_key == market["hot_product"]), True
    elif inv_key.startswith("gold_fish_"):
        f_key = inv_key[10:]
        if f_key in FISH_TYPES:
            return market["fish_prices"][f_key] * 2, (f_key == market["hot_fish"]), True
    elif inv_key.startswith("gold_art_"):
        r_key = inv_key[9:]
        if r_key in market["artisan_prices"]:
            return market["artisan_prices"][r_key] * 2, (r_key == market["hot_artisan"]), True
    elif inv_key.startswith("crop_"):
        c_key = inv_key[5:]
        if c_key in CROPS:
            return market["sell_prices"][c_key], (c_key == market["hot_crop"]), False
    elif inv_key.startswith("prod_"):
        p_key = inv_key[5:]
        if p_key in PRODUCT_TO_ANIMAL:
            return market["product_prices"][p_key], (p_key == market["hot_product"]), False
    elif inv_key.startswith("fish_"):
        f_key = inv_key[5:]
        if f_key in FISH_TYPES:
            return market["fish_prices"][f_key], (f_key == market["hot_fish"]), False
    elif inv_key.startswith("art_"):
        r_key = inv_key[4:]
        if r_key in market["artisan_prices"]:
            return market["artisan_prices"][r_key], (r_key == market["hot_artisan"]), False
    return None


def push_pest_alert(user_id: int, msg: str):
    lst = PENDING_PEST_ALERTS.setdefault(user_id, [])
    if len(lst) < 6:
        lst.append(msg)


def push_helper_alert(user_id: int, msg: str):
    lst = PENDING_HELPER_ALERTS.setdefault(user_id, [])
    if len(lst) < 6:
        lst.append(msg)


def run_garden_helper(conn, user_id: int, now: float, unlocked_zones: list, water_duration: float, helper_last_at: float):
    has_robot = "farm_robot" in unlocked_zones
    has_intern = has_robot or ("intern_helper" in unlocked_zones)
    if not has_intern:
        return {"level": 0, "name": None, "next_in": 0.0, "interval": 0.0}

    interval = (3.0 if FAST_PEST_MODE else (ROBOT_INTERVAL_SEC if has_robot else INTERN_INTERVAL_SEC))
    last_at = float(helper_last_at or 0.0)
    if last_at <= 0.0:
        conn.execute("UPDATE users SET helper_last_at = ? WHERE id = ?", (now, user_id))
        last_at = now

    if now - last_at >= interval:
        conn.execute("UPDATE users SET helper_last_at = ? WHERE id = ?", (now, user_id))
        last_at = now
        caught = 0
        watered = 0

        # 1. Catch active pests
        pest_rows = conn.execute(
            "SELECT slot_index, crop_type FROM plots WHERE user_id = ? AND has_pest = 1 AND crop_type IS NOT NULL ORDER BY pest_eat_at ASC",
            (user_id,),
        ).fetchall()
        limit_pests = len(pest_rows) if has_robot else 1
        for pr in pest_rows[:limit_pests]:
            conn.execute(
                "UPDATE plots SET has_pest = 0, pest_eat_at = 0, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                (now, user_id, pr["slot_index"]),
            )
            caught += 1

        # 2. Robot also waters dry growing crops (up to ROBOT_MAX_WATER_PER_TICK)
        if has_robot:
            dry_rows = conn.execute(
                "SELECT slot_index, crop_type, growth_sec FROM plots "
                "WHERE user_id = ? AND crop_type IS NOT NULL AND has_pest = 0 AND water_until <= ? "
                "ORDER BY slot_index ASC",
                (user_id, now),
            ).fetchall()
            eff_dur = max(float(water_duration or 30.0), 40.0)
            for dr in dry_rows:
                ct = dr["crop_type"]
                if ct not in CROPS:
                    continue
                if float(dr["growth_sec"]) >= CROPS[ct]["grow_time"] - 1e-6:
                    continue
                conn.execute(
                    "UPDATE plots SET water_until = ?, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                    (now + eff_dur, now, user_id, dr["slot_index"]),
                )
                watered += 1
                if watered >= ROBOT_MAX_WATER_PER_TICK:
                    break

        if caught > 0 or watered > 0:
            bump_stats(conn, user_id, pests_caught=caught, helper_actions=caught + watered)
            parts = []
            if caught > 0:
                parts.append(f"diệt {caught} sâu 🐛")
            if watered > 0:
                parts.append(f"tưới {watered} ô khô 💧")
            prefix = "🤖 Robot LM358" if has_robot else "🧑‍🎓 Sinh Viên Thực Tập"
            push_helper_alert(user_id, f"{prefix} vừa tự động {' & '.join(parts)}!")

    next_in = round(max(0.0, interval - (now - last_at)), 1)
    return {
        "level": 2 if has_robot else 1,
        "type": "robot" if has_robot else "intern",
        "name": "Robot Cảm Biến LM358" if has_robot else "Sinh Viên Thực Tập",
        "interval": interval,
        "next_in": next_in,
    }



def push_worker_alert(user_id: int, msg: str):
    lst = PENDING_WORKER_ALERTS.setdefault(user_id, [])
    if len(lst) < 6:
        lst.append(msg)


def run_hired_workers(
    conn,
    user_id: int,
    now: float,
    allowed_slots: set,
    sprinkler_slots: set,
    water_duration: float,
    golden_chance: float,
):
    # Clean expired contracts
    conn.execute("DELETE FROM hired_workers WHERE employer_id = ? AND expires_at <= ?", (user_id, now))
    rows = conn.execute(
        "SELECT * FROM hired_workers WHERE employer_id = ? ORDER BY id ASC",
        (user_id,),
    ).fetchall()
    if not rows:
        return

    tick_sec = 3.0 if FAST_PEST_MODE else HIRED_WORKER_TICK_SEC
    for w in rows:
        last_t = float(w["last_tick_at"] or 0.0)
        if now - last_t < tick_sec:
            continue
        conn.execute("UPDATE hired_workers SET last_tick_at = ? WHERE id = ?", (now, w["id"]))

        role = w["role"]
        actions_done = 0
        summary_parts = []
        eff_dur = max(float(water_duration or 30.0), 40.0)

        # WATER & PESTS (water / allround)
        if role in ("water", "allround"):
            pest_row = conn.execute(
                "SELECT slot_index FROM plots WHERE user_id = ? AND has_pest = 1 AND crop_type IS NOT NULL ORDER BY pest_eat_at ASC LIMIT 1",
                (user_id,),
            ).fetchone()
            if pest_row:
                conn.execute(
                    "UPDATE plots SET has_pest = 0, pest_eat_at = 0, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                    (now, user_id, pest_row["slot_index"]),
                )
                bump_stats(conn, user_id, pests_caught=1)
                actions_done += 1
                summary_parts.append("diệt 1 sâu 🐛")

            dry_rows = conn.execute(
                "SELECT slot_index, crop_type, growth_sec FROM plots "
                "WHERE user_id = ? AND crop_type IS NOT NULL AND has_pest = 0 AND water_until <= ? "
                "ORDER BY slot_index ASC",
                (user_id, now),
            ).fetchall()
            w_cnt = 0
            for dr in dry_rows:
                s_idx = dr["slot_index"]
                if s_idx in sprinkler_slots or s_idx not in allowed_slots:
                    continue
                ct = dr["crop_type"]
                if ct not in CROPS or float(dr["growth_sec"]) >= CROPS[ct]["grow_time"] - 1e-6:
                    continue
                conn.execute(
                    "UPDATE plots SET water_until = ?, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                    (now + eff_dur, now, user_id, s_idx),
                )
                w_cnt += 1
                if w_cnt >= 6:
                    break
            if w_cnt > 0:
                actions_done += w_cnt
                summary_parts.append(f"tưới {w_cnt} ô 💧")

        # HARVEST RIPE CROPS (harvest / allround)
        if role in ("harvest", "allround"):
            ripe_rows = conn.execute(
                "SELECT slot_index, crop_type, growth_sec FROM plots "
                "WHERE user_id = ? AND crop_type IS NOT NULL AND has_pest = 0 ORDER BY slot_index ASC",
                (user_id,),
            ).fetchall()
            h_cnt = 0
            g_cnt = 0
            bs_cnt = 0
            for rr in ripe_rows:
                ct = rr["crop_type"]
                if ct not in CROPS or float(rr["growth_sec"]) < CROPS[ct]["grow_time"] - 1e-6:
                    continue
                conn.execute(
                    "UPDATE plots SET crop_type = NULL, growth_sec = 0, fertilized = 0, protected = 0, has_pest = 0, pest_eat_at = 0, last_updated = ? "
                    "WHERE user_id = ? AND slot_index = ?",
                    (now, user_id, rr["slot_index"]),
                )
                is_g = random.random() < golden_chance
                add_inventory(conn, user_id, f"gold_crop_{ct}" if is_g else f"crop_{ct}", 1)
                if is_g:
                    g_cnt += 1
                if random.random() < BONUS_SEED_CHANCE:
                    bs = 2 if is_g else 1
                    add_inventory(conn, user_id, f"seed_{ct}", bs)
                    bs_cnt += bs
                h_cnt += 1
                if h_cnt >= 6:
                    break
            if h_cnt > 0:
                bump_stats(conn, user_id, crops=h_cnt, golden=g_cnt, bonus_seeds=bs_cnt)
                actions_done += h_cnt
                summary_parts.append(f"thu {h_cnt} rau" + (f" (✨{g_cnt} Vàng)" if g_cnt else ""))

        # PLANT SEEDS INTO EMPTY PLOTS (plant)
        if role == "plant":
            pref = w["seed_crop"] if (w["seed_crop"] in CROPS) else None
            seed_order = ([pref] if pref else []) + [c for c in CROP_ORDER if c != pref]
            chosen_crop = None
            have_seeds = 0
            for ck in seed_order:
                ir = conn.execute(
                    "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = ?",
                    (user_id, f"seed_{ck}"),
                ).fetchone()
                q = int(ir["quantity"]) if ir else 0
                if q > 0:
                    chosen_crop = ck
                    have_seeds = q
                    break
            if chosen_crop and have_seeds > 0:
                empty_rows = conn.execute(
                    "SELECT slot_index FROM plots WHERE user_id = ? AND crop_type IS NULL ORDER BY slot_index ASC",
                    (user_id,),
                ).fetchall()
                empty_slots = [r["slot_index"] for r in empty_rows if r["slot_index"] in allowed_slots][:min(6, have_seeds)]
                if empty_slots:
                    add_inventory(conn, user_id, f"seed_{chosen_crop}", -len(empty_slots))
                    for s_idx in empty_slots:
                        conn.execute(
                            "UPDATE plots SET crop_type = ?, growth_sec = 0, fertilized = 0, protected = 0, has_pest = 0, pest_eat_at = 0, last_updated = ? "
                            "WHERE user_id = ? AND slot_index = ?",
                            (chosen_crop, now, user_id, s_idx),
                        )
                    actions_done += len(empty_slots)
                    summary_parts.append(f"gieo {len(empty_slots)} {CROPS[chosen_crop]['name']} 🌱")

        # LIVESTOCK & FISH POND CARE (livestock)
        if role == "livestock":
            # Collect ready animals
            a_rows = conn.execute("SELECT id, animal_type, prod_sec, fed_until FROM animals WHERE user_id = ? ORDER BY id ASC", (user_id,)).fetchall()
            a_col = 0
            a_gold = 0
            a_fed = 0
            for ar in a_rows:
                at = ar["animal_type"]
                if at not in ANIMALS:
                    continue
                cfg = ANIMALS[at]
                if float(ar["prod_sec"]) >= cfg["prod_time"] - 1e-6:
                    conn.execute("UPDATE animals SET prod_sec = 0, boosted = 0, last_updated = ? WHERE id = ?", (now, ar["id"]))
                    is_g = random.random() < golden_chance
                    pk = cfg["product_key"]
                    add_inventory(conn, user_id, f"gold_prod_{pk}" if is_g else f"prod_{pk}", 1)
                    a_col += 1
                    if is_g:
                        a_gold += 1
                elif float(ar["fed_until"]) <= now and a_fed < 4:
                    if add_inventory(conn, user_id, "item_feed", -1):
                        conn.execute(
                            "UPDATE animals SET fed_until = ?, boosted = 0, last_updated = ? WHERE id = ?",
                            (now + cfg["fed_duration"], now, ar["id"]),
                        )
                        a_fed += 1
            if a_col > 0:
                bump_stats(conn, user_id, products=a_col, golden=a_gold)
                actions_done += a_col
                summary_parts.append(f"thu {a_col} sp chuồng")
            if a_fed > 0:
                actions_done += a_fed
                summary_parts.append(f"cho {a_fed} thú ăn")

            # Collect ready fish & feed hungry fish
            f_rows = conn.execute("SELECT id, fish_type, prod_sec, fed_until FROM fish_pond WHERE user_id = ? ORDER BY id ASC", (user_id,)).fetchall()
            f_col = 0
            f_gold = 0
            f_fed = 0
            for fr in f_rows:
                ft = fr["fish_type"]
                if ft not in FISH_TYPES:
                    continue
                cfg = FISH_TYPES[ft]
                if float(fr["prod_sec"]) >= cfg["prod_time"] - 1e-6:
                    conn.execute("UPDATE fish_pond SET prod_sec = 0, boosted = 0, last_updated = ? WHERE id = ?", (now, fr["id"]))
                    is_g = random.random() < golden_chance
                    add_inventory(conn, user_id, f"gold_fish_{ft}" if is_g else f"fish_{ft}", 1)
                    f_col += 1
                    if is_g:
                        f_gold += 1
                elif float(fr["fed_until"]) <= now and f_fed < 4:
                    if add_inventory(conn, user_id, "item_fish_feed", -1):
                        conn.execute(
                            "UPDATE fish_pond SET fed_until = ?, boosted = 0, last_updated = ? WHERE id = ?",
                            (now + cfg["fed_duration"], now, fr["id"]),
                        )
                        f_fed += 1
            if f_col > 0:
                bump_stats(conn, user_id, fish_harvested=f_col, golden=f_gold)
                actions_done += f_col
                summary_parts.append(f"kéo {f_col} cá")
            if f_fed > 0:
                actions_done += f_fed
                summary_parts.append(f"rải cám {f_fed} cá")

        if actions_done > 0:
            conn.execute("UPDATE hired_workers SET tasks_done = tasks_done + ? WHERE id = ?", (actions_done, w["id"]))
            bump_stats(conn, user_id, helper_actions=actions_done)
            push_worker_alert(user_id, f"👷 {w['display_name']} vừa {' & '.join(summary_parts)}!")


def build_hired_workers_payload(conn, user_id: int, now: float):
    conn.execute("DELETE FROM hired_workers WHERE employer_id = ? AND expires_at <= ?", (user_id, now))
    rows = conn.execute(
        "SELECT * FROM hired_workers WHERE employer_id = ? ORDER BY id ASC",
        (user_id,),
    ).fetchall()
    active = []
    for r in rows:
        rem = round(max(0.0, float(r["expires_at"]) - now), 1)
        active.append(
            {
                "id": r["id"],
                "worker_type": r["worker_type"],
                "worker_ref": r["worker_ref"],
                "display_name": r["display_name"],
                "gender": r["gender"] if r["gender"] in VALID_GENDERS else "male",
                "role": r["role"],
                "role_label": PLAYER_HIRE_ROLES.get(r["role"], r["role"]),
                "seed_crop": r["seed_crop"],
                "remaining_sec": rem,
                "tasks_done": int(r["tasks_done"] or 0),
                "wage_paid": int(r["wage_paid"] or 0),
            }
        )

    wage_rows = conn.execute(
        "SELECT id, employer_name, role, duration_min, earned_coins, claimed, created_at "
        "FROM wage_logs WHERE worker_user_id = ? ORDER BY id DESC LIMIT 20",
        (user_id,),
    ).fetchall()
    unclaimed_coins = 0
    unclaimed_count = 0
    wage_history = []
    for wr in wage_rows:
        is_c = bool(wr["claimed"])
        if not is_c:
            unclaimed_coins += int(wr["earned_coins"])
            unclaimed_count += 1
        wage_history.append(
            {
                "id": wr["id"],
                "employer_name": wr["employer_name"],
                "role_label": PLAYER_HIRE_ROLES.get(wr["role"], wr["role"]),
                "duration_min": int(wr["duration_min"]),
                "earned_coins": int(wr["earned_coins"]),
                "claimed": is_c,
                "time_str": time.strftime("%H:%M %d/%m", time.gmtime(float(wr["created_at"]) + 7 * 3600)),
            }
        )

    candidates = []
    for ur in conn.execute(
        """
        SELECT u.id, u.username, u.gender, u.startup_level,
               (SELECT COUNT(*) FROM debts d WHERE d.user_id = u.id) AS courses_cleared,
               COALESCE(s.crops_harvested, 0) AS crops_harvested
        FROM users u
        LEFT JOIN user_stats s ON s.user_id = u.id
        WHERE u.id != ?
        ORDER BY crops_harvested DESC, u.id ASC
        LIMIT 30
        """,
        (user_id,),
    ).fetchall():
        cc = int(ur["courses_cleared"] or 0)
        st_l = max(0, min(3, int(ur["startup_level"] or 0)))
        title = STARTUP_TIERS[st_l]["name"] if (cc >= len(COURSE_ORDER) and st_l > 0) else ACADEMIC_TITLES.get(cc, ACADEMIC_TITLES[0])
        candidates.append(
            {
                "username": ur["username"],
                "gender": ur["gender"] if ur["gender"] in VALID_GENDERS else "male",
                "title": title,
                "courses_cleared": cc,
                "crops_harvested": int(ur["crops_harvested"] or 0),
            }
        )

    npc_catalog = [
        {"key": k, **NPC_WORKER_CATALOG[k]}
        for k in NPC_WORKER_ORDER
    ]

    return {
        "active": active,
        "max_workers": MAX_HIRED_WORKERS,
        "npc_catalog": npc_catalog,
        "durations": HIRED_DURATIONS,
        "player_prices": PLAYER_HIRE_PRICES,
        "player_roles": PLAYER_HIRE_ROLES,
        "wage_share_pct": int(round(HIRED_PLAYER_WAGE_SHARE * 100)),
        "candidates": candidates,
        "unclaimed_wages": unclaimed_coins,
        "unclaimed_count": unclaimed_count,
        "wage_history": wage_history,
    }


def sync_plots(
    conn,
    user_id: int,
    now: float,
    grow_mult: float = 1.0,
    sprinkler_slots=None,
    season_key: str = "spring",
    scarecrow_slots=None,
    greenhouse_slots=None,
    base_grow_mult: float = 1.0,
):
    weather = get_weather_info(now)
    hazard = get_seasonal_hazard(season_key, weather["is_raining"])
    sp_slots = sprinkler_slots or set()
    sc_slots = scarecrow_slots or set()
    gh_slots = greenhouse_slots or set()
    base_spawn_rate = 0.08 if FAST_PEST_MODE else PEST_SPAWN_CHANCE_PER_SEC
    eat_dur = 25.0 if FAST_PEST_MODE else PEST_EAT_DURATION

    rows = conn.execute(
        "SELECT slot_index, crop_type, growth_sec, water_until, fertilized, protected, has_pest, pest_eat_at, last_updated "
        "FROM plots WHERE user_id = ?",
        (user_id,),
    ).fetchall()
    for row in rows:
        slot_idx = row["slot_index"]
        crop_type = row["crop_type"]
        growth_sec = float(row["growth_sec"])
        water_until = float(row["water_until"])
        fertilized = int(row["fertilized"] or 0)
        protected = int(row["protected"] or 0)
        has_pest = int(row["has_pest"] or 0)
        pest_eat_at = float(row["pest_eat_at"] or 0.0)
        last_updated = float(row["last_updated"])
        has_sprinkler = slot_idx in sp_slots
        in_greenhouse = slot_idx in gh_slots
        has_scarecrow = slot_idx in sc_slots

        dt_elapsed = max(0.0, now - last_updated)

        # Compute new water_until (Summer heatwave drains outdoor water 2x faster!)
        if has_sprinkler:
            new_water_until = max(water_until, now + 60.0)
        elif weather["is_raining"] and not in_greenhouse:
            new_water_until = max(water_until, now + 15.0)
        else:
            new_water_until = water_until
            if (
                not in_greenhouse
                and hazard
                and hazard["key"] == "heatwave"
                and water_until > last_updated
                and dt_elapsed > 0
            ):
                extra_drain = min(water_until - last_updated, dt_elapsed) * (HEATWAVE_WATER_DRAIN_MULT - 1.0)
                new_water_until = max(last_updated, water_until - extra_drain)

        if crop_type and crop_type in CROPS:
            grow_time = CROPS[crop_type]["grow_time"]
            if in_greenhouse and has_pest:
                has_pest = 0
                pest_eat_at = 0.0

            # 1. Check if active pest finished eating the crop
            if has_pest and pest_eat_at > 0 and now >= pest_eat_at:
                lost_name = CROPS[crop_type]["name"]
                crop_type = None
                growth_sec = 0.0
                fertilized = 0
                protected = 0
                has_pest = 0
                pest_eat_at = 0.0
                bump_stats(conn, user_id, crops_lost=1)
                push_pest_alert(user_id, f"🥀 Sâu đã ăn mất cây {lost_name} ở ô #{slot_idx + 1}! Mất cả rau lẫn vốn!")
            else:
                # 2. Grow crop if not currently being eaten by a pest
                if not has_pest and growth_sec < grow_time and dt_elapsed > 0:
                    if has_sprinkler:
                        wet_delta = dt_elapsed
                    elif in_greenhouse:
                        wet_delta = max(0.0, min(now, water_until) - last_updated) if water_until > last_updated else 0.0
                    else:
                        eff_wu = new_water_until if (hazard and hazard["key"] == "heatwave") else water_until
                        wet_delta = calc_wet_seconds(last_updated, now, eff_wu)

                    if wet_delta > 0:
                        if in_greenhouse:
                            # Greenhouse always maintains Spring climate (+25% crops, +25% extra for Strawberry)
                            eff_grow_mult = base_grow_mult * 1.25
                            fav_mult = 1.25 if CROPS[crop_type].get("favorite_season") == "spring" else 1.0
                            weather_mult = 1.0
                        else:
                            eff_grow_mult = grow_mult
                            fav_mult = 1.25 if CROPS[crop_type].get("favorite_season") == season_key else 1.0
                            weather_mult = hazard["outdoor_grow_mult"] if hazard else 1.0
                        mult = (FERTILIZER_SPEED_MULT if fertilized else 1.0) * eff_grow_mult * fav_mult * weather_mult
                        growth_sec = min(grow_time, growth_sec + wet_delta * mult)

                # 3. Random pest spawn on growing, unprotected outdoor crops
                if not in_greenhouse and not has_pest and not protected and growth_sec < grow_time - 1e-6 and dt_elapsed > 0:
                    eff_dt = min(15.0, dt_elapsed)
                    slot_spawn_rate = base_spawn_rate * ((1.0 - SCARECROW_PEST_REDUCTION) if has_scarecrow else 1.0)
                    prob = 1.0 - ((1.0 - slot_spawn_rate) ** eff_dt)
                    if random.random() < prob:
                        has_pest = 1
                        pest_eat_at = now + eat_dur
                        push_pest_alert(user_id, f"🐛 Cảnh báo! Sâu ăn lá xuất hiện ở ô #{slot_idx + 1} ({CROPS[crop_type]['name']})!")
        else:
            protected = 0
            has_pest = 0
            pest_eat_at = 0.0

        conn.execute(
            "UPDATE plots SET crop_type = ?, growth_sec = ?, water_until = ?, fertilized = ?, "
            "protected = ?, has_pest = ?, pest_eat_at = ?, last_updated = ? "
            "WHERE user_id = ? AND slot_index = ?",
            (crop_type, growth_sec, new_water_until, fertilized, protected, has_pest, pest_eat_at, now, user_id, slot_idx),
        )


def sync_animals(conn, user_id: int, now: float, grow_mult: float = 1.0):
    rows = conn.execute(
        "SELECT id, animal_type, prod_sec, fed_until, boosted, last_updated FROM animals WHERE user_id = ?",
        (user_id,),
    ).fetchall()
    for row in rows:
        a_type = row["animal_type"]
        if a_type not in ANIMALS:
            continue
        prod_time = ANIMALS[a_type]["prod_time"]
        prod_sec = float(row["prod_sec"])
        fed_until = float(row["fed_until"])
        boosted = int(row["boosted"] or 0)
        last_updated = float(row["last_updated"])

        if prod_sec < prod_time and fed_until > last_updated and now > last_updated:
            fed_end = min(now, fed_until)
            delta = max(0.0, fed_end - last_updated)
            mult = (VEG_FEED_SPEED_MULT if boosted else 1.0) * grow_mult
            prod_sec = min(prod_time, prod_sec + delta * mult)

        conn.execute(
            "UPDATE animals SET prod_sec = ?, last_updated = ? WHERE id = ?",
            (prod_sec, now, row["id"]),
        )


def sync_pond_fish(conn, user_id: int, now: float, grow_mult: float = 1.0):
    rows = conn.execute(
        "SELECT id, fish_type, prod_sec, fed_until, boosted, last_updated FROM fish_pond WHERE user_id = ?",
        (user_id,),
    ).fetchall()
    for row in rows:
        f_type = row["fish_type"]
        if f_type not in FISH_TYPES:
            continue
        prod_time = FISH_TYPES[f_type]["prod_time"]
        prod_sec = float(row["prod_sec"])
        fed_until = float(row["fed_until"])
        boosted = int(row["boosted"] or 0)
        last_updated = float(row["last_updated"])

        if prod_sec < prod_time and fed_until > last_updated and now > last_updated:
            fed_end = min(now, fed_until)
            delta = max(0.0, fed_end - last_updated)
            mult = (VEG_FEED_SPEED_MULT if boosted else 1.0) * grow_mult
            prod_sec = min(prod_time, prod_sec + delta * mult)

        conn.execute(
            "UPDATE fish_pond SET prod_sec = ?, last_updated = ? WHERE id = ?",
            (prod_sec, now, row["id"]),
        )


def build_active_shipment(conn, user_id: int, now: float):
    row = conn.execute(
        "SELECT * FROM shipments WHERE user_id = ? AND claimed = 0 ORDER BY id DESC LIMIT 1",
        (user_id,),
    ).fetchone()
    if not row:
        return None
    depart_at = float(row["depart_at"])
    return_at = float(row["return_at"])
    trip_sec = max(1.0, return_at - depart_at)
    remaining = max(0.0, return_at - now)
    progress = min(1.0, max(0.0, (now - depart_at) / trip_sec))
    arrived = now >= return_at - 1e-6
    try:
        items = json.loads(row["items_json"])
    except Exception:
        items = {}
    return {
        "id": row["id"],
        "items": items,
        "item_count": row["item_count"],
        "base_value": row["base_value"],
        "bonus_value": row["bonus_value"],
        "total_payout": row["total_payout"],
        "depart_at": depart_at,
        "return_at": return_at,
        "trip_sec": round(trip_sec, 1),
        "remaining_sec": round(remaining, 2),
        "progress": round(progress, 4),
        "arrived": arrived,
    }


def build_crafting_jobs(conn, user_id: int, now: float):
    rows = conn.execute(
        "SELECT id, recipe_key, started_at, finish_at FROM crafting_jobs WHERE user_id = ? ORDER BY id ASC",
        (user_id,),
    ).fetchall()
    jobs = []
    for r in rows:
        rk = r["recipe_key"]
        if rk not in RECIPES:
            continue
        start = float(r["started_at"])
        finish = float(r["finish_at"])
        dur = max(1.0, finish - start)
        rem = max(0.0, finish - now)
        prog = min(1.0, max(0.0, (now - start) / dur))
        jobs.append(
            {
                "id": r["id"],
                "recipe_key": rk,
                "duration": round(dur, 1),
                "remaining_sec": round(rem, 2),
                "progress": round(prog, 4),
                "ready": now >= finish - 1e-6,
            }
        )
    return jobs


def build_debts_payload(cleared: dict, coins: int, inventory: dict, tuition_discount: float = 0.0, startup_level: int = 0):
    disc = max(0.0, min(0.30, float(tuition_discount or 0.0)))
    courses = []
    ready_count = 0
    for key in COURSE_ORDER:
        cfg = COURSE_DEBTS[key]
        is_paid = key in cleared
        req_missing = [r for r in cfg["requires"] if r not in cleared]
        eff_coins = int(round(cfg["coins"] * (1.0 - disc))) if (not is_paid and disc > 0) else cfg["coins"]
        can_afford = (not is_paid) and (len(req_missing) == 0) and (coins >= eff_coins)
        if can_afford:
            for item_k, need_qty in cfg["items"].items():
                if inventory.get(item_k, 0) < need_qty:
                    can_afford = False
                    break
        if can_afford:
            ready_count += 1
        courses.append(
            {
                "key": key,
                "code": cfg["code"],
                "name": cfg["name"],
                "credits": cfg["credits"],
                "quote": cfg["quote"],
                "base_coins": cfg["coins"],
                "coins": eff_coins,
                "items": cfg["items"],
                "requires": cfg["requires"],
                "req_missing": req_missing,
                "buff_label": cfg["buff_label"],
                "paid": is_paid,
                "paid_at": cleared.get(key),
                "can_pay": can_afford,
            }
        )

    cleared_count = len(cleared)
    total_count = len(COURSE_ORDER)
    return {
        "courses": courses,
        "cleared_count": cleared_count,
        "total_count": total_count,
        "remaining_count": total_count - cleared_count,
        "ready_count": ready_count,
        "graduated": cleared_count >= total_count,
        "tuition_discount": round(disc, 2),
        "startup_level": max(0, min(3, int(startup_level or 0))),
        "startup_tiers": STARTUP_TIERS,
        "academic_title": (
            STARTUP_TIERS[max(0, min(3, int(startup_level or 0)))]["name"]
            if (cleared_count >= total_count and int(startup_level or 0) > 0)
            else ACADEMIC_TITLES.get(cleared_count, ACADEMIC_TITLES[0])
        ),
        "buffs": get_academic_buffs(cleared),
    }


def get_day_key(now: float) -> str:
    return time.strftime("%Y-%m-%d", time.gmtime(now + 7 * 3600))


def ensure_daily_quests(conn, user_id: int, now: float) -> str:
    day_key = get_day_key(now)
    for q in DAILY_QUEST_TEMPLATES:
        conn.execute(
            "INSERT OR IGNORE INTO daily_quests (user_id, day_key, quest_key, progress, claimed) VALUES (?, ?, ?, 0, 0)",
            (user_id, day_key, q["key"]),
        )
    return day_key


def bump_daily_quest(conn, user_id: int, quest_key: str, delta: int, now: float):
    if delta <= 0 or quest_key not in DAILY_QUEST_MAP:
        return
    day_key = ensure_daily_quests(conn, user_id, now)
    conn.execute(
        "UPDATE daily_quests SET progress = progress + ? WHERE user_id = ? AND day_key = ? AND quest_key = ?",
        (delta, user_id, day_key, quest_key),
    )


def build_daily_quests_payload(conn, user_id: int, now: float):
    day_key = ensure_daily_quests(conn, user_id, now)
    rows = conn.execute(
        "SELECT quest_key, progress, claimed FROM daily_quests WHERE user_id = ? AND day_key = ?",
        (user_id, day_key),
    ).fetchall()
    row_map = {r["quest_key"]: r for r in rows}
    quests = []
    claimable = 0
    done_count = 0
    for q in DAILY_QUEST_TEMPLATES:
        r = row_map.get(q["key"])
        prog = int(r["progress"]) if r else 0
        claimed = bool(r["claimed"]) if r else False
        done = prog >= q["target"]
        if done:
            done_count += 1
        can_claim = done and not claimed
        if can_claim:
            claimable += 1
        quests.append(
            {
                **q,
                "progress": min(prog, q["target"]),
                "raw_progress": prog,
                "done": done,
                "claimed": claimed,
                "can_claim": can_claim,
            }
        )
    chest_row = conn.execute(
        "SELECT 1 FROM daily_chests WHERE user_id = ? AND day_key = ?",
        (user_id, day_key),
    ).fetchone()
    chest_claimed = chest_row is not None
    chest_can_claim = (done_count >= len(DAILY_QUEST_TEMPLATES)) and not chest_claimed
    if chest_can_claim:
        claimable += 1
    return {
        "day_key": day_key,
        "quests": quests,
        "done_count": done_count,
        "total_count": len(DAILY_QUEST_TEMPLATES),
        "claimable_count": claimable,
        "chest_claimed": chest_claimed,
        "chest_can_claim": chest_can_claim,
        "chest_reward_label": f"+{DAILY_CHEST_COINS} xu & +1 Canh Rau Củ Nóng",
    }


def build_leaderboard_payload(conn, current_user_id: int):
    rows = conn.execute(
        """
        SELECT u.id, u.username, u.gender, u.coins, u.startup_level,
               COALESCE(s.total_coins_earned, 0) AS total_earned,
               COALESCE(s.golden_harvested, 0) AS golden_harvested,
               COALESCE(s.farm_likes_received, 0) AS farm_likes,
               (SELECT COUNT(*) FROM debts d WHERE d.user_id = u.id) AS courses_cleared
        FROM users u
        LEFT JOIN user_stats s ON s.user_id = u.id
        ORDER BY total_earned DESC, u.coins DESC, u.id ASC
        LIMIT 10
        """
    ).fetchall()
    board = []
    for idx, r in enumerate(rows, start=1):
        cc = int(r["courses_cleared"] or 0)
        st_l = max(0, min(3, int(r["startup_level"] or 0)))
        title = STARTUP_TIERS[st_l]["name"] if (cc >= len(COURSE_ORDER) and st_l > 0) else ACADEMIC_TITLES.get(cc, ACADEMIC_TITLES[0])
        board.append(
            {
                "rank": idx,
                "username": r["username"],
                "gender": r["gender"],
                "total_earned": int(r["total_earned"] or 0),
                "coins": int(r["coins"] or 0),
                "courses_cleared": cc,
                "golden_harvested": int(r["golden_harvested"] or 0),
                "farm_likes": int(r["farm_likes"] or 0),
                "title": title,
                "is_me": r["id"] == current_user_id,
            }
        )
    return board


def build_compendium_payload(conn, user_id: int, st_row, unlocked_zones: list, inventory: dict, now: float):
    # Backfill any discovered items currently in inventory
    for k, qty in inventory.items():
        if qty > 0 and k in COLLECTION_KEYS_SET:
            conn.execute(
                "INSERT OR IGNORE INTO collections (user_id, item_key, discovered_at) VALUES (?, ?, ?)",
                (user_id, k, now),
            )

    disc_rows = conn.execute("SELECT item_key FROM collections WHERE user_id = ?", (user_id,)).fetchall()
    discovered = sorted([r["item_key"] for r in disc_rows if r["item_key"] in COLLECTION_KEYS_SET])
    disc_set = set(discovered)

    claimed_rows = conn.execute("SELECT ach_key FROM achievements WHERE user_id = ?", (user_id,)).fetchall()
    claimed_set = {r["ach_key"] for r in claimed_rows}

    def metric_val(metric: str) -> int:
        if metric == "collection_count":
            return len(disc_set)
        return int(st_row[metric]) if (st_row and metric in st_row.keys()) else 0

    ach_list = []
    claimable_count = 0
    for a in ACHIEVEMENTS:
        cur = metric_val(a["metric"])
        done = cur >= a["target"]
        claimed = a["key"] in claimed_set
        can_claim = done and not claimed
        if can_claim:
            claimable_count += 1
        ach_list.append(
            {
                **a,
                "current": min(cur, a["target"]),
                "raw_current": cur,
                "done": done,
                "claimed": claimed,
                "can_claim": can_claim,
            }
        )

    decor_owned = [k for k in DECORATION_KEYS if k in unlocked_zones]
    return {
        "discovered": discovered,
        "discovered_count": len(disc_set),
        "total_count": len(COLLECTION_CATALOG),
        "catalog": [{"key": k, "category": cat, "discovered": k in disc_set} for k, cat in COLLECTION_CATALOG],
        "achievements": ach_list,
        "claimable_count": claimable_count,
        "decorations_owned": decor_owned,
        "decorations_total": len(DECORATION_KEYS),
        "decor_sell_bonus_pct": int(round(len(decor_owned) * DECOR_SELL_BONUS_EACH * 100)),
    }


def is_tradeable_or_giftable_item(item_key: str) -> bool:
    if item_key in ("item_fertilizer", "item_pesticide", "item_feed", "item_fish_feed"):
        return True
    if item_key.startswith("seed_") and item_key[5:] in CROPS:
        return True
    is_gold = item_key.startswith("gold_")
    raw_key = item_key[5:] if is_gold else item_key
    if raw_key.startswith("crop_") and raw_key[5:] in CROPS:
        return True
    if raw_key.startswith("prod_") and raw_key[5:] in PRODUCT_TO_ANIMAL:
        return True
    if raw_key.startswith("fish_") and raw_key[5:] in FISH_TYPES:
        return True
    if raw_key.startswith("art_") and raw_key[4:] in RECIPES and RECIPES[raw_key[4:]]["category"] == "artisan":
        return True
    if not is_gold and raw_key.startswith("dish_") and raw_key[5:] in RECIPES and RECIPES[raw_key[5:]]["category"] == "dish":
        return True
    return False


def get_item_reference_price(item_key: str) -> int:
    if item_key == "item_fertilizer":
        return FERTILIZER_PRICE
    if item_key == "item_pesticide":
        return PESTICIDE_PRICE
    if item_key == "item_feed":
        return FEED_PRICE
    if item_key == "item_fish_feed":
        return FISH_FEED_PRICE
    if item_key.startswith("seed_") and item_key[5:] in CROPS:
        return CROPS[item_key[5:]]["seed_price"]
    is_gold = item_key.startswith("gold_")
    raw_key = item_key[5:] if is_gold else item_key
    mult = 2 if is_gold else 1
    if raw_key.startswith("crop_") and raw_key[5:] in CROPS:
        return CROPS[raw_key[5:]]["sell_price"] * mult
    if raw_key.startswith("prod_") and raw_key[5:] in PRODUCT_TO_ANIMAL:
        return ANIMALS[PRODUCT_TO_ANIMAL[raw_key[5:]]]["sell_price"] * mult
    if raw_key.startswith("fish_") and raw_key[5:] in FISH_TYPES:
        return FISH_TYPES[raw_key[5:]]["sell_price"] * mult
    if raw_key.startswith("art_") and raw_key[4:] in RECIPES:
        return RECIPES[raw_key[4:]]["sell_price"] * mult
    if raw_key.startswith("dish_") and raw_key[5:] in RECIPES:
        return 120
    return 25


def get_trader_cycle_deals(now: float):
    cycle_id = int(now // TRADER_CYCLE_SEC)
    remaining = round(TRADER_CYCLE_SEC - (now % TRADER_CYCLE_SEC), 1)
    rng = random.Random(cycle_id * 9173 + 42)
    picks = rng.sample(TRADER_DEAL_POOL, k=3)
    deals = [TRADER_MYSTERY_BOX] + picks
    return cycle_id, remaining, deals


def roll_mystery_box_reward(conn, user_id: int, now: float):
    r = random.random()
    if r < 0.16:
        conn.execute("UPDATE users SET coins = coins + 180 WHERE id = ?", (user_id,))
        bump_stats(conn, user_id, coins=180)
        return "💎 ĐỘC ĐẮC HỘP MÙ! Nhận ngay +180 xu!"
    elif r < 0.34:
        add_inventory(conn, user_id, "dish_royal_feast", 1)
        return "👑 Trúng lớn +1 Mâm Cỗ Cá Koi Đại Gia (siêu buff 150s)!"
    elif r < 0.52:
        add_inventory(conn, user_id, "gold_crop_pumpkin", 1)
        return "✨ Trúng +1 Bí Ngô Vàng (×2 giá bán & dự thi Lễ Hội)!"
    elif r < 0.70:
        add_inventory(conn, user_id, "seed_pumpkin", 2)
        add_inventory(conn, user_id, "seed_strawberry", 2)
        return "🌱 Trúng gói hạt giống quý: +2 Bí Ngô & +2 Dâu Tây!"
    elif r < 0.86:
        add_inventory(conn, user_id, "item_fertilizer", 3)
        add_inventory(conn, user_id, "item_pesticide", 2)
        return "⚡ Trúng gói vật tư: +3 Phân Bón & +2 Thuốc Trừ Sâu!"
    else:
        add_inventory(conn, user_id, "dish_fish_hotpot", 1)
        conn.execute("UPDATE users SET coins = coins + 40 WHERE id = ?", (user_id,))
        bump_stats(conn, user_id, coins=40)
        return "🍲 Trúng +1 Lẩu Cá Chép Quê Hương & +40 xu!"


def build_fair_and_social_payload(conn, user_id: int, now: float):
    cycle_id, trader_rem, raw_deals = get_trader_cycle_deals(now)
    # Clean old trader purchase history older than 2 cycles
    conn.execute("DELETE FROM trader_purchases WHERE cycle_id < ?", (cycle_id - 2,))
    p_rows = conn.execute(
        "SELECT deal_id, count FROM trader_purchases WHERE user_id = ? AND cycle_id = ?",
        (user_id, cycle_id),
    ).fetchall()
    bought_map = {r["deal_id"]: int(r["count"]) for r in p_rows}

    trader_deals = []
    for d in raw_deals:
        used = bought_map.get(d["deal_id"], 0)
        trader_deals.append(
            {
                "deal_id": d["deal_id"],
                "title": d["title"],
                "desc": d["desc"],
                "icon": d["icon"],
                "is_golden": bool(d.get("is_golden", False)),
                "price": d["price"],
                "limit": d["limit"],
                "bought": used,
                "remaining_stock": max(0, d["limit"] - used),
            }
        )

    listing_rows = conn.execute(
        "SELECT id, seller_id, seller_name, item_key, quantity, total_price, created_at "
        "FROM fair_listings ORDER BY id DESC LIMIT 40"
    ).fetchall()
    listings = []
    my_listing_count = 0
    for r in listing_rows:
        is_mine = r["seller_id"] == user_id
        if is_mine:
            my_listing_count += 1
        listings.append(
            {
                "id": r["id"],
                "seller_id": r["seller_id"],
                "seller_name": r["seller_name"],
                "item_key": r["item_key"],
                "quantity": int(r["quantity"]),
                "total_price": int(r["total_price"]),
                "is_mine": is_mine,
            }
        )

    day_key = get_day_key(now)
    sent_today = conn.execute(
        "SELECT COUNT(*) AS c FROM player_gifts WHERE sender_id = ? AND day_key = ?",
        (user_id, day_key),
    ).fetchone()["c"]

    inbox_rows = conn.execute(
        "SELECT id, sender_name, item_key, quantity, note, created_at "
        "FROM player_gifts WHERE receiver_id = ? AND claimed = 0 ORDER BY id DESC LIMIT 20",
        (user_id,),
    ).fetchall()
    inbox = [
        {
            "id": r["id"],
            "sender_name": r["sender_name"],
            "item_key": r["item_key"],
            "quantity": int(r["quantity"]),
            "note": r["note"],
        }
        for r in inbox_rows
    ]

    other_users = [
        {"username": r["username"], "gender": r["gender"]}
        for r in conn.execute(
            "SELECT username, gender FROM users WHERE id != ? ORDER BY username ASC LIMIT 30",
            (user_id,),
        ).fetchall()
    ]

    return {
        "trader": {
            "cycle_id": cycle_id,
            "remaining_sec": trader_rem,
            "cycle_sec": TRADER_CYCLE_SEC,
            "deals": trader_deals,
        },
        "listings": listings,
        "my_listing_count": my_listing_count,
        "max_listings": FAIR_MAX_LISTINGS_PER_USER,
        "fee_pct": int(round(FAIR_FEE_RATE * 100)),
        "inbox": inbox,
        "unread_gifts": len(inbox),
        "gifts_sent_today": int(sent_today),
        "gift_daily_limit": PLAYER_GIFT_DAILY_LIMIT,
        "gift_karma_coins": PLAYER_GIFT_KARMA_COINS,
        "other_players": other_users,
    }


def build_neighbor_farm_snapshot(conn, viewer_id: int, host_id: int, now: float):
    host = conn.execute(
        "SELECT id, username, gender, startup_level FROM users WHERE id = ?",
        (host_id,),
    ).fetchone()
    if not host:
        return None

    ensure_user_plots(conn, host_id, now)
    ensure_user_stats(conn, host_id)
    unlocked_zones = get_unlocked_zones(conn, host_id)
    sprinkler_slots = get_sprinkler_slots(unlocked_zones)
    scarecrow_slots = get_scarecrow_slots(unlocked_zones)
    greenhouse_slots = get_greenhouse_slots(unlocked_zones)
    season_info = get_season_info(now)
    weather = get_weather_info(now)

    cleared = get_cleared_courses(conn, host_id)
    acad = get_academic_buffs(cleared)
    sync_plots(
        conn, host_id, now, acad["grow_mult"] * season_info["crop_grow_mult"],
        sprinkler_slots, season_info["key"], scarecrow_slots, greenhouse_slots, acad["grow_mult"],
    )
    # Do not clutter pending alerts for host during passive visit
    PENDING_PEST_ALERTS.pop(host_id, None)

    plot_rows = conn.execute(
        "SELECT slot_index, crop_type, growth_sec, water_until, fertilized, protected, has_pest, pest_eat_at "
        "FROM plots WHERE user_id = ? ORDER BY slot_index ASC",
        (host_id,),
    ).fetchall()

    plots = []
    dry_count = 0
    pest_count = 0
    ripe_count = 0
    planted_count = 0
    for r in plot_rows:
        ct = r["crop_type"]
        in_gh = r["slot_index"] in greenhouse_slots
        auto_w = r["slot_index"] in sprinkler_slots
        w_rem = 999.0 if auto_w else max(0.0, float(r["water_until"]) - now)
        if weather["is_raining"] and not in_gh:
            w_rem = max(w_rem, weather["remaining_sec"] + 15.0)
        is_w = auto_w or w_rem > 0.0
        prog = 0.0
        ready = False
        if ct and ct in CROPS:
            planted_count += 1
            gt = CROPS[ct]["grow_time"]
            prog = min(1.0, float(r["growth_sec"]) / gt)
            ready = float(r["growth_sec"]) >= gt - 1e-6 and not bool(r["has_pest"])
            if ready:
                ripe_count += 1
            elif not is_w:
                dry_count += 1
        elif not is_w:
            dry_count += 1

        has_p = bool(r["has_pest"])
        if has_p:
            pest_count += 1
        p_rem = round(max(0.0, float(r["pest_eat_at"] or 0.0) - now), 1) if has_p else 0.0

        plots.append(
            {
                "slot_index": r["slot_index"],
                "crop_type": ct,
                "progress": round(prog, 3),
                "ready": ready,
                "is_watered": is_w,
                "auto_watered": auto_w,
                "fertilized": bool(r["fertilized"]),
                "in_greenhouse": in_gh,
                "has_pest": has_p,
                "pest_remaining": p_rem,
            }
        )

    animal_counts = {"chicken": 0, "sheep": 0, "cow": 0}
    for ar in conn.execute("SELECT animal_type FROM animals WHERE user_id = ?", (host_id,)).fetchall():
        if ar["animal_type"] in animal_counts:
            animal_counts[ar["animal_type"]] += 1

    fish_counts = {"perch": 0, "carp": 0, "koi": 0}
    for fr in conn.execute("SELECT fish_type FROM fish_pond WHERE user_id = ?", (host_id,)).fetchall():
        if fr["fish_type"] in fish_counts:
            fish_counts[fr["fish_type"]] += 1

    pet_rows = conn.execute("SELECT pet_type, hearts FROM pets WHERE user_id = ?", (host_id,)).fetchall()
    pets_owned = [{"pet_type": p["pet_type"], "hearts": int(p["hearts"] or 1)} for p in pet_rows]

    st = conn.execute("SELECT total_coins_earned, farm_likes_received, festival_trophies FROM user_stats WHERE user_id = ?", (host_id,)).fetchone()
    total_earned = int(st["total_coins_earned"]) if st else 0
    likes_total = int(st["farm_likes_received"]) if st else 0
    trophies = int(st["festival_trophies"]) if st else 0

    day_key = get_day_key(now)
    liked_today = conn.execute(
        "SELECT 1 FROM farm_likes WHERE liker_id = ? AND target_id = ? AND day_key = ?",
        (viewer_id, host_id, day_key),
    ).fetchone() is not None

    cc = len(cleared)
    st_l = max(0, min(3, int(host["startup_level"] or 0)))
    title = STARTUP_TIERS[st_l]["name"] if (cc >= len(COURSE_ORDER) and st_l > 0) else ACADEMIC_TITLES.get(cc, ACADEMIC_TITLES[0])

    guest_rows = conn.execute(
        "SELECT visitor_name, action_type, detail, note, created_at FROM visit_logs "
        "WHERE host_id = ? ORDER BY id DESC LIMIT 10",
        (host_id,),
    ).fetchall()
    recent_guests = [
        {
            "visitor_name": g["visitor_name"],
            "action_type": g["action_type"],
            "detail": g["detail"],
            "note": g["note"],
            "time_str": time.strftime("%H:%M %d/%m", time.gmtime(float(g["created_at"]) + 7 * 3600)),
        }
        for g in guest_rows
    ]

    helper_type = "robot" if "farm_robot" in unlocked_zones else ("intern" if "intern_helper" in unlocked_zones else None)
    decor_owned = [k for k in DECORATION_KEYS if k in unlocked_zones]

    return {
        "username": host["username"],
        "gender": host["gender"] if host["gender"] in VALID_GENDERS else "male",
        "academic_title": title,
        "rank_title": get_farm_rank(total_earned)["title"],
        "courses_cleared": cc,
        "startup_level": st_l,
        "trophies": trophies,
        "likes_total": likes_total,
        "liked_today_by_me": liked_today,
        "unlocked_zones": unlocked_zones,
        "decorations_owned": decor_owned,
        "helper_type": helper_type,
        "plots": plots,
        "total_plots": len(plots),
        "planted_count": planted_count,
        "ripe_count": ripe_count,
        "dry_count": dry_count,
        "pest_count": pest_count,
        "animal_counts": animal_counts,
        "animal_total": sum(animal_counts.values()),
        "fish_counts": fish_counts,
        "fish_total": sum(fish_counts.values()),
        "pets_owned": pets_owned,
        "recent_guests": recent_guests,
    }


def build_neighbors_payload(conn, user_id: int, now: float):
    day_key = get_day_key(now)
    helps_today = conn.execute(
        "SELECT COUNT(*) AS c FROM visit_logs WHERE visitor_id = ? AND day_key = ? AND action_type IN ('water', 'pest')",
        (user_id, day_key),
    ).fetchone()["c"]
    likes_today = conn.execute(
        "SELECT COUNT(*) AS c FROM farm_likes WHERE liker_id = ? AND day_key = ?",
        (user_id, day_key),
    ).fetchone()["c"]

    liked_targets = {
        r["target_id"]
        for r in conn.execute(
            "SELECT target_id FROM farm_likes WHERE liker_id = ? AND day_key = ?",
            (user_id, day_key),
        ).fetchall()
    }

    rows = conn.execute(
        """
        SELECT u.id, u.username, u.gender, u.startup_level,
               COALESCE(s.farm_likes_received, 0) AS likes,
               COALESCE(s.total_coins_earned, 0) AS total_earned,
               (SELECT COUNT(*) FROM debts d WHERE d.user_id = u.id) AS courses_cleared,
               (SELECT COUNT(*) FROM plots p WHERE p.user_id = u.id AND p.crop_type IS NOT NULL) AS planted_cnt,
               (SELECT COUNT(*) FROM plots p WHERE p.user_id = u.id AND p.has_pest = 1 AND p.crop_type IS NOT NULL) AS pest_cnt,
               (SELECT COUNT(*) FROM plots p WHERE p.user_id = u.id AND p.crop_type IS NOT NULL AND p.water_until <= ?) AS dry_cnt,
               (SELECT COUNT(*) FROM unlocked_zones z WHERE z.user_id = u.id) AS zones_cnt
        FROM users u
        LEFT JOIN user_stats s ON s.user_id = u.id
        WHERE u.id != ?
        ORDER BY pest_cnt DESC, likes DESC, total_earned DESC, u.id ASC
        LIMIT 30
        """,
        (now, user_id),
    ).fetchall()

    directory = []
    pests_in_village = 0
    for r in rows:
        cc = int(r["courses_cleared"] or 0)
        st_l = max(0, min(3, int(r["startup_level"] or 0)))
        title = STARTUP_TIERS[st_l]["name"] if (cc >= len(COURSE_ORDER) and st_l > 0) else ACADEMIC_TITLES.get(cc, ACADEMIC_TITLES[0])
        p_cnt = int(r["pest_cnt"] or 0)
        if p_cnt > 0:
            pests_in_village += p_cnt
        directory.append(
            {
                "username": r["username"],
                "gender": r["gender"] if r["gender"] in VALID_GENDERS else "male",
                "title": title,
                "courses_cleared": cc,
                "startup_level": st_l,
                "likes": int(r["likes"] or 0),
                "liked_today": r["id"] in liked_targets,
                "planted_count": int(r["planted_cnt"] or 0),
                "pest_count": p_cnt,
                "dry_count": int(r["dry_cnt"] or 0),
                "zones_count": int(r["zones_cnt"] or 0),
            }
        )

    my_guestbook_rows = conn.execute(
        "SELECT visitor_name, action_type, detail, note, created_at FROM visit_logs "
        "WHERE host_id = ? ORDER BY id DESC LIMIT 20",
        (user_id,),
    ).fetchall()
    my_guestbook = [
        {
            "visitor_name": g["visitor_name"],
            "action_type": g["action_type"],
            "detail": g["detail"],
            "note": g["note"],
            "time_str": time.strftime("%H:%M %d/%m", time.gmtime(float(g["created_at"]) + 7 * 3600)),
        }
        for g in my_guestbook_rows
    ]

    my_st = conn.execute("SELECT farm_likes_received FROM user_stats WHERE user_id = ?", (user_id,)).fetchone()
    my_likes = int(my_st["farm_likes_received"]) if my_st else 0

    return {
        "directory": directory,
        "pests_in_village": pests_in_village,
        "my_likes": my_likes,
        "my_guestbook": my_guestbook,
        "helps_today": int(helps_today),
        "help_daily_limit": VISIT_HELP_DAILY_LIMIT,
        "likes_today": int(likes_today),
        "like_daily_limit": VISIT_LIKE_DAILY_LIMIT,
        "water_reward": VISIT_WATER_REWARD,
        "pest_reward": VISIT_PEST_REWARD,
        "like_reward": VISIT_LIKE_REWARD,
    }


def build_state(conn, user_id: int, now: float):
    ensure_user_plots(conn, user_id, now)
    ensure_user_stats(conn, user_id)

    user = conn.execute(
        "SELECT id, username, coins, gender, pos_x, pos_y, facing, watering_level, truck_level, basket_level, rod_level, "
        "food_buff_key, food_buff_until, tuition_discount, flash_item, flash_until, luck_buff_until, startup_level, helper_last_at "
        "FROM users WHERE id = ?",
        (user_id,),
    ).fetchone()

    unlocked_zones = get_unlocked_zones(conn, user_id)
    sprinkler_slots = get_sprinkler_slots(unlocked_zones)
    scarecrow_slots = get_scarecrow_slots(unlocked_zones)
    greenhouse_slots = get_greenhouse_slots(unlocked_zones)
    season_info = get_season_info(now)

    cleared_courses = get_cleared_courses(conn, user_id)
    academic_buffs = get_academic_buffs(cleared_courses)
    food_buff = get_active_food_buff(user, now)
    pets_list = get_user_pets(conn, user_id, now)
    pet_buffs = get_pet_buffs(pets_list)
    luck_rem = max(0.0, float(user["luck_buff_until"] or 0.0) - now)
    startup_lvl = max(0, min(3, int(user["startup_level"] or 0)))
    flash_rem = max(0.0, float(user["flash_until"] or 0.0) - now)
    flash_crop = user["flash_item"] if (flash_rem > 0 and user["flash_item"] in CROPS) else None
    decor_count = sum(1 for k in DECORATION_KEYS if k in unlocked_zones)
    npc_buffs = get_npc_buffs(conn, user_id)
    total_buffs = combine_buffs(academic_buffs, food_buff, pet_buffs, season_info, luck_rem > 0, startup_lvl, decor_count, npc_buffs)

    sync_plots(
        conn, user_id, now, total_buffs["crop_grow_mult"], sprinkler_slots,
        season_info["key"], scarecrow_slots, greenhouse_slots, total_buffs["grow_mult"],
    )
    w_lvl_tmp = max(1, min(3, int(user["watering_level"] or 1)))
    b_lvl_tmp = max(1, min(3, int(user["basket_level"] or 1)))
    g_chance_tmp = min(0.92, BASKET_UPGRADES[b_lvl_tmp]["golden_chance"] + total_buffs["golden_bonus"])
    helper_info = run_garden_helper(conn, user_id, now, unlocked_zones, WATERING_UPGRADES[w_lvl_tmp]["duration"], float(user["helper_last_at"] or 0.0))
    sync_animals(conn, user_id, now, total_buffs["animal_fish_grow_mult"])
    sync_pond_fish(conn, user_id, now, total_buffs["animal_fish_grow_mult"])
    run_hired_workers(conn, user_id, now, get_allowed_slots(unlocked_zones), sprinkler_slots, WATERING_UPGRADES[w_lvl_tmp]["duration"], g_chance_tmp)

    watering_level = max(1, min(3, int(user["watering_level"] or 1)))
    truck_level = max(1, min(3, int(user["truck_level"] or 1)))
    basket_level = max(1, min(3, int(user["basket_level"] or 1)))
    rod_level = max(1, min(3, int(user["rod_level"] or 1)))
    water_cfg = WATERING_UPGRADES[watering_level]
    pasture_capacity = get_pasture_capacity(unlocked_zones)
    pond_capacity = get_pond_capacity(unlocked_zones)
    workshop_capacity = get_workshop_capacity(unlocked_zones)
    weather = get_weather_info(now)

    inv_rows = conn.execute("SELECT item_key, quantity FROM inventory WHERE user_id = ?", (user_id,)).fetchall()
    inventory = {r["item_key"]: r["quantity"] for r in inv_rows}

    for key in CROPS:
        inventory.setdefault(f"seed_{key}", 0)
        inventory.setdefault(f"crop_{key}", 0)
        inventory.setdefault(f"gold_crop_{key}", 0)
    for p_key in PRODUCT_ORDER:
        inventory.setdefault(f"prod_{p_key}", 0)
        inventory.setdefault(f"gold_prod_{p_key}", 0)
    for f_key in FISH_ORDER:
        inventory.setdefault(f"fish_{f_key}", 0)
        inventory.setdefault(f"gold_fish_{f_key}", 0)
    for r_key in ARTISAN_ORDER:
        inventory.setdefault(f"art_{r_key}", 0)
        inventory.setdefault(f"gold_art_{r_key}", 0)
    for d_key in DISH_ORDER:
        inventory.setdefault(f"dish_{d_key}", 0)
    inventory.setdefault("item_fertilizer", 0)
    inventory.setdefault("item_pesticide", 0)
    inventory.setdefault("item_feed", 0)
    inventory.setdefault("item_fish_feed", 0)

    orders_payload = build_village_orders_payload(conn, user_id, unlocked_zones, inventory, total_buffs, now)
    conn.commit()

    plot_rows = conn.execute(
        "SELECT slot_index, crop_type, growth_sec, water_until, fertilized, protected, has_pest, pest_eat_at, last_updated "
        "FROM plots WHERE user_id = ? ORDER BY slot_index ASC",
        (user_id,),
    ).fetchall()

    plots = []
    for r in plot_rows:
        crop_type = r["crop_type"]
        growth_sec = float(r["growth_sec"])
        water_until = float(r["water_until"])
        fertilized = bool(r["fertilized"])
        in_gh = r["slot_index"] in greenhouse_slots
        auto_watered = r["slot_index"] in sprinkler_slots
        water_remaining = 999.0 if auto_watered else max(0.0, water_until - now)
        if weather["is_raining"] and not in_gh:
            water_remaining = max(water_remaining, weather["remaining_sec"] + 15.0)
        ready = False
        progress = 0.0
        if crop_type and crop_type in CROPS:
            gt = CROPS[crop_type]["grow_time"]
            progress = min(1.0, growth_sec / gt)
            ready = growth_sec >= gt - 1e-6

        has_pest = bool(r["has_pest"])
        pest_eat_at = float(r["pest_eat_at"] or 0.0)
        pest_rem = round(max(0.0, pest_eat_at - now), 2) if has_pest else 0.0
        plots.append(
            {
                "slot_index": r["slot_index"],
                "crop_type": crop_type,
                "growth_sec": round(growth_sec, 2),
                "water_remaining": round(water_remaining, 2),
                "is_watered": auto_watered or water_remaining > 0.0,
                "auto_watered": auto_watered,
                "fertilized": fertilized,
                "protected": bool(r["protected"]),
                "scarecrow_protected": r["slot_index"] in scarecrow_slots,
                "in_greenhouse": in_gh,
                "has_pest": has_pest,
                "pest_remaining": pest_rem,
                "pest_eat_at": pest_eat_at if has_pest else 0.0,
                "progress": round(progress, 4),
                "ready": ready,
            }
        )

    animal_rows = conn.execute(
        "SELECT id, animal_type, prod_sec, fed_until, boosted FROM animals WHERE user_id = ? ORDER BY id ASC",
        (user_id,),
    ).fetchall()

    animals = []
    for r in animal_rows:
        a_type = r["animal_type"]
        if a_type not in ANIMALS:
            continue
        cfg = ANIMALS[a_type]
        prod_sec = float(r["prod_sec"])
        fed_until = float(r["fed_until"])
        fed_remaining = max(0.0, fed_until - now)
        progress = min(1.0, prod_sec / cfg["prod_time"])
        ready = prod_sec >= cfg["prod_time"] - 1e-6
        animals.append(
            {
                "id": r["id"],
                "animal_type": a_type,
                "prod_sec": round(prod_sec, 2),
                "fed_remaining": round(fed_remaining, 2),
                "is_fed": fed_remaining > 0.0,
                "boosted": bool(r["boosted"]),
                "progress": round(progress, 4),
                "ready": ready,
            }
        )

    pond_rows = conn.execute(
        "SELECT id, fish_type, prod_sec, fed_until, boosted FROM fish_pond WHERE user_id = ? ORDER BY id ASC",
        (user_id,),
    ).fetchall()

    pond_fish = []
    for r in pond_rows:
        f_type = r["fish_type"]
        if f_type not in FISH_TYPES:
            continue
        cfg = FISH_TYPES[f_type]
        prod_sec = float(r["prod_sec"])
        fed_until = float(r["fed_until"])
        fed_remaining = max(0.0, fed_until - now)
        progress = min(1.0, prod_sec / cfg["prod_time"])
        ready = prod_sec >= cfg["prod_time"] - 1e-6
        pond_fish.append(
            {
                "id": r["id"],
                "fish_type": f_type,
                "prod_sec": round(prod_sec, 2),
                "fed_remaining": round(fed_remaining, 2),
                "is_fed": fed_remaining > 0.0,
                "boosted": bool(r["boosted"]),
                "progress": round(progress, 4),
                "ready": ready,
            }
        )

    ship_stats_row = conn.execute(
        "SELECT COUNT(*) AS cnt, COALESCE(SUM(total_payout), 0) AS total_coins "
        "FROM shipments WHERE user_id = ? AND claimed = 1",
        (user_id,),
    ).fetchone()

    st = conn.execute("SELECT * FROM user_stats WHERE user_id = ?", (user_id,)).fetchone()
    total_earned = int(st["total_coins_earned"]) if st else 0
    rank_info = get_farm_rank(total_earned)

    effective_crops = {}
    for k, cfg in CROPS.items():
        effective_crops[k] = {
            **cfg,
            "base_seed_price": cfg["seed_price"],
            "seed_price": apply_shop_discount(cfg["seed_price"], total_buffs),
        }

    craft_speed_factor = 0.75 if "workshop_2" in unlocked_zones else 1.0
    effective_recipes = {}
    for rk in RECIPE_ORDER:
        rc = RECIPES[rk]
        effective_recipes[rk] = {
            **rc,
            "effective_craft_time": round(rc["craft_time"] * craft_speed_factor, 1),
        }

    debts_payload = build_debts_payload(cleared_courses, int(user["coins"]), inventory, float(user["tuition_discount"] or 0.0), startup_lvl)
    crafting_jobs = build_crafting_jobs(conn, user_id, now)
    festival_payload = build_festival_payload(conn, user_id, season_info)
    compendium_payload = build_compendium_payload(conn, user_id, st, unlocked_zones, inventory, now)
    daily_quests_payload = build_daily_quests_payload(conn, user_id, now)
    leaderboard_payload = build_leaderboard_payload(conn, user_id)
    npc_friendship_payload = build_npc_friendship_payload(conn, user_id, now)
    fair_payload = build_fair_and_social_payload(conn, user_id, now)
    neighbors_payload = build_neighbors_payload(conn, user_id, now)
    hired_workers_payload = build_hired_workers_payload(conn, user_id, now)
    conn.commit()

    return {
        "username": user["username"],
        "coins": user["coins"],
        "server_info": {
            "version": "v23.1",
            "runtime": "render" if IS_RENDER else "local",
            "storage": "persistent" if IS_PERSISTENT_STORAGE else "ephemeral",
        },
        "player": {
            "gender": user["gender"] if user["gender"] in VALID_GENDERS else "male",
            "pos_x": round(float(user["pos_x"]), 3),
            "pos_y": round(float(user["pos_y"]), 3),
            "facing": user["facing"] if user["facing"] in VALID_FACINGS else "down",
            "watering_level": watering_level,
            "truck_level": truck_level,
            "basket_level": basket_level,
            "rod_level": rod_level,
        },
        "server_time": now,
        "weather": weather,
        "season": season_info,
        "hazard": get_seasonal_hazard(season_info["key"], weather["is_raining"]),
        "festival": festival_payload,
        "compendium": compendium_payload,
        "daily_quests": daily_quests_payload,
        "leaderboard": leaderboard_payload,
        "npc_friendship": npc_friendship_payload,
        "fair": fair_payload,
        "neighbors": neighbors_payload,
        "hired_workers": hired_workers_payload,
        "worker_alerts": PENDING_WORKER_ALERTS.pop(user_id, []),
        "sprinkler_slots": sorted(sprinkler_slots),
        "scarecrow_slots": sorted(scarecrow_slots),
        "greenhouse_slots": sorted(greenhouse_slots),
        "water_duration": water_cfg["duration"],
        "watering_upgrades": WATERING_UPGRADES,
        "basket_upgrades": BASKET_UPGRADES,
        "rod_upgrades": ROD_UPGRADES,
        "truck_upgrades": TRUCK_UPGRADES,
        "fertilizer_price": apply_shop_discount(FERTILIZER_PRICE, total_buffs),
        "base_fertilizer_price": FERTILIZER_PRICE,
        "fertilizer_mult": FERTILIZER_SPEED_MULT,
        "pesticide_price": apply_shop_discount(PESTICIDE_PRICE, total_buffs),
        "base_pesticide_price": PESTICIDE_PRICE,
        "pest_alerts": PENDING_PEST_ALERTS.pop(user_id, []),
        "helper": helper_info,
        "helper_alerts": PENDING_HELPER_ALERTS.pop(user_id, []),
        "fast_pest_mode": FAST_PEST_MODE,
        "feed_price": apply_shop_discount(FEED_PRICE, total_buffs),
        "base_feed_price": FEED_PRICE,
        "fish_feed_price": apply_shop_discount(FISH_FEED_PRICE, total_buffs),
        "base_fish_feed_price": FISH_FEED_PRICE,
        "veg_feed_mult": VEG_FEED_SPEED_MULT,
        "pasture_capacity": pasture_capacity,
        "pond_capacity": pond_capacity,
        "workshop_capacity": workshop_capacity,
        "recipes": effective_recipes,
        "recipe_order": RECIPE_ORDER,
        "artisan_order": ARTISAN_ORDER,
        "dish_order": DISH_ORDER,
        "crafting_jobs": crafting_jobs,
        "food_buff": food_buff,
        "pets": pets_list,
        "pet_types": PET_TYPES,
        "pet_order": PET_ORDER,
        "pet_gift_interval": PET_GIFT_INTERVAL_SEC,
        "orders": orders_payload,
        "market": get_market_info(now, total_buffs["sell_mult"], flash_crop),
        "flash_sale": (
            {"crop_key": flash_crop, "crop_name": CROPS[flash_crop]["name"], "mult": FLASH_TRADER_MULT, "remaining_sec": round(flash_rem, 1)}
            if flash_crop else None
        ),
        "luck_buff": {"remaining_sec": round(luck_rem, 1), "bonus_pct": int(LUCK_BUFF_BONUS * 100)} if luck_rem > 0 else None,
        "active_event": get_or_spawn_random_event(user_id, now),
        "startup_level": startup_lvl,
        "debts": debts_payload,
        "buffs": total_buffs,
        "academic_buffs": academic_buffs,
        "unlocked_zones": unlocked_zones,
        "expansion_zones": {
            k: {
                "name": v["name"],
                "desc": v["desc"],
                "price": v["price"],
                "requires": v["requires"],
                "plot_bonus": len(v["slots"]),
            }
            for k, v in EXPANSION_ZONES.items()
        },
        "crops": effective_crops,
        "animal_types": ANIMALS,
        "fish_types": FISH_TYPES,
        "inventory": inventory,
        "plots": plots,
        "animals": animals,
        "pond_fish": pond_fish,
        "shipment": build_active_shipment(conn, user_id, now),
        "shipment_stats": {
            "completed": ship_stats_row["cnt"],
            "total_earned": ship_stats_row["total_coins"],
        },
        "stats": {
            "crops_harvested": int(st["crops_harvested"]) if st else 0,
            "golden_harvested": int(st["golden_harvested"]) if st else 0,
            "products_collected": int(st["products_collected"]) if st else 0,
            "fish_harvested": int(st["fish_harvested"]) if st else 0,
            "fish_caught": int(st["fish_caught"]) if st else 0,
            "treasures_found": int(st["treasures_found"]) if st else 0,
            "items_crafted": int(st["items_crafted"]) if st else 0,
            "dishes_eaten": int(st["dishes_eaten"]) if st else 0,
            "orders_completed": int(st["orders_completed"]) if st else 0,
            "order_streak": int(st["order_streak"]) if st else 0,
            "pet_gifts_claimed": int(st["pet_gifts_claimed"]) if st else 0,
            "festival_trophies": int(st["festival_trophies"]) if st else 0,
            "festivals_joined": int(st["festivals_joined"]) if st else 0,
            "pests_caught": int(st["pests_caught"]) if st else 0,
            "crops_lost": int(st["crops_lost"]) if st else 0,
            "bonus_seeds_found": int(st["bonus_seeds_found"]) if st else 0,
            "events_resolved": int(st["events_resolved"]) if st else 0,
            "helper_actions": int(st["helper_actions"]) if st else 0,
            "npc_gifts_given": int(st["npc_gifts_given"]) if st else 0,
            "fair_trades": int(st["fair_trades"]) if st else 0,
            "player_gifts_sent": int(st["player_gifts_sent"]) if st else 0,
            "trader_buys": int(st["trader_buys"]) if st else 0,
            "visits_helped": int(st["visits_helped"]) if st else 0,
            "farm_likes_received": int(st["farm_likes_received"]) if st else 0,
            "workers_hired": int(st["workers_hired"]) if st else 0,
            "parttime_wages_earned": int(st["parttime_wages_earned"]) if st else 0,
            "total_coins_earned": total_earned,
            "max_combo": int(st["max_combo"]) if st else 0,
            "shipments_completed": int(ship_stats_row["cnt"]),
            "courses_cleared": debts_payload["cleared_count"],
            "courses_total": debts_payload["total_count"],
            "academic_title": debts_payload["academic_title"],
            "rank": rank_info,
        },
    }


def add_inventory(conn, user_id: int, item_key: str, delta: int):
    row = conn.execute(
        "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = ?",
        (user_id, item_key),
    ).fetchone()
    current = row["quantity"] if row else 0
    new_qty = current + delta
    if new_qty < 0:
        return False
    conn.execute(
        "INSERT INTO inventory (user_id, item_key, quantity) VALUES (?, ?, ?) "
        "ON CONFLICT(user_id, item_key) DO UPDATE SET quantity = excluded.quantity",
        (user_id, item_key, new_qty),
    )
    if delta > 0 and item_key in COLLECTION_KEYS_SET:
        conn.execute(
            "INSERT OR IGNORE INTO collections (user_id, item_key, discovered_at) VALUES (?, ?, ?)",
            (user_id, item_key, time.time()),
        )
    return True


def get_water_target_slots(base_slot: int, watering_level: int, allowed_slots: set):
    if watering_level < 3:
        return [base_slot]
    if 36 <= base_slot <= 43:
        local = base_slot - 36
        lc = local % 4
        lr = local // 4
        targets = []
        for dr in (0, 1):
            for dc in (0, 1):
                nc, nr = lc + dc, lr + dr
                if 0 <= nc < 4 and 0 <= nr < 2:
                    s = 36 + nr * 4 + nc
                    if s in allowed_slots:
                        targets.append(s)
        return targets or [base_slot]
    block_idx = base_slot // 12
    local = base_slot % 12
    lc = local % 4
    lr = local // 4
    targets = []
    for dr in (0, 1):
        for dc in (0, 1):
            nc, nr = lc + dc, lr + dr
            if 0 <= nc < 4 and 0 <= nr < 3:
                s = block_idx * 12 + nr * 4 + nc
                if s in allowed_slots:
                    targets.append(s)
    return targets or [base_slot]


def advance_harvest_combo(user_id: int, now: float):
    rec = COMBO_STATE.get(user_id)
    if rec and (now - rec["last_at"]) <= COMBO_WINDOW_SEC:
        count = rec["count"] + 1
    else:
        count = 1
    COMBO_STATE[user_id] = {"last_at": now, "count": count}
    bonus_coins = 2 if count >= 3 else 0
    return count, bonus_coins


def pick_weighted_fish(rod_level: int, koi_bonus: int = 0) -> str:
    weights = [
        max(22, FISH_TYPES["perch"]["catch_weight"] - (rod_level - 1) * 10 - koi_bonus // 2),
        FISH_TYPES["carp"]["catch_weight"] + (rod_level - 1) * 5,
        FISH_TYPES["koi"]["catch_weight"] + (rod_level - 1) * 5 + max(0, int(koi_bonus)),
    ]
    return random.choices(FISH_ORDER, weights=weights, k=1)[0]


def roll_treasure_reward(conn, user_id: int):
    roll = random.random()
    if roll < 0.45:
        coins = random.randint(45, 110)
        conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (coins, user_id))
        bump_stats(conn, user_id, coins=coins)
        return {"type": "coins", "amount": coins, "label": f"+{coins} xu kho báu!"}
    elif roll < 0.75:
        qty = random.randint(2, 3)
        add_inventory(conn, user_id, "item_fertilizer", qty)
        return {"type": "fertilizer", "amount": qty, "label": f"+{qty} túi Phân Bón!"}
    else:
        qty = random.randint(2, 3)
        add_inventory(conn, user_id, "seed_pumpkin", qty)
        return {"type": "seed_pumpkin", "amount": qty, "label": f"+{qty} hạt Bí Ngô hiếm!"}


def roll_pet_gift(conn, user_id: int, pet_type: str, hearts: int):
    heart_mult = 1.0 + (hearts - 1) * 0.15
    roll = random.random()
    if pet_type == "dog":
        if roll < 0.55:
            coins = int(round(random.randint(18, 42) * heart_mult))
            conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (coins, user_id))
            bump_stats(conn, user_id, pet_gifts=1, coins=coins)
            return f"🐕 Cậu Vàng đào được +{coins} xu dưới gốc cây!"
        elif roll < 0.80:
            add_inventory(conn, user_id, "item_fertilizer", 1)
            bump_stats(conn, user_id, pet_gifts=1)
            return "🐕 Cậu Vàng nhặt về +1 túi Phân Bón!"
        else:
            add_inventory(conn, user_id, "seed_carrot", 2)
            bump_stats(conn, user_id, pet_gifts=1)
            return "🐕 Cậu Vàng tìm thấy +2 hạt Cà Rốt!"
    else:
        if roll < 0.55:
            coins = int(round(random.randint(22, 48) * heart_mult))
            conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (coins, user_id))
            bump_stats(conn, user_id, pet_gifts=1, coins=coins)
            return f"🐈 Mèo Mướp chiêu tài gọi về +{coins} xu!"
        elif roll < 0.80:
            add_inventory(conn, user_id, "fish_perch", 1)
            bump_stats(conn, user_id, pet_gifts=1)
            return "🐈 Mèo Mướp vồ tặng chủ +1 Cá Rô Đồng tươi!"
        else:
            add_inventory(conn, user_id, "item_fish_feed", 2)
            bump_stats(conn, user_id, pet_gifts=1)
            return "🐈 Mèo Mướp mang về +2 túi Cám Cá Viên!"



def _normalize_json_numbers(obj):
    if isinstance(obj, bool) or obj is None:
        return obj
    if isinstance(obj, float):
        if obj.is_integer():
            return int(obj)
        return round(obj, 6)
    if isinstance(obj, int):
        return obj
    if isinstance(obj, list):
        return [_normalize_json_numbers(x) for x in obj]
    if isinstance(obj, dict):
        return {str(k): _normalize_json_numbers(v) for k, v in obj.items()}
    return obj


def _restore_v23_1_floats(payload: dict) -> dict:
    p = json.loads(json.dumps(payload))
    if "exported_at" in p and isinstance(p["exported_at"], (int, float)) and not isinstance(p["exported_at"], bool):
        p["exported_at"] = float(p["exported_at"])
    u = p.get("user")
    if isinstance(u, dict):
        for k in ("pos_x", "pos_y", "food_buff_rem", "tuition_discount", "luck_buff_rem"):
            if k in u and isinstance(u[k], (int, float)) and not isinstance(u[k], bool):
                u[k] = float(u[k])
    for pl in (p.get("plots") or []):
        if isinstance(pl, dict):
            for k in ("growth_sec", "water_rem", "pest_rem"):
                if k in pl and isinstance(pl[k], (int, float)) and not isinstance(pl[k], bool):
                    pl[k] = float(pl[k])
    for a in (p.get("animals") or []):
        if isinstance(a, dict):
            for k in ("prod_sec", "fed_rem"):
                if k in a and isinstance(a[k], (int, float)) and not isinstance(a[k], bool):
                    a[k] = float(a[k])
    for f in (p.get("pond_fish") or []):
        if isinstance(f, dict):
            for k in ("prod_sec", "fed_rem"):
                if k in f and isinstance(f[k], (int, float)) and not isinstance(f[k], bool):
                    f[k] = float(f[k])
    for j in (p.get("crafting_jobs") or []):
        if isinstance(j, dict):
            for k in ("dur", "rem"):
                if k in j and isinstance(j[k], (int, float)) and not isinstance(j[k], bool):
                    j[k] = float(j[k])
    for pt in (p.get("pets") or []):
        if isinstance(pt, dict):
            if "gift_rem" in pt and isinstance(pt["gift_rem"], (int, float)) and not isinstance(pt["gift_rem"], bool):
                pt["gift_rem"] = float(pt["gift_rem"])
    return p


def _raw_save_checksum(payload_dict: dict) -> str:
    canonical = json.dumps(payload_dict, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
    return hashlib.sha256((SAVE_CHECKSUM_SALT + "|" + canonical).encode("utf-8")).hexdigest()[:24]


def compute_save_checksum(payload_dict: dict) -> str:
    return _raw_save_checksum(_normalize_json_numbers(payload_dict))


def verify_save_checksum(payload_dict: dict, checksum: str) -> bool:
    if not checksum:
        return False
    if secrets.compare_digest(checksum, compute_save_checksum(payload_dict)):
        return True
    if secrets.compare_digest(checksum, _raw_save_checksum(payload_dict)):
        return True
    try:
        legacy_expected = _raw_save_checksum(_restore_v23_1_floats(payload_dict))
        if secrets.compare_digest(checksum, legacy_expected):
            return True
    except Exception:
        pass
    return False


def export_user_save(conn, user_id: int, now: float) -> dict:
    # Ensure all timers/growth are up-to-date before exporting
    build_state(conn, user_id, now)
    u = conn.execute(
        "SELECT username, coins, gender, pos_x, pos_y, facing, watering_level, truck_level, basket_level, rod_level, "
        "food_buff_key, food_buff_until, tuition_discount, flash_item, flash_until, luck_buff_until, startup_level "
        "FROM users WHERE id = ?",
        (user_id,),
    ).fetchone()
    if not u:
        return None

    def fetch_rows(sql, params):
        return [dict(r) for r in conn.execute(sql, params).fetchall()]

    plots_raw = fetch_rows(
        "SELECT slot_index, crop_type, growth_sec, water_until, fertilized, protected, has_pest, pest_eat_at "
        "FROM plots WHERE user_id = ? ORDER BY slot_index ASC",
        (user_id,),
    )
    plots_rel = []
    for p in plots_raw:
        plots_rel.append(
            {
                "slot_index": int(p["slot_index"]),
                "crop_type": p["crop_type"],
                "growth_sec": round(float(p["growth_sec"] or 0.0), 2),
                "water_rem": round(max(0.0, float(p["water_until"] or 0.0) - now), 2),
                "fertilized": int(p["fertilized"] or 0),
                "protected": int(p["protected"] or 0),
                "has_pest": int(p["has_pest"] or 0),
                "pest_rem": round(max(0.0, float(p["pest_eat_at"] or 0.0) - now), 2) if p["has_pest"] else 0.0,
            }
        )

    animals_rel = [
        {
            "animal_type": r["animal_type"],
            "prod_sec": round(float(r["prod_sec"] or 0.0), 2),
            "fed_rem": round(max(0.0, float(r["fed_until"] or 0.0) - now), 2),
            "boosted": int(r["boosted"] or 0),
        }
        for r in fetch_rows("SELECT animal_type, prod_sec, fed_until, boosted FROM animals WHERE user_id = ?", (user_id,))
    ]

    fish_rel = [
        {
            "fish_type": r["fish_type"],
            "prod_sec": round(float(r["prod_sec"] or 0.0), 2),
            "fed_rem": round(max(0.0, float(r["fed_until"] or 0.0) - now), 2),
            "boosted": int(r["boosted"] or 0),
        }
        for r in fetch_rows("SELECT fish_type, prod_sec, fed_until, boosted FROM fish_pond WHERE user_id = ?", (user_id,))
    ]

    jobs_rel = [
        {
            "recipe_key": r["recipe_key"],
            "dur": round(max(1.0, float(r["finish_at"]) - float(r["started_at"])), 1),
            "rem": round(max(0.0, float(r["finish_at"]) - now), 2),
        }
        for r in fetch_rows("SELECT recipe_key, started_at, finish_at FROM crafting_jobs WHERE user_id = ?", (user_id,))
    ]

    pets_rel = [
        {
            "pet_type": r["pet_type"],
            "active": int(r["active"] or 0),
            "hearts": int(r["hearts"] or 1),
            "gift_rem": round(max(0.0, float(r["gift_ready_at"] or 0.0) - now), 2),
        }
        for r in fetch_rows("SELECT pet_type, active, hearts, gift_ready_at FROM pets WHERE user_id = ?", (user_id,))
    ]

    st_row = conn.execute("SELECT * FROM user_stats WHERE user_id = ?", (user_id,)).fetchone()
    stats_dict = dict(st_row) if st_row else {}
    stats_dict.pop("user_id", None)

    payload = {
        "schema": SAVE_SCHEMA_VERSION,
        "exported_at": round(now, 1),
        "username": u["username"],
        "user": {
            "coins": int(u["coins"] or 0),
            "gender": u["gender"] if u["gender"] in VALID_GENDERS else "male",
            "pos_x": round(float(u["pos_x"] or DEFAULT_SPAWN_X), 3),
            "pos_y": round(float(u["pos_y"] or DEFAULT_SPAWN_Y), 3),
            "facing": u["facing"] if u["facing"] in VALID_FACINGS else "down",
            "watering_level": max(1, min(3, int(u["watering_level"] or 1))),
            "truck_level": max(1, min(3, int(u["truck_level"] or 1))),
            "basket_level": max(1, min(3, int(u["basket_level"] or 1))),
            "rod_level": max(1, min(3, int(u["rod_level"] or 1))),
            "food_buff_key": u["food_buff_key"],
            "food_buff_rem": round(max(0.0, float(u["food_buff_until"] or 0.0) - now), 1),
            "tuition_discount": round(float(u["tuition_discount"] or 0.0), 2),
            "luck_buff_rem": round(max(0.0, float(u["luck_buff_until"] or 0.0) - now), 1),
            "startup_level": max(0, min(3, int(u["startup_level"] or 0))),
        },
        "unlocked_zones": [r["zone_key"] for r in fetch_rows("SELECT zone_key FROM unlocked_zones WHERE user_id = ?", (user_id,))],
        "inventory": {
            r["item_key"]: int(r["quantity"])
            for r in fetch_rows("SELECT item_key, quantity FROM inventory WHERE user_id = ? AND quantity > 0", (user_id,))
        },
        "plots": plots_rel,
        "animals": animals_rel,
        "pond_fish": fish_rel,
        "debts": [r["course_key"] for r in fetch_rows("SELECT course_key FROM debts WHERE user_id = ?", (user_id,))],
        "crafting_jobs": jobs_rel,
        "pets": pets_rel,
        "collections": [r["item_key"] for r in fetch_rows("SELECT item_key FROM collections WHERE user_id = ?", (user_id,))],
        "achievements": [r["ach_key"] for r in fetch_rows("SELECT ach_key FROM achievements WHERE user_id = ?", (user_id,))],
        "npc_friendship": fetch_rows(
            "SELECT npc_key, points, gifts_today, last_gift_day, claimed_3, claimed_5 FROM npc_friendship WHERE user_id = ?",
            (user_id,),
        ),
        "festival_entries": fetch_rows(
            "SELECT season_index, season_key, item_key, score, medal, reward_coins FROM festival_entries WHERE user_id = ?",
            (user_id,),
        ),
        "stats": stats_dict,
    }
    norm_payload = _normalize_json_numbers(payload)
    return {
        "format": "pixel_garden_save",
        "version": SAVE_SCHEMA_VERSION,
        "payload": norm_payload,
        "checksum": compute_save_checksum(norm_payload),
    }


def import_user_save(conn, user_id: int, save_obj: dict, now: float):
    if not isinstance(save_obj, dict) or save_obj.get("format") != "pixel_garden_save":
        return False, "File sao lưu không đúng định dạng Pixel Garden!"
    payload = save_obj.get("payload")
    checksum = str(save_obj.get("checksum", "")).strip()
    if not isinstance(payload, dict) or not checksum:
        return False, "Dữ liệu sao lưu bị thiếu hoặc bị hỏng."
    if not verify_save_checksum(payload, checksum):
        return False, "Mã kiểm tra (checksum) không khớp — file sao lưu đã bị chỉnh sửa hoặc lỗi!"

    u = payload.get("user")
    if not isinstance(u, dict):
        return False, "Thiếu thông tin người chơi trong bản sao lưu."

    coins = max(0, min(10_000_000, int(u.get("coins", 50))))
    gender = str(u.get("gender", "male")).lower()
    if gender not in VALID_GENDERS:
        gender = "male"
    px = max(2.0, min(MAP_COLS - 2.0, float(u.get("pos_x", DEFAULT_SPAWN_X))))
    py = max(2.0, min(MAP_ROWS - 2.0, float(u.get("pos_y", DEFAULT_SPAWN_Y))))
    facing = str(u.get("facing", "down")).lower()
    if facing not in VALID_FACINGS:
        facing = "down"
    w_lvl = max(1, min(3, int(u.get("watering_level", 1))))
    t_lvl = max(1, min(3, int(u.get("truck_level", 1))))
    b_lvl = max(1, min(3, int(u.get("basket_level", 1))))
    r_lvl = max(1, min(3, int(u.get("rod_level", 1))))
    fb_key = u.get("food_buff_key")
    fb_rem = max(0.0, min(600.0, float(u.get("food_buff_rem", 0.0))))
    if fb_key not in RECIPES or fb_rem <= 0:
        fb_key = None
        fb_until = 0.0
    else:
        fb_until = now + fb_rem
    t_disc = max(0.0, min(0.30, float(u.get("tuition_discount", 0.0))))
    luck_rem = max(0.0, min(600.0, float(u.get("luck_buff_rem", 0.0))))
    luck_until = now + luck_rem if luck_rem > 0 else 0.0
    st_lvl = max(0, min(3, int(u.get("startup_level", 0))))

    conn.execute(
        "UPDATE users SET coins=?, gender=?, pos_x=?, pos_y=?, facing=?, watering_level=?, truck_level=?, "
        "basket_level=?, rod_level=?, food_buff_key=?, food_buff_until=?, tuition_discount=?, "
        "luck_buff_until=?, startup_level=?, helper_last_at=? WHERE id=?",
        (coins, gender, px, py, facing, w_lvl, t_lvl, b_lvl, r_lvl, fb_key, fb_until, t_disc, luck_until, st_lvl, now, user_id),
    )

    # Clear user's replaceable farm tables before restoring
    for tbl in ("unlocked_zones", "inventory", "plots", "animals", "fish_pond", "debts", "crafting_jobs", "pets", "collections", "achievements", "npc_friendship", "festival_entries"):
        conn.execute(f"DELETE FROM {tbl} WHERE user_id = ?", (user_id,))

    # 1. Unlocked zones
    zones = []
    for zk in (payload.get("unlocked_zones") or []):
        if isinstance(zk, str) and zk in EXPANSION_ZONES:
            conn.execute("INSERT OR IGNORE INTO unlocked_zones (user_id, zone_key, unlocked_at) VALUES (?, ?, ?)", (user_id, zk, now))
            zones.append(zk)
    allowed_slots = get_allowed_slots(zones)
    ensure_user_plots(conn, user_id, now)

    # 2. Inventory
    inv_map = payload.get("inventory") or {}
    if isinstance(inv_map, dict):
        for ik, qty in inv_map.items():
            if isinstance(ik, str) and isinstance(qty, int) and not isinstance(qty, bool) and 0 < qty <= 99999:
                conn.execute("INSERT OR REPLACE INTO inventory (user_id, item_key, quantity) VALUES (?, ?, ?)", (user_id, ik, qty))

    # 3. Plots
    for p in (payload.get("plots") or []):
        if not isinstance(p, dict):
            continue
        si = p.get("slot_index")
        if not is_strict_int(si) or si not in allowed_slots:
            continue
        ct = p.get("crop_type")
        if ct not in CROPS:
            ct = None
        gsec = max(0.0, float(p.get("growth_sec", 0.0))) if ct else 0.0
        if ct:
            gsec = min(CROPS[ct]["grow_time"], gsec)
        w_rem = max(0.0, min(600.0, float(p.get("water_rem", 0.0))))
        w_until = now + w_rem if w_rem > 0 else 0.0
        fert = 1 if (ct and p.get("fertilized")) else 0
        prot = 1 if (ct and p.get("protected")) else 0
        hp = 1 if (ct and p.get("has_pest")) else 0
        p_rem = max(5.0, min(120.0, float(p.get("pest_rem", 30.0)))) if hp else 0.0
        p_at = now + p_rem if hp else 0.0
        conn.execute(
            "UPDATE plots SET crop_type=?, growth_sec=?, water_until=?, fertilized=?, protected=?, has_pest=?, pest_eat_at=?, last_updated=? "
            "WHERE user_id=? AND slot_index=?",
            (ct, gsec, w_until, fert, prot, hp, p_at, now, user_id, si),
        )

    # 4. Animals & Pond Fish (respecting unlocked capacity)
    p_cap = get_pasture_capacity(zones)
    for a in (payload.get("animals") or [])[:p_cap]:
        if isinstance(a, dict) and a.get("animal_type") in ANIMALS:
            at = a["animal_type"]
            psec = max(0.0, min(ANIMALS[at]["prod_time"], float(a.get("prod_sec", 0.0))))
            frem = max(0.0, min(300.0, float(a.get("fed_rem", 0.0))))
            conn.execute(
                "INSERT INTO animals (user_id, animal_type, prod_sec, fed_until, boosted, last_updated) VALUES (?, ?, ?, ?, ?, ?)",
                (user_id, at, psec, now + frem if frem > 0 else 0.0, 1 if a.get("boosted") else 0, now),
            )

    f_cap = get_pond_capacity(zones)
    for f in (payload.get("pond_fish") or [])[:f_cap]:
        if isinstance(f, dict) and f.get("fish_type") in FISH_TYPES:
            ft = f["fish_type"]
            psec = max(0.0, min(FISH_TYPES[ft]["prod_time"], float(f.get("prod_sec", 0.0))))
            frem = max(0.0, min(300.0, float(f.get("fed_rem", 0.0))))
            conn.execute(
                "INSERT INTO fish_pond (user_id, fish_type, prod_sec, fed_until, boosted, last_updated) VALUES (?, ?, ?, ?, ?, ?)",
                (user_id, ft, psec, now + frem if frem > 0 else 0.0, 1 if f.get("boosted") else 0, now),
            )

    # 5. Debts, Crafting Jobs, Pets, Collections, Achievements, NPC Friendship, Festival
    for ck in (payload.get("debts") or []):
        if isinstance(ck, str) and ck in COURSE_DEBTS:
            conn.execute("INSERT OR IGNORE INTO debts (user_id, course_key, paid_at) VALUES (?, ?, ?)", (user_id, ck, now))

    ws_cap = get_workshop_capacity(zones)
    for j in (payload.get("crafting_jobs") or [])[:ws_cap]:
        if isinstance(j, dict) and j.get("recipe_key") in RECIPES:
            dur = max(1.0, min(120.0, float(j.get("dur", 15.0))))
            rem = max(0.0, min(dur, float(j.get("rem", 0.0))))
            conn.execute(
                "INSERT INTO crafting_jobs (user_id, recipe_key, started_at, finish_at) VALUES (?, ?, ?, ?)",
                (user_id, j["recipe_key"], now - (dur - rem), now + rem),
            )

    for pt in (payload.get("pets") or []):
        if isinstance(pt, dict) and pt.get("pet_type") in PET_TYPES:
            hearts = max(1, min(PET_MAX_HEARTS, int(pt.get("hearts", 1))))
            grem = max(0.0, min(300.0, float(pt.get("gift_rem", 15.0))))
            conn.execute(
                "INSERT OR REPLACE INTO pets (user_id, pet_type, active, hearts, last_pet_at, gift_ready_at) VALUES (?, ?, ?, ?, ?, ?)",
                (user_id, pt["pet_type"], 1 if pt.get("active", 1) else 0, hearts, 0.0, now + grem),
            )

    for ik in (payload.get("collections") or []):
        if isinstance(ik, str) and ik in COLLECTION_KEYS_SET:
            conn.execute("INSERT OR IGNORE INTO collections (user_id, item_key, discovered_at) VALUES (?, ?, ?)", (user_id, ik, now))

    for ak in (payload.get("achievements") or []):
        if isinstance(ak, str) and ak in ACHIEVEMENT_MAP:
            conn.execute("INSERT OR IGNORE INTO achievements (user_id, ach_key, claimed_at) VALUES (?, ?, ?)", (user_id, ak, now))

    ensure_npc_friendship(conn, user_id)
    for nf in (payload.get("npc_friendship") or []):
        if isinstance(nf, dict) and nf.get("npc_key") in NPC_PROFILES:
            conn.execute(
                "UPDATE npc_friendship SET points=?, gifts_today=?, last_gift_day=?, claimed_3=?, claimed_5=? WHERE user_id=? AND npc_key=?",
                (
                    max(0, min(NPC_MAX_POINTS, int(nf.get("points", 0)))),
                    max(0, min(NPC_DAILY_GIFT_LIMIT, int(nf.get("gifts_today", 0)))),
                    str(nf.get("last_gift_day", ""))[:16],
                    1 if nf.get("claimed_3") else 0,
                    1 if nf.get("claimed_5") else 0,
                    user_id,
                    nf["npc_key"],
                ),
            )

    for fe in (payload.get("festival_entries") or []):
        if isinstance(fe, dict) and fe.get("season_key") in SEASONS:
            conn.execute(
                "INSERT OR IGNORE INTO festival_entries (user_id, season_index, season_key, item_key, score, medal, reward_coins, submitted_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                (
                    user_id,
                    int(fe.get("season_index", 0)),
                    fe["season_key"],
                    str(fe.get("item_key", "crop_radish"))[:40],
                    max(0, int(fe.get("score", 0))),
                    str(fe.get("medal", "participant"))[:20],
                    max(0, int(fe.get("reward_coins", 0))),
                    now,
                ),
            )

    ensure_user_stats(conn, user_id)
    st_in = payload.get("stats") or {}
    if isinstance(st_in, dict):
        valid_cols = {row["name"] for row in conn.execute("PRAGMA table_info(user_stats)").fetchall()} - {"user_id"}
        updates = []
        vals = []
        for col in sorted(valid_cols):
            if col in st_in and isinstance(st_in[col], int) and not isinstance(st_in[col], bool) and st_in[col] >= 0:
                updates.append(f"{col} = ?")
                vals.append(min(100_000_000, st_in[col]))
        if updates:
            vals.append(user_id)
            conn.execute(f"UPDATE user_stats SET {', '.join(updates)} WHERE user_id = ?", vals)

    conn.commit()
    src_name = str(payload.get("username", ""))
    return True, f"☁️ Đã khôi phục thành công nông trại ({coins} xu, {len(zones)} khu vực{f' từ bản lưu {src_name}' if src_name else ''})!"


class ReusableThreadingHTTPServer(ThreadingHTTPServer):
    allow_reuse_address = True


class GardenHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        print(f"[{self.log_date_time_string()}] {format % args}")

    def accepts_gzip(self) -> bool:
        ae = self.headers.get("Accept-Encoding", "")
        return "gzip" in ae.lower()

    def send_json(self, status_code: int, payload: dict, head_only: bool = False):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        use_gzip = (not head_only) and len(body) >= 512 and self.accepts_gzip()
        if use_gzip:
            body = gzip.compress(body, compresslevel=6)
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        if not head_only:
            self.wfile.write(body)

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Allow", "GET, POST, HEAD, OPTIONS")
        self.send_header("Content-Length", "0")
        self.end_headers()

    def do_HEAD(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self.send_json(
                200,
                {
                    "ok": True,
                    "version": "v23.1",
                    "runtime": "render" if IS_RENDER else "local",
                    "storage": "persistent" if IS_PERSISTENT_STORAGE else "ephemeral",
                },
                head_only=True,
            )
            return
        if parsed.path == "/favicon.ico":
            self.send_response(204)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        self.serve_static(parsed.path, head_only=True)

    def read_json(self):
        length = int(self.headers.get("Content-Length", "0"))
        if length <= 0:
            return {}
        raw = self.rfile.read(length)
        try:
            return json.loads(raw.decode("utf-8"))
        except Exception:
            return {}

    def get_auth_user_id(self, conn):
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        token = auth[7:].strip()
        if not token:
            return None
        row = conn.execute("SELECT user_id FROM sessions WHERE token = ?", (token,)).fetchone()
        return row["user_id"] if row else None

    def serve_static(self, path: str, head_only: bool = False):
        if path == "/favicon.ico":
            self.send_response(204)
            self.send_header("Content-Length", "0")
            self.end_headers()
            return
        if path == "/" or path == "":
            rel = "index.html"
        else:
            rel = path.lstrip("/")
        safe_path = os.path.abspath(os.path.join(PUBLIC_DIR, rel))
        try:
            in_public = os.path.commonpath([os.path.abspath(PUBLIC_DIR), safe_path]) == os.path.abspath(PUBLIC_DIR)
        except ValueError:
            in_public = False
        if not in_public or not os.path.isfile(safe_path):
            self.send_error(404, "Not Found")
            return
        mime, _ = mimetypes.guess_type(safe_path)
        if not mime:
            mime = "application/octet-stream"
        is_text = mime.startswith("text/") or mime in ("application/javascript", "application/json")
        ct_header = f"{mime}; charset=utf-8" if is_text else mime
        with open(safe_path, "rb") as f:
            data = f.read()
        use_gzip = (not head_only) and is_text and len(data) >= 512 and self.accepts_gzip()
        if use_gzip:
            data = gzip.compress(data, compresslevel=6)
        self.send_response(200)
        self.send_header("Content-Type", ct_header)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "same-origin")
        if use_gzip:
            self.send_header("Content-Encoding", "gzip")
            self.send_header("Vary", "Accept-Encoding")
        self.end_headers()
        if not head_only:
            self.wfile.write(data)

    def do_GET(self):
        parsed = urlparse(self.path)
        if parsed.path == "/api/health":
            self.send_json(
                200,
                {
                    "ok": True,
                    "version": "v23.1",
                    "runtime": "render" if IS_RENDER else "local",
                    "storage": "persistent" if IS_PERSISTENT_STORAGE else "ephemeral",
                },
            )
            return

        if parsed.path == "/api/export_save":
            with DB_WRITE_LOCK:
                conn = get_db()
                try:
                    user_id = self.get_auth_user_id(conn)
                    if not user_id:
                        self.send_json(401, {"error": "Vui lòng đăng nhập lại."})
                        return
                    save_data = export_user_save(conn, user_id, time.time())
                    self.send_json(200, {"ok": True, "save": save_data})
                finally:
                    conn.close()
            return

        if parsed.path == "/api/state":
            with DB_WRITE_LOCK:
                conn = get_db()
                try:
                    user_id = self.get_auth_user_id(conn)
                    if not user_id:
                        self.send_json(401, {"error": "Vui lòng đăng nhập lại."})
                        return
                    state = build_state(conn, user_id, time.time())
                    self.send_json(200, {"ok": True, "state": state})
                finally:
                    conn.close()
            return

        if parsed.path == "/api/neighbor_farm":
            from urllib.parse import parse_qs
            qs = parse_qs(parsed.query)
            target_name = str((qs.get("username") or [""])[0]).strip()
            conn = get_db()
            try:
                user_id = self.get_auth_user_id(conn)
                if not user_id:
                    self.send_json(401, {"error": "Vui lòng đăng nhập lại."})
                    return
                if not target_name:
                    self.send_json(400, {"error": "Thiếu tên tài khoản hàng xóm!"})
                    return
                target = conn.execute(
                    "SELECT id FROM users WHERE LOWER(username) = LOWER(?)",
                    (target_name,),
                ).fetchone()
                if not target:
                    self.send_json(404, {"error": f"Không tìm thấy nông dân '{target_name}'!"})
                    return
                snap = build_neighbor_farm_snapshot(conn, user_id, target["id"], time.time())
                conn.commit()
                self.send_json(200, {"ok": True, "neighbor": snap})
            finally:
                conn.close()
            return

        self.serve_static(parsed.path)

    def do_POST(self):
        with DB_WRITE_LOCK:
            self._handle_post()

    def _handle_post(self):
        parsed = urlparse(self.path)
        data = self.read_json()
        now = time.time()

        if parsed.path == "/api/register":
            username = str(data.get("username", "")).strip()
            password = str(data.get("password", ""))
            gender = str(data.get("gender", "male")).strip().lower()
            if gender not in VALID_GENDERS:
                gender = "male"

            if len(username) < 3 or len(username) > 20 or not username.isalnum():
                self.send_json(400, {"error": "Tên tài khoản từ 3–20 ký tự, chỉ gồm chữ và số."})
                return
            if len(password) < 4:
                self.send_json(400, {"error": "Mật khẩu phải có ít nhất 4 ký tự."})
                return

            conn = get_db()
            try:
                exists = conn.execute("SELECT id FROM users WHERE LOWER(username) = LOWER(?)", (username,)).fetchone()
                if exists:
                    self.send_json(400, {"error": "Tên tài khoản đã tồn tại."})
                    return

                salt = secrets.token_hex(16)
                pw_hash = hash_password(password, salt)
                cur = conn.execute(
                    "INSERT INTO users (username, password_hash, salt, coins, gender, pos_x, pos_y, facing, watering_level, truck_level, basket_level, rod_level, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 1, 1, 1, ?)",
                    (username, pw_hash, salt, 50, gender, DEFAULT_SPAWN_X, DEFAULT_SPAWN_Y, "down", now),
                )
                user_id = cur.lastrowid

                add_inventory(conn, user_id, "seed_radish", 3)
                add_inventory(conn, user_id, "item_fertilizer", 1)
                add_inventory(conn, user_id, "item_pesticide", 1)
                ensure_user_plots(conn, user_id, now)
                ensure_user_stats(conn, user_id)

                token = secrets.token_hex(32)
                conn.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)", (token, user_id, now))
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "token": token, "state": state})
            finally:
                conn.close()
            return

        if parsed.path == "/api/login":
            username = str(data.get("username", "")).strip()
            password = str(data.get("password", ""))
            conn = get_db()
            try:
                user = conn.execute(
                    "SELECT id, password_hash, salt FROM users WHERE LOWER(username) = LOWER(?)",
                    (username,),
                ).fetchone()
                if not user or hash_password(password, user["salt"]) != user["password_hash"]:
                    self.send_json(401, {"error": "Sai tên tài khoản hoặc mật khẩu."})
                    return
                token = secrets.token_hex(32)
                conn.execute("INSERT INTO sessions (token, user_id, created_at) VALUES (?, ?, ?)", (token, user["id"], now))
                state = build_state(conn, user["id"], now)
                self.send_json(200, {"ok": True, "token": token, "state": state})
            finally:
                conn.close()
            return

        if parsed.path == "/api/logout":
            auth = self.headers.get("Authorization", "")
            if auth.startswith("Bearer "):
                token = auth[7:].strip()
                conn = get_db()
                try:
                    conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                    conn.commit()
                finally:
                    conn.close()
            self.send_json(200, {"ok": True})
            return

        conn = get_db()
        try:
            user_id = self.get_auth_user_id(conn)
            if not user_id:
                self.send_json(401, {"error": "Phiên đăng nhập hết hạn."})
                return

            if parsed.path == "/api/position":
                try:
                    px = float(data.get("pos_x", DEFAULT_SPAWN_X))
                    py = float(data.get("pos_y", DEFAULT_SPAWN_Y))
                except (TypeError, ValueError):
                    self.send_json(400, {"error": "Tọa độ không hợp lệ."})
                    return
                facing = str(data.get("facing", "down")).strip().lower()
                if facing not in VALID_FACINGS:
                    facing = "down"
                px = max(2.0, min(MAP_COLS - 2.0, px))
                py = max(2.0, min(MAP_ROWS - 2.0, py))
                conn.execute(
                    "UPDATE users SET pos_x = ?, pos_y = ?, facing = ? WHERE id = ?",
                    (px, py, facing, user_id),
                )
                conn.commit()
                self.send_json(200, {"ok": True})
                return

            if parsed.path == "/api/profile":
                gender = str(data.get("gender", "")).strip().lower()
                if gender not in VALID_GENDERS:
                    self.send_json(400, {"error": "Giới tính nhân vật không hợp lệ."})
                    return
                conn.execute("UPDATE users SET gender = ? WHERE id = ?", (gender, user_id))
                state = build_state(conn, user_id, now)
                label = "Nông dân Nam" if gender == "male" else "Nông dân Nữ"
                self.send_json(200, {"ok": True, "message": f"Đã đổi sang {label}!", "state": state})
                return

            if parsed.path == "/api/import_save":
                save_obj = data.get("save")
                ok, msg = import_user_save(conn, user_id, save_obj, now)
                if not ok:
                    self.send_json(400, {"error": msg})
                    return
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": msg, "state": state})
                return

            ensure_user_plots(conn, user_id, now)
            ensure_user_stats(conn, user_id)

            user_meta = conn.execute(
                "SELECT watering_level, truck_level, basket_level, rod_level, food_buff_key, food_buff_until, "
                "tuition_discount, flash_item, flash_until, luck_buff_until, startup_level "
                "FROM users WHERE id = ?",
                (user_id,),
            ).fetchone()

            unlocked_zones = get_unlocked_zones(conn, user_id)
            sprinkler_slots = get_sprinkler_slots(unlocked_zones)
            scarecrow_slots = get_scarecrow_slots(unlocked_zones)
            greenhouse_slots = get_greenhouse_slots(unlocked_zones)
            season_info = get_season_info(now)

            cleared_courses = get_cleared_courses(conn, user_id)
            academic_buffs = get_academic_buffs(cleared_courses)
            food_buff = get_active_food_buff(user_meta, now)
            pets_list = get_user_pets(conn, user_id, now)
            pet_buffs = get_pet_buffs(pets_list)
            luck_active = float(user_meta["luck_buff_until"] or 0.0) > now
            startup_lvl = max(0, min(3, int(user_meta["startup_level"] or 0)))
            flash_crop = user_meta["flash_item"] if (float(user_meta["flash_until"] or 0.0) > now and user_meta["flash_item"] in CROPS) else None
            decor_count = sum(1 for k in DECORATION_KEYS if k in unlocked_zones)
            npc_buffs = get_npc_buffs(conn, user_id)
            buffs = combine_buffs(academic_buffs, food_buff, pet_buffs, season_info, luck_active, startup_lvl, decor_count, npc_buffs)

            sync_plots(
                conn, user_id, now, buffs["crop_grow_mult"], sprinkler_slots,
                season_info["key"], scarecrow_slots, greenhouse_slots, buffs["grow_mult"],
            )
            sync_animals(conn, user_id, now, buffs["animal_fish_grow_mult"])
            sync_pond_fish(conn, user_id, now, buffs["animal_fish_grow_mult"])
            allowed_slots = get_allowed_slots(unlocked_zones)
            pasture_cap = get_pasture_capacity(unlocked_zones)
            pond_cap = get_pond_capacity(unlocked_zones)
            workshop_cap = get_workshop_capacity(unlocked_zones)

            basket_lvl = max(1, min(3, int(user_meta["basket_level"] or 1)))
            rod_lvl = max(1, min(3, int(user_meta["rod_level"] or 1)))
            golden_chance = min(0.92, BASKET_UPGRADES[basket_lvl]["golden_chance"] + buffs["golden_bonus"])

            # ==================== V23 HIRED FARMERS & PART-TIME STUDENTS ====================
            if parsed.path == "/api/hire_worker":
                worker_type = str(data.get("worker_type", "npc")).strip().lower()
                worker_ref = str(data.get("worker_ref", "")).strip()
                duration_key = str(data.get("duration_key", "short")).strip().lower()
                req_role = str(data.get("role", "allround")).strip().lower()
                seed_crop = str(data.get("seed_crop", "")).strip().lower()
                if seed_crop not in CROPS:
                    seed_crop = None

                if duration_key not in HIRED_DURATIONS:
                    self.send_json(400, {"error": "Thời lượng ca thuê không hợp lệ."})
                    return
                dur_cfg = HIRED_DURATIONS[duration_key]

                conn.execute("DELETE FROM hired_workers WHERE employer_id = ? AND expires_at <= ?", (user_id, now))
                cur_workers = conn.execute(
                    "SELECT worker_ref FROM hired_workers WHERE employer_id = ?",
                    (user_id,),
                ).fetchall()
                if len(cur_workers) >= MAX_HIRED_WORKERS:
                    self.send_json(400, {"error": f"Vườn của bạn đã thuê đủ tối đa {MAX_HIRED_WORKERS}/{MAX_HIRED_WORKERS} nhân công cùng lúc!"})
                    return
                active_refs = {r["worker_ref"].lower() for r in cur_workers}

                user = conn.execute("SELECT username, coins FROM users WHERE id = ?", (user_id,)).fetchone()

                if worker_type == "npc":
                    if worker_ref not in NPC_WORKER_CATALOG:
                        self.send_json(400, {"error": "Gói sinh viên làm thêm không hợp lệ."})
                        return
                    if worker_ref.lower() in active_refs:
                        self.send_json(400, {"error": f"Bạn đang thuê {NPC_WORKER_CATALOG[worker_ref]['name']} rồi!"})
                        return
                    w_cfg = NPC_WORKER_CATALOG[worker_ref]
                    cost = int(w_cfg[f"{duration_key}_price"])
                    if user["coins"] < cost:
                        self.send_json(400, {"error": f"Cần {cost} xu để thuê {w_cfg['name']} ({dur_cfg['label']})!"})
                        return
                    conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (cost, user_id))
                    conn.execute(
                        "INSERT INTO hired_workers (employer_id, worker_type, worker_ref, worker_user_id, display_name, gender, role, seed_crop, started_at, expires_at, last_tick_at, tasks_done, wage_paid) "
                        "VALUES (?, 'npc', ?, NULL, ?, ?, ?, ?, ?, ?, ?, 0, ?)",
                        (user_id, worker_ref, w_cfg["short_name"], w_cfg["gender"], w_cfg["role"], seed_crop, now, now + dur_cfg["sec"], now - (3.0 if FAST_PEST_MODE else HIRED_WORKER_TICK_SEC) + 1.5, cost),
                    )
                    bump_stats(conn, user_id, workers_hired=1)
                    state = build_state(conn, user_id, now)
                    self.send_json(
                        200,
                        {"ok": True, "message": f"👷 Đã thuê {w_cfg['name']} ({dur_cfg['label']} • -{cost} xu)! Sinh viên đã ra đồng làm việc ngay!", "state": state},
                    )
                    return

                elif worker_type == "player":
                    if not worker_ref:
                        self.send_json(400, {"error": "Hãy chọn một sinh viên khác để thuê!"})
                        return
                    if req_role not in PLAYER_HIRE_ROLES:
                        req_role = "allround"
                    target = conn.execute(
                        "SELECT id, username, gender FROM users WHERE LOWER(username) = LOWER(?)",
                        (worker_ref,),
                    ).fetchone()
                    if not target:
                        self.send_json(404, {"error": f"Không tìm thấy sinh viên '{worker_ref}' trên máy chủ!"})
                        return
                    if target["id"] == user_id:
                        self.send_json(400, {"error": "Không thể tự thuê chính mình! Hãy chọn sinh viên khác hoặc thuê Đội KTX."})
                        return
                    if target["username"].lower() in active_refs:
                        self.send_json(400, {"error": f"Sinh viên {target['username']} đang làm thêm trong vườn của bạn rồi!"})
                        return

                    cost = int(PLAYER_HIRE_PRICES[duration_key])
                    if user["coins"] < cost:
                        self.send_json(400, {"error": f"Cần {cost} xu để thuê sinh viên {target['username']} ({dur_cfg['label']})!"})
                        return

                    wage_share = max(1, int(round(cost * HIRED_PLAYER_WAGE_SHARE)))
                    t_gender = target["gender"] if target["gender"] in VALID_GENDERS else "male"
                    conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (cost, user_id))
                    conn.execute(
                        "INSERT INTO hired_workers (employer_id, worker_type, worker_ref, worker_user_id, display_name, gender, role, seed_crop, started_at, expires_at, last_tick_at, tasks_done, wage_paid) "
                        "VALUES (?, 'player', ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)",
                        (user_id, target["username"], target["id"], f"🎓 {target['username']}", t_gender, req_role, seed_crop, now, now + dur_cfg["sec"], now - (3.0 if FAST_PEST_MODE else HIRED_WORKER_TICK_SEC) + 1.5, cost),
                    )
                    conn.execute(
                        "INSERT INTO wage_logs (worker_user_id, employer_name, role, duration_min, earned_coins, claimed, created_at) "
                        "VALUES (?, ?, ?, ?, ?, 0, ?)",
                        (target["id"], user["username"], req_role, dur_cfg["min"], wage_share, now),
                    )
                    bump_stats(conn, user_id, workers_hired=1)
                    state = build_state(conn, user_id, now)
                    self.send_json(
                        200,
                        {
                            "ok": True,
                            "message": f"🎓 Đã thuê sinh viên {target['username']} ({dur_cfg['label']} • -{cost} xu)! Bạn ấy nhận +{wage_share} xu lương làm thêm!",
                            "state": state,
                        },
                    )
                    return
                else:
                    self.send_json(400, {"error": "Loại nhân công không hợp lệ."})
                    return

            if parsed.path == "/api/fire_worker":
                worker_id = data.get("worker_id")
                if not is_strict_int(worker_id):
                    self.send_json(400, {"error": "Hợp đồng thuê không hợp lệ."})
                    return
                cur_f = conn.execute(
                    "DELETE FROM hired_workers WHERE id = ? AND employer_id = ?",
                    (worker_id, user_id),
                )
                if cur_f.rowcount == 0:
                    self.send_json(404, {"error": "Nhân công này đã hết ca hoặc không tồn tại."})
                    return
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": "👋 Đã kết thúc ca làm thêm sớm và trả lại chỗ trống thuê người mới!", "state": state})
                return

            if parsed.path == "/api/claim_wages":
                rows_w = conn.execute(
                    "SELECT id, earned_coins FROM wage_logs WHERE worker_user_id = ? AND claimed = 0",
                    (user_id,),
                ).fetchall()
                if not rows_w:
                    self.send_json(400, {"error": "Chưa có tiền lương làm thêm nào chờ nhận!"})
                    return
                total_w = 0
                cnt_w = 0
                for r in rows_w:
                    cur_w = conn.execute(
                        "UPDATE wage_logs SET claimed = 1 WHERE id = ? AND worker_user_id = ? AND claimed = 0",
                        (r["id"], user_id),
                    )
                    if cur_w.rowcount > 0:
                        total_w += int(r["earned_coins"])
                        cnt_w += 1
                if total_w <= 0:
                    self.send_json(409, {"error": "Tiền lương đã được nhận trước đó!"})
                    return
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (total_w, user_id))
                bump_stats(conn, user_id, parttime_wages=total_w, coins=total_w)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "earned": total_w, "message": f"💵 Đã nhận +{total_w} xu tiền lương làm thêm từ {cnt_w} ca đi phụ vườn bạn bè!", "state": state},
                )
                return

            # ==================== V22 NEIGHBOR FARM VISIT, HELP & LIKES ====================
            if parsed.path == "/api/visit_help":
                target_name = str(data.get("target_username", "")).strip()
                action = str(data.get("action", "water")).strip().lower()
                note = str(data.get("note", "")).strip()[:80]
                if action not in ("water", "pest"):
                    self.send_json(400, {"error": "Hành động phụ vườn không hợp lệ."})
                    return

                target = conn.execute(
                    "SELECT id, username FROM users WHERE LOWER(username) = LOWER(?)",
                    (target_name,),
                ).fetchone()
                if not target:
                    self.send_json(404, {"error": f"Không tìm thấy nông dân '{target_name}'!"})
                    return
                if target["id"] == user_id:
                    self.send_json(400, {"error": "Hãy ghé thăm nông trại của bạn bè khác để phụ vườn nhé!"})
                    return

                day_key = get_day_key(now)
                helps_today = conn.execute(
                    "SELECT COUNT(*) AS c FROM visit_logs WHERE visitor_id = ? AND day_key = ? AND action_type IN ('water', 'pest')",
                    (user_id, day_key),
                ).fetchone()["c"]
                if helps_today >= VISIT_HELP_DAILY_LIMIT:
                    self.send_json(400, {"error": f"Hôm nay bạn đã phụ vườn đủ {VISIT_HELP_DAILY_LIMIT}/{VISIT_HELP_DAILY_LIMIT} lượt rồi! Mai ghé tiếp nhé."})
                    return

                visitor = conn.execute("SELECT username FROM users WHERE id = ?", (user_id,)).fetchone()
                ensure_user_plots(conn, target["id"], now)

                if action == "pest":
                    pest_row = conn.execute(
                        "SELECT slot_index, crop_type FROM plots "
                        "WHERE user_id = ? AND has_pest = 1 AND crop_type IS NOT NULL ORDER BY pest_eat_at ASC LIMIT 1",
                        (target["id"],),
                    ).fetchone()
                    if not pest_row:
                        self.send_json(400, {"error": f"Vườn của {target['username']} hiện không có con sâu nào!"})
                        return
                    conn.execute(
                        "UPDATE plots SET has_pest = 0, pest_eat_at = 0, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                        (now, target["id"], pest_row["slot_index"]),
                    )
                    reward = VISIT_PEST_REWARD
                    detail = f"Đã bắt 1 con sâu cứu cây {CROPS.get(pest_row['crop_type'], {}).get('name', 'rau')} ở ô #{pest_row['slot_index'] + 1}!"
                    conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (reward, user_id))
                    bump_stats(conn, user_id, visits_helped=1, pests_caught=1, coins=reward)
                    bump_daily_quest(conn, user_id, "dq_care", 1, now)
                    msg = f"🐛 Đã bắt sâu cứu cây giúp {target['username']}! Nhận thưởng +{reward} xu!"
                else:
                    # Water up to 4 dry non-sprinkler planted plots first, then dry empty plots, then fallback
                    host_zones = get_unlocked_zones(conn, target["id"])
                    host_sprinklers = get_sprinkler_slots(host_zones)
                    all_host_plots = conn.execute(
                        "SELECT slot_index, crop_type, water_until FROM plots WHERE user_id = ? ORDER BY water_until ASC, slot_index ASC",
                        (target["id"],),
                    ).fetchall()
                    slots = []
                    for r in all_host_plots:
                        if r["slot_index"] not in host_sprinklers and r["crop_type"] is not None and float(r["water_until"]) <= now:
                            slots.append(r["slot_index"])
                            if len(slots) >= VISIT_WATER_MAX_SLOTS:
                                break
                    if len(slots) < VISIT_WATER_MAX_SLOTS:
                        for r in all_host_plots:
                            if r["slot_index"] not in slots and r["slot_index"] not in host_sprinklers:
                                slots.append(r["slot_index"])
                                if len(slots) >= VISIT_WATER_MAX_SLOTS:
                                    break
                    if len(slots) < VISIT_WATER_MAX_SLOTS:
                        for r in all_host_plots:
                            if r["slot_index"] not in slots:
                                slots.append(r["slot_index"])
                                if len(slots) >= VISIT_WATER_MAX_SLOTS:
                                    break
                    for s_idx in slots:
                        conn.execute(
                            "UPDATE plots SET water_until = MAX(water_until, ?), last_updated = ? WHERE user_id = ? AND slot_index = ?",
                            (now + 45.0, now, target["id"], s_idx),
                        )
                    reward = VISIT_WATER_REWARD
                    detail = f"Đã tưới ẩm hộ {len(slots)} ô đất (+45s giữ ẩm)!"
                    conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (reward, user_id))
                    bump_stats(conn, user_id, visits_helped=1, coins=reward)
                    bump_daily_quest(conn, user_id, "dq_care", 1, now)
                    msg = f"💧 Đã tưới hộ {len(slots)} ô rau cho vườn {target['username']}! Nhận thưởng +{reward} xu!"

                conn.execute(
                    "INSERT INTO visit_logs (visitor_id, visitor_name, host_id, action_type, detail, note, day_key, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (user_id, visitor["username"], target["id"], action, detail, note, day_key, now),
                )
                neighbor_snap = build_neighbor_farm_snapshot(conn, user_id, target["id"], now)
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": msg, "neighbor": neighbor_snap, "state": state})
                return

            if parsed.path == "/api/visit_like":
                target_name = str(data.get("target_username", "")).strip()
                note = str(data.get("note", "")).strip()[:80]
                target = conn.execute(
                    "SELECT id, username FROM users WHERE LOWER(username) = LOWER(?)",
                    (target_name,),
                ).fetchone()
                if not target:
                    self.send_json(404, {"error": f"Không tìm thấy nông dân '{target_name}'!"})
                    return
                if target["id"] == user_id:
                    self.send_json(400, {"error": "Không thể tự thả tim vườn của chính mình!"})
                    return

                day_key = get_day_key(now)
                already = conn.execute(
                    "SELECT 1 FROM farm_likes WHERE liker_id = ? AND target_id = ? AND day_key = ?",
                    (user_id, target["id"], day_key),
                ).fetchone()
                if already:
                    self.send_json(400, {"error": f"Hôm nay bạn đã thả tim cho vườn của {target['username']} rồi!"})
                    return

                likes_today = conn.execute(
                    "SELECT COUNT(*) AS c FROM farm_likes WHERE liker_id = ? AND day_key = ?",
                    (user_id, day_key),
                ).fetchone()["c"]
                if likes_today >= VISIT_LIKE_DAILY_LIMIT:
                    self.send_json(400, {"error": f"Hôm nay bạn đã dùng hết {VISIT_LIKE_DAILY_LIMIT}/{VISIT_LIKE_DAILY_LIMIT} tim thả cho hàng xóm!"})
                    return

                visitor = conn.execute("SELECT username FROM users WHERE id = ?", (user_id,)).fetchone()
                conn.execute(
                    "INSERT INTO farm_likes (liker_id, liker_name, target_id, day_key, created_at) VALUES (?, ?, ?, ?, ?)",
                    (user_id, visitor["username"], target["id"], day_key, now),
                )
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (VISIT_LIKE_REWARD, user_id))
                bump_stats(conn, user_id, coins=VISIT_LIKE_REWARD)
                bump_stats(conn, target["id"], farm_likes=1)
                conn.execute(
                    "INSERT INTO visit_logs (visitor_id, visitor_name, host_id, action_type, detail, note, day_key, created_at) "
                    "VALUES (?, ?, ?, 'like', 'Đã thả tim khen vườn cực xịn! ❤️', ?, ?, ?)",
                    (user_id, visitor["username"], target["id"], note or "Vườn bạn đẹp quá trời! 🌾✨", day_key, now),
                )
                neighbor_snap = build_neighbor_farm_snapshot(conn, user_id, target["id"], now)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "message": f"❤️ Đã thả tim cho vườn {target['username']}! (+{VISIT_LIKE_REWARD} xu)",
                        "neighbor": neighbor_snap,
                        "state": state,
                    },
                )
                return

            # ==================== V21 MYSTERY TRADER, PLAYER FAIR & GIFTING ====================
            if parsed.path == "/api/trader_buy":
                deal_id = str(data.get("deal_id", "")).strip()
                cycle_id, _rem, raw_deals = get_trader_cycle_deals(now)
                deal = next((d for d in raw_deals if d["deal_id"] == deal_id), None)
                if not deal:
                    self.send_json(400, {"error": "Món hàng này không có trong phiên Thương Lái hiện tại (phiên đã xoay vòng)!"})
                    return

                p_row = conn.execute(
                    "SELECT count FROM trader_purchases WHERE user_id = ? AND cycle_id = ? AND deal_id = ?",
                    (user_id, cycle_id, deal_id),
                ).fetchone()
                used = int(p_row["count"]) if p_row else 0
                if used >= deal["limit"]:
                    self.send_json(400, {"error": f"Bạn đã mua tối đa {deal['limit']} lần món này trong phiên hiện tại!"})
                    return

                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                price = int(deal["price"])
                if user["coins"] < price:
                    self.send_json(400, {"error": f"Cần {price} xu để mua {deal['title']}!"})
                    return

                conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (price, user_id))
                conn.execute(
                    "INSERT INTO trader_purchases (user_id, cycle_id, deal_id, count) VALUES (?, ?, ?, 1) "
                    "ON CONFLICT(user_id, cycle_id, deal_id) DO UPDATE SET count = count + 1",
                    (user_id, cycle_id, deal_id),
                )
                bump_stats(conn, user_id, trader_buys=1)

                if deal.get("is_mystery"):
                    msg = roll_mystery_box_reward(conn, user_id, now)
                else:
                    for ik, qty in deal.get("rewards", []):
                        add_inventory(conn, user_id, ik, qty)
                    if deal.get("luck_sec"):
                        conn.execute(
                            "UPDATE users SET luck_buff_until = ? WHERE id = ?",
                            (max(now, float(user_meta["luck_buff_until"] or 0.0)) + float(deal["luck_sec"]), user_id),
                        )
                    msg = f"🧙 Đã mua {deal['title']} (-{price} xu) từ Thương Lái Bí Ẩn!"

                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "is_mystery": bool(deal.get("is_mystery")), "message": msg, "state": state})
                return

            if parsed.path == "/api/fair_list":
                item_key = str(data.get("item_key", "")).strip()
                qty = data.get("quantity", 1)
                total_price = data.get("total_price", 0)
                if not is_tradeable_or_giftable_item(item_key):
                    self.send_json(400, {"error": "Vật phẩm này không thể đăng bán trên Chợ Phiên!"})
                    return
                if not is_strict_int(qty) or qty < 1 or qty > 50:
                    self.send_json(400, {"error": "Số lượng đăng bán phải từ 1 đến 50."})
                    return
                ref_total = get_item_reference_price(item_key) * qty
                min_p = max(5, int(math.floor(ref_total * 0.5)))
                max_p = max(min_p + 10, int(math.ceil(ref_total * 2.5)))
                if not is_strict_int(total_price) or total_price < min_p or total_price > max_p:
                    self.send_json(400, {"error": f"Giá bán hợp lệ cho lô hàng này từ {min_p} đến {max_p} xu!"})
                    return

                cur_cnt = conn.execute(
                    "SELECT COUNT(*) AS c FROM fair_listings WHERE seller_id = ?", (user_id,)
                ).fetchone()["c"]
                if cur_cnt >= FAIR_MAX_LISTINGS_PER_USER:
                    self.send_json(400, {"error": f"Bạn chỉ được đăng tối đa {FAIR_MAX_LISTINGS_PER_USER} gian hàng cùng lúc!"})
                    return

                if not add_inventory(conn, user_id, item_key, -qty):
                    self.send_json(400, {"error": "Không đủ vật phẩm trong kho để đăng bán!"})
                    return

                u_row = conn.execute("SELECT username FROM users WHERE id = ?", (user_id,)).fetchone()
                conn.execute(
                    "INSERT INTO fair_listings (seller_id, seller_name, item_key, quantity, total_price, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?)",
                    (user_id, u_row["username"], item_key, qty, total_price, now),
                )
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"🎪 Đã bày bán ×{qty} trên Chợ Phiên với giá {total_price} xu!", "state": state})
                return

            if parsed.path == "/api/fair_cancel":
                listing_id = data.get("listing_id")
                if not is_strict_int(listing_id):
                    self.send_json(400, {"error": "Gian hàng không hợp lệ."})
                    return
                row = conn.execute(
                    "SELECT id, item_key, quantity FROM fair_listings WHERE id = ? AND seller_id = ?",
                    (listing_id, user_id),
                ).fetchone()
                if not row:
                    self.send_json(404, {"error": "Gian hàng không tồn tại hoặc đã có người mua mất rồi!"})
                    return
                cur_del = conn.execute("DELETE FROM fair_listings WHERE id = ? AND seller_id = ?", (listing_id, user_id))
                if cur_del.rowcount == 0:
                    self.send_json(409, {"error": "Gian hàng vừa có người mua hoặc đã được thu hồi!"})
                    return
                add_inventory(conn, user_id, row["item_key"], int(row["quantity"]))
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": "↩️ Đã thu hồi hàng từ Chợ Phiên về kho!", "state": state})
                return

            if parsed.path == "/api/fair_buy":
                listing_id = data.get("listing_id")
                if not is_strict_int(listing_id):
                    self.send_json(400, {"error": "Gian hàng không hợp lệ."})
                    return
                row = conn.execute(
                    "SELECT id, seller_id, seller_name, item_key, quantity, total_price FROM fair_listings WHERE id = ?",
                    (listing_id,),
                ).fetchone()
                if not row:
                    self.send_json(404, {"error": "Món hàng này đã được mua hoặc người bán đã gỡ xuống!"})
                    return
                if row["seller_id"] == user_id:
                    self.send_json(400, {"error": "Không thể tự mua gian hàng của chính mình! Hãy bấm Thu hồi nếu muốn lấy lại."})
                    return

                price = int(row["total_price"])
                buyer = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if buyer["coins"] < price:
                    self.send_json(400, {"error": f"Cần {price} xu để mua lô hàng này!"})
                    return

                seller_payout = max(1, int(round(price * (1.0 - FAIR_FEE_RATE))))
                cur_buy = conn.execute("DELETE FROM fair_listings WHERE id = ?", (listing_id,))
                if cur_buy.rowcount == 0:
                    self.send_json(409, {"error": "Món hàng này vừa có người khác mua mất rồi!"})
                    return
                conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (price, user_id))
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (seller_payout, row["seller_id"]))
                add_inventory(conn, user_id, row["item_key"], int(row["quantity"]))
                bump_stats(conn, user_id, fair_trades=1)
                bump_stats(conn, row["seller_id"], fair_trades=1, coins=seller_payout)

                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "message": f"🛍️ Đã mua ×{row['quantity']} từ nông dân {row['seller_name']} (-{price} xu)!",
                        "state": state,
                    },
                )
                return

            if parsed.path == "/api/send_player_gift":
                target_name = str(data.get("target_username", "")).strip()
                item_key = str(data.get("item_key", "")).strip()
                qty = data.get("quantity", 1)
                note = str(data.get("note", "")).strip()[:80]

                if not target_name:
                    self.send_json(400, {"error": "Hãy nhập hoặc chọn tên tài khoản người nhận!"})
                    return
                if not is_tradeable_or_giftable_item(item_key):
                    self.send_json(400, {"error": "Vật phẩm này không thể gửi quà!"})
                    return
                if not is_strict_int(qty) or qty < 1 or qty > 5:
                    self.send_json(400, {"error": "Mỗi lần chỉ gửi được từ 1 đến 5 món quà."})
                    return

                target = conn.execute(
                    "SELECT id, username FROM users WHERE LOWER(username) = LOWER(?)",
                    (target_name,),
                ).fetchone()
                if not target:
                    self.send_json(404, {"error": f"Không tìm thấy nông dân '{target_name}' trên máy chủ!"})
                    return
                if target["id"] == user_id:
                    self.send_json(400, {"error": "Không thể tự gửi quà cho chính mình!"})
                    return

                day_key = get_day_key(now)
                sent_today = conn.execute(
                    "SELECT COUNT(*) AS c FROM player_gifts WHERE sender_id = ? AND day_key = ?",
                    (user_id, day_key),
                ).fetchone()["c"]
                if sent_today >= PLAYER_GIFT_DAILY_LIMIT:
                    self.send_json(400, {"error": f"Hôm nay bạn đã gửi đủ {PLAYER_GIFT_DAILY_LIMIT}/{PLAYER_GIFT_DAILY_LIMIT} hộp quà cho bạn bè rồi!"})
                    return

                if not add_inventory(conn, user_id, item_key, -qty):
                    self.send_json(400, {"error": "Không đủ vật phẩm trong kho để gửi quà!"})
                    return

                sender = conn.execute("SELECT username FROM users WHERE id = ?", (user_id,)).fetchone()
                conn.execute(
                    "INSERT INTO player_gifts (sender_id, sender_name, receiver_id, receiver_name, item_key, quantity, note, day_key, claimed, created_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)",
                    (user_id, sender["username"], target["id"], target["username"], item_key, qty, note or "Chúc bạn trồng rau mau qua môn nhé! 🌾", day_key, now),
                )
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (PLAYER_GIFT_KARMA_COINS, user_id))
                bump_stats(conn, user_id, player_gifts=1, coins=PLAYER_GIFT_KARMA_COINS)
                bump_daily_quest(conn, user_id, "dq_care", 1, now)

                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "message": f"💌 Đã gửi quà ×{qty} tới nông dân {target['username']}! (Thưởng tinh thần tương trợ +{PLAYER_GIFT_KARMA_COINS} xu)",
                        "state": state,
                    },
                )
                return

            if parsed.path == "/api/claim_player_gift":
                gift_id = data.get("gift_id")
                if gift_id == "all":
                    rows = conn.execute(
                        "SELECT id, item_key, quantity FROM player_gifts WHERE receiver_id = ? AND claimed = 0",
                        (user_id,),
                    ).fetchall()
                    if not rows:
                        self.send_json(400, {"error": "Hộp thư quà hiện đang trống!"})
                        return
                    opened = 0
                    for r in rows:
                        cur_ga = conn.execute("UPDATE player_gifts SET claimed = 1 WHERE id = ? AND receiver_id = ? AND claimed = 0", (r["id"], user_id))
                        if cur_ga.rowcount > 0:
                            add_inventory(conn, user_id, r["item_key"], int(r["quantity"]))
                            opened += 1
                    if opened == 0:
                        self.send_json(409, {"error": "Các hộp quà đã được mở trước đó!"})
                        return
                    state = build_state(conn, user_id, now)
                    self.send_json(200, {"ok": True, "message": f"🎁 Đã mở toàn bộ {len(rows)} hộp quà từ bạn bè!", "state": state})
                    return

                if not is_strict_int(gift_id):
                    self.send_json(400, {"error": "Hộp quà không hợp lệ."})
                    return
                row = conn.execute(
                    "SELECT id, sender_name, item_key, quantity FROM player_gifts WHERE id = ? AND receiver_id = ? AND claimed = 0",
                    (gift_id, user_id),
                ).fetchone()
                if not row:
                    self.send_json(404, {"error": "Hộp quà không tồn tại hoặc đã được nhận rồi."})
                    return
                cur_g = conn.execute("UPDATE player_gifts SET claimed = 1 WHERE id = ? AND receiver_id = ? AND claimed = 0", (gift_id, user_id))
                if cur_g.rowcount == 0:
                    self.send_json(409, {"error": "Hộp quà này đã được mở rồi!"})
                    return
                add_inventory(conn, user_id, row["item_key"], int(row["quantity"]))
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"🎁 Đã nhận ×{row['quantity']} quà từ nông dân {row['sender_name']}!", "state": state})
                return

            # ==================== V20 NPC FRIENDSHIP & GIFTING ====================
            if parsed.path == "/api/gift_npc":
                npc_key = str(data.get("npc_key", "")).strip()
                item_key = str(data.get("item_key", "")).strip()
                if npc_key not in NPC_PROFILES:
                    self.send_json(400, {"error": "Dân làng không hợp lệ."})
                    return

                # Allow gifting crops, products, fish, artisan goods (normal or golden) & cooked dishes
                is_gold = item_key.startswith("gold_")
                raw_key = item_key[5:] if is_gold else item_key
                valid_gift = (
                    (raw_key.startswith("crop_") and raw_key[5:] in CROPS)
                    or (raw_key.startswith("prod_") and raw_key[5:] in PRODUCT_TO_ANIMAL)
                    or (raw_key.startswith("fish_") and raw_key[5:] in FISH_TYPES)
                    or (raw_key.startswith("art_") and raw_key[4:] in RECIPES and RECIPES[raw_key[4:]]["category"] == "artisan")
                    or (not is_gold and raw_key.startswith("dish_") and raw_key[5:] in RECIPES and RECIPES[raw_key[5:]]["category"] == "dish")
                )
                if not valid_gift:
                    self.send_json(400, {"error": "Vật phẩm này không thể dùng làm quà tặng dân làng!"})
                    return

                ensure_npc_friendship(conn, user_id)
                day_key = get_day_key(now)
                row = conn.execute(
                    "SELECT points, gifts_today, last_gift_day FROM npc_friendship WHERE user_id = ? AND npc_key = ?",
                    (user_id, npc_key),
                ).fetchone()
                used_today = int(row["gifts_today"]) if (row and row["last_gift_day"] == day_key) else 0
                if used_today >= NPC_DAILY_GIFT_LIMIT:
                    self.send_json(400, {"error": f"Hôm nay bạn đã tặng đủ {NPC_DAILY_GIFT_LIMIT} quà cho {NPC_PROFILES[npc_key]['name']} rồi!"})
                    return

                if not add_inventory(conn, user_id, item_key, -1):
                    self.send_json(400, {"error": "Bạn không có món quà này trong kho!"})
                    return

                cfg = NPC_PROFILES[npc_key]
                is_fav = raw_key in cfg["fav_items"]
                gain = (35 if is_gold else 25) if is_fav else (18 if is_gold else 10)
                new_pts, old_h, new_h = add_npc_friendship(conn, user_id, npc_key, gain)
                conn.execute(
                    "UPDATE npc_friendship SET gifts_today = ?, last_gift_day = ? WHERE user_id = ? AND npc_key = ?",
                    (used_today + 1, day_key, user_id, npc_key),
                )
                bump_stats(conn, user_id, npc_gifts=1)
                bump_daily_quest(conn, user_id, "dq_care", 1, now)

                state = build_state(conn, user_id, now)
                fav_tag = "💖 ĐÚNG MÓN TỦ! " if is_fav else ""
                up_tag = f" 🎉 Thân thiết tăng lên {new_h} ❤️!" if new_h > old_h else f" ({new_pts}/{NPC_MAX_POINTS}đ)"
                msg = f"{fav_tag}Đã tặng quà cho {cfg['name']}: +{gain} thân thiết{up_tag}"
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "npc_key": npc_key,
                        "is_favorite": is_fav,
                        "gain": gain,
                        "leveled_up": new_h > old_h,
                        "new_hearts": new_h,
                        "message": msg,
                        "state": state,
                    },
                )
                return

            if parsed.path == "/api/claim_npc_reward":
                npc_key = str(data.get("npc_key", "")).strip()
                tier = data.get("tier")
                if npc_key not in NPC_PROFILES or tier not in (3, 5):
                    self.send_json(400, {"error": "Yêu cầu nhận quà thân thiết không hợp lệ."})
                    return

                ensure_npc_friendship(conn, user_id)
                row = conn.execute(
                    "SELECT points, claimed_3, claimed_5 FROM npc_friendship WHERE user_id = ? AND npc_key = ?",
                    (user_id, npc_key),
                ).fetchone()
                hearts = (int(row["points"]) if row else 0) // NPC_POINTS_PER_HEART
                if hearts < tier:
                    self.send_json(400, {"error": f"Cần đạt mốc {tier} ❤️ với {NPC_PROFILES[npc_key]['name']} trước!"})
                    return

                col = "claimed_3" if tier == 3 else "claimed_5"
                if int(row[col]) == 1:
                    self.send_json(400, {"error": f"Bạn đã nhận quà tri ân mốc {tier} ❤️ này rồi!"})
                    return

                cfg = NPC_PROFILES[npc_key]
                r_coins = cfg[f"m{tier}_coins"]
                r_item = cfg[f"m{tier}_item"]
                r_qty = cfg[f"m{tier}_qty"]
                r_lbl = cfg[f"m{tier}_label"]

                conn.execute(
                    f"UPDATE npc_friendship SET {col} = 1 WHERE user_id = ? AND npc_key = ?",
                    (user_id, npc_key),
                )
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (r_coins, user_id))
                add_inventory(conn, user_id, r_item, r_qty)
                bump_stats(conn, user_id, coins=r_coins)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "message": f"🎁 Quà tri ân {tier} ❤️ từ {cfg['name']}: {r_lbl}!", "state": state},
                )
                return

            # ==================== V19 SELL ALL ====================
            if parsed.path == "/api/sell_all":
                include_golden = bool(data.get("include_golden", False))
                market = get_market_info(now, buffs["sell_mult"], flash_crop)
                inv_rows = conn.execute(
                    "SELECT item_key, quantity FROM inventory WHERE user_id = ? AND quantity > 0",
                    (user_id,),
                ).fetchall()

                total_items = 0
                total_earned = 0
                sold_gold = 0
                for r in inv_rows:
                    ik = r["item_key"]
                    qty = int(r["quantity"])
                    if qty <= 0:
                        continue
                    price_info = get_sellable_unit_price(ik, market)
                    if price_info is None:
                        continue
                    unit_price, _is_hot, is_gold = price_info
                    if is_gold and not include_golden:
                        continue
                    add_inventory(conn, user_id, ik, -qty)
                    total_items += qty
                    total_earned += unit_price * qty
                    if is_gold:
                        sold_gold += qty

                if total_items <= 0:
                    msg_err = (
                        "Không có nông sản nào trong kho để bán!"
                        if include_golden
                        else "Không có nông sản thường nào để bán (hàng Vàng ✨ vẫn được giữ lại)!"
                    )
                    self.send_json(400, {"error": msg_err})
                    return

                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (total_earned, user_id))
                bump_stats(conn, user_id, coins=total_earned)
                state = build_state(conn, user_id, now)
                keep_note = (
                    f" (gồm ✨ {sold_gold} món Vàng)" if include_golden and sold_gold > 0
                    else ("" if include_golden else " • Đã giữ lại hàng Vàng ✨!")
                )
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "sold_count": total_items,
                        "earned": total_earned,
                        "include_golden": include_golden,
                        "message": f"💰 Bán nhanh {total_items} món thu về +{total_earned} xu{keep_note}",
                        "state": state,
                    },
                )
                return

            # ==================== V18 DAILY QUESTS ====================
            if parsed.path == "/api/claim_daily_quest":
                q_key = str(data.get("quest_key", "")).strip()
                if q_key not in DAILY_QUEST_MAP:
                    self.send_json(400, {"error": "Nhiệm vụ hằng ngày không hợp lệ."})
                    return
                day_key = ensure_daily_quests(conn, user_id, now)
                row = conn.execute(
                    "SELECT progress, claimed FROM daily_quests WHERE user_id = ? AND day_key = ? AND quest_key = ?",
                    (user_id, day_key, q_key),
                ).fetchone()
                cfg = DAILY_QUEST_MAP[q_key]
                if not row or int(row["progress"]) < cfg["target"]:
                    self.send_json(400, {"error": "Chưa hoàn thành mục tiêu nhiệm vụ hôm nay!"})
                    return
                if int(row["claimed"]) == 1:
                    self.send_json(400, {"error": "Bạn đã nhận thưởng nhiệm vụ này hôm nay rồi!"})
                    return
                conn.execute(
                    "UPDATE daily_quests SET claimed = 1 WHERE user_id = ? AND day_key = ? AND quest_key = ?",
                    (user_id, day_key, q_key),
                )
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (cfg["reward_coins"], user_id))
                if cfg.get("bonus_item") and cfg.get("bonus_qty", 0) > 0:
                    add_inventory(conn, user_id, cfg["bonus_item"], cfg["bonus_qty"])
                bump_stats(conn, user_id, coins=cfg["reward_coins"])
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "message": f"📅 Hoàn thành '{cfg['title']}'! Nhận {cfg['reward_label']}!", "state": state},
                )
                return

            if parsed.path == "/api/claim_daily_chest":
                day_key = ensure_daily_quests(conn, user_id, now)
                already = conn.execute(
                    "SELECT 1 FROM daily_chests WHERE user_id = ? AND day_key = ?",
                    (user_id, day_key),
                ).fetchone()
                if already:
                    self.send_json(400, {"error": "Bạn đã mở Rương Quà Hằng Ngày hôm nay rồi!"})
                    return
                dq_info = build_daily_quests_payload(conn, user_id, now)
                if dq_info["done_count"] < dq_info["total_count"]:
                    self.send_json(400, {"error": f"Cần hoàn thành đủ {dq_info['total_count']}/{dq_info['total_count']} nhiệm vụ hôm nay!"})
                    return
                conn.execute(
                    "INSERT INTO daily_chests (user_id, day_key, claimed_at) VALUES (?, ?, ?)",
                    (user_id, day_key, now),
                )
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (DAILY_CHEST_COINS, user_id))
                add_inventory(conn, user_id, DAILY_CHEST_ITEM, DAILY_CHEST_QTY)
                bump_stats(conn, user_id, coins=DAILY_CHEST_COINS)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "message": f"🎁 Mở Rương Quà Hằng Ngày thành công! Nhận +{DAILY_CHEST_COINS} xu & +1 Canh Rau Củ Nóng!", "state": state},
                )
                return

            # ==================== V17 ACHIEVEMENTS CLAIM ====================
            if parsed.path == "/api/claim_achievement":
                ach_key = str(data.get("ach_key", "")).strip()
                if ach_key not in ACHIEVEMENT_MAP:
                    self.send_json(400, {"error": "Thành tựu không hợp lệ."})
                    return

                already = conn.execute(
                    "SELECT 1 FROM achievements WHERE user_id = ? AND ach_key = ?",
                    (user_id, ach_key),
                ).fetchone()
                if already:
                    self.send_json(400, {"error": "Bạn đã nhận thưởng thành tựu này rồi!"})
                    return

                cfg = ACHIEVEMENT_MAP[ach_key]
                st_r = conn.execute("SELECT * FROM user_stats WHERE user_id = ?", (user_id,)).fetchone()
                if cfg["metric"] == "collection_count":
                    cur_val = conn.execute("SELECT COUNT(*) AS c FROM collections WHERE user_id = ?", (user_id,)).fetchone()["c"]
                else:
                    cur_val = int(st_r[cfg["metric"]]) if (st_r and cfg["metric"] in st_r.keys()) else 0

                if cur_val < cfg["target"]:
                    self.send_json(400, {"error": f"Chưa đạt mốc thành tựu ({cur_val}/{cfg['target']})!"})
                    return

                conn.execute(
                    "INSERT INTO achievements (user_id, ach_key, claimed_at) VALUES (?, ?, ?)",
                    (user_id, ach_key, now),
                )
                r_coins = cfg["reward_coins"]
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (r_coins, user_id))
                if cfg.get("bonus_item") and cfg.get("bonus_qty", 0) > 0:
                    add_inventory(conn, user_id, cfg["bonus_item"], cfg["bonus_qty"])
                bump_stats(conn, user_id, coins=r_coins)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "ach_key": ach_key,
                        "message": f"🏅 Hoàn thành thành tựu '{cfg['title']}'! Nhận {cfg['reward_label']}!",
                        "state": state,
                    },
                )
                return

            # ==================== V16 RANDOM STUDENT EVENTS & GREEN STARTUP ====================
            if parsed.path == "/api/event_choice":
                choice = str(data.get("choice", "")).strip().lower()
                if choice not in ("a", "b", "c"):
                    self.send_json(400, {"error": "Lựa chọn không hợp lệ."})
                    return

                ev = ACTIVE_EVENTS.get(user_id)
                if not ev or now >= ev["expires_at"]:
                    ACTIVE_EVENTS.pop(user_id, None)
                    self.send_json(400, {"error": "Sự kiện này đã kết thúc rồi!"})
                    return
                if choice == "c" and not ev.get("choice_c_label"):
                    self.send_json(400, {"error": "Sự kiện này chỉ có 2 lựa chọn A hoặc B."})
                    return

                ev_key = ev["key"]
                user = conn.execute("SELECT coins, tuition_discount FROM users WHERE id = ?", (user_id,)).fetchone()
                msg = ""

                if ev_key == "ktx_friends":
                    if choice == "a":
                        if add_inventory(conn, user_id, "crop_radish", -3):
                            paid_lbl = "3 Củ Cải Đỏ"
                        elif user["coins"] >= 40:
                            conn.execute("UPDATE users SET coins = coins - 40 WHERE id = ?", (user_id,))
                            paid_lbl = "40 xu"
                        else:
                            self.send_json(400, {"error": "Cần 3 Củ Cải Đỏ hoặc 40 xu để đãi bạn KTX!"})
                            return
                        conn.execute(
                            "UPDATE users SET coins = coins + 120, luck_buff_until = ? WHERE id = ?",
                            (max(now, float(user_meta["luck_buff_until"] or 0.0)) + LUCK_BUFF_DURATION, user_id),
                        )
                        bump_stats(conn, user_id, events=1, coins=120)
                        msg = f"🎒 Đãi bạn KTX ({paid_lbl}) quá đã! Nhận +120 xu & 🍀 Buff May Mắn (+15% Vàng 120s)!"
                    else:
                        conn.execute("UPDATE users SET coins = coins + 35 WHERE id = ?", (user_id,))
                        add_inventory(conn, user_id, "item_fertilizer", 2)
                        bump_stats(conn, user_id, events=1, coins=35)
                        msg = "🧊 Mời bạn KTX trà đá vui vẻ! Nhận +35 xu & +2 túi Phân Bón!"

                elif ev_key == "flash_trader":
                    if choice == "a":
                        pick_crop = random.choice(CROP_ORDER)
                        conn.execute(
                            "UPDATE users SET flash_item = ?, flash_until = ? WHERE id = ?",
                            (pick_crop, now + FLASH_TRADER_DURATION, user_id),
                        )
                        bump_stats(conn, user_id, events=1)
                        msg = f"⚡ Chốt kèo Thương Lái! {CROPS[pick_crop]['name']} được thu mua ×1.8 giá trong 60 giây!"
                    else:
                        add_inventory(conn, user_id, "seed_strawberry", 2)
                        add_inventory(conn, user_id, "item_pesticide", 1)
                        bump_stats(conn, user_id, events=1)
                        msg = "🌱 Bác thương lái tặng bạn +2 hạt Dâu Tây Ngọt & +1 bình Thuốc Trừ Sâu!"

                elif ev_key == "lecturer_visit":
                    if choice == "a":
                        if add_inventory(conn, user_id, "crop_carrot", -2):
                            paid_lbl = "2 Cà Rốt"
                        elif user["coins"] >= 50:
                            conn.execute("UPDATE users SET coins = coins - 50 WHERE id = ?", (user_id,))
                            paid_lbl = "50 xu"
                        else:
                            self.send_json(400, {"error": "Cần 2 Cà Rốt hoặc 50 xu để gửi quà biếu thầy!"})
                            return
                        if len(cleared_courses) >= len(COURSE_ORDER):
                            conn.execute("UPDATE users SET coins = coins + 180 WHERE id = ?", (user_id,))
                            bump_stats(conn, user_id, events=1, coins=180)
                            msg = f"👨‍🏫 Gửi biếu thầy ({paid_lbl}) — Thầy thưởng tài trợ khởi nghiệp +180 xu!"
                        else:
                            new_disc = min(0.30, round(float(user["tuition_discount"] or 0.0) + 0.10, 2))
                            conn.execute("UPDATE users SET tuition_discount = ? WHERE id = ?", (new_disc, user_id))
                            bump_stats(conn, user_id, events=1)
                            msg = f"👨‍🏫 Thầy rất vui ({paid_lbl})! Học phí môn nợ tiếp theo được giảm -{int(new_disc * 100)}%!"
                    else:
                        add_inventory(conn, user_id, "seed_pumpkin", 1)
                        bump_stats(conn, user_id, events=1)
                        msg = "📚 Thầy dặn cố gắng học tốt! Bạn nhận +1 hạt Bí Ngô lấy động lực!"

                elif ev_key == "meteor_shower":
                    if choice == "a":
                        if user["coins"] < 20:
                            self.send_json(400, {"error": "Cần 20 xu để mua bánh kẹo ngắm sao băng!"})
                            return
                        conn.execute(
                            "UPDATE users SET coins = coins - 20, luck_buff_until = ? WHERE id = ?",
                            (max(now, float(user_meta["luck_buff_until"] or 0.0)) + LUCK_BUFF_DURATION, user_id),
                        )
                        add_inventory(conn, user_id, "item_fertilizer", 2)
                        bump_stats(conn, user_id, events=1)
                        msg = "🌠 Ước dưới mưa sao băng! Kích hoạt 🍀 Buff May Mắn (+15% Vàng 120s) & +2 Phân Bón!"
                    else:
                        conn.execute("UPDATE users SET coins = coins + 45 WHERE id = ?", (user_id,))
                        bump_stats(conn, user_id, events=1, coins=45)
                        msg = "😴 Ngủ sớm khỏe người! Tiết kiệm được +45 xu!"

                elif ev_key == "typhoon_alert":
                    if choice == "a":
                        if user["coins"] < 35:
                            self.send_json(400, {"error": "Cần 35 xu mua tre & bạt gia cố vườn trước bão!"})
                            return
                        conn.execute("UPDATE users SET coins = coins - 35 WHERE id = ?", (user_id,))
                        conn.execute(
                            "UPDATE plots SET water_until = MAX(water_until, ?), protected = CASE WHEN crop_type IS NOT NULL THEN 1 ELSE protected END, has_pest = 0, pest_eat_at = 0, last_updated = ? "
                            "WHERE user_id = ?",
                            (now + 90.0, now, user_id),
                        )
                        add_inventory(conn, user_id, "item_pesticide", 1)
                        bump_stats(conn, user_id, events=1)
                        msg = "🌀 Gia cố vườn vững như bàn thạch! Toàn vườn được tưới 90s & bảo vệ phòng sâu + 1 Thuốc Sâu!"
                    elif choice == "b":
                        ripe_rows = conn.execute(
                            "SELECT slot_index, crop_type, growth_sec FROM plots WHERE user_id = ? AND crop_type IS NOT NULL AND has_pest = 0",
                            (user_id,),
                        ).fetchall()
                        got = 0
                        got_gold = 0
                        for rr in ripe_rows:
                            ct = rr["crop_type"]
                            if ct in CROPS and float(rr["growth_sec"]) >= CROPS[ct]["grow_time"] - 1e-6:
                                conn.execute(
                                    "UPDATE plots SET crop_type = NULL, growth_sec = 0, fertilized = 0, protected = 0, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                                    (now, user_id, rr["slot_index"]),
                                )
                                is_g = random.random() < golden_chance
                                add_inventory(conn, user_id, f"gold_crop_{ct}" if is_g else f"crop_{ct}", 1)
                                got += 1
                                if is_g:
                                    got_gold += 1
                        add_inventory(conn, user_id, "item_fertilizer", 2)
                        if got > 0:
                            bump_stats(conn, user_id, crops=got, golden=got_gold, events=1)
                            msg = f"🌀 Kịp thu hoạch chạy bão {got} ô rau chín & nhặt được +2 túi Phân Bón!"
                        else:
                            conn.execute("UPDATE users SET coins = coins + 50 WHERE id = ?", (user_id,))
                            bump_stats(conn, user_id, events=1, coins=50)
                            msg = "🌀 Vườn chưa có rau chín, nhưng bạn nhặt được gỗ trôi bán +50 xu & +2 Phân Bón!"
                    else:
                        add_npc_friendship(conn, user_id, "ba_nam", 20)
                        conn.execute("UPDATE users SET coins = coins + 80 WHERE id = ?", (user_id,))
                        add_inventory(conn, user_id, "seed_strawberry", 1)
                        bump_stats(conn, user_id, events=1, coins=80)
                        msg = "🏠 Phụ Bà Năm chằng mái nhà an toàn! +20 thân thiết Bà Năm ❤️, +80 xu & +1 hạt Dâu Tây!"

                elif ev_key == "village_blackout":
                    if choice == "a":
                        if user["coins"] < 15:
                            self.send_json(400, {"error": "Cần 15 xu mua dây điện & LED đấu mạch ắc-quy!"})
                            return
                        conn.execute("UPDATE users SET coins = coins - 15 + 95 WHERE id = ?", (user_id,))
                        add_npc_friendship(conn, user_id, "ong_bay", 15)
                        bump_stats(conn, user_id, events=1, coins=95)
                        msg = "🔋 Đấu mạch LED sáng trưng cả ngõ! Nhận +95 xu & +15 thân thiết Ông Bảy ❤️!"
                    elif choice == "b":
                        for nk in NPC_ORDER:
                            add_npc_friendship(conn, user_id, nk, 10)
                        conn.execute(
                            "UPDATE users SET luck_buff_until = ? WHERE id = ?",
                            (max(now, float(user_meta["luck_buff_until"] or 0.0)) + 90.0, user_id),
                        )
                        bump_stats(conn, user_id, events=1)
                        msg = "🏮 Cả xóm kể chuyện cười vang trời! +10 thân thiết TẤT CẢ 5 dân làng ❤️ & 🍀 Buff May Mắn 90s!"
                    else:
                        conn.execute("UPDATE users SET coins = coins + 40 WHERE id = ?", (user_id,))
                        add_inventory(conn, user_id, "item_fertilizer", 2)
                        bump_stats(conn, user_id, events=1, coins=40)
                        msg = "😴 Ngủ sớm một đêm thật sâu! Tiết kiệm +40 xu & +2 túi Phân Bón!"

                elif ev_key == "pop_quiz_call":
                    if choice == "a":
                        if random.random() < 0.65:
                            if len(cleared_courses) >= len(COURSE_ORDER):
                                conn.execute("UPDATE users SET coins = coins + 150 WHERE id = ?", (user_id,))
                                bump_stats(conn, user_id, events=1, coins=150)
                                msg = "💻 Bật 4G giữa ruộng trả lời mượt như suối! Thầy thưởng tài trợ +150 xu!"
                            else:
                                new_disc = min(0.30, round(float(user["tuition_discount"] or 0.0) + 0.10, 2))
                                conn.execute("UPDATE users SET tuition_discount = ? WHERE id = ?", (new_disc, user_id))
                                bump_stats(conn, user_id, events=1)
                                msg = f"💻 Trả lời vấn đáp xuất sắc giữa đồng! Thầy cộng điểm chuyên cần: giảm -{int(new_disc * 100)}% học phí môn tới!"
                        else:
                            conn.execute("UPDATE users SET coins = coins + 35 WHERE id = ?", (user_id,))
                            add_inventory(conn, user_id, "seed_pumpkin", 1)
                            bump_stats(conn, user_id, events=1, coins=35)
                            msg = "📶 Sóng 4G hơi lag nhưng thầy vẫn khen tinh thần chịu khó! Nhận +35 xu & +1 hạt Bí Ngô!"
                    elif choice == "b":
                        add_npc_friendship(conn, user_id, "ban_ktx", 15)
                        conn.execute("UPDATE users SET coins = coins + 75 WHERE id = ?", (user_id,))
                        add_inventory(conn, user_id, "crop_carrot", 1)
                        bump_stats(conn, user_id, events=1, coins=75)
                        msg = "📱 Bạn KTX gánh kèo vấn đáp kịp thời! +15 thân thiết Bạn KTX ❤️, +75 xu & +1 Cà Rốt!"
                    else:
                        conn.execute("UPDATE users SET coins = coins + 60 WHERE id = ?", (user_id,))
                        add_inventory(conn, user_id, "item_fertilizer", 2)
                        bump_stats(conn, user_id, events=1, coins=60)
                        msg = "📊 Thầy khen báo cáo thực địa nông trại cực thực tế! Nhận +60 xu & +2 Phân Bón!"

                elif ev_key == "student_fair":
                    if choice == "a":
                        if add_inventory(conn, user_id, "crop_carrot", -2):
                            paid_lbl = "2 Cà Rốt"
                        elif user["coins"] >= 40:
                            conn.execute("UPDATE users SET coins = coins - 40 WHERE id = ?", (user_id,))
                            paid_lbl = "40 xu"
                        else:
                            self.send_json(400, {"error": "Cần 2 Cà Rốt hoặc 40 xu để trưng bày tại Hội Chợ!"})
                            return
                        pick_crop = random.choice(CROP_ORDER)
                        conn.execute(
                            "UPDATE users SET coins = coins + 100, flash_item = ?, flash_until = ? WHERE id = ?",
                            (pick_crop, now + 75.0, user_id),
                        )
                        bump_stats(conn, user_id, events=1, coins=100)
                        msg = f"🎊 Gian hàng nông sản ({paid_lbl}) cháy hàng! +100 xu & {CROPS[pick_crop]['name']} được mua ×1.8 trong 75s!"
                    elif choice == "b":
                        add_npc_friendship(conn, user_id, "co_thao", 15)
                        conn.execute("UPDATE users SET coins = coins + 70 WHERE id = ?", (user_id,))
                        bump_stats(conn, user_id, events=1, coins=70)
                        msg = "📣 Phát tờ rơi cùng Cô Giáo Thảo rất hiệu quả! +15 thân thiết Cô Giáo Thảo ❤️ & +70 xu!"
                    else:
                        add_inventory(conn, user_id, "seed_strawberry", 2)
                        add_inventory(conn, user_id, "item_pesticide", 1)
                        bump_stats(conn, user_id, events=1)
                        msg = "🌱 Giao lưu hội chợ xin được +2 hạt Dâu Tây Ngọt & +1 bình Thuốc Trừ Sâu!"

                else:  # farmer_uncle
                    if choice == "a":
                        if add_inventory(conn, user_id, "item_fertilizer", -1):
                            paid_lbl = "1 Phân Bón"
                        elif user["coins"] >= 15:
                            conn.execute("UPDATE users SET coins = coins - 15 WHERE id = ?", (user_id,))
                            paid_lbl = "15 xu"
                        else:
                            self.send_json(400, {"error": "Cần 1 túi Phân Bón hoặc 15 xu để phụ bác hàng xóm!"})
                            return
                        conn.execute("UPDATE users SET coins = coins + 60 WHERE id = ?", (user_id,))
                        add_inventory(conn, user_id, "item_pesticide", 2)
                        bump_stats(conn, user_id, events=1, coins=60)
                        msg = f"👴 Phụ bác Tư ({paid_lbl}) xong xuôi! Bác tặng +2 Thuốc Trừ Sâu & +60 xu!"
                    else:
                        add_inventory(conn, user_id, "seed_radish", 3)
                        bump_stats(conn, user_id, events=1)
                        msg = "💬 Nghe bác Tư kể chuyện vụ mùa! Bác tặng +3 hạt Củ Cải Đỏ!"

                ACTIVE_EVENTS.pop(user_id, None)
                lo = 10.0 if FAST_EVENT_MODE else EVENT_INTERVAL_MIN
                hi = 14.0 if FAST_EVENT_MODE else EVENT_INTERVAL_MAX
                NEXT_EVENT_AT[user_id] = now + random.uniform(lo, hi)

                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": msg, "state": state})
                return

            if parsed.path == "/api/upgrade_startup":
                if len(cleared_courses) < len(COURSE_ORDER):
                    self.send_json(400, {"error": "Bạn cần trả sạch 5/5 môn nợ đại học trước khi Khởi Nghiệp Nông Trại Xanh!"})
                    return

                cur_lvl = max(0, min(3, int(user_meta["startup_level"] or 0)))
                if cur_lvl >= 3:
                    self.send_json(400, {"error": "Bạn đã đạt đỉnh cao Tập Đoàn Nông Sản Xanh (Cấp 3)!"})
                    return

                cost = STARTUP_TIERS[cur_lvl]["next_price"]
                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if user["coins"] < cost:
                    self.send_json(400, {"error": f"Cần {cost} xu để nâng cấp Khởi Nghiệp Nông Trại Xanh!"})
                    return

                next_lvl = cur_lvl + 1
                conn.execute("UPDATE users SET coins = coins - ?, startup_level = ? WHERE id = ?", (cost, next_lvl, user_id))
                state = build_state(conn, user_id, now)
                next_cfg = STARTUP_TIERS[next_lvl]
                roof_note = " • Mái Nhà Gỗ đã lên Mái Vàng Hoàng Gia!" if next_lvl == 2 else ""
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "startup_level": next_lvl,
                        "message": f"🚀 Thăng hạng {next_cfg['name']} (+{int(next_cfg['sell_bonus']*100)}% giá bán{roof_note})!",
                        "state": state,
                    },
                )
                return

            # ==================== V13 SEASONAL HARVEST FESTIVAL ====================
            if parsed.path == "/api/festival_submit":
                inv_key = str(data.get("inv_key", "")).strip()
                res_eval = score_festival_item(inv_key, season_info["key"])
                if not res_eval:
                    self.send_json(400, {"error": "Vật phẩm không hợp lệ để dự thi Lễ Hội Nông Sản!"})
                    return

                already = conn.execute(
                    "SELECT 1 FROM festival_entries WHERE user_id = ? AND season_index = ?",
                    (user_id, season_info["season_index"]),
                ).fetchone()
                if already:
                    self.send_json(400, {"error": f"Bạn đã dự thi {season_info['festival_title']} mùa này rồi! Chờ mùa sau nhé."})
                    return

                if not add_inventory(conn, user_id, inv_key, -1):
                    self.send_json(400, {"error": "Bạn không có vật phẩm này trong kho để nộp dự thi!"})
                    return

                reward_coins = res_eval["reward_coins"]
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (reward_coins, user_id))
                add_inventory(conn, user_id, res_eval["bonus_item"], res_eval["bonus_qty"])
                if res_eval["medal"] == "silver":
                    add_inventory(conn, user_id, "dish_veggie_soup", 1)

                conn.execute(
                    "INSERT INTO festival_entries (user_id, season_index, season_key, item_key, score, medal, reward_coins, submitted_at) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
                    (
                        user_id,
                        season_info["season_index"],
                        season_info["key"],
                        inv_key,
                        res_eval["score"],
                        res_eval["medal"],
                        reward_coins,
                        now,
                    ),
                )
                bump_stats(
                    conn,
                    user_id,
                    trophies=1 if res_eval["medal"] == "gold" else 0,
                    festivals=1,
                    coins=reward_coins,
                )
                state = build_state(conn, user_id, now)
                msg = f"{res_eval['medal_label']} ({res_eval['score']} điểm) • Thưởng +{reward_coins} xu & quà Lễ Hội!"
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "result": res_eval,
                        "message": msg,
                        "state": state,
                    },
                )
                return

            # ==================== V12 VILLAGE DAILY ORDERS ====================
            if parsed.path == "/api/complete_order":
                order_id = data.get("order_id")
                if not is_strict_int(order_id):
                    self.send_json(400, {"error": "Đơn đặt hàng không hợp lệ."})
                    return

                row = conn.execute(
                    "SELECT * FROM village_orders WHERE id = ? AND user_id = ?",
                    (order_id, user_id),
                ).fetchone()
                if not row:
                    self.send_json(404, {"error": "Đơn đặt hàng đã hết hạn hoặc không tồn tại."})
                    return

                try:
                    items = json.loads(row["items_json"])
                except Exception:
                    items = {}

                for item_k, need_qty in items.items():
                    inv_r = conn.execute(
                        "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = ?",
                        (user_id, item_k),
                    ).fetchone()
                    have = inv_r["quantity"] if inv_r else 0
                    if have < need_qty:
                        self.send_json(400, {"error": "Chưa đủ nông sản trong kho để giao đơn hàng này!"})
                        return

                for item_k, need_qty in items.items():
                    add_inventory(conn, user_id, item_k, -need_qty)

                base_coins = int(row["reward_coins"])
                reward_coins = int(round(base_coins * (1.0 + buffs["order_bonus"])))
                bonus_key = row["bonus_item_key"]
                bonus_qty = int(row["bonus_item_qty"] or 0)

                conn.execute("DELETE FROM village_orders WHERE id = ?", (order_id,))
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (reward_coins, user_id))
                if bonus_key and bonus_qty > 0:
                    add_inventory(conn, user_id, bonus_key, bonus_qty)

                bump_stats(conn, user_id, orders=1, coins=reward_coins)
                st_now = conn.execute("SELECT order_streak FROM user_stats WHERE user_id = ?", (user_id,)).fetchone()
                streak_now = int(st_now["order_streak"]) if st_now else 1
                streak_bonus = 0
                if streak_now > 0 and streak_now % ORDER_STREAK_STEP == 0:
                    streak_bonus = ORDER_STREAK_BONUS_COINS
                    conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (streak_bonus, user_id))
                    bump_stats(conn, user_id, coins=streak_bonus)

                # v20: Completing an order also boosts friendship (+10 pts) with that villager!
                _pts_n, _oh, _nh = add_npc_friendship(conn, user_id, row["npc_key"], 10)
                heart_note = f" ❤️ Lên {_nh} tim!" if _nh > _oh else " (+10 ❤️)"

                # Immediately replenish a fresh order for the same tier
                generate_single_order(conn, user_id, unlocked_zones, row["tier"], now)
                state = build_state(conn, user_id, now)
                npc_name = VILLAGER_NPCS.get(row["npc_key"], VILLAGER_NPCS["ba_nam"])["name"]
                msg = f"📋 Giao đơn cho {npc_name} thành công: +{reward_coins} xu{heart_note}"
                if streak_bonus > 0:
                    msg += f" 🔥 Chuỗi {streak_now} đơn (+{streak_bonus} xu thưởng thêm!)"

                self.send_json(
                    200,
                    {
                        "ok": True,
                        "reward_coins": reward_coins,
                        "streak_bonus": streak_bonus,
                        "message": msg,
                        "state": state,
                    },
                )
                return

            if parsed.path == "/api/reroll_order":
                order_id = data.get("order_id")
                if not is_strict_int(order_id):
                    self.send_json(400, {"error": "Đơn đặt hàng không hợp lệ."})
                    return

                row = conn.execute(
                    "SELECT id, tier FROM village_orders WHERE id = ? AND user_id = ?",
                    (order_id, user_id),
                ).fetchone()
                if not row:
                    self.send_json(404, {"error": "Không tìm thấy đơn đặt hàng này."})
                    return

                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if user["coins"] < ORDER_REROLL_COST:
                    self.send_json(400, {"error": f"Cần {ORDER_REROLL_COST} xu để đổi đơn đặt hàng mới!"})
                    return

                conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (ORDER_REROLL_COST, user_id))
                conn.execute("DELETE FROM village_orders WHERE id = ?", (order_id,))
                generate_single_order(conn, user_id, unlocked_zones, row["tier"], now)
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": "🔄 Đã nhận đơn đặt hàng mới từ dân làng!", "state": state})
                return

            # ==================== V12 COMPANION PETS (DOG & CAT) ====================
            if parsed.path == "/api/adopt_pet":
                pet_type = str(data.get("pet_type", "")).strip().lower()
                if pet_type not in PET_TYPES:
                    self.send_json(400, {"error": "Thú cưng không hợp lệ."})
                    return

                exists = conn.execute(
                    "SELECT pet_type FROM pets WHERE user_id = ? AND pet_type = ?",
                    (user_id, pet_type),
                ).fetchone()
                if exists:
                    self.send_json(400, {"error": f"Bạn đã nhận nuôi {PET_TYPES[pet_type]['short_name']} rồi!"})
                    return

                cfg = PET_TYPES[pet_type]
                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if user["coins"] < cfg["buy_price"]:
                    self.send_json(400, {"error": f"Cần {cfg['buy_price']} xu để nhận nuôi {cfg['name']}!"})
                    return

                conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (cfg["buy_price"], user_id))
                conn.execute(
                    "INSERT INTO pets (user_id, pet_type, active, hearts, last_pet_at, gift_ready_at) "
                    "VALUES (?, ?, 1, 1, ?, ?)",
                    (user_id, pet_type, 0.0, now + 15.0),
                )
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "pet_type": pet_type, "message": f"🐾 Chào đón {cfg['name']} về nông trại! Bé sẽ chạy theo bạn ngay!", "state": state},
                )
                return

            if parsed.path == "/api/toggle_pet":
                pet_type = str(data.get("pet_type", "")).strip().lower()
                row = conn.execute(
                    "SELECT active FROM pets WHERE user_id = ? AND pet_type = ?",
                    (user_id, pet_type),
                ).fetchone()
                if not row:
                    self.send_json(404, {"error": "Bạn chưa nhận nuôi thú cưng này."})
                    return

                next_active = 0 if int(row["active"]) else 1
                conn.execute(
                    "UPDATE pets SET active = ? WHERE user_id = ? AND pet_type = ?",
                    (next_active, user_id, pet_type),
                )
                state = build_state(conn, user_id, now)
                short = PET_TYPES[pet_type]["short_name"]
                msg = f"🐾 {short} đã chạy ra đồng hành cùng bạn!" if next_active else f"🏠 {short} đã về ổ nghỉ ngơi."
                self.send_json(200, {"ok": True, "message": msg, "state": state})
                return

            if parsed.path == "/api/pet_interact":
                pet_type = str(data.get("pet_type", "")).strip().lower()
                row = conn.execute(
                    "SELECT hearts, last_pet_at, gift_ready_at FROM pets WHERE user_id = ? AND pet_type = ?",
                    (user_id, pet_type),
                ).fetchone()
                if not row:
                    self.send_json(404, {"error": "Bạn chưa nhận nuôi thú cưng này."})
                    return

                hearts = max(1, min(PET_MAX_HEARTS, int(row["hearts"] or 1)))
                last_pet = float(row["last_pet_at"] or 0.0)
                gift_at = float(row["gift_ready_at"] or 0.0)
                short = PET_TYPES[pet_type]["short_name"]

                # 1. If gift is ready -> claim gift & reset timer!
                if now >= gift_at - 1e-6:
                    gift_msg = roll_pet_gift(conn, user_id, pet_type, hearts)
                    new_hearts = min(PET_MAX_HEARTS, hearts + (1 if now - last_pet >= PET_PAT_COOLDOWN_SEC else 0))
                    conn.execute(
                        "UPDATE pets SET hearts = ?, last_pet_at = ?, gift_ready_at = ? WHERE user_id = ? AND pet_type = ?",
                        (new_hearts, now, now + PET_GIFT_INTERVAL_SEC, user_id, pet_type),
                    )
                    state = build_state(conn, user_id, now)
                    self.send_json(
                        200,
                        {"ok": True, "claimed_gift": True, "pet_type": pet_type, "message": gift_msg, "state": state},
                    )
                    return

                # 2. Otherwise pat pet for affection hearts!
                leveled_up = False
                new_hearts = hearts
                if now - last_pet >= PET_PAT_COOLDOWN_SEC and hearts < PET_MAX_HEARTS:
                    new_hearts = hearts + 1
                    leveled_up = True
                    conn.execute(
                        "UPDATE pets SET hearts = ?, last_pet_at = ? WHERE user_id = ? AND pet_type = ?",
                        (new_hearts, now, user_id, pet_type),
                    )
                else:
                    conn.execute(
                        "UPDATE pets SET last_pet_at = ? WHERE user_id = ? AND pet_type = ?",
                        (now, user_id, pet_type),
                    )

                rem = max(1, int(math.ceil(gift_at - now)))
                state = build_state(conn, user_id, now)
                if leveled_up:
                    msg = f"❤️ {short} vui sướng tăng lên {new_hearts}/{PET_MAX_HEARTS} tim! (+15% xu quà nhặt)"
                else:
                    msg = f"❤️ Đã vuốt ve {short} ({new_hearts}⭐) • Nhặt quà mới sau ~{rem}s!"
                self.send_json(
                    200,
                    {"ok": True, "claimed_gift": False, "leveled_up": leveled_up, "pet_type": pet_type, "message": msg, "state": state},
                )
                return

            # ==================== V11 ARTISAN WORKSHOP & COUNTRY KITCHEN ====================
            if parsed.path == "/api/craft":
                recipe_key = str(data.get("recipe_key", "")).strip()
                if recipe_key not in RECIPES:
                    self.send_json(400, {"error": "Công thức chế biến không hợp lệ."})
                    return
                if workshop_cap <= 0:
                    self.send_json(400, {"error": "Bạn cần xây Xưởng Chế Biến & Bếp Quê (260 xu) trước!"})
                    return

                cur_jobs = conn.execute(
                    "SELECT COUNT(*) AS c FROM crafting_jobs WHERE user_id = ?",
                    (user_id,),
                ).fetchone()["c"]
                if cur_jobs >= workshop_cap:
                    self.send_json(
                        400,
                        {"error": f"Các lò chế biến đã kín ({cur_jobs}/{workshop_cap})! Hãy nhận món xong hoặc nâng cấp Bếp Quê."},
                    )
                    return

                cfg = RECIPES[recipe_key]
                for item_k, need_qty in cfg["ingredients"].items():
                    row = conn.execute(
                        "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = ?",
                        (user_id, item_k),
                    ).fetchone()
                    have = row["quantity"] if row else 0
                    if have < need_qty:
                        self.send_json(400, {"error": f"Chưa đủ nguyên liệu để chế biến {cfg['name']}!"})
                        return

                for item_k, need_qty in cfg["ingredients"].items():
                    add_inventory(conn, user_id, item_k, -need_qty)

                speed_factor = 0.75 if "workshop_2" in unlocked_zones else 1.0
                duration = round(cfg["craft_time"] * speed_factor, 1)
                conn.execute(
                    "INSERT INTO crafting_jobs (user_id, recipe_key, started_at, finish_at) VALUES (?, ?, ?, ?)",
                    (user_id, recipe_key, now, now + duration),
                )
                bump_daily_quest(conn, user_id, "dq_care", 1, now)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "message": f"🍳 Đang chế biến {cfg['name']} (xong sau {int(round(duration))}s)!", "state": state},
                )
                return

            if parsed.path == "/api/collect_craft":
                job_id = data.get("job_id")
                if not is_strict_int(job_id):
                    self.send_json(400, {"error": "Mẻ chế biến không hợp lệ."})
                    return

                job = conn.execute(
                    "SELECT id, recipe_key, finish_at FROM crafting_jobs WHERE id = ? AND user_id = ?",
                    (job_id, user_id),
                ).fetchone()
                if not job:
                    self.send_json(404, {"error": "Không tìm thấy mẻ chế biến này."})
                    return
                if float(job["finish_at"]) > now + 1e-6:
                    rem = max(1, int(math.ceil(float(job["finish_at"]) - now)))
                    self.send_json(400, {"error": f"Món vẫn đang nấu/ủ, còn {rem}s nữa!"})
                    return

                rk = job["recipe_key"]
                cfg = RECIPES[rk]
                cur_c = conn.execute("DELETE FROM crafting_jobs WHERE id = ? AND user_id = ?", (job_id, user_id))
                if cur_c.rowcount == 0:
                    self.send_json(409, {"error": "Món này đã được lấy ra khỏi lò rồi!"})
                    return

                is_golden = False
                if cfg["category"] == "artisan":
                    is_golden = random.random() < golden_chance
                    out_key = cfg["gold_output_key"] if is_golden else cfg["output_key"]
                    add_inventory(conn, user_id, out_key, 1)
                    bump_stats(conn, user_id, crafted=1, golden=1 if is_golden else 0)
                    msg = (
                        f"✨ RA LÒ ĐẶC SẢN {cfg['name'].upper()} VÀNG (×2 giá)!"
                        if is_golden
                        else f"🧀 Đã thu hoạch +1 {cfg['name']}!"
                    )
                else:
                    add_inventory(conn, user_id, cfg["output_key"], 1)
                    bump_stats(conn, user_id, crafted=1)
                    msg = f"🍲 Nấu xong +1 {cfg['name']}! Bạn có thể ăn ngay để nhận Buff!"

                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "is_golden": is_golden, "recipe_key": rk, "message": msg, "state": state},
                )
                return

            if parsed.path == "/api/collect_all_crafts":
                rows = conn.execute(
                    "SELECT id, recipe_key, finish_at FROM crafting_jobs WHERE user_id = ? ORDER BY id ASC",
                    (user_id,),
                ).fetchall()
                ready_jobs = [r for r in rows if r["recipe_key"] in RECIPES and float(r["finish_at"]) <= now + 1e-6]
                if not ready_jobs:
                    self.send_json(400, {"error": "Chưa có món nào chế biến xong!"})
                    return

                collected = 0
                golden_cnt = 0
                for r in ready_jobs:
                    cfg = RECIPES[r["recipe_key"]]
                    conn.execute("DELETE FROM crafting_jobs WHERE id = ?", (r["id"],))
                    if cfg["category"] == "artisan":
                        is_gold = random.random() < golden_chance
                        add_inventory(conn, user_id, cfg["gold_output_key"] if is_gold else cfg["output_key"], 1)
                        if is_gold:
                            golden_cnt += 1
                    else:
                        add_inventory(conn, user_id, cfg["output_key"], 1)
                    collected += 1

                bump_stats(conn, user_id, crafted=collected, golden=golden_cnt)
                state = build_state(conn, user_id, now)
                gold_note = f" (gồm ✨ {golden_cnt} Đặc Sản Vàng ×2!)" if golden_cnt > 0 else ""
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "collected": collected,
                        "golden_count": golden_cnt,
                        "message": f"🍳 Đã lấy {collected} món ra khỏi lò{gold_note}",
                        "state": state,
                    },
                )
                return

            if parsed.path == "/api/eat_dish":
                dish_key = str(data.get("dish_key", "")).strip()
                if dish_key not in RECIPES or RECIPES[dish_key]["category"] != "dish":
                    self.send_json(400, {"error": "Món ăn không hợp lệ."})
                    return

                cfg = RECIPES[dish_key]
                if not add_inventory(conn, user_id, cfg["output_key"], -1):
                    self.send_json(400, {"error": f"Bạn không có {cfg['name']} trong kho! Hãy nấu ở Bếp Quê trước."})
                    return

                dur = float(cfg["buff_duration"])
                cur_key = user_meta["food_buff_key"]
                cur_until = float(user_meta["food_buff_until"] or 0.0)
                if cur_key == dish_key and cur_until > now:
                    new_until = min(now + dur * 2.0, cur_until + dur)
                else:
                    new_until = now + dur

                conn.execute(
                    "UPDATE users SET food_buff_key = ?, food_buff_until = ? WHERE id = ?",
                    (dish_key, new_until, user_id),
                )
                bump_stats(conn, user_id, eaten=1)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "dish_key": dish_key,
                        "message": f"🍲 Đã thưởng thức {cfg['name']}! Kích hoạt: {cfg['buff_label']}",
                        "state": state,
                    },
                )
                return

            # ==================== V10 PAY COURSE DEBT / GRADUATE ====================
            if parsed.path == "/api/pay_debt":
                course_key = str(data.get("course_key", "")).strip()
                if course_key not in COURSE_DEBTS:
                    self.send_json(400, {"error": "Học phần không hợp lệ."})
                    return
                if course_key in cleared_courses:
                    self.send_json(400, {"error": "Bạn đã đóng dấu QUA MÔN học phần này rồi!"})
                    return

                cfg = COURSE_DEBTS[course_key]
                missing_reqs = [COURSE_DEBTS[r]["name"] for r in cfg["requires"] if r not in cleared_courses]
                if missing_reqs:
                    self.send_json(
                        400,
                        {"error": f"Cần qua hết các môn trước khi bảo vệ {cfg['name']}: {', '.join(missing_reqs)}!"},
                    )
                    return

                disc = max(0.0, min(0.30, float(user_meta["tuition_discount"] or 0.0)))
                eff_coins = int(round(cfg["coins"] * (1.0 - disc)))
                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if user["coins"] < eff_coins:
                    self.send_json(400, {"error": f"Cần {eff_coins} xu học phí để qua môn {cfg['name']}!"})
                    return

                for item_k, need_qty in cfg["items"].items():
                    row = conn.execute(
                        "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = ?",
                        (user_id, item_k),
                    ).fetchone()
                    have = row["quantity"] if row else 0
                    if have < need_qty:
                        self.send_json(400, {"error": f"Chưa đủ nông sản nộp thực hành/biếu khoa cho môn {cfg['name']}!"})
                        return

                conn.execute("UPDATE users SET coins = coins - ?, tuition_discount = 0 WHERE id = ?", (eff_coins, user_id))
                for item_k, need_qty in cfg["items"].items():
                    add_inventory(conn, user_id, item_k, -need_qty)

                conn.execute(
                    "INSERT INTO debts (user_id, course_key, paid_at) VALUES (?, ?, ?)",
                    (user_id, course_key, now),
                )

                graduated_now = (len(cleared_courses) + 1) >= len(COURSE_ORDER)
                state = build_state(conn, user_id, now)
                if graduated_now:
                    msg = f"🎓 CHÚC MỪNG TỐT NGHIỆP! Bạn đã xóa sạch 5 môn nợ & nhận Buff: {cfg['buff_label']}!"
                else:
                    msg = f"✅ ĐÃ QUA MÔN {cfg['name'].upper()}! Kích hoạt Buff vĩnh viễn: {cfg['buff_label']}"

                self.send_json(
                    200,
                    {
                        "ok": True,
                        "course_key": course_key,
                        "graduated_now": graduated_now,
                        "message": msg,
                        "state": state,
                    },
                )
                return

            # ==================== V9 FISH POND & FISHING MINI-GAME ====================
            if parsed.path == "/api/buy_fish":
                f_type = str(data.get("fish_type", "")).strip()
                if f_type not in FISH_TYPES:
                    self.send_json(400, {"error": "Loài cá giống không hợp lệ."})
                    return
                if pond_cap <= 0:
                    self.send_json(400, {"error": "Bạn cần mở khóa Ao Cá Bắc (180 xu) trước!"})
                    return

                cur_count = conn.execute("SELECT COUNT(*) AS c FROM fish_pond WHERE user_id = ?", (user_id,)).fetchone()["c"]
                if cur_count >= pond_cap:
                    self.send_json(400, {"error": f"Ao cá đã đầy ({cur_count}/{pond_cap} đàn)! Hãy mở rộng Ao Cá Bắc."})
                    return

                cfg = FISH_TYPES[f_type]
                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if user["coins"] < cfg["buy_price"]:
                    self.send_json(400, {"error": f"Cần {cfg['buy_price']} xu để thả {cfg['name']}!"})
                    return

                conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (cfg["buy_price"], user_id))
                conn.execute(
                    "INSERT INTO fish_pond (user_id, fish_type, prod_sec, fed_until, boosted, last_updated) "
                    "VALUES (?, ?, 0, ?, 0, ?)",
                    (user_id, f_type, now + cfg["fed_duration"], now),
                )
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"🐟 Đã thả 1 {cfg['name']} xuống Ao Cá Bắc!", "state": state})
                return

            if parsed.path == "/api/feed_fish":
                fish_id = data.get("fish_id")
                food_type = str(data.get("food_type", "auto")).strip().lower()
                if not is_strict_int(fish_id):
                    self.send_json(400, {"error": "Cá trong ao không hợp lệ."})
                    return

                fish = conn.execute(
                    "SELECT id, fish_type, fed_until, prod_sec FROM fish_pond WHERE id = ? AND user_id = ?",
                    (fish_id, user_id),
                ).fetchone()
                if not fish:
                    self.send_json(404, {"error": "Không tìm thấy cá này trong ao."})
                    return

                cfg = FISH_TYPES[fish["fish_type"]]
                if float(fish["prod_sec"]) >= cfg["prod_time"] - 1e-6:
                    self.send_json(400, {"error": f"{cfg['name']} đã lớn béo, hãy kéo lưới thu hoạch trước!"})
                    return

                inv_key = None
                boosted = 0
                food_label = ""
                if food_type == "radish":
                    inv_key, boosted, food_label = "crop_radish", 1, "Củ Cải Đỏ (×1.5 tốc độ!)"
                elif food_type == "carrot":
                    inv_key, boosted, food_label = "crop_carrot", 1, "Cà Rốt (×1.5 tốc độ!)"
                elif food_type == "fish_feed":
                    inv_key, boosted, food_label = "item_fish_feed", 0, "Cám Cá Viên"
                else:
                    ff_row = conn.execute(
                        "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = 'item_fish_feed'", (user_id,)
                    ).fetchone()
                    if ff_row and ff_row["quantity"] > 0:
                        inv_key, boosted, food_label = "item_fish_feed", 0, "Cám Cá Viên"
                    else:
                        rad_row = conn.execute(
                            "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = 'crop_radish'", (user_id,)
                        ).fetchone()
                        if rad_row and rad_row["quantity"] > 0:
                            inv_key, boosted, food_label = "crop_radish", 1, "Củ Cải Đỏ (×1.5 tốc độ!)"
                        else:
                            self.send_json(400, {"error": "Hết Cám Cá & Củ Cải! Hãy mua thêm Cám Cá ở Chợ Làng."})
                            return

                if not add_inventory(conn, user_id, inv_key, -1):
                    self.send_json(400, {"error": f"Không đủ {food_label} trong kho!"})
                    return

                conn.execute(
                    "UPDATE fish_pond SET fed_until = ?, boosted = ?, last_updated = ? WHERE id = ?",
                    (now + cfg["fed_duration"], boosted, now, fish_id),
                )
                bump_daily_quest(conn, user_id, "dq_care", 1, now)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "message": f"Đã rải {food_label} cho {cfg['name']}!", "boosted": bool(boosted), "state": state},
                )
                return

            if parsed.path == "/api/feed_all_fish":
                food_type = str(data.get("food_type", "fish_feed")).strip().lower()
                if food_type == "radish":
                    inv_key, boosted, label = "crop_radish", 1, "Củ Cải Đỏ (×1.5)"
                elif food_type == "carrot":
                    inv_key, boosted, label = "crop_carrot", 1, "Cà Rốt (×1.5)"
                else:
                    inv_key, boosted, label = "item_fish_feed", 0, "Cám Cá Viên"

                rows = conn.execute(
                    "SELECT id, fish_type, fed_until, prod_sec FROM fish_pond WHERE user_id = ? ORDER BY id ASC",
                    (user_id,),
                ).fetchall()
                hungry = [
                    r for r in rows
                    if r["fish_type"] in FISH_TYPES
                    and float(r["fed_until"]) <= now
                    and float(r["prod_sec"]) < FISH_TYPES[r["fish_type"]]["prod_time"] - 1e-6
                ]
                if not hungry:
                    self.send_json(400, {"error": "Tất cả cá trong ao đều đang no hoặc sẵn sàng kéo lưới!"})
                    return

                fed_count = 0
                for r in hungry:
                    if not add_inventory(conn, user_id, inv_key, -1):
                        break
                    cfg = FISH_TYPES[r["fish_type"]]
                    conn.execute(
                        "UPDATE fish_pond SET fed_until = ?, boosted = ?, last_updated = ? WHERE id = ?",
                        (now + cfg["fed_duration"], boosted, now, r["id"]),
                    )
                    fed_count += 1

                if fed_count == 0:
                    self.send_json(400, {"error": f"Bạn không có {label} trong kho!"})
                    return

                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"🐟 Đã rải {label} cho {fed_count} đàn cá!", "state": state})
                return

            if parsed.path == "/api/collect_fish":
                fish_id = data.get("fish_id")
                if not is_strict_int(fish_id):
                    self.send_json(400, {"error": "Cá trong ao không hợp lệ."})
                    return

                fish = conn.execute(
                    "SELECT id, fish_type, prod_sec FROM fish_pond WHERE id = ? AND user_id = ?",
                    (fish_id, user_id),
                ).fetchone()
                if not fish:
                    self.send_json(404, {"error": "Không tìm thấy cá này trong ao."})
                    return

                f_type = fish["fish_type"]
                cfg = FISH_TYPES[f_type]
                if float(fish["prod_sec"]) < cfg["prod_time"] - 1e-6:
                    self.send_json(400, {"error": f"{cfg['name']} chưa đủ lớn để thu hoạch!"})
                    return

                conn.execute(
                    "UPDATE fish_pond SET prod_sec = 0, boosted = 0, last_updated = ? WHERE id = ?",
                    (now, fish_id),
                )
                is_golden = random.random() < golden_chance
                add_inventory(conn, user_id, f"gold_fish_{f_type}" if is_golden else f"fish_{f_type}", 1)
                bump_stats(conn, user_id, fish_harvested=1, golden=1 if is_golden else 0)

                state = build_state(conn, user_id, now)
                msg = f"✨ THU HOẠCH ĐƯỢC {cfg['name'].upper()} VÀNG (×2 giá)!" if is_golden else f"+1 {cfg['name']} tươi!"
                self.send_json(200, {"ok": True, "is_golden": is_golden, "fish_type": f_type, "message": msg, "state": state})
                return

            if parsed.path == "/api/collect_all_fish":
                rows = conn.execute(
                    "SELECT id, fish_type, prod_sec FROM fish_pond WHERE user_id = ?",
                    (user_id,),
                ).fetchall()
                collected = 0
                golden_cnt = 0
                for r in rows:
                    f_type = r["fish_type"]
                    if f_type not in FISH_TYPES:
                        continue
                    cfg = FISH_TYPES[f_type]
                    if float(r["prod_sec"]) >= cfg["prod_time"] - 1e-6:
                        conn.execute(
                            "UPDATE fish_pond SET prod_sec = 0, boosted = 0, last_updated = ? WHERE id = ?",
                            (now, r["id"]),
                        )
                        is_gold = random.random() < golden_chance
                        add_inventory(conn, user_id, f"gold_fish_{f_type}" if is_gold else f"fish_{f_type}", 1)
                        collected += 1
                        if is_gold:
                            golden_cnt += 1

                if collected == 0:
                    self.send_json(400, {"error": "Chưa có đàn cá nào sẵn sàng kéo lưới thu hoạch!"})
                    return
                bump_stats(conn, user_id, fish_harvested=collected, golden=golden_cnt)
                state = build_state(conn, user_id, now)
                gold_note = f" (gồm ✨ {golden_cnt} con Vàng ×2!)" if golden_cnt > 0 else ""
                self.send_json(
                    200,
                    {"ok": True, "golden_count": golden_cnt, "message": f"🧺 Đã kéo lưới thu hoạch {collected} con cá{gold_note}", "state": state},
                )
                return

            if parsed.path == "/api/fishing_catch":
                if pond_cap <= 0:
                    self.send_json(400, {"error": "Bạn cần mở khóa Ao Cá Bắc (180 xu) để câu cá!"})
                    return

                prev_at = LAST_FISH_CATCH.get(user_id, 0.0)
                if now - prev_at < FISHING_COOLDOWN_SEC:
                    self.send_json(429, {"error": "Thả cần từ từ thôi, cá đang bơi lại gần!"})
                    return
                LAST_FISH_CATCH[user_id] = now

                perfect = bool(data.get("perfect", False))
                rod_cfg = ROD_UPGRADES[rod_lvl]

                f_type = pick_weighted_fish(rod_lvl, buffs.get("koi_weight_bonus", 0))
                cfg = FISH_TYPES[f_type]

                gold_prob = min(0.95, golden_chance + rod_cfg["gold_bonus"] + (0.18 if perfect else 0.0))
                is_golden = random.random() < gold_prob
                add_inventory(conn, user_id, f"gold_fish_{f_type}" if is_golden else f"fish_{f_type}", 1)

                treasure_prob = min(0.75, rod_cfg["treasure_chance"] + (0.15 if perfect else 0.0))
                treasure = None
                if random.random() < treasure_prob:
                    treasure = roll_treasure_reward(conn, user_id)

                bump_stats(
                    conn,
                    user_id,
                    fish_caught=1,
                    golden=1 if is_golden else 0,
                    treasures=1 if treasure else 0,
                )

                state = build_state(conn, user_id, now)
                perf_tag = "🎯 HOÀN HẢO! " if perfect else ""
                if is_golden:
                    msg = f"{perf_tag}🎣 Câu được ✨ {cfg['name'].upper()} VÀNG (×2 giá)!"
                else:
                    msg = f"{perf_tag}🎣 Câu được 1 {cfg['name']} tươi!"
                if treasure:
                    msg += f" 🏴‍☠️ Rương Kho Báu: {treasure['label']}"

                self.send_json(
                    200,
                    {
                        "ok": True,
                        "fish_type": f_type,
                        "fish_name": cfg["name"],
                        "is_golden": is_golden,
                        "perfect": perfect,
                        "treasure": treasure,
                        "message": msg,
                        "state": state,
                    },
                )
                return

            if parsed.path == "/api/upgrade_rod":
                user = conn.execute("SELECT coins, rod_level FROM users WHERE id = ?", (user_id,)).fetchone()
                cur_lvl = max(1, min(3, int(user["rod_level"] or 1)))
                if cur_lvl >= 3:
                    self.send_json(400, {"error": "Cần Câu Cá đã đạt cấp tối đa (Cấp 3)!"})
                    return
                cost = ROD_UPGRADES[cur_lvl]["next_price"]
                if user["coins"] < cost:
                    self.send_json(400, {"error": f"Cần {cost} xu để nâng cấp Cần Câu Cá!"})
                    return

                next_lvl = cur_lvl + 1
                conn.execute("UPDATE users SET coins = coins - ?, rod_level = ? WHERE id = ?", (cost, next_lvl, user_id))
                state = build_state(conn, user_id, now)
                next_cfg = ROD_UPGRADES[next_lvl]
                self.send_json(
                    200,
                    {"ok": True, "message": f"🎣 Đã nâng cấp lên {next_cfg['name']} (vùng câu {next_cfg['zone_pct']}%)!", "state": state},
                )
                return

            # ==================== DELIVERY TRUCK & WHOLESALE SHIPPING ====================
            if parsed.path == "/api/ship":
                active_ship = build_active_shipment(conn, user_id, now)
                if active_ship:
                    if active_ship["arrived"]:
                        self.send_json(400, {"error": "Xe đã về bến! Hãy nhận tiền chuyến trước đã."})
                    else:
                        self.send_json(400, {"error": "Xe đang trên đường giao hàng! Vui lòng chờ xe về bến."})
                    return

                t_lvl = max(1, min(3, int(user_meta["truck_level"] or 1)))
                t_cfg = TRUCK_UPGRADES[t_lvl]
                market = get_market_info(now, buffs["sell_mult"], flash_crop)

                raw_items = data.get("items")
                if not isinstance(raw_items, dict) or not raw_items:
                    self.send_json(400, {"error": "Hãy chọn ít nhất 1 món nông sản để chất lên xe!"})
                    return

                clean_items = {}
                total_qty = 0
                base_value = 0

                for inv_key, qty in raw_items.items():
                    if not is_strict_int(qty) or qty <= 0:
                        continue
                    price_info = get_sellable_unit_price(inv_key, market)
                    if price_info is None:
                        self.send_json(400, {"error": f"Mặt hàng không thể gửi xe: {inv_key}"})
                        return
                    unit_price = price_info[0]
                    row = conn.execute(
                        "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = ?",
                        (user_id, inv_key),
                    ).fetchone()
                    have = row["quantity"] if row else 0
                    if have < qty:
                        self.send_json(400, {"error": "Không đủ nông sản trong kho để chất lên xe!"})
                        return
                    clean_items[inv_key] = qty
                    total_qty += qty
                    base_value += unit_price * qty

                if total_qty <= 0:
                    self.send_json(400, {"error": "Hãy chọn ít nhất 1 món nông sản để chất lên xe!"})
                    return
                if total_qty > t_cfg["capacity"]:
                    self.send_json(400, {"error": f"Vượt quá sức chứa thùng xe ({total_qty}/{t_cfg['capacity']} món)!"})
                    return

                for inv_key, qty in clean_items.items():
                    add_inventory(conn, user_id, inv_key, -qty)

                bonus_value = int(round(base_value * t_cfg["bonus_rate"]))
                total_payout = base_value + bonus_value
                trip_sec = t_cfg["stone_trip_sec"] if "stone_road" in unlocked_zones else t_cfg["trip_sec"]

                conn.execute(
                    "INSERT INTO shipments (user_id, items_json, item_count, base_value, bonus_value, total_payout, depart_at, return_at, claimed) "
                    "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)",
                    (user_id, json.dumps(clean_items), total_qty, base_value, bonus_value, total_payout, now, now + trip_sec),
                )
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "message": f"🚚 Xe xuất phát chở {total_qty} món! Dự kiến mang về +{total_payout} xu (+{t_cfg['bonus_pct']}% sỉ) sau {int(trip_sec)}s!",
                        "state": state,
                    },
                )
                return

            if parsed.path == "/api/claim_shipment":
                active_ship = build_active_shipment(conn, user_id, now)
                if not active_ship:
                    self.send_json(400, {"error": "Không có chuyến hàng nào chờ nhận tiền."})
                    return
                if not active_ship["arrived"]:
                    self.send_json(400, {"error": f"Xe vẫn đang trên đường về ({int(active_ship['remaining_sec'])}s nữa)!"})
                    return

                cur_s = conn.execute("UPDATE shipments SET claimed = 1 WHERE id = ? AND user_id = ? AND claimed = 0", (active_ship["id"], user_id))
                if cur_s.rowcount == 0:
                    self.send_json(409, {"error": "Tiền chuyến hàng này đã được nhận rồi!"})
                    return
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (active_ship["total_payout"], user_id))
                bump_stats(conn, user_id, coins=active_ship["total_payout"])
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {
                        "ok": True,
                        "payout": active_ship["total_payout"],
                        "message": f"💰 Đã nhận +{active_ship['total_payout']} xu từ chuyến xe (gồm +{active_ship['bonus_value']} xu thưởng bán sỉ)!",
                        "state": state,
                    },
                )
                return

            if parsed.path == "/api/upgrade_truck":
                user = conn.execute("SELECT coins, truck_level FROM users WHERE id = ?", (user_id,)).fetchone()
                cur_lvl = max(1, min(3, int(user["truck_level"] or 1)))
                if cur_lvl >= 3:
                    self.send_json(400, {"error": "Xe Vận Chuyển đã đạt cấp tối đa (Cấp 3)!"})
                    return
                cost = TRUCK_UPGRADES[cur_lvl]["next_price"]
                if user["coins"] < cost:
                    self.send_json(400, {"error": f"Cần {cost} xu để nâng cấp Xe Vận Chuyển!"})
                    return

                next_lvl = cur_lvl + 1
                conn.execute("UPDATE users SET coins = coins - ?, truck_level = ? WHERE id = ?", (cost, next_lvl, user_id))
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"🚚 Đã nâng cấp lên {TRUCK_UPGRADES[next_lvl]['name']}!", "state": state})
                return

            if parsed.path == "/api/upgrade_basket":
                user = conn.execute("SELECT coins, basket_level FROM users WHERE id = ?", (user_id,)).fetchone()
                cur_lvl = max(1, min(3, int(user["basket_level"] or 1)))
                if cur_lvl >= 3:
                    self.send_json(400, {"error": "Giỏ Thu Hoạch đã đạt cấp tối đa (Cấp 3)!"})
                    return
                cost = BASKET_UPGRADES[cur_lvl]["next_price"]
                if user["coins"] < cost:
                    self.send_json(400, {"error": f"Cần {cost} xu để nâng cấp Giỏ Thu Hoạch!"})
                    return

                next_lvl = cur_lvl + 1
                conn.execute("UPDATE users SET coins = coins - ?, basket_level = ? WHERE id = ?", (cost, next_lvl, user_id))
                state = build_state(conn, user_id, now)
                next_cfg = BASKET_UPGRADES[next_lvl]
                self.send_json(
                    200,
                    {"ok": True, "message": f"✨ Đã nâng cấp lên {next_cfg['name']} (tỉ lệ Vàng {next_cfg['golden_pct']}%)!", "state": state},
                )
                return

            # ==================== FARMING ACTIONS ====================
            if parsed.path == "/api/plant":
                slot = data.get("slot_index")
                crop_type = data.get("crop_type")
                if not is_strict_int(slot) or slot not in allowed_slots:
                    self.send_json(400, {"error": "Ô đất chưa được mở khóa hoặc không hợp lệ."})
                    return
                if crop_type not in CROPS:
                    self.send_json(400, {"error": "Loại hạt giống không hợp lệ."})
                    return

                plot = conn.execute(
                    "SELECT crop_type FROM plots WHERE user_id = ? AND slot_index = ?",
                    (user_id, slot),
                ).fetchone()
                if plot["crop_type"] is not None:
                    self.send_json(400, {"error": "Ô đất này đã có cây rồi!"})
                    return

                if not add_inventory(conn, user_id, f"seed_{crop_type}", -1):
                    self.send_json(400, {"error": f"Bạn đã hết hạt {CROPS[crop_type]['name']}!"})
                    return

                conn.execute(
                    "UPDATE plots SET crop_type = ?, growth_sec = 0, fertilized = 0, protected = 0, has_pest = 0, pest_eat_at = 0, last_updated = ? "
                    "WHERE user_id = ? AND slot_index = ?",
                    (crop_type, now, user_id, slot),
                )
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"Đã gieo {CROPS[crop_type]['name']}!", "state": state})
                return

            if parsed.path == "/api/water":
                slot = data.get("slot_index")
                if not is_strict_int(slot) or slot not in allowed_slots:
                    self.send_json(400, {"error": "Ô đất chưa được mở khóa hoặc không hợp lệ."})
                    return

                w_level = max(1, min(3, int(user_meta["watering_level"] or 1)))
                duration = WATERING_UPGRADES[w_level]["duration"]
                target_slots = get_water_target_slots(slot, w_level, allowed_slots)

                for s in target_slots:
                    conn.execute(
                        "UPDATE plots SET water_until = ?, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                        (now + duration, now, user_id, s),
                    )
                bump_daily_quest(conn, user_id, "dq_care", 1, now)
                state = build_state(conn, user_id, now)
                msg = f"Đã tưới {len(target_slots)} ô (ẩm {int(duration)}s)!" if len(target_slots) > 1 else f"Đã tưới nước (ẩm {int(duration)}s)!"
                self.send_json(200, {"ok": True, "message": msg, "watered_slots": target_slots, "state": state})
                return

            if parsed.path == "/api/fertilize":
                slot = data.get("slot_index")
                if not is_strict_int(slot) or slot not in allowed_slots:
                    self.send_json(400, {"error": "Ô đất không hợp lệ."})
                    return

                plot = conn.execute(
                    "SELECT crop_type, growth_sec, fertilized FROM plots WHERE user_id = ? AND slot_index = ?",
                    (user_id, slot),
                ).fetchone()
                crop_type = plot["crop_type"]
                if not crop_type or crop_type not in CROPS:
                    self.send_json(400, {"error": "Hãy gieo hạt trước khi bón phân!"})
                    return
                if float(plot["growth_sec"]) >= CROPS[crop_type]["grow_time"] - 1e-6:
                    self.send_json(400, {"error": "Cây đã trưởng thành rồi!"})
                    return
                if int(plot["fertilized"] or 0) == 1:
                    self.send_json(400, {"error": "Ô đất này đã được bón phân (tốc độ ×2) rồi!"})
                    return

                if not add_inventory(conn, user_id, "item_fertilizer", -1):
                    self.send_json(400, {"error": "Bạn đã hết Phân Bón! Hãy mua thêm ở Sạp Hạt Giống."})
                    return

                conn.execute(
                    "UPDATE plots SET fertilized = 1, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                    (now, user_id, slot),
                )
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": "Đã bón phân! Cây lớn nhanh ×2!", "state": state})
                return

            if parsed.path == "/api/clear":
                slot = data.get("slot_index")
                if not is_strict_int(slot) or slot not in allowed_slots:
                    self.send_json(400, {"error": "Ô đất không hợp lệ."})
                    return

                plot = conn.execute(
                    "SELECT crop_type FROM plots WHERE user_id = ? AND slot_index = ?",
                    (user_id, slot),
                ).fetchone()
                if not plot["crop_type"]:
                    self.send_json(400, {"error": "Ô đất đang trống rồi!"})
                    return

                conn.execute(
                    "UPDATE plots SET crop_type = NULL, growth_sec = 0, fertilized = 0, protected = 0, has_pest = 0, pest_eat_at = 0, last_updated = ? "
                    "WHERE user_id = ? AND slot_index = ?",
                    (now, user_id, slot),
                )
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": "Đã dọn sạch ô đất!", "state": state})
                return

            if parsed.path == "/api/pesticide":
                slot = data.get("slot_index")
                if not is_strict_int(slot) or slot not in allowed_slots:
                    self.send_json(400, {"error": "Ô đất không hợp lệ."})
                    return

                plot = conn.execute(
                    "SELECT crop_type, protected, has_pest FROM plots WHERE user_id = ? AND slot_index = ?",
                    (user_id, slot),
                ).fetchone()
                crop_type = plot["crop_type"]
                if not crop_type or crop_type not in CROPS:
                    self.send_json(400, {"error": "Chỉ xịt Thuốc Trừ Sâu lên ô đang trồng cây!"})
                    return

                if slot in greenhouse_slots:
                    self.send_json(400, {"error": "Ô trong Nhà Kính đã miễn nhiễm 100% sâu bệnh, không cần xịt thuốc!"})
                    return

                had_pest = bool(plot["has_pest"])
                if int(plot["protected"] or 0) == 1 and not had_pest:
                    self.send_json(400, {"error": "Ô cây này đã được phun thuốc bảo vệ suốt vụ rồi!"})
                    return

                if not add_inventory(conn, user_id, "item_pesticide", -1):
                    self.send_json(400, {"error": "Bạn đã hết Thuốc Trừ Sâu! Hãy mua thêm ở Chợ Làng."})
                    return

                conn.execute(
                    "UPDATE plots SET protected = 1, has_pest = 0, pest_eat_at = 0, last_updated = ? "
                    "WHERE user_id = ? AND slot_index = ?",
                    (now, user_id, slot),
                )
                if had_pest:
                    bump_stats(conn, user_id, pests_caught=1)

                state = build_state(conn, user_id, now)
                msg = (
                    f"🧴 Đã xịt thuốc diệt sâu & bảo vệ {CROPS[crop_type]['name']} suốt vụ!"
                    if had_pest
                    else f"🛡️ Đã phun thuốc phòng sâu cho {CROPS[crop_type]['name']}!"
                )
                self.send_json(200, {"ok": True, "cured": had_pest, "message": msg, "state": state})
                return

            if parsed.path == "/api/catch_pest":
                slot = data.get("slot_index")
                hit = bool(data.get("hit", False))
                perfect = bool(data.get("perfect", False))
                if not is_strict_int(slot) or slot not in allowed_slots:
                    self.send_json(400, {"error": "Ô đất không hợp lệ."})
                    return

                plot = conn.execute(
                    "SELECT crop_type, has_pest, pest_eat_at FROM plots WHERE user_id = ? AND slot_index = ?",
                    (user_id, slot),
                ).fetchone()
                crop_type = plot["crop_type"]
                if not crop_type or crop_type not in CROPS:
                    state = build_state(conn, user_id, now)
                    self.send_json(400, {"error": "Cây đã bị sâu ăn mất rồi!", "state": state})
                    return
                if not plot["has_pest"]:
                    state = build_state(conn, user_id, now)
                    self.send_json(400, {"error": "Ô đất này không còn sâu nữa!", "state": state})
                    return

                if hit:
                    conn.execute(
                        "UPDATE plots SET has_pest = 0, pest_eat_at = 0, last_updated = ? "
                        "WHERE user_id = ? AND slot_index = ?",
                        (now, user_id, slot),
                    )
                    bonus_coins = 5 if perfect else 0
                    if bonus_coins > 0:
                        conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (bonus_coins, user_id))
                    bump_stats(conn, user_id, pests_caught=1, coins=bonus_coins)
                    state = build_state(conn, user_id, now)
                    msg = (
                        f"🎯 BẮT SÂU HOÀN HẢO! Cứu sống {CROPS[crop_type]['name']} (+5 xu thưởng)!"
                        if perfect
                        else f"✅ Đã bắt được sâu, cứu sống {CROPS[crop_type]['name']}!"
                    )
                    self.send_json(
                        200,
                        {"ok": True, "caught": True, "perfect": perfect, "bonus_coins": bonus_coins, "message": msg, "state": state},
                    )
                    return
                else:
                    cur_eat = float(plot["pest_eat_at"] or (now + 10.0))
                    new_eat = max(now + 2.5, cur_eat - PEST_MISS_PENALTY_SEC)
                    conn.execute(
                        "UPDATE plots SET pest_eat_at = ?, last_updated = ? WHERE user_id = ? AND slot_index = ?",
                        (new_eat, now, user_id, slot),
                    )
                    state = build_state(conn, user_id, now)
                    rem = round(max(0.0, new_eat - now), 1)
                    self.send_json(
                        200,
                        {
                            "ok": True,
                            "caught": False,
                            "pest_remaining": rem,
                            "message": f"❌ Bắt hụt! Sâu cắn nhanh hơn (-10s, còn {rem}s) — Thử lại ngay!",
                            "state": state,
                        },
                    )
                    return

            if parsed.path == "/api/harvest":
                slot = data.get("slot_index")
                if not is_strict_int(slot) or slot not in allowed_slots:
                    self.send_json(400, {"error": "Ô đất không hợp lệ."})
                    return

                plot = conn.execute(
                    "SELECT crop_type, growth_sec, has_pest FROM plots WHERE user_id = ? AND slot_index = ?",
                    (user_id, slot),
                ).fetchone()
                crop_type = plot["crop_type"]
                if not crop_type or crop_type not in CROPS:
                    self.send_json(400, {"error": "Ô đất chưa có cây để thu hoạch."})
                    return

                if plot["has_pest"]:
                    self.send_json(400, {"error": "Ô cây đang bị sâu ăn! Hãy bắt sâu hoặc xịt thuốc trước khi thu hoạch!"})
                    return

                if float(plot["growth_sec"]) < CROPS[crop_type]["grow_time"] - 1e-6:
                    self.send_json(400, {"error": "Cây chưa trưởng thành!"})
                    return

                conn.execute(
                    "UPDATE plots SET crop_type = NULL, growth_sec = 0, fertilized = 0, protected = 0, has_pest = 0, pest_eat_at = 0, last_updated = ? "
                    "WHERE user_id = ? AND slot_index = ?",
                    (now, user_id, slot),
                )

                is_golden = random.random() < golden_chance
                inv_key = f"gold_crop_{crop_type}" if is_golden else f"crop_{crop_type}"
                add_inventory(conn, user_id, inv_key, 1)

                bonus_seeds = 0
                if random.random() < BONUS_SEED_CHANCE:
                    bonus_seeds = 2 if is_golden else 1
                    add_inventory(conn, user_id, f"seed_{crop_type}", bonus_seeds)

                combo, combo_bonus = advance_harvest_combo(user_id, now)
                if combo_bonus > 0:
                    conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (combo_bonus, user_id))

                bump_stats(
                    conn,
                    user_id,
                    crops=1,
                    golden=1 if is_golden else 0,
                    bonus_seeds=bonus_seeds,
                    coins=combo_bonus,
                    combo=combo,
                )

                state = build_state(conn, user_id, now)
                crop_name = CROPS[crop_type]["name"]
                if is_golden:
                    msg = f"✨ THU ĐƯỢC {crop_name.upper()} VÀNG (×2 giá)!"
                else:
                    msg = f"+1 {crop_name}!"
                if combo_bonus > 0:
                    msg += f" 🔥 Combo ×{combo} (+{combo_bonus} xu)"
                if bonus_seeds > 0:
                    msg += f" 🌱 Rớt thêm +{bonus_seeds} hạt {crop_name}!"

                self.send_json(
                    200,
                    {
                        "ok": True,
                        "is_golden": is_golden,
                        "bonus_seeds": bonus_seeds,
                        "combo": combo,
                        "combo_bonus": combo_bonus,
                        "message": msg,
                        "state": state,
                    },
                )
                return

            # ==================== LIVESTOCK ACTIONS ====================
            if parsed.path == "/api/buy_animal":
                a_type = str(data.get("animal_type", "")).strip()
                if a_type not in ANIMALS:
                    self.send_json(400, {"error": "Loài vật nuôi không hợp lệ."})
                    return
                if pasture_cap <= 0:
                    self.send_json(400, {"error": "Bạn cần mở khóa Khu Chuồng Trại phía Tây (150 xu) trước!"})
                    return

                cur_count = conn.execute("SELECT COUNT(*) AS c FROM animals WHERE user_id = ?", (user_id,)).fetchone()["c"]
                if cur_count >= pasture_cap:
                    self.send_json(400, {"error": f"Chuồng đã đầy ({cur_count}/{pasture_cap} con)! Hãy mở rộng chuồng."})
                    return

                cfg = ANIMALS[a_type]
                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if user["coins"] < cfg["buy_price"]:
                    self.send_json(400, {"error": f"Cần {cfg['buy_price']} xu để mua {cfg['name']}!"})
                    return

                conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (cfg["buy_price"], user_id))
                conn.execute(
                    "INSERT INTO animals (user_id, animal_type, prod_sec, fed_until, boosted, last_updated) "
                    "VALUES (?, ?, 0, ?, 0, ?)",
                    (user_id, a_type, now + cfg["fed_duration"], now),
                )
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"🎉 Đã đón 1 {cfg['name']} về chuồng!", "state": state})
                return

            if parsed.path == "/api/feed_animal":
                animal_id = data.get("animal_id")
                food_type = str(data.get("food_type", "auto")).strip().lower()
                if not is_strict_int(animal_id):
                    self.send_json(400, {"error": "Vật nuôi không hợp lệ."})
                    return

                animal = conn.execute(
                    "SELECT id, animal_type, fed_until, prod_sec FROM animals WHERE id = ? AND user_id = ?",
                    (animal_id, user_id),
                ).fetchone()
                if not animal:
                    self.send_json(404, {"error": "Không tìm thấy vật nuôi này."})
                    return

                cfg = ANIMALS[animal["animal_type"]]
                if float(animal["prod_sec"]) >= cfg["prod_time"] - 1e-6:
                    self.send_json(400, {"error": f"{cfg['name']} đã có {cfg['product_name']}, hãy thu hoạch trước!"})
                    return

                inv_key = None
                boosted = 0
                food_label = ""
                if food_type == "radish":
                    inv_key, boosted, food_label = "crop_radish", 1, "Củ Cải Đỏ (×1.5 tốc độ!)"
                elif food_type == "carrot":
                    inv_key, boosted, food_label = "crop_carrot", 1, "Cà Rốt (×1.5 tốc độ!)"
                elif food_type == "feed":
                    inv_key, boosted, food_label = "item_feed", 0, "Cám Chăn Nuôi"
                else:
                    feed_row = conn.execute(
                        "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = 'item_feed'", (user_id,)
                    ).fetchone()
                    if feed_row and feed_row["quantity"] > 0:
                        inv_key, boosted, food_label = "item_feed", 0, "Cám Chăn Nuôi"
                    else:
                        rad_row = conn.execute(
                            "SELECT quantity FROM inventory WHERE user_id = ? AND item_key = 'crop_radish'", (user_id,)
                        ).fetchone()
                        if rad_row and rad_row["quantity"] > 0:
                            inv_key, boosted, food_label = "crop_radish", 1, "Củ Cải Đỏ (×1.5 tốc độ!)"
                        else:
                            self.send_json(400, {"error": "Hết Cám & Củ Cải! Hãy mua thêm Cám ở Chợ Làng."})
                            return

                if not add_inventory(conn, user_id, inv_key, -1):
                    self.send_json(400, {"error": f"Không đủ {food_label} trong kho!"})
                    return

                conn.execute(
                    "UPDATE animals SET fed_until = ?, boosted = ?, last_updated = ? WHERE id = ?",
                    (now + cfg["fed_duration"], boosted, now, animal_id),
                )
                bump_daily_quest(conn, user_id, "dq_care", 1, now)
                state = build_state(conn, user_id, now)
                self.send_json(
                    200,
                    {"ok": True, "message": f"Đã cho {cfg['name']} ăn {food_label}!", "boosted": bool(boosted), "state": state},
                )
                return

            if parsed.path == "/api/feed_all":
                food_type = str(data.get("food_type", "feed")).strip().lower()
                if food_type == "radish":
                    inv_key, boosted, label = "crop_radish", 1, "Củ Cải Đỏ (×1.5)"
                elif food_type == "carrot":
                    inv_key, boosted, label = "crop_carrot", 1, "Cà Rốt (×1.5)"
                else:
                    inv_key, boosted, label = "item_feed", 0, "Cám Chăn Nuôi"

                rows = conn.execute(
                    "SELECT id, animal_type, fed_until, prod_sec FROM animals WHERE user_id = ? ORDER BY id ASC",
                    (user_id,),
                ).fetchall()
                hungry = [
                    r for r in rows
                    if r["animal_type"] in ANIMALS
                    and float(r["fed_until"]) <= now
                    and float(r["prod_sec"]) < ANIMALS[r["animal_type"]]["prod_time"] - 1e-6
                ]
                if not hungry:
                    self.send_json(400, {"error": "Tất cả vật nuôi đều đang no hoặc sẵn sàng thu hoạch!"})
                    return

                fed_count = 0
                for r in hungry:
                    if not add_inventory(conn, user_id, inv_key, -1):
                        break
                    cfg = ANIMALS[r["animal_type"]]
                    conn.execute(
                        "UPDATE animals SET fed_until = ?, boosted = ?, last_updated = ? WHERE id = ?",
                        (now + cfg["fed_duration"], boosted, now, r["id"]),
                    )
                    fed_count += 1

                if fed_count == 0:
                    self.send_json(400, {"error": f"Bạn không có {label} trong kho!"})
                    return

                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"❤️ Đã cho {fed_count} con ăn {label}!", "state": state})
                return

            if parsed.path == "/api/collect_animal":
                animal_id = data.get("animal_id")
                if not is_strict_int(animal_id):
                    self.send_json(400, {"error": "Vật nuôi không hợp lệ."})
                    return

                animal = conn.execute(
                    "SELECT id, animal_type, prod_sec FROM animals WHERE id = ? AND user_id = ?",
                    (animal_id, user_id),
                ).fetchone()
                if not animal:
                    self.send_json(404, {"error": "Không tìm thấy vật nuôi này."})
                    return

                cfg = ANIMALS[animal["animal_type"]]
                if float(animal["prod_sec"]) < cfg["prod_time"] - 1e-6:
                    self.send_json(400, {"error": f"{cfg['name']} chưa tạo xong {cfg['product_name']}!"})
                    return

                conn.execute(
                    "UPDATE animals SET prod_sec = 0, boosted = 0, last_updated = ? WHERE id = ?",
                    (now, animal_id),
                )
                is_golden = random.random() < golden_chance
                p_key = cfg["product_key"]
                add_inventory(conn, user_id, f"gold_prod_{p_key}" if is_golden else f"prod_{p_key}", 1)
                bump_stats(conn, user_id, products=1, golden=1 if is_golden else 0)

                state = build_state(conn, user_id, now)
                msg = f"✨ THU ĐƯỢC {cfg['product_name'].upper()} VÀNG (×2 giá)!" if is_golden else f"+1 {cfg['product_name']}!"
                self.send_json(
                    200,
                    {"ok": True, "is_golden": is_golden, "message": msg, "product_key": p_key, "state": state},
                )
                return

            if parsed.path == "/api/collect_all_animals":
                rows = conn.execute(
                    "SELECT id, animal_type, prod_sec FROM animals WHERE user_id = ?",
                    (user_id,),
                ).fetchall()
                collected = 0
                golden_cnt = 0
                for r in rows:
                    if r["animal_type"] not in ANIMALS:
                        continue
                    cfg = ANIMALS[r["animal_type"]]
                    if float(r["prod_sec"]) >= cfg["prod_time"] - 1e-6:
                        conn.execute(
                            "UPDATE animals SET prod_sec = 0, boosted = 0, last_updated = ? WHERE id = ?",
                            (now, r["id"]),
                        )
                        is_gold = random.random() < golden_chance
                        p_key = cfg["product_key"]
                        add_inventory(conn, user_id, f"gold_prod_{p_key}" if is_gold else f"prod_{p_key}", 1)
                        collected += 1
                        if is_gold:
                            golden_cnt += 1

                if collected == 0:
                    self.send_json(400, {"error": "Chưa có trứng, sữa hay len nào sẵn sàng thu hoạch!"})
                    return
                bump_stats(conn, user_id, products=collected, golden=golden_cnt)
                state = build_state(conn, user_id, now)
                gold_note = f" (gồm ✨ {golden_cnt} món Vàng ×2!)" if golden_cnt > 0 else ""
                self.send_json(
                    200,
                    {"ok": True, "golden_count": golden_cnt, "message": f"🧺 Đã thu hoạch {collected} sản phẩm{gold_note}", "state": state},
                )
                return

            # ==================== MARKET, UPGRADES & EXPANSIONS ====================
            if parsed.path == "/api/buy":
                item = data.get("item") or data.get("crop_type")
                qty = data.get("quantity", 1)
                if not is_strict_int(qty) or qty < 1 or qty > 99:
                    self.send_json(400, {"error": "Số lượng mua không hợp lệ."})
                    return

                if item == "fertilizer":
                    unit_cost = apply_shop_discount(FERTILIZER_PRICE, buffs)
                    inv_key = "item_fertilizer"
                    label = "túi Phân Bón"
                elif item == "pesticide":
                    unit_cost = apply_shop_discount(PESTICIDE_PRICE, buffs)
                    inv_key = "item_pesticide"
                    label = "bình Thuốc Trừ Sâu"
                elif item == "feed":
                    unit_cost = apply_shop_discount(FEED_PRICE, buffs)
                    inv_key = "item_feed"
                    label = "túi Cám Chăn Nuôi"
                elif item == "fish_feed":
                    unit_cost = apply_shop_discount(FISH_FEED_PRICE, buffs)
                    inv_key = "item_fish_feed"
                    label = "túi Cám Cá Viên"
                elif item in CROPS:
                    unit_cost = apply_shop_discount(CROPS[item]["seed_price"], buffs)
                    inv_key = f"seed_{item}"
                    label = f"hạt {CROPS[item]['name']}"
                else:
                    self.send_json(400, {"error": "Mặt hàng không hợp lệ."})
                    return

                cost = unit_cost * qty
                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if user["coins"] < cost:
                    self.send_json(400, {"error": "Không đủ xu để mua!"})
                    return

                conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (cost, user_id))
                add_inventory(conn, user_id, inv_key, qty)
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"Đã mua {qty} {label} ({cost} xu)!", "state": state})
                return

            if parsed.path == "/api/sell":
                inv_key = data.get("inv_key")
                crop_type = data.get("crop_type")
                product_key = data.get("product_key")
                qty = data.get("quantity", 1)
                if not is_strict_int(qty) or qty < 1 or qty > 999:
                    self.send_json(400, {"error": "Số lượng bán không hợp lệ."})
                    return

                if not inv_key:
                    if product_key:
                        inv_key = f"prod_{product_key}"
                    elif crop_type:
                        inv_key = f"crop_{crop_type}"

                market = get_market_info(now, buffs["sell_mult"], flash_crop)
                price_info = get_sellable_unit_price(str(inv_key or ""), market)
                if price_info is None:
                    self.send_json(400, {"error": "Mặt hàng bán không hợp lệ."})
                    return

                if not add_inventory(conn, user_id, inv_key, -qty):
                    self.send_json(400, {"error": "Không đủ hàng trong kho để bán!"})
                    return

                unit_price, is_hot, is_gold = price_info
                earned = unit_price * qty
                conn.execute("UPDATE users SET coins = coins + ? WHERE id = ?", (earned, user_id))
                bump_stats(conn, user_id, coins=earned)
                state = build_state(conn, user_id, now)
                tags = []
                if is_gold:
                    tags.append("✨ Vàng ×2")
                if is_hot:
                    tags.append("🔥 +25%")
                if academic_buffs["sell_mult"] > 1.0:
                    tags.append("🎓 +15%")
                if season_info["sell_mult"] > 1.0:
                    tags.append("❄️ Đông +20%")
                tag_str = f" ({' • '.join(tags)})" if tags else ""
                self.send_json(200, {"ok": True, "message": f"Bán được +{earned} xu{tag_str}", "state": state})
                return

            if parsed.path == "/api/unlock_zone":
                zone_key = str(data.get("zone_key", "")).strip()
                if zone_key not in EXPANSION_ZONES:
                    self.send_json(400, {"error": "Khu vực mở rộng không hợp lệ."})
                    return
                if zone_key in unlocked_zones:
                    self.send_json(400, {"error": "Bạn đã mở khóa khu vực này rồi!"})
                    return

                cfg = EXPANSION_ZONES[zone_key]
                req_zone = cfg["requires"]
                if req_zone and req_zone not in unlocked_zones:
                    req_name = EXPANSION_ZONES[req_zone]["name"]
                    self.send_json(400, {"error": f"Cần mở khóa '{req_name}' trước!"})
                    return

                user = conn.execute("SELECT coins FROM users WHERE id = ?", (user_id,)).fetchone()
                if user["coins"] < cfg["price"]:
                    self.send_json(400, {"error": f"Cần {cfg['price']} xu để mở khóa {cfg['name']}!"})
                    return

                conn.execute("UPDATE users SET coins = coins - ? WHERE id = ?", (cfg["price"], user_id))
                conn.execute(
                    "INSERT INTO unlocked_zones (user_id, zone_key, unlocked_at) VALUES (?, ?, ?)",
                    (user_id, zone_key, now),
                )

                extra_msg = ""
                if zone_key == "west_pasture":
                    conn.execute(
                        "INSERT INTO animals (user_id, animal_type, prod_sec, fed_until, boosted, last_updated) "
                        "VALUES (?, 'chicken', 0, ?, 0, ?)",
                        (user_id, now + ANIMALS["chicken"]["fed_duration"], now),
                    )
                    add_inventory(conn, user_id, "item_feed", 3)
                    extra_msg = " (Tặng kèm 1 Gà Mái & 3 túi Cám!)"
                elif zone_key == "north_pond":
                    conn.execute(
                        "INSERT INTO fish_pond (user_id, fish_type, prod_sec, fed_until, boosted, last_updated) "
                        "VALUES (?, 'perch', 0, ?, 0, ?)",
                        (user_id, now + FISH_TYPES["perch"]["fed_duration"], now),
                    )
                    add_inventory(conn, user_id, "item_fish_feed", 3)
                    extra_msg = " (Tặng kèm 1 Cá Rô Đồng, 3 Cám Cá & Cần Câu Tre!)"
                elif zone_key == "intern_helper":
                    conn.execute("UPDATE users SET helper_last_at = ? WHERE id = ?", (now, user_id))
                    extra_msg = " (Đàn em năm nhất đã vác vợt ra vườn tuần tra!)"
                elif zone_key == "farm_robot":
                    conn.execute("UPDATE users SET helper_last_at = ? WHERE id = ?", (now, user_id))
                    extra_msg = " (Robot cảm biến LM358 đã khởi động tự tưới & diệt sâu!)"
                elif zone_key == "workshop":
                    add_inventory(conn, user_id, "dish_veggie_soup", 1)
                    extra_msg = " (Tặng kèm 1 bát Canh Rau Củ Nóng ăn thử buff ngay!)"

                ensure_user_plots(conn, user_id, now)
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"🎉 Đã mở khóa {cfg['name']}{extra_msg}", "state": state})
                return

            if parsed.path == "/api/upgrade_watering":
                user = conn.execute("SELECT coins, watering_level FROM users WHERE id = ?", (user_id,)).fetchone()
                cur_lvl = max(1, min(3, int(user["watering_level"] or 1)))
                if cur_lvl >= 3:
                    self.send_json(400, {"error": "Bình Tưới đã đạt cấp tối đa (Cấp 3)!"})
                    return
                cost = WATERING_UPGRADES[cur_lvl]["next_price"]
                if user["coins"] < cost:
                    self.send_json(400, {"error": f"Cần {cost} xu để nâng cấp Bình Tưới!"})
                    return

                next_lvl = cur_lvl + 1
                conn.execute("UPDATE users SET coins = coins - ?, watering_level = ? WHERE id = ?", (cost, next_lvl, user_id))
                state = build_state(conn, user_id, now)
                self.send_json(200, {"ok": True, "message": f"💧 Đã nâng cấp lên {WATERING_UPGRADES[next_lvl]['name']}!", "state": state})
                return

            self.send_json(404, {"error": "Không tìm thấy API."})
        finally:
            conn.close()


def bind_server(start_port: int):
    if IS_RENDER or os.environ.get("PORT"):
        # On Render / PaaS, must bind strictly to 0.0.0.0:$PORT so port scan succeeds immediately
        server = ReusableThreadingHTTPServer(("0.0.0.0", start_port), GardenHandler)
        return server, start_port
    last_err = None
    for port in range(start_port, start_port + 21):
        try:
            server = ReusableThreadingHTTPServer(("0.0.0.0", port), GardenHandler)
            return server, port
        except OSError as e:
            last_err = e
            print(f"[INFO] Cong {port} dang ban, thu chuyen sang cong {port + 1}...")
    raise last_err


def run():
    global WEATHER_TIME_OFFSET, SEASON_TIME_OFFSET, FAST_PEST_MODE, FAST_EVENT_MODE
    parser = argparse.ArgumentParser(description="Pixel Garden v23.1 Server")
    parser.add_argument("--rebuild", action="store_true", help="Kiem tra file va sua/rebuild CSDL truoc khi chay")
    parser.add_argument("--no-browser", action="store_true", help="Khong tu dong mo trinh duyet")
    parser.add_argument("--port", type=int, default=int(os.environ.get("PORT", 8000)), help="Cong chay server")
    parser.add_argument("--force-rain", action="store_true", help="Bat dau ngay trong con mua (dung de test)")
    parser.add_argument("--fast-pest", action="store_true", help="Tang toc xuat hien sau an cay (dung de test)")
    parser.add_argument("--fast-event", action="store_true", help="Tang toc xuat hien su kien ngau nhien (dung de test)")
    parser.add_argument("--season", choices=SEASON_ORDER, default=None, help="Bat dau ngay vao mua chi dinh (spring/summer/autumn/winter)")
    args = parser.parse_args()
    FAST_PEST_MODE = bool(args.fast_pest)
    FAST_EVENT_MODE = bool(args.fast_event)

    if args.force_rain:
        WEATHER_TIME_OFFSET = RAIN_START_SEC - (time.time() % WEATHER_CYCLE_SEC) + 25.0
    if args.season:
        want_idx = SEASON_ORDER.index(args.season)
        cur_idx = int(time.time() // SEASON_DURATION_SEC) % 4
        diff = (want_idx - cur_idx) % 4
        SEASON_TIME_OFFSET = diff * SEASON_DURATION_SEC

    if not verify_public_files():
        sys.exit(1)

    if args.rebuild:
        print("[REBUILD] Dang kiem tra toan ven du lieu va nang cap cau truc CSDL v23.1...")
        check_and_repair_db(reset_missing_plots=True)
        print("[REBUILD] Hoan tat kiem tra & khoi phuc CSDL!")
    else:
        check_and_repair_db(reset_missing_plots=False)

    server, actual_port = bind_server(args.port)
    url = f"http://127.0.0.1:{actual_port}"

    print("=" * 74)
    print("  NO MON DAI HOC QUA NHIEU, TOI QUYET DINH VE QUE TRONG RAU NUOI CA")
    print("  Pixel Garden v23.1 (THAM VUON HANG XOM • TUOI HO & BAT SAU • SAN SANG DEPLOY RENDER) SAN SANG!")
    print(f"  Dia chi game: {url}")
    print("  (Giu cua so nay mo khi dang choi. Nhan Ctrl+C de tat.)")
    print("=" * 74)
    sys.stdout.flush()

    no_browser = args.no_browser or os.environ.get("NO_BROWSER") == "1" or bool(os.environ.get("RENDER"))
    if not no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    def _graceful_shutdown(signum, _frame):
        print(f"\n[SHUTDOWN] Nhan tin hieu {signum} -> dang dong server & luu SQLite WAL...")
        threading.Thread(target=server.shutdown, daemon=True).start()

    try:
        signal.signal(signal.SIGTERM, _graceful_shutdown)
    except Exception:
        pass

    print(f"  Storage mode: {'PERSISTENT (' + DB_PATH + ')' if IS_PERSISTENT_STORAGE else 'LOCAL/EPHEMERAL (' + DB_PATH + ')'}")
    sys.stdout.flush()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nDa tat may chu.")
    finally:
        server.server_close()
        try:
            c = get_db()
            c.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            c.close()
        except Exception:
            pass


if __name__ == "__main__":
    run()
