# BLACK RAIN: ĐÊM PHỐ CŨ

Game sinh tồn kinh dị góc nhìn thứ nhất (FPS) trên trình duyệt, xây dựng bằng **Three.js**, **Vite** và **TypeScript**. Bối cảnh đặt tại **Khu Cách Ly Số 7** — một khu phố cổ Sài Gòn ngập mưa trong đêm mất điện, với bản đồ, hiệu ứng thời tiết, hậu kỳ và âm thanh được tạo **procedural**, cùng bộ **asset 3D PBR `.glb`** (sinh vật, prop môi trường, vũ khí) theo phong cách UE5 trong `public/models/`.

---

## Tính năng chính

### Thế giới & Bầu không khí
- **Bản đồ mở 180m × 180m gồm 5 khu vực liên thông**:
  1. **Ngõ Phố Cổ** *(Trung bình)* — hẻm nhỏ, bảng hiệu neon `"PHỞ ĐÊM"`, `"TIỆM TẠP HÓA"`, `"SỬA XE MÁY"`, `"CẮT TÓC - GỘI ĐẦU"`, dây điện chằng chịt, xe máy dựng ven tường.
  2. **Sân Khu Tập Thể** *(Cao)* — dãy nhà tập thể cũ với cầu thang bộ ngoài trời và hành lang tầng trên đi được.
  3. **Chợ Đêm Bỏ Hoang** *(Trung bình)* — sạp hàng mái tôn, bạt sọc, máy phát điện trung tâm và hòm tiếp tế.
  4. **Ngã Tư Cách Ly** *(Nguy hiểm)* — cổng kiểm dịch `"KHU VỰC CÁCH LY - CẤM VÀO"`, bao cát, tháp canh, xe cấp cứu và nơi xuất hiện **Chỉ Huy Đột Biến**.
  5. **Trạm Quân Y & Tiếp Tế** *(An toàn)* — khu xuất phát có lều dã chiến, **Trạm Trang Bị**, máy phát dự phòng và **Bãi Đáp Khẩn Cấp**.
- **Hệ thống thời tiết & ánh sáng**:
  - Bầu trời bão HDR procedural (`PMREMGenerator`) phản chiếu trên mặt đường nhựa ướt nứt và vũng nước có shader gợn sóng nhiều vòng; lớp phủ ướt `MeshPhysicalMaterial` (`clearcoat: 1.0`, `clearcoatRoughness: 0.08`) trên mặt đường, mái tôn, thân súng và vật liệu zombie `.glb`.
  - Mưa đa lớp GPU, tia nước bắn trên mặt đất, giọt nước chảy trên ống kính, sương mù `FogExp2` nhấp nháy theo chớp sấm và tiếng sấm trễ theo khoảng cách.
  - Đèn đường natri, nón ánh sáng giả lập thể tích dưới đèn đường và đèn pin chiến thuật.
- **Hậu kỳ (Post-Processing)**:
  - `RenderPass` → `GTAOPass` (AO nền, tùy chọn) → `SSRPass` (phản chiếu phẳng trên mặt đường ướt, tùy chọn) → `UnrealBloomPass` → **UE5 Cinematic ShaderPass** (ACES Filmic, bóng lạnh midnight-teal `#060d18`, điểm sáng hổ phách `#ffaa44`, lens dirt, DOF bokeh khi ADS, quang sai + vignette khi chạy nước rút/trúng đòn, nhiễu hạt phim) → `SMAAPass` (khử răng cưa, tùy chọn) → `OutputPass`.
  - Preset **Hiệu Năng / Trung Bình** tự tắt GTAO, phản chiếu phẳng và MSAA, đồng thời hạ shadow map xuống 1024 để giữ FPS; **Cao / Cực Cao** bật toàn bộ stack.

### Hai chế độ chơi
1. **SINH TỒN MỞ**: Tuần tra, kích hoạt báo động theo tiếng ồn, chuỗi 6 mục tiêu luân phiên (khôi phục điện Chợ Đêm → mở hòm tiếp tế → dọn Ngã Tư Cách Ly → kích hoạt máy phát dự phòng → hạ Chỉ Huy Đột Biến → gọi trực thăng di tản hoặc di tản sớm khi đã mở bãi đáp).
2. **CỐ THỦ ĐỢT QUÁI**: Cố thủ tại Trạm Quân Y qua các đợt sinh vật leo thang, có thời gian chuẩn bị, hòm tiếp tế thả dù và đợt Trùm mỗi 5 đợt.

