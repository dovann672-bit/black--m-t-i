import './style.css';
import { Game } from './game/Game';
import { SettingsStore } from './game/Settings';
import { UI } from './ui/UI';

function byId<T extends HTMLElement = HTMLElement>(id: string): T | null {
  return document.getElementById(id) as T | null;
}

function describeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message}`;
  }
  return String(error);
}

function showFatal(message: string, detail: string): void {
  const loading = byId('loading-screen');
  if (loading) loading.remove();

  const title = byId('fatal-title');
  const msg = byId('fatal-message');
  const box = byId('fatal-detail');
  const screen = byId('fatal-screen');
  if (title && message) title.textContent = message;
  if (msg && detail) msg.textContent = detail;
  if (box) {
    if (detail) {
      box.textContent = detail;
      box.hidden = false;
    } else {
      box.hidden = true;
    }
  }
  if (screen) screen.hidden = false;
}

function dismissLoading(): void {
  const loading = byId('loading-screen');
  if (!loading || loading.classList.contains('done')) return;
  loading.classList.add('done');
  window.setTimeout(() => loading.remove(), 700);
}

function boot(): void {
  const gameRoot = byId('game-root');
  const uiRoot = byId('ui-root');

  const reloadButton = byId<HTMLButtonElement>('fatal-reload');
  reloadButton?.addEventListener('click', () => window.location.reload());

  if (!gameRoot || !uiRoot) {
    showFatal(
      'Thiếu khung giao diện',
      'Không tìm thấy #game-root hoặc #ui-root trong index.html. Hãy chắc chắn bạn đang mở đúng tệp index.html do Vite tạo ra.',
    );
    return;
  }

  try {
    const settings = new SettingsStore();
    const game = new Game(gameRoot, settings);
    new UI(game, settings, uiRoot);

    // Let a couple of frames render behind the overlay so the fade reveals the live 3D scene.
    let dismissed = false;
    const finish = (): void => {
      if (dismissed) return;
      dismissed = true;
      dismissLoading();
    };
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        window.setTimeout(finish, 140);
      });
    });
    // Safety net for throttled/background tabs where rAF may not fire promptly.
    window.setTimeout(finish, 2200);

    // Surface fatal runtime errors caused by a lost WebGL context with a helpful message.
    game.engine.renderer.domElement.addEventListener(
      'webglcontextlost',
      (event) => {
        event.preventDefault();
        console.warn('[BLACK RAIN] WebGL context lost. Waiting for the browser to restore it…');
      },
      false,
    );
    game.engine.renderer.domElement.addEventListener('webglcontextrestored', () => {
      console.info('[BLACK RAIN] WebGL context restored.');
    });
  } catch (error) {
    console.error('[BLACK RAIN] Boot failure:', error);
    const detail = describeError(error);
    const webglHint =
      'Không thể khởi tạo WebGL2. Hãy bật tăng tốc phần cứng trong trình duyệt, cập nhật driver đồ họa hoặc thử Chrome / Edge / Firefox bản mới nhất, sau đó tải lại trang.';
    showFatal('Không thể khởi động game', `${webglHint} (${detail})`);
  }
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
