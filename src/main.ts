import { initGame, startGameLoop, setWeapon, handleClick, handleMouseDown } from './game';
import type { WeaponId } from './weapons/weapons';

async function main(): Promise<void> {
  const loadingEl = document.getElementById('loading')!;

  // Rapier 0.19 with Vite loads WASM synchronously at bundle time.
  // Small delay lets the spinner render before Pixi/physics init blocks.
  await new Promise<void>((resolve) => setTimeout(resolve, 80));

  const state = await initGame();

  loadingEl.style.display = 'none';
  document.getElementById('ui')!.style.display = 'flex';

  // Toolbar buttons
  const buttons = document.querySelectorAll<HTMLButtonElement>('[data-weapon]');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => { b.classList.remove('active'); b.setAttribute('aria-pressed', 'false'); });
      btn.classList.add('active');
      btn.setAttribute('aria-pressed', 'true');
      setWeapon(state, btn.dataset.weapon as WeaponId);
    });
  });
  buttons[0]?.classList.add('active');

  // Canvas mouse events — delegate through game
  const canvas = document.querySelector('canvas')!;

  const dragHint = document.getElementById('drag-hint')!;

  canvas.addEventListener('mousedown', (e) => {
    handleMouseDown(state, e.clientX, e.clientY);
    document.body.classList.add('dragging');
    dragHint.classList.add('hidden');
  });

  window.addEventListener('mouseup', () => {
    document.body.classList.remove('dragging');
  });

  canvas.addEventListener('click', (e) => {
    handleClick(state, e.clientX, e.clientY);
  });

  // R key hint
  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') {
      document.getElementById('reset-hint')?.classList.add('flash');
      setTimeout(() => document.getElementById('reset-hint')?.classList.remove('flash'), 600);
    }
  });

  startGameLoop(state);
}

document.getElementById('reload-btn')?.addEventListener('click', () => window.location.reload());

main().catch((err) => {
  console.error(err);
  document.getElementById('loading')!.style.display = 'none';
  document.getElementById('error')!.style.display   = 'flex';
});