### Kho vũ khí & Xưởng Trang Bị 3D
- **4 vũ khí procedural**:
  - **STV-380** (Súng trường tấn công — tự động / loạt 3 viên / phát một qua phím `B`)
  - **M870 Chiến Thuật** (Shotgun bơm đạn — 8 viên chì mỗi phát, nạp từng viên)
  - **MP-V9** (Súng tiểu liên tốc độ bắn cao)
  - **K54 Chiến Thuật** (Súng ngắn bán tự động)
- **Xưởng Trang Bị 3D (Gunsmith)**:
  - 5 nhóm phụ kiện: **Kính ngắm**, **Đầu nòng**, **Dưới nòng**, **Băng đạn**, **Lớp sơn** — gắn trực tiếp lên mô hình 3D cả ở bệ xoay xem trước lẫn góc nhìn thứ nhất.
  - Mua bằng **Phế liệu** kiếm được trong game (tự động lưu vào `localStorage`).
  - Biểu đồ so sánh thông số, hồ sơ bán kính tiếng động và nút **Nghe thử** tiếng súng (kèm biến thể giảm thanh).

### Sinh vật & AI
- 5 biến thể sinh vật có khớp xương: **Walker**, **Runner**, **Brute**, **Spitter** (phun axit tầm xa), **Stalker** (tàng hình tiếp cận) và **Chỉ Huy Đột Biến** (Boss).
- Nạp mô hình `.glb` PBR trong `public/models/` (`zombie_walker_vn.glb`, `zombie_runner_vn.glb`, `zombie_brute_vn.glb`, `zombie_spitter_vn.glb`, `zombie_stalker_vn.glb`) với animation `Idle` / `Walk` / `Attack`, lớp phủ ướt clearcoat, mắt đỏ phát sáng và tự động fallback về mô hình procedural nếu thiếu tệp.
- Headshot 2× sát thương, hiệu ứng khựng (stagger), tia máu và xác tan biến.

### Cài đặt đồ họa & Âm thanh Web Audio
- 5 preset đồ họa: **Tự Động (Adaptive)**, **Cực Cao**, **Cao**, **Trung Bình**, **Hiệu Năng**, cộng thêm **Tùy Chỉnh**.
- Tùy chỉnh tỷ lệ độ phân giải (`0.5×–1.25×`), chất lượng bóng đổ, Bloom, **GTAO**, **MSAA**, **Phản chiếu phẳng (SSR)**, Giọt mưa trên ống kính, Mật độ mưa, **Giảm Chớp Sấm**, FOV (`65°–105°`), Độ nhạy chuột, Âm lượng tổng, Hiển thị FPS/ms.
- Toàn bộ hiệu ứng âm thanh tổng hợp trực tiếp bằng Web Audio API (mưa ngoài trời / mái tôn, sấm sét, tiếng súng thường & giảm thanh, tiếng vỏ đạn rơi, nạp đạn, cận chiến, bước chân theo bề mặt, tiếng gầm, nhịp tim khi máu thấp, nổ lựu đạn).

---

## Điều khiển

| Phím / Thao tác | Chức năng |
| --- | --- |
| `W A S D` | Di chuyển |
| `Chuột` | Xoay góc nhìn (tự khóa chuột khi bắt đầu chơi) |
| `Chuột trái` | Bắn |
| `Chuột phải` | Ngắm (ADS) |
| `R` | Nạp đạn |
| `Shift` | Chạy nước rút |
| `C` | Ngồi / Đứng |
| `Space` | Nhảy |
| `B` | Đổi chế độ bắn (STV-380 / MP-V9) |
| `1` – `4` / `Cuộn chuột` | Đổi vũ khí |
| `V` | Đánh cận chiến |
| `Q` | Dùng bộ sơ cứu |
| `G` | Ném lựu đạn |
| `F` | Bật / Tắt đèn pin |
| `E` | Tương tác (máy phát điện, hòm tiếp tế, trạm trang bị, di tản) |
| `M` | Mở / Đóng Bản đồ chiến thuật |
| `H` | Ẩn / Hiện HUD |
| `Esc` | Tạm dừng / Đóng bảng hiện tại |

