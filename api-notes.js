/* 4D-BOY STUDIO quick notes for the "vcoding" mode
 * The engine executes JavaScript hooks live.
 * Other language modes are saved as templates in the cartridge JSON.
 *
 * JS hook signatures:
 *   function onStart(game) {}
 *   function onUpdate(game, dt) {}
 *   function onCollision(game, player, other) {}
 *   function onCollect(game, coin) {}
 *   function onWin(game) {}
 *
 * API:
 *   game.log(msg)
 *   game.time()
 *   game.player() -> object
 *   game.objects() -> array
 *   game.find(idOrName)
 *   game.setW(v) / game.shiftW(d)
 *   game.rotateXW(deg) / game.rotateZW(deg)
 *   game.spawn(type, props)
 *   game.destroy(idOrName)
 *   game.setProp(idOrName, key, val)
 *   game.cameraFollow(bool)
 *   game.win(text) / game.lose(text)
 */
