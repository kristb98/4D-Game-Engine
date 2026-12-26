/* 4D-BOY STUDIO quick notes for the "vcoding" mode (modular engine v2)
 * The engine executes JavaScript hooks live.
 * Other language modes are saved as templates in the cartridge JSON.
 *
 * JS hook signatures:
 *   function onStart(game) {}
 *   function onUpdate(game, dt) {}
 *   function onCollision(game, player, other) {}
 *   function onCollect(game, coin) {}
 *   function onWin(game) {}
 *   function onDeath(game, reason) {}
 *
 * API:
 *   game.log(msg)
 *   game.time() / game.timeScale(v)
 *   game.dimension() / game.setDimension('2d'|'2.5d'|'3d'|'4d')
 *   game.modules() / game.toggleModule(name)
 *   game.player() -> object
 *   game.objects() -> array
 *   game.find(idOrName)
 *   game.setW(v) / game.shiftW(d) / game.setZ(v)
 *   game.rotateXW(deg) / game.rotateZW(deg)
 *   game.spawn(type, props) / game.destroy(n)
 *   game.setProp(id, key, val)
 *   game.spawnBot(strategy) / game.bots() / game.cpus()
 *   game.playtest() / game.playtestResult()
 *   game.playSfx(name) / game.playMusic() / game.stopMusic()
 *   game.audio() -> {bpm, steps, sfxNames, imports}
 *   game.sfx().beep(freq, dur)
 *   game.cameraFollow(bool) / game.cameraShake(px)
 *   game.teleport(x, y) / game.addScore(n)
 *   game.win(text) / game.lose(text)
 *   game.generateLevel({difficulty, length, seed})
 */
