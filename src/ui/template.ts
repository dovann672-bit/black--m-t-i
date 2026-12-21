/**
 * Static DOM template for the whole game shell. All dynamic values are written
 * with textContent / safe builders from UI.ts so this static markup carries no
 * untrusted data. Keeping the structure in one place also makes the layout easy
 * to audit against the glassmorphic design tokens in style.css.
 */

const ic = (paths: string): string =>
  `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;

const ICON_PLAY = `<svg class="ico ico-play" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4.6v14.8L19.4 12 7 4.6z"/></svg>`;
const ICON_CUBE = ic('<path d="M12 2.8 4.2 7v10L12 21.2 19.8 17V7L12 2.8z"/><path d="M4.2 7 12 11.2 19.8 7M12 11.2v10"/>');
const ICON_GEAR = ic('<circle cx="12" cy="12" r="3.1"/><path d="M12 2.5v2.2M12 19.3v2.2M4.3 4.3l1.6 1.6M18.1 18.1l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.3 19.7l1.6-1.6M18.1 5.9l1.6-1.6"/><circle cx="12" cy="12" r="7.1"/>');
const ICON_HEART = ic('<path d="M12 20.5S3.8 15.4 3.8 9.4A4.4 4.4 0 0 1 12 7a4.4 4.4 0 0 1 8.2 2.4c0 6-8.2 11.1-8.2 11.1z"/>');
const ICON_BOLT = ic('<path d="M13.2 2.5 4.8 13.4h6l-1 8.1 8.4-10.9h-6l1-8.1z"/>');
const ICON_MEDKIT = ic('<rect x="3.2" y="6.5" width="17.6" height="13" rx="2.2"/><path d="M9 6.5V4.8A1.3 1.3 0 0 1 10.3 3.5h3.4A1.3 1.3 0 0 1 15 4.8v1.7M12 10.5v5.2M9.4 13.1h5.2"/>');
const ICON_GRENADE = ic('<circle cx="12" cy="14.2" r="6.2"/><path d="M9.3 8.2h5.4M12 8.2V5.6M10 5.2h4M15.4 6.8l2.4-1.6M16.3 9l2.3.8"/><path d="M9.6 12.4c.9-.9 2.1-.9 3 0"/>');
const ICON_SALVAGE = ic('<path d="M12 2.8 4.6 7v10L12 21.2 19.4 17V7L12 2.8z"/><path d="M12 7.2 8.8 12h2.4l-1 4.8L15.2 11h-2.5l1-3.8z"/>');
const ICON_LOCK = ic('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8.2 10.5V7.8a3.8 3.8 0 0 1 7.6 0v2.7"/>');
const ICON_SOUND = ic('<path d="M4 9.5v5h3.2l4.3 3.6V5.9L7.2 9.5H4z"/><path d="M15 8.6a4.8 4.8 0 0 1 0 6.8M17.8 6a8.6 8.6 0 0 1 0 12"/>');

