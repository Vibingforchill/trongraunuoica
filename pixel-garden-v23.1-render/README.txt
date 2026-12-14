=== NO MON DAI HOC QUA NHIEU, TOI QUYET DINH VE QUE TRONG RAU NUOI CA (v23.1) ===
Ban Cap Nhat v23.1: Khach Tham Quan Vuon Ban Be, So Khach & San Sang Deploy Render

Cac tinh nang moi trong v23.1 (Mo nhanh bang nut Tham Vuon hoac phim tat [Y]):
1. Khach Tham Quan Vuon Ban Be (Tab 1 & Tab 2):
   - Xem danh sach hang xom trong lang (hien thi danh hieu, mon no da qua, so tim, so cay & canh bao sau can cuu!).
   - Xem ban do Pixel Art truc tiep khu vuon cua hang xom (Nha Go/Mai Vang, Nha Kinh, Xuong Bep Que, Chuong Tay, Ao Ca Bac, cac o rau & sau benh, Trang Tri, Robot LM358).
   - Tuoi Ho Vuon Ban (+20 xu): Tuoi am toi da 4 o dat cho ban be (toi da 5 luot phu vuon/ngay).
   - Bat Sau Ho Ban (+25 xu): Diet ngay 1 con sau dang an cay giup ban be.
   - Tha Tim Vuon Dep (+10 xu): Tha tim khen vuon + luu loi nhan vao So Khach (toi da 5 tim/ngay).
2. So Khach Ghe Tham (Tab 3):
   - Xem lai toan bo hang xom da ghe tham vuon minh, tuoi cay, bat sau ho hoac tha tim kem loi nhan & bam Tham Lai nhanh!
3. San Sang Deploy Cloud / Render:
   - Dong goi san render.yaml, Procfile, requirements.txt, .gitignore.
   - Tu dong bind 0.0.0.0 theo bien moi truong PORT, tu dong tat mo trinh duyet khi chay tren Render, ho tro SQLite WAL + bien DATA_DIR / DB_PATH de giu garden.db ben vung khi gan Persistent Disk.
4. Tuong thich 100% file luu garden.db tu v1..v21.0 khi chay `rebuild.bat`.

Cach chay tren Windows:
1. Giai nen toan bo `pixel-garden-v23.1.zip`.
2. Bam dup `rebuild.bat` (hoac `start_game.bat`).
3. Nhan Ctrl + F5 tren trinh duyet de nap giao dien v23.1 moi nhat.

Cach deploy len Render (GitHub -> Render Web Service):
1. Push thu muc `pixel-garden-v23.1` len repo GitHub cua ban.
2. Tren Render chon New -> Blueprint (hoac Web Service) tro vao repo -> Render tu nhan `render.yaml` (`startCommand: python -u server.py --no-browser`, `healthCheckPath: /api/health`).
3. (Tuy chon) Neu co Render Disk, mount vao `/var/data` va dat Env `DATA_DIR=/var/data` de khong mat du lieu nguoi choi khi redeploy.

Ban va v23.1 (Double-check & Hardening): Chan tat modal khi dang go o nhap lieu, chong XSS loi nhan, toi uu FPS HUD/Minimap, sua loi reset vung cau ca khi tha can lai, chong mua/nhan qua trung lap dong thoi & chuan hoa render.yaml.

Ban cap nhat v23.1:
- Can chinh lai giao dien thanh menu (luoi 5x2 rong rai, nut dung cu duoi rong 84px) khong con bi cat chu o Le Hoi, Xe Tai, Thu Cung...
- Them tinh nang Thue Nong Dan / Sinh Vien Lam Them [H]: Thue 4 Doi Sinh Vien KTX (Tuoi, Gat, Gieo, Chuong/Ao) hoac thue tai khoan sinh vien khac tren may chu (ban kia nhan 60% luong lam them!), hien thi nhan vat chibi chay phu vuon truc tiep!

Ban cap nhat v23.1 (Render Cloud Edition): Ho tro day du Render Python/Docker/Blueprint (Dockerfile, .dockerignore, .python-version, render.yaml), nen Gzip nhanh x5, ho tro HEAD/OPTIONS, khoa ghi SQLite an toan, tu dong sao luu & khoi phuc nong trai (.json + trinh duyet) chong mat du lieu tren Render Free Tier! Xem chi tiet trong DEPLOY_RENDER.txt.