> Hỗ trợ điều khiển cảm ứng (joystick ảo & nút thao tác) trên thiết bị di động / máy tính bảng.

---

## Cài đặt & Chạy local

Yêu cầu: **Node.js 20+** (khuyến nghị Node 22) và **npm**.

```bash
# Cài đặt dependencies
npm install

# Chạy server phát triển (http://localhost:5173)
npm run dev

# Kiểm tra TypeScript và build bản production vào thư mục dist/
npm run build

# Xem trước bản production (http://localhost:4173)
npm run preview
```

---

## Cấu trúc thư mục

```text
.
├── .github/workflows/deploy.yml   # Workflow tự động build & deploy GitHub Pages
├── public/
│   ├── .nojekyll
│   └── models/                    # 19 asset .glb PBR (5 zombie, 9 prop, 2 biển hiệu, 4 vũ khí)
├── src/
│   ├── core/
│   │   └── SpatialHash.ts         # Phân vùng không gian cho va chạm & AI
│   ├── game/
│   │   ├── AudioManager.ts        # Tổng hợp âm thanh Web Audio procedural
│   │   ├── EnemyManager.ts        # Sinh vật, AI, hitbox, nạp GLB + fallback
│   │   ├── Engine.ts              # WebGLRenderer, bầu trời HDR, ánh sáng, fog
│   │   ├── Game.ts                # Vòng lặp game, 2 chế độ chơi, mục tiêu, vật phẩm
│   │   ├── Input.ts               # Bàn phím, chuột, pointer lock, cảm ứng
│   │   ├── OpenMapBuilder.ts      # Bản đồ 180×180m 5 khu vực & tương tác
│   │   ├── Player.ts              # Chuyển động FPS, stamina, đèn pin, va chạm
│   │   ├── PostProcessing.ts      # Composer: Render → GTAO/SSR → Bloom → UE5 Cinematic → SMAA → Output
│   │   ├── Settings.ts            # Preset đồ họa & lưu localStorage
│   │   ├── TextureFactory.ts      # Sinh PBR textures, normal/roughness & biển hiệu
│   │   ├── WeaponData.ts          # Chỉ số vũ khí, phụ kiện, lưu profile
│   │   ├── WeaponModels.ts        # Dựng mô hình vũ khí & phụ kiện 3D
│   │   ├── WeaponSystem.ts        # Bắn, giật, nạp đạn, khói, vỏ đạn, laser
│   │   └── WeatherSystem.ts       # Mưa GPU, tia nước, chớp sấm & sấm trễ
│   ├── ui/
│   │   ├── GunsmithPanel.ts       # Giao diện Xưởng Trang Bị
│   │   ├── GunsmithPreview.ts     # Khung xoay 3D vũ khí riêng biệt
│   │   ├── Minimap.ts             # Vẽ radar mini & bản đồ chiến thuật
│   │   ├── SettingsPanel.ts       # Giao diện Cài đặt
│   │   ├── template.ts            # Mẫu HTML giao diện
│   │   └── UI.ts                  # Điều phối UI, HUD, la bàn & cảm ứng
│   ├── main.ts                    # Điểm khởi chạy & xử lý lỗi WebGL
│   └── style.css                  # Giao diện glassmorphism & responsive
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts                 # base: './' tương thích GitHub Pages
```

---

## Triển khai lên GitHub Pages

1. Đẩy mã nguồn lên repository GitHub (nhánh `main`).
2. Trong phần **Settings → Pages** của repository trên GitHub, chọn **Source: GitHub Actions**.
3. Workflow `.github/workflows/deploy.yml` sẽ tự động chạy `npm ci`, `npm run build` và triển khai thư mục `dist/` lên GitHub Pages mỗi khi bạn push vào `main` (hoặc chạy thủ công qua `workflow_dispatch`).

---

## Bộ Asset 3D `.glb` (`public/models/`)

Toàn bộ asset được đóng gói nhị phân glTF 2.0 (+Y Up, texture nhúng JPEG 1024×1024: BaseColor sRGB, Normal OpenGL, ORM đóng gói AO/Roughness/Metallic, Emissive), dùng `MeshPhysicalMaterial` có lớp phủ ướt `KHR_materials_clearcoat` (`clearcoatRoughness` 0.08–0.28), hướng mặt/nòng `+Z` theo quy ước glTF. Riêng sinh vật có thêm nếp nhăn trán, rãnh lông mày, quầng mắt, vết rách má và vết rách quần áo lộ thịt/skin được sculpt trực tiếp trên mesh.