export const UI_TEMPLATE = `
<!-- ===================================================================== -->
<!-- TITLE SCREEN                                                          -->
<!-- ===================================================================== -->
<section id="screen-title" class="screen title-screen" hidden>
  <div class="title-shade" aria-hidden="true"></div>
  <div class="title-rainlines" aria-hidden="true"></div>
  <div class="title-layout">
    <div class="title-left">
      <div class="title-eyebrow">
        <span class="eyebrow-pulse"></span>
        KHU CÁCH LY SỐ 7 · SÀI GÒN · 03:17 SAU NỬA ĐÊM
      </div>
      <h1 class="title-logo" aria-label="Black Rain: Đêm Phố Cũ">
        <span class="logo-line">
          <span class="logo-black">BLACK</span><span class="logo-rain">RAIN</span>
        </span>
        <span class="logo-sub"><i></i><span>ĐÊM PHỐ CŨ</span><i></i></span>
      </h1>
      <p class="title-tagline">Mưa không bao giờ ngừng rơi. <strong>Thứ gì đó</strong> cũng không ngủ.</p>

      <div class="title-panel glass-panel">
        <div class="panel-heading">
          <span class="panel-kicker">CHỌN CHẾ ĐỘ SINH TỒN</span>
          <span class="panel-kicker dim">01 / 02</span>
        </div>
        <div class="mode-grid" role="group" aria-label="Chọn chế độ chơi">
          <button type="button" class="mode-card selected" data-mode="survival" aria-pressed="true">
            <span class="mode-top"><span class="mode-index">01</span><span class="mode-badge">KINH ĐIỂN</span></span>
            <span class="mode-name">SINH TỒN MỞ</span>
            <span class="mode-desc">Khám phá trọn vẹn khu cách ly, xoay vòng mục tiêu, đối đầu Chỉ Huy Đột Biến và gọi trực thăng di tản.</span>
            <span class="mode-tags"><span>MỤC TIÊU LUÂN PHIÊN</span><span>TRÙM CUỐI</span><span>DI TẢN TÙY CHỌN</span></span>
          </button>
          <button type="button" class="mode-card" data-mode="defense" aria-pressed="false">
            <span class="mode-top"><span class="mode-index">02</span><span class="mode-badge danger">SINH TỒN</span></span>
            <span class="mode-name">CỐ THỦ ĐỢT QUÁI</span>
            <span class="mode-desc">Cố thủ Trạm Quân Y, chống lại các đợt quái leo thang, nhặt hòm tiếp tế và sống sót qua từng đợt.</span>
            <span class="mode-tags"><span>ĐỢT QUÁI VÔ TẬN</span><span>HÒM TIẾP TẾ</span><span>TRÙM MỖI 5 ĐỢT</span></span>
          </button>
        </div>

        <div class="title-actions">
          <button id="btn-start" type="button" class="btn btn-primary btn-xl btn-start">
            <span class="btn-start-text">
              <span class="btn-start-label">XUẤT PHÁT</span>
              <span id="title-mode-note" class="btn-start-sub">SINH TỒN MỞ · KHU CÁCH LY SỐ 7</span>
            </span>
            ${ICON_PLAY}
          </button>
          <div class="title-actions-row">
            <button id="btn-gunsmith" type="button" class="btn btn-ghost">${ICON_CUBE}<span>TRANG BỊ</span></button>
            <button id="btn-settings" type="button" class="btn btn-ghost">${ICON_GEAR}<span>CÀI ĐẶT</span></button>
          </div>
        </div>
      </div>
    </div>

    <aside class="title-right">
      <div class="glass-panel title-brief">
        <div class="panel-kicker">NHẬT KÝ TRẠM QUÂN Y · 17/12</div>
        <p>Một cơn mưa kéo dài chín ngày đã nhấn chìm khu phố cổ. Lệnh phong tỏa ban hành lúc nửa đêm — quá muộn. <strong>Thứ gì đó</strong> đã thức giấc giữa những con hẻm ngập nước.</p>
        <p>Bạn là người cuối cùng còn trực tại Trạm Quân Y. Máy phát điện đã chết, đạn dược chỉ còn đủ cho một đêm. Hãy tìm lối ra trước khi bình minh không bao giờ tới.</p>
        <div class="brief-list">
          <div><span>01</span>5 khu vực liên thông · 180m × 180m</div>
          <div><span>02</span>4 vũ khí · 17 phụ kiện nâng cấp</div>
          <div><span>03</span>Walker · Runner · Brute · Spitter · Stalker</div>
          <div><span>04</span>Mưa động · chớp sấm · đèn natri · sương mù</div>
        </div>
      </div>

      <div class="glass-panel title-stats">
        <div class="panel-kicker">HỒ SƠ NGƯỜI SỐNG SÓT</div>
        <div class="title-stats-grid">
          <div><span>PHẾ LIỆU</span><strong id="title-salvage">420</strong></div>
          <div><span>ĐÃ HẠ GỤC</span><strong id="title-kills">0</strong></div>
          <div><span>ĐỢT TỐT NHẤT</span><strong id="title-best-wave">0</strong></div>
          <div><span>DI TẢN</span><strong id="title-extractions">0</strong></div>
        </div>
      </div>

      <div class="title-controls">
        <div class="control-chip"><kbd>WASD</kbd><span>Di chuyển</span></div>
        <div class="control-chip"><kbd>Chuột</kbd><span>Ngắm / Bắn</span></div>
        <div class="control-chip"><kbd>R</kbd><span>Nạp đạn</span></div>
        <div class="control-chip"><kbd>B</kbd><span>Chế độ bắn</span></div>
        <div class="control-chip"><kbd>V</kbd><span>Cận chiến</span></div>
        <div class="control-chip"><kbd>Q</kbd><span>Sơ cứu</span></div>
        <div class="control-chip"><kbd>G</kbd><span>Lựu đạn</span></div>
        <div class="control-chip"><kbd>F</kbd><span>Đèn pin / đèn pha</span></div>
        <div class="control-chip"><kbd>E</kbd><span>Lên / xuống xe</span></div>
        <div class="control-chip"><kbd>M</kbd><span>Bản đồ</span></div>
        <div class="control-chip"><kbd>H</kbd><span>Ẩn HUD</span></div>
      </div>

      <div class="title-audio-hint">
        <span class="audio-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span>Bật âm thanh · Tai nghe được khuyến nghị</span>
      </div>
    </aside>
  </div>
</section>

<!-- ===================================================================== -->
<!-- IN-GAME HUD                                                           -->
<!-- ===================================================================== -->
<section id="screen-hud" class="hud" hidden>
  <div id="low-hp-fx" class="low-hp-fx" aria-hidden="true"></div>
  <div class="hud-panels">
    <!-- Top left: zone, perf, objectives -->
    <div class="hud-top-left">
      <div id="zone-chip" class="zone-chip glass-panel">
        <span class="zone-dot" aria-hidden="true"></span>
        <div class="zone-text">
          <div id="zone-name" class="zone-name">TRẠM QUÂN Y &amp; TIẾP TẾ</div>
          <div id="zone-sub" class="zone-sub">SAFE SUPPLY OUTPOST</div>
        </div>
        <span id="zone-danger" class="zone-danger">AN TOÀN</span>
      </div>

      <div id="perf-overlay" class="perf-overlay glass-panel" hidden>
        <span class="perf-dot"></span>
        <span id="perf-text">FPS 60 · 16.6 ms · 0 draw · 0 tris</span>
      </div>

      <div id="objective-panel" class="objective-panel glass-panel" hidden>
        <div class="panel-heading">
          <span class="panel-kicker">MỤC TIÊU HIỆN TẠI</span>
          <span class="objective-step" id="obj-step">1/6</span>
        </div>
        <div class="objective-title-row">
          <h3 id="obj-title" class="objective-title">—</h3>
          <span id="obj-optional" class="chip chip-amber" hidden>TÙY CHỌN</span>
        </div>
        <p id="obj-desc" class="objective-desc">—</p>
        <div class="objective-progress-row">
          <span id="obj-progress" class="objective-progress">—</span>
          <span id="obj-dist" class="objective-dist">—</span>
        </div>
      </div>

      <div id="defense-panel" class="defense-panel glass-panel" hidden>
        <div class="panel-heading">
          <span class="panel-kicker">CỐ THỦ TRẠM QUÂN Y</span>
          <span id="def-boss" class="chip chip-red" hidden>ĐỢT TRÙM</span>
        </div>
        <div class="defense-wave-row">
          <div class="defense-wave"><span>ĐỢT</span><strong id="def-wave">1</strong></div>
          <div class="defense-phase-wrap">
            <span id="def-phase" class="defense-phase">CHUẨN BỊ PHÒNG THỦ</span>
            <span id="def-timer" class="defense-timer">00:12</span>
          </div>
        </div>
        <div class="defense-counts">
          <span>Còn lại <b id="def-remaining">0</b></span>
          <span>Đang sống <b id="def-alive">0</b></span>
        </div>
      </div>
    </div>

    <!-- Top center: compass, boss, banners -->
    <div class="hud-top-center">
      <div class="compass glass-panel">
        <div class="compass-window" id="compass-window">
          <div id="compass-strip" class="compass-strip"></div>
          <div class="compass-needle" aria-hidden="true"></div>
        </div>
        <div class="compass-readout">
          <span id="compass-dir" class="compass-dir">BẮC</span>
          <span id="compass-deg" class="compass-deg">000°</span>
        </div>
      </div>

      <div id="boss-bar" class="boss-bar glass-panel" hidden>
        <div class="boss-head">
          <span class="boss-skull" aria-hidden="true">☠</span>
          <span id="boss-name" class="boss-name">CHỈ HUY ĐỘT BIẾN</span>
          <span id="boss-enraged" class="chip chip-red" hidden>NỔI ĐIÊN</span>
          <span id="boss-hp-text" class="boss-hp-text">960 / 960</span>
        </div>
        <div class="boss-track"><div id="boss-fill" class="boss-fill"></div></div>
      </div>

      <div id="banner" class="banner" hidden>
        <div class="banner-line"></div>
        <div id="banner-title" class="banner-title"></div>
        <div id="banner-sub" class="banner-sub"></div>
        <div class="banner-line"></div>
      </div>
    </div>

    <!-- Top right: minimap -->
    <div class="hud-top-right">
      <div class="minimap-wrap glass-panel">
        <canvas id="hud-minimap" class="minimap-canvas" width="190" height="190" aria-label="Bản đồ nhỏ"></canvas>
        <div class="minimap-label"><span>BẢN ĐỒ KHU VỰC</span><span>[M] TOÀN CẢNH</span></div>
      </div>
    </div>

    <!-- Toasts -->
    <div id="toast-stack" class="toast-stack" aria-live="polite"></div>

    <!-- Bottom left: vitals -->
    <div class="hud-bottom-left">
      <div class="vitals glass-panel">
        <div class="vital-row">
          <div class="vital-icon heart">${ICON_HEART}</div>
          <div class="vital-main">
            <div class="vital-head"><span>MÁU</span><strong id="health-text">100 / 100</strong></div>
            <div id="health-bar" class="bar health-bar"><div id="health-fill" class="bar-fill"></div></div>
          </div>
        </div>
        <div class="vital-row stamina-row">
          <div class="vital-icon stamina">${ICON_BOLT}</div>
          <div class="vital-main">
            <div class="vital-head"><span>THỂ LỰC</span><strong id="stamina-text">100</strong></div>
            <div id="stamina-bar" class="bar stamina-bar"><div id="stamina-fill" class="bar-fill"></div></div>
          </div>
        </div>
        <div class="vitals-items">
          <div class="item-pill" title="Bộ sơ cứu — nhấn [Q] để hồi máu">
            ${ICON_MEDKIT}<span class="item-label">SƠ CỨU</span><b id="medkit-count">2</b><kbd>Q</kbd>
          </div>
          <div class="item-pill" title="Lựu đạn — nhấn [G] để ném">
            ${ICON_GRENADE}<span class="item-label">LỰU ĐẠN</span><b id="grenade-count">2</b><kbd>G</kbd>
          </div>
          <div class="item-pill salvage" title="Phế liệu kiếm được trong lượt chơi / tổng phế liệu">
            ${ICON_SALVAGE}<span class="item-label">PHẾ LIỆU</span><b id="salvage-run">+0</b><small id="salvage-total">/ 420</small>
          </div>
        </div>
        <div class="vitals-move">
          <span id="move-state" class="move-state">ĐỨNG</span>
          <span id="weapon-quick-state" class="weapon-quick-state">STV-380</span>
        </div>
      </div>
    </div>

    <!-- Bottom right: weapon -->
    <div class="hud-bottom-right">
      <div class="weapon-panel glass-panel">
        <div class="weapon-head">
          <div class="weapon-title-wrap">
            <div id="weapon-name" class="weapon-name">STV-380</div>
            <div id="weapon-sub" class="weapon-sub">SÚNG TRƯỜNG TẤN CÔNG</div>
          </div>
          <div class="fire-mode-badge" title="Nhấn [B] để đổi chế độ bắn">
            <kbd>B</kbd><span id="fire-mode-text">TỰ ĐỘNG</span>
          </div>
        </div>

        <div id="ammo-box" class="ammo-box">
          <div class="ammo-numbers">
            <span id="ammo-mag" class="ammo-mag">30</span>
            <span class="ammo-slash">/</span>
            <span id="ammo-reserve" class="ammo-reserve">150</span>
          </div>
          <div class="ammo-side">
            <div class="ammo-caption">ĐẠN TRONG BĂNG / DỰ TRỮ</div>
            <div id="weapon-tags" class="weapon-tags"></div>
          </div>
        </div>

        <div id="reload-wrap" class="reload-wrap" hidden>
          <div class="reload-head"><span id="reload-label">ĐANG THAY BĂNG ĐẠN</span><span id="reload-pct">0%</span></div>
          <div class="reload-track"><div id="reload-fill" class="reload-fill"></div></div>
        </div>

        <div id="attachments-list" class="attachment-badges"></div>
        <div id="weapon-slots" class="weapon-slots"></div>
      </div>
    </div>

    <!-- Driving HUD: shown while seated in a vehicle -->
    <div id="vehicle-hud" class="vehicle-hud glass-panel" hidden>
      <div class="veh-head">
        <div class="veh-title-wrap">
          <span class="veh-kicker">ĐANG LÁI</span>
          <strong id="veh-name" class="veh-name">XE MÁY</strong>
        </div>
        <div id="veh-speed-wrap" class="veh-speed"><span id="veh-speed">0</span><small>km/h</small></div>
      </div>
      <div class="veh-bars">
        <div class="veh-bar-row">
          <span class="veh-bar-label">ĐỘ BỀN</span>
          <div id="veh-hp-bar" class="bar veh-hp-bar"><div id="veh-hp-fill" class="bar-fill"></div></div>
          <b id="veh-hp-text">120</b>
        </div>
        <div class="veh-bar-row">
          <span class="veh-bar-label">NHIÊN LIỆU</span>
          <div id="veh-fuel-bar" class="bar veh-fuel-bar"><div id="veh-fuel-fill" class="bar-fill"></div></div>
          <b id="veh-fuel-text">100</b>
        </div>
      </div>
      <div class="veh-status">
        <span id="veh-view" class="veh-chip">GÓC NHÌN: SAU XE</span>
        <span id="veh-lights" class="veh-chip">ĐÈN PHA: BẬT</span>
        <span id="veh-nitro" class="veh-chip nitro" hidden>NITRO</span>
        <span id="veh-brake" class="veh-chip warn" hidden>PHANH TAY</span>
      </div>
      <div class="veh-hints">
        <span><kbd>W</kbd><kbd>S</kbd> Ga · Phanh</span>
        <span><kbd>A</kbd><kbd>D</kbd> Lái</span>
        <span><kbd>Space</kbd> Phanh tay</span>
        <span><kbd>Shift</kbd> Nitro</span>
        <span><kbd>F</kbd> Đèn pha</span>
        <span><kbd>H</kbd> Còi</span>
        <span><kbd>V</kbd>/<kbd>C</kbd> Đổi góc nhìn</span>
        <span class="veh-exit"><kbd>E</kbd> <b id="veh-exit-text">Xuống xe</b></span>
      </div>
    </div>

    <!-- Center: crosshair, hitmarker, prompt, lock hint -->
    <div class="hud-center">
      <div id="crosshair" class="crosshair" aria-hidden="true">
        <i class="ch-line ch-top"></i>
        <i class="ch-line ch-bottom"></i>
        <i class="ch-line ch-left"></i>
        <i class="ch-line ch-right"></i>
        <i class="ch-dot"></i>
      </div>
      <div id="hitmarker" class="hitmarker" aria-hidden="true">
        <i></i><i></i><i></i><i></i>
      </div>
    </div>

    <div id="interact-prompt" class="interact-prompt glass-panel" hidden>
      <kbd id="prompt-key">E</kbd>
      <div class="prompt-text">
        <div id="prompt-title" class="prompt-title">—</div>
        <div id="prompt-sub" class="prompt-sub">—</div>
      </div>
    </div>

    <div id="lock-hint" class="lock-hint glass-panel" hidden>
      ${ICON_LOCK}<span>NHẤP CHUỘT ĐỂ KHÓA CHUỘT &amp; TIẾP TỤC</span>
    </div>

    <div class="keyhints" id="keyhints">
      <span><kbd>E</kbd> Tương tác</span>
      <span><kbd>R</kbd> Nạp</span>
      <span><kbd>B</kbd> Chế độ bắn</span>
      <span><kbd>1-4</kbd> Đổi súng</span>
      <span><kbd>V</kbd> Cận chiến</span>
      <span><kbd>G</kbd> Lựu đạn</span>
      <span><kbd>Q</kbd> Sơ cứu</span>
      <span><kbd>F</kbd> Đèn pin</span>
      <span><kbd>M</kbd> Bản đồ</span>
      <span><kbd>H</kbd> Ẩn HUD</span>
      <span><kbd>Esc</kbd> Tạm dừng</span>
    </div>
  </div>

  <!-- Mobile / touch controls -->
  <div id="mobile-controls" class="mobile-controls" aria-hidden="true">
    <div class="mobile-stick-zone">
      <div id="mobile-joystick" class="mobile-joystick">
        <span class="joystick-arrow up">▲</span>
        <span class="joystick-arrow down">▼</span>
        <span class="joystick-arrow left">◀</span>
        <span class="joystick-arrow right">▶</span>
        <div id="mobile-knob" class="mobile-knob"></div>
        <span class="joystick-label">DI CHUYỂN</span>
      </div>
    </div>

    <div class="mobile-top-actions">
      <button type="button" class="mobile-btn tiny" data-press="KeyF">ĐÈN</button>
      <button type="button" class="mobile-btn tiny" data-press="KeyV">ĐÁNH</button>
      <button type="button" class="mobile-btn tiny" data-press="KeyG">NỔ</button>
      <button type="button" class="mobile-btn tiny" data-press="KeyB">CHẾ ĐỘ</button>
      <button type="button" class="mobile-btn tiny" data-mobile="swap">ĐỔI SÚNG</button>
      <button type="button" class="mobile-btn tiny" data-press="KeyM">BẢN ĐỒ</button>
    </div>

    <div class="mobile-actions">
      <button type="button" class="mobile-btn mid" data-mobile="heal">SƠ CỨU<small id="mobile-heal-count">2</small></button>
      <button type="button" class="mobile-btn mid" data-mobile="interact">TƯƠNG TÁC</button>
      <button type="button" class="mobile-btn mid" data-mobile="reload">NẠP</button>
      <button type="button" id="mobile-crouch-btn" class="mobile-btn mid" data-mobile="crouch">NGỒI</button>
      <button type="button" class="mobile-btn mid" data-mobile="sprint">CHẠY</button>
      <button type="button" class="mobile-btn mid" data-mobile="jump">NHẢY</button>
      <button type="button" class="mobile-btn big" data-mobile="aim">NGẮM</button>
      <button type="button" class="mobile-btn fire" data-mobile="fire">BẮN</button>
    </div>
  </div>
</section>

<!-- ===================================================================== -->
<!-- PAUSE MENU                                                            -->
<!-- ===================================================================== -->
<section id="screen-pause" class="modal-screen pause-screen" hidden>
  <div class="pause-shell glass-panel">
    <div class="panel-kicker">HỆ THỐNG TẠM DỪNG</div>
    <h2 class="screen-title">TẠM DỪNG</h2>
    <p class="screen-sub">Đêm phố cũ vẫn đang chờ bạn trở lại.</p>

    <div class="pause-meta">
      <div><span>CHẾ ĐỘ</span><strong id="pause-mode">SINH TỒN MỞ</strong></div>
      <div><span>KHU VỰC</span><strong id="pause-zone">—</strong></div>
      <div><span>THỜI GIAN</span><strong id="pause-time">00:00</strong></div>
      <div><span>HẠ GỤC</span><strong id="pause-kills">0</strong></div>
      <div><span>PHẾ LIỆU LƯỢT</span><strong id="pause-salvage">0</strong></div>
    </div>

    <div class="pause-actions">
      <button id="btn-resume" type="button" class="btn btn-primary btn-lg">${ICON_PLAY}<span>TIẾP TỤC</span></button>
      <button id="btn-pause-settings" type="button" class="btn btn-ghost">${ICON_GEAR}<span>CÀI ĐẶT</span></button>
      <button id="btn-pause-restart" type="button" class="btn btn-ghost">CHƠI LẠI</button>
      <button id="btn-pause-title" type="button" class="btn btn-ghost btn-danger-ghost">VỀ MÀN HÌNH CHÍNH</button>
    </div>

    <div class="pause-controls">
      <div class="pause-controls-title">ĐIỀU KHIỂN</div>
      <div class="pause-controls-grid">
        <span><kbd>W A S D</kbd> Di chuyển</span>
        <span><kbd>Chuột trái</kbd> Bắn</span>
        <span><kbd>Chuột phải</kbd> Ngắm (ADS)</span>
        <span><kbd>R</kbd> Nạp đạn</span>
        <span><kbd>Shift</kbd> Chạy nước rút</span>
        <span><kbd>C</kbd> Ngồi / đứng</span>
        <span><kbd>Space</kbd> Nhảy</span>
        <span><kbd>B</kbd> Đổi chế độ bắn</span>
        <span><kbd>1 – 4</kbd> / <kbd>Cuộn</kbd> Đổi súng</span>
        <span><kbd>V</kbd> Cận chiến</span>
        <span><kbd>G</kbd> Ném lựu đạn</span>
        <span><kbd>Q</kbd> Dùng bộ sơ cứu</span>
        <span><kbd>F</kbd> Bật / tắt đèn pin</span>
        <span><kbd>E</kbd> Tương tác</span>
        <span><kbd>M</kbd> Bản đồ chiến thuật</span>
        <span><kbd>H</kbd> Ẩn / hiện HUD</span>
      </div>
    </div>
  </div>
</section>

<!-- ===================================================================== -->
<!-- GAME OVER / EXTRACTION SUMMARY                                        -->
<!-- ===================================================================== -->
<section id="screen-summary" class="modal-screen summary-screen" hidden>
  <div class="summary-shell glass-panel">
    <div class="summary-head">
      <div id="summary-seal" class="summary-seal">✕</div>
      <div class="summary-head-text">
        <div id="summary-mode" class="panel-kicker">SINH TỒN MỞ · KẾT THÚC LƯỢT</div>
        <h2 id="summary-title" class="screen-title">DI TẢN THÀNH CÔNG</h2>
        <p id="summary-sub" class="screen-sub">Trực thăng tác chiến đã đưa bạn rời khỏi khu cách ly.</p>
      </div>
    </div>

    <div id="summary-stats" class="summary-stats"></div>

    <div class="summary-footer">
      <div class="summary-salvage">
        <span>TỔNG PHẾ LIỆU HIỆN CÓ</span>
        <strong id="summary-salvage">0</strong>
      </div>
      <div class="summary-actions">
        <button id="btn-summary-gunsmith" type="button" class="btn btn-ghost">${ICON_CUBE}<span>TRANG BỊ</span></button>
        <button id="btn-summary-title" type="button" class="btn btn-ghost">MÀN HÌNH CHÍNH</button>
        <button id="btn-summary-restart" type="button" class="btn btn-primary">CHƠI LẠI</button>
      </div>
    </div>
  </div>
</section>

<!-- ===================================================================== -->
<!-- TACTICAL MAP [M]                                                      -->
<!-- ===================================================================== -->
<section id="screen-tactical" class="modal-screen tactical-screen" hidden>
  <div class="tactical-shell glass-panel">
    <header class="tactical-head">
      <div>
        <div class="panel-kicker">BẢN ĐỒ CHIẾN THUẬT · [M]</div>
        <h2 class="screen-title">KHU CÁCH LY SỐ 7</h2>
      </div>
      <button id="tactical-close" type="button" class="btn btn-ghost btn-sm">ĐÓNG [ESC]</button>
    </header>
    <div class="tactical-body">
      <div class="tactical-map-wrap">
        <canvas id="tactical-canvas" class="tactical-canvas" width="720" height="720" aria-label="Bản đồ chiến thuật toàn cảnh"></canvas>
        <div class="tactical-north">BẮC ▲</div>
      </div>
      <aside class="tactical-side">
        <div id="tactical-objective" class="tactical-objective"></div>
        <div class="tactical-block">
          <div class="panel-kicker">CHÚ GIẢI</div>
          <div class="tactical-legend">
            <div><i class="lg you"></i><span>Vị trí của bạn</span></div>
            <div><i class="lg enemy"></i><span>Sinh vật (đỏ tươi = đang truy đuổi)</span></div>
            <div><i class="lg boss"></i><span>Chỉ Huy Đột Biến</span></div>
            <div><i class="lg marker"></i><span>Mục tiêu hiện tại</span></div>
            <div><i class="lg armory"></i><span>Trạm Trang Bị</span></div>
            <div><i class="lg gen"></i><span>Máy phát điện</span></div>
            <div><i class="lg crate"></i><span>Hòm tiếp tế / y tế / phế liệu</span></div>
            <div><i class="lg vehicle"></i><span>Phương tiện có thể lái (xe máy, sedan, cứu thương)</span></div>
            <div><i class="lg extract"></i><span>Bãi đáp di tản (khi mở khóa)</span></div>
          </div>
        </div>
        <div id="tactical-zones" class="tactical-zones"></div>
        <div class="tactical-tip">MẸO: Tiếng súng thu hút quái vật trong bán kính lớn. Dùng ống giảm thanh hoặc cận chiến khi muốn giữ im lặng.</div>
      </aside>
    </div>
  </div>
</section>

<!-- ===================================================================== -->
<!-- GUNSMITH / ARMORY                                                     -->
<!-- ===================================================================== -->
<section id="screen-gunsmith" class="modal-screen gunsmith-screen" hidden>
  <div class="gunsmith-shell">
    <header class="gs-header glass-panel">
      <div class="gs-header-left">
        <div class="panel-kicker">XƯỞNG NÂNG CẤP · TRẠM TRANG BỊ</div>
        <h2 class="gs-title">TRANG BỊ CHIẾN THUẬT</h2>
      </div>
      <div class="gs-header-right">
        <div class="gs-salvage-box">
          <span>PHẾ LIỆU</span>
          <strong id="gs-salvage">0</strong>
        </div>
        <button id="gs-close" type="button" class="btn btn-ghost btn-sm">← QUAY LẠI</button>
      </div>
    </header>

    <div id="gs-weapon-tabs" class="gs-weapon-tabs"></div>

    <div class="gs-body">
      <section class="gs-left glass-panel">
        <div class="gs-preview-wrap">
          <canvas id="gs-preview-canvas" class="gs-preview-canvas"></canvas>
          <div class="gs-preview-hud">
            <div id="gs-weapon-sub" class="gs-preview-kicker">SÚNG TRƯỜNG TẤN CÔNG</div>
            <div id="gs-weapon-name" class="gs-preview-name">STV-380</div>
            <p id="gs-weapon-desc" class="gs-preview-desc"></p>
          </div>
          <div class="gs-preview-hint">KÉO ĐỂ XOAY MÔ HÌNH 3D</div>
          <i class="gs-corner tl"></i><i class="gs-corner tr"></i><i class="gs-corner bl"></i><i class="gs-corner br"></i>
        </div>

        <div class="gs-stats">
          <div class="gs-block-title">SO SÁNH THÔNG SỐ <span>so với cấu hình gốc</span></div>
          <div id="gs-stats-bars" class="gs-stats-grid"></div>
        </div>

        <div class="gs-sound-row">
          <div class="gs-sound-info">
            <div class="panel-kicker">HỒ SƠ ÂM THANH</div>
            <div id="gs-sound-tags" class="gs-tags"></div>
            <div id="gs-noise-text" class="gs-noise-text"></div>
            <div class="gs-noise-track"><div id="gs-noise-fill" class="gs-noise-fill"></div></div>
          </div>
          <button id="gs-test-fire" type="button" class="btn btn-ghost btn-sm gs-test-btn">${ICON_SOUND}<span>NGHE THỬ</span></button>
        </div>
      </section>

      <section class="gs-right glass-panel">
        <div id="gs-cats" class="gs-cats"></div>
        <div class="gs-cat-title">
          <span id="gs-cat-name">KÍNH NGẮM</span>
          <span id="gs-cat-count">0/0 ĐÃ SỞ HỮU</span>
        </div>
        <div id="gs-attachment-list" class="gs-attachment-list"></div>
        <div id="gs-loadout-summary" class="gs-loadout-summary"></div>
        <div id="gs-notice" class="gs-notice" hidden></div>
      </section>
    </div>
  </div>
</section>

<!-- ===================================================================== -->
<!-- SETTINGS                                                              -->
<!-- ===================================================================== -->
<section id="screen-settings" class="modal-screen settings-screen" hidden>
  <div class="settings-shell glass-panel" role="dialog" aria-modal="true" aria-label="Cài đặt">
    <header class="settings-head">
      <div>
        <div class="panel-kicker">CẤU HÌNH HỆ THỐNG</div>
        <h2 class="screen-title">CÀI ĐẶT</h2>
        <p class="screen-sub">Thay đổi được áp dụng tức thì và tự động lưu trên thiết bị này.</p>
      </div>
      <button id="set-close" type="button" class="btn btn-ghost btn-sm">ĐÓNG [ESC]</button>
    </header>

    <div class="settings-body">
      <section class="settings-section">
        <div class="settings-sec-head">
          <h3>CHẤT LƯỢNG ĐỒ HỌA</h3>
          <span class="preset-current">Đang dùng: <strong id="set-current-preset">Cao (High)</strong></span>
        </div>
        <div class="preset-grid">
          <button type="button" class="preset-btn" data-preset="auto"><strong>Tự Động</strong><small>Adaptive</small></button>
          <button type="button" class="preset-btn" data-preset="ultra"><strong>Cực Cao</strong><small>Ultra</small></button>
          <button type="button" class="preset-btn" data-preset="high"><strong>Cao</strong><small>High</small></button>
          <button type="button" class="preset-btn" data-preset="medium"><strong>Trung Bình</strong><small>Medium</small></button>
          <button type="button" class="preset-btn" data-preset="performance"><strong>Hiệu Năng</strong><small>Performance</small></button>
          <button type="button" class="preset-btn" data-preset="custom"><strong>Tùy Chỉnh</strong><small>Custom</small></button>
        </div>
        <p id="set-preset-note" class="settings-note"></p>
      </section>

      <section class="settings-section">
        <div class="settings-sec-head"><h3>HÌNH ẢNH &amp; ÂM THANH</h3></div>
        <div class="settings-sliders">
          <div class="setting-slider">
            <div class="slider-row"><label for="set-res">Tỷ lệ độ phân giải</label><output id="set-res-val">×1.00</output></div>
            <input id="set-res" type="range" min="0.5" max="1.25" step="0.05" value="1" />
          </div>
          <div class="setting-slider">
            <div class="slider-row"><label for="set-fov">Góc nhìn (FOV)</label><output id="set-fov-val">82°</output></div>
            <input id="set-fov" type="range" min="65" max="105" step="1" value="82" />
          </div>
          <div class="setting-slider">
            <div class="slider-row"><label for="set-sens">Độ nhạy chuột</label><output id="set-sens-val">×1.00</output></div>
            <input id="set-sens" type="range" min="0.25" max="2.5" step="0.05" value="1" />
          </div>
          <div class="setting-slider">
            <div class="slider-row"><label for="set-vol">Âm lượng tổng</label><output id="set-vol-val">80%</output></div>
            <input id="set-vol" type="range" min="0" max="1" step="0.05" value="0.8" />
          </div>
        </div>
        <p id="set-slider-hint" class="settings-note">Di chuột qua từng thanh trượt để xem giải thích chi tiết.</p>
      </section>

      <section class="settings-section">
        <div class="settings-sec-head"><h3>CHI TIẾT KỸ THUẬT</h3></div>
        <div class="settings-seg-row">
          <div class="setting-group">
            <span class="setting-label">Bóng đổ (Shadows)</span>
            <div class="segmented" role="group" aria-label="Chất lượng bóng đổ">
              <button type="button" data-shadow="off">Tắt</button>
              <button type="button" data-shadow="low">Thấp</button>
              <button type="button" data-shadow="high">Cao</button>
            </div>
          </div>
          <div class="setting-group">
            <span class="setting-label">Mật độ mưa</span>
            <div class="segmented" role="group" aria-label="Mật độ mưa">
              <button type="button" data-rain="low">Nhẹ</button>
              <button type="button" data-rain="medium">Vừa</button>
              <button type="button" data-rain="heavy">Lớn</button>
            </div>
          </div>
        </div>

        <div class="toggle-grid">
          <button type="button" class="toggle-row" role="switch" aria-checked="true" data-toggle="bloom">
            <span class="toggle-text"><strong>Bloom &amp; ánh sáng neon</strong><small>Quầng sáng HDR cho biển hiệu, đèn đường, đèn pin và tia lửa.</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="true" data-toggle="lensRain">
            <span class="toggle-text"><strong>Giọt mưa trên ống kính</strong><small>Hiệu ứng nước mưa chảy và vệt nước trên màn hình.</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="false" data-toggle="reducedLightning">
            <span class="toggle-text"><strong>Giảm Chớp Sấm</strong><small>Giảm tần suất chớp và cường độ nháy sáng — tốt cho người nhạy cảm ánh sáng.</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="false" data-toggle="showPerf">
            <span class="toggle-text"><strong>Hiển thị FPS / ms</strong><small>Lớp thông số hiệu năng ở góc trên bên trái HUD.</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="false" data-toggle="invertY">
            <span class="toggle-text"><strong>Đảo trục Y</strong><small>Đảo chiều ngắm theo trục dọc khi di chuyển chuột.</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="true" data-toggle="crosshair">
            <span class="toggle-text"><strong>Tâm ngắm</strong><small>Hiển thị tâm ngắm động ở giữa màn hình khi chơi.</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="true" data-toggle="motionBlur">
            <span class="toggle-text"><strong>Nhòe chuyển động</strong><small>Hiệu ứng nhòe nhẹ khi xoay góc nhìn nhanh.</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="false" data-toggle="gtao">
            <span class="toggle-text"><strong>GTAO (mật độ nền)</strong><small>Occlusion nhân tạo 3D — bù bóng tại nền, cầu, và bậc thang. Tắt cho máy yếu.</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="false" data-toggle="msaa">
            <span class="toggle-text"><strong>SMAA</strong><small>Phân thăng mịn, giảm dãy li ti (wire/cage edges).</small></span>
            <span class="switch"><i></i></span>
          </button>
          <button type="button" class="toggle-row" role="switch" aria-checked="false" data-toggle="planarReflections">
            <span class="toggle-text"><strong>Phản xạ ướt (SSR)</strong><small>Phản chiếu biển hiệu, đèn đường và nhân vật lên mặt nhựa nhớt.</small></span>
            <span class="switch"><i></i></span>
          </button>
        </div>
      </section>
    </div>

    <footer class="settings-foot">
      <button id="set-reset" type="button" class="btn btn-ghost btn-sm">ĐẶT LẠI MẶC ĐỊNH</button>
      <span class="settings-foot-note">Cài đặt được lưu trong localStorage · Không cần tải lại trang</span>
    </footer>
  </div>
</section>
`;
