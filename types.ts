// 4D-BOY STUDIO - TypeScript type definitions (modular engine v2)
// The runtime engine uses plain JavaScript under src/ for maximum browser
// compatibility. These types describe the cartridge format and engine API.

export type Vec4 = { x: number; y: number; z: number; w: number };

export type DimensionMode = '2d' | '2.5d' | '3d' | '4d';

export type ObjectType = 'platform' | 'mover' | 'coin' | 'hazard' | 'goal' | 'decor' | 'cpu' | 'bot' | 'portal';

export interface MoveConfig {
  axis: 'x' | 'y' | 'z' | 'w';
  from: number;
  to: number;
  speed: number;
  phase: number;
}

/** CPU enemy AI configuration */
export interface CpuAI {
  behavior: 'patrol' | 'chase' | 'guard' | 'wander';
  speed: number;
  range: number;
  aggro: number;
  jumps: boolean;
  kill: boolean;
}

/** Bot runner configuration (spawns an AI runner on play) */
export interface BotAI {
  strategy: 'greedy' | 'cautious' | 'random';
  speed: number;
}

export interface PortalConfig {
  toW: number;
  rotXW: number;
}

export interface GameObject {
  id: string;
  name: string;
  type: ObjectType;
  x: number; y: number; z: number; w: number;
  width: number; height: number; wSize: number; zSize?: number;
  solid: boolean;
  color?: string;
  collected?: boolean;
  move?: MoveConfig;
  ai?: CpuAI | BotAI;
  portal?: PortalConfig;
}

export interface Player extends Vec4 {
  width: number;
  height: number;
  wSize: number;
  zSize?: number;
  vx: number;
  vy: number;
  onGround: boolean;
  facing: number;
  alive: boolean;
}

export interface WorldSettings {
  gravity: number;
  moveSpeed: number;
  jumpVelocity: number;
  wRange: number;
  wSlice: number;
  rotXW: number;
  rotZW: number;
  wPull: number;
  cameraFollow: boolean;
}

// ---- audio ----
export interface SfxStep {
  f: number | string;   // Hz or note name like 'C4'
  d: number;            // duration in seconds
  t?: 'square' | 'triangle' | 'sawtooth' | 'sine';
  v?: number;           // volume 0..1
  s?: number | string;  // optional slide-to frequency/note
}

export interface SfxDefinition {
  name: string;
  steps: SfxStep[];
}

export type GameEventName = 'coin' | 'jump' | 'win' | 'lose' | 'hit' | 'ui';

export interface TrackerChannel {
  name: string;
  wave: 'square' | 'triangle' | 'sawtooth' | 'sine' | 'noise';
  vol: number;
  notes: Record<number, string>; // step index -> note ('C4') or drum ('x'|'X')
}

export interface AudioSettings {
  musicOn: boolean;
  bpm: number;
  steps: 16 | 32 | 64;
  channels: TrackerChannel[];
  sfxLibrary: Record<string, SfxDefinition>;
  events: Partial<Record<GameEventName, string>>;
  imports: Array<{ id: string; name: string; duration: number; sampleRate: number }>;
}

// ---- triggers ----
export type TriggerWhen =
  | 'onStart' | 'onCoin' | 'onCoinCount' | 'onHitHazard' | 'onDeath'
  | 'onReachX' | 'onReachY' | 'onWSlice' | 'onZDepth' | 'onTimer' | 'onInterval'
  | 'onWin' | 'onLose' | 'onDimension' | 'onModule'
  | 'onBotWin' | 'onBotDeath' | 'onCPUContact' | 'onPortal' | 'onNearObject' | 'onScore';

export type TriggerThen =
  | 'rotateXW' | 'rotateZW' | 'setW' | 'shiftW' | 'setZ'
  | 'spawn' | 'spawnBot' | 'destroyType' | 'destroyNamed' | 'message'
  | 'setGravity' | 'setSpeed' | 'setJump' | 'teleport' | 'setDimension'
  | 'toggleModule' | 'enableModule' | 'disableModule' | 'cameraShake' | 'colorAll'
  | 'addScore' | 'playSfx' | 'playMusic' | 'stopMusic' | 'setBpm' | 'win' | 'lose';

export interface Trigger {
  id: string;
  enabled: boolean;
  when: TriggerWhen;
  value: string;
  then: TriggerThen;
  arg: string;
}

export interface Cartridge {
  format: '4d-boy-cartridge';
  version: 2;
  name: string;
  createdAt?: string;
  updatedAt?: string;
  dimension: DimensionMode;
  modules?: Record<string, boolean>;
  world: WorldSettings;
  player: Player;
  objects: GameObject[];
  triggers: Trigger[];
  code: { language: string; source: string };
  audio?: AudioSettings;
}

export interface ModuleInfo {
  name: string;
  title: string;
  category: 'system' | 'gameplay' | 'tool' | 'visual';
  core: boolean;
  enabled: boolean;
}

export interface BotInfo {
  name: string;
  strategy: string;
  x: number; y: number; w: number; z: number;
  alive: boolean;
  won: boolean;
  coins: number;
  deaths: number;
}

export interface GameAPI {
  log(msg: string): void;
  time(): number;
  timeScale(v?: number): number;
  dimension(): DimensionMode;
  setDimension(mode: DimensionMode): void;
  modules(): ModuleInfo[];
  toggleModule(name: string, force?: boolean): boolean;
  player(): Player;
  objects(): GameObject[];
  find(idOrName: string): GameObject | null;
  setW(v: number): void;
  shiftW(d: number): void;
  setZ(v: number): void;
  rotateXW(deg: number): void;
  rotateZW(deg: number): void;
  spawn(type: string, props?: Partial<GameObject>): GameObject;
  destroy(idOrName: string): boolean;
  setProp(idOrName: string, key: string, val: unknown): boolean;
  spawnBot(strategy?: string): unknown;
  bots(): BotInfo[];
  cpus(): Array<{ name: string; behavior: string; x: number; y: number; w: number; z: number }>;
  playtest(opts?: { strategies?: string[]; speed?: number; timeout?: number }): { running: boolean } | null;
  playtestResult(): unknown;
  playSfx(name: string): void;
  playMusic(): void;
  stopMusic(): void;
  audio(): { bpm: number; steps: number; musicOn: boolean; sfxNames: string[]; imports: Array<{ name: string; duration: number }> };
  sfx(): { beep(freq: number, dur: number, type?: string, vol?: number): void };
  cameraFollow(v: boolean): void;
  cameraShake(mag: number): void;
  teleport(x: number, y: number): void;
  addScore(n: number): void;
  generateLevel(opts?: { difficulty?: string; length?: string; seed?: string }): unknown;
  win(text?: string): void;
  lose(text?: string): void;
}

// Example script hooks
export type OnStart = (game: GameAPI) => void;
export type OnUpdate = (game: GameAPI, dt: number) => void;
export type OnCollision = (game: GameAPI, player: Player, other: GameObject) => void;
export type OnCollect = (game: GameAPI, coin: GameObject) => void;
export type OnWin = (game: GameAPI) => void;
export type OnDeath = (game: GameAPI, reason: string) => void;
