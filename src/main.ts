import './style.css';
import { MoonDashGame } from './game/game';

const canvas = document.getElementById('game-canvas') as HTMLCanvasElement | null;
if (!canvas) {
  throw new Error('Missing #game-canvas element');
}

new MoonDashGame(canvas);
