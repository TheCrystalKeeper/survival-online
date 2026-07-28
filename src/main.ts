import { Game } from './game/Game';

async function main(): Promise<void> {
  const canvas = document.getElementById('game');
  if (!(canvas instanceof HTMLCanvasElement)) {
    throw new Error('#game canvas not found');
  }

  const game = await Game.create(canvas);
  await game.init();
  game.start();
}

main().catch((err) => {
  console.error(err);
  const hud = document.getElementById('hud-mode');
  if (hud) hud.textContent = 'Failed to start — check console';
});