### Sinh vật — tự động nạp bởi `EnemyManager`
Mỗi tệp có 3 clip `Idle`, `Walk`, `Attack`, mắt là mesh/material riêng chứa `eye` (`KHR_materials_emissive_strength`, game tăng cường thành đỏ phát sáng). Nếu thiếu tệp, game tự fallback sang mô hình procedural.

| Tệp | Vai trò | Chiều cao | Tris |
| --- | --- | --- | --- |
| `zombie_walker_vn.glb` | Walker — dân Sài Gòn cũ rách ướt | 1.71 m | ~13.6k |
| `zombie_runner_vn.glb` | Runner — gầy gù lao nhanh | 1.67 m | ~14.4k |
| `zombie_brute_vn.glb` | Brute (và Chỉ Huy Đột Biến, phóng to) — cơ bắp biến dị | 2.14 m | ~20.0k |
| `zombie_spitter_vn.glb` | Spitter — phun axit tầm xa | 1.83 m | ~13.0k |
| `zombie_stalker_vn.glb` | Stalker — tàng hình tiếp cận | 1.77 m | ~18.8k |

### Prop môi trường & biển hiệu — static GLB
Origin prop mặt đất ở tâm đáy (`min.y = 0`); riêng biển hiệu có origin tại tâm biển, mặt chữ hướng `+Z`, kèm khung, giá treo và hộp biến áp. Sẵn sàng thay dần các khối procedural trong `OpenMapBuilder.ts`.

| Tệp | Mô tả | Kích thước X×Y×Z (m) | Tris |
| --- | --- | --- | --- |
| `prop_motorbike.glb` | Xe máy cũ dựng ven hẻm, ống xả gỉ, yên da ướt | 0.78 × 2.01 × 1.19 | 3.4k |
| `prop_market_stall.glb` | Sạp chợ mái tôn gỉ, bạt, thùng rau quả | 3.58 × 2.82 × 2.93 | 3.8k |
| `prop_power_pole.glb` | Cột điện ly tâm, sứ cách điện, biến áp, dây điện chằng chịt | 5.28 × 4.47 × 7.80 | 3.0k |
| `sign_pho_dem.glb` | Bảng hiệu neon **"PHỞ ĐÊM"** | 2.50 × 0.54 × 1.57 | 0.8k |
| `sign_tap_hoa.glb` | Bảng hiệu neon **"TIỆM TẠP HÓA"** | 2.90 × 0.58 × 1.77 | 0.8k |
| `prop_quarantine_gate.glb` | Cổng kiểm dịch có thanh chắn, đèn cảnh báo, biển `"KHU VỰC CÁCH LY - CẤM VÀO"` | 5.61 × 1.72 × 3.69 | 3.6k |
| `prop_sandbags.glb` | Ụ bao cát chắn đạn xếp lớp | 2.79 × 2.34 × 0.81 | 2.8k |
| `prop_ambulance.glb` | Xe cấp cứu cũ, đèn beacon, decal | 2.58 × 5.63 × 2.83 | 3.8k |
| `prop_med_station.glb` | Trạm quân y: lều bạt, bàn khám, tủ thuốc, biển | 4.56 × 3.80 × 3.73 | 3.9k |

### Vũ khí FPS — static GLB
Nòng hướng `+Z` (glTF), origin gần báng/cò; texture kim loại xước ướt. Sẵn sàng thay mô hình procedural trong `WeaponModels.ts`.

| Tệp | Vũ khí | Dài (m) | Tris |
| --- | --- | --- | --- |
| `weapon_stv380.glb` | STV-380 — súng trường tấn công kiểu AK | 1.03 | 8.4k |
| `weapon_m870.glb` | M870 — shotgun bơm chiến thuật | 1.09 | 6.4k |
| `weapon_mpv9.glb` | MP-V9 — SMG 9mm | 0.80 | 7.2k |
| `weapon_k54.glb` | K54 — súng ngắn bán tự động | 0.22 | 6.3k |
