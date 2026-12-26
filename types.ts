// 4D-BOY STUDIO - TypeScript type definitions
// The runtime engine uses plain JavaScript (src/engine.js) for maximum browser compatibility.
// These types describe the cartridge format and engine API for TS/IDE users.

export type Vec4 = { x: number; y: number; z: number; w: number };

export type ObjectType = 'platform' | 'mover' | 'coin' | 'hazard' | 'goal' | 'decor';

export interface MoveConfig {
  axis: 'x' | 'y' | 'z' | 'w';
  from: number;
  to: number;
  speed: number;
  phase: number;
}

export interface GameObject {
  id: string;
  name: string;
  type: ObjectType;
  x: number; y: number; z: number; w: number;
  width: number; height: number; wSize: number;
  solid: boolean;
  color?: string;
  collected?: boolean;
  move?: MoveConfig;
}

export interface Player extends Vec4 {
  width: number;
  height: number;
  wSize: number;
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

export interface Trigger {
  id: string;
  enabled: boolean;
  when: 'onStart' | 'onCoin' | 'onHitHazard' | 'onReachX' | 'onReachY' | 'onWSlice' | 'onTimer' | 'onWin';
  value: string;
  then: 'rotateXW' | 'rotateZW' | 'setW' | 'shiftW' | 'spawn' | 'destroyType' | 'message' | 'setGravity' | 'win';
  arg: string;
}

export interface Cartridge {
  format: '4d-boy-cartridge';
  version: number;
  name: string;
  createdAt?: string;
  updatedAt?: string;
  world: WorldSettings;
  player: Player;
  objects: GameObject[];
  triggers: Trigger[];
  code: { language: string; source: string };
}

export interface GameAPI {
  log(msg: string): void;
  time(): number;
  player(): Player;
  objects(): GameObject[];
  find(idOrName: string): GameObject | null;
  setW(v: number): void;
  shiftW(d: number): void;
  rotateXW(deg: number): void;
  rotateZW(deg: number): void;
  spawn(type: string, props?: Partial<GameObject>): GameObject;
  destroy(idOrName: string): boolean;
  setProp(idOrName: string, key: string, val: unknown): boolean;
  cameraFollow(v: boolean): void;
  win(text?: string): void;
  lose(text?: string): void;
}

// Example script hooks
export type OnStart = (game: GameAPI) => void;
export type OnUpdate = (game: GameAPI, dt: number) => void;
export type OnCollision = (game: GameAPI, player: Player, other: GameObject) => void;
export type OnCollect = (game: GameAPI, coin: GameObject) => void;
export type OnWin = (game: GameAPI) => void;
