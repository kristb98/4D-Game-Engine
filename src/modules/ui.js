/* 4D-BOY STUDIO — UI module: all editor panels.
 * Hierarchy, inspector (incl. AI configs for CPU/Bot/Portal objects),
 * world settings, trigger builder, MODULES panel, dimension selector,
 * playtest panel, code editor, tabs and canvas mouse interaction.
 */
(function (global) {
  'use strict';
  var FourD = global.FourD;
  var M = global.Math4D;

  FourD.registerModule({
    name: 'ui',
    title: 'Editor UI',
    category: 'system',
    core: true,
    description: 'Hierarchy, inspector, triggers, modules panel, dimension selector, playtest panel, canvas input.',

    init: function (ctx) {
      var TYPE_LIST = ['platform', 'mover', 'coin', 'hazard', 'goal', 'decor', 'cpu', 'bot', 'portal'];

      // ---------------- hierarchy ----------------
      ctx.renderHierarchy = function () {
        var list = ctx.$('hierarchy');
        if (!list) return;
        var objs = ctx.getObjects();
        ctx.$('sceneCount').textContent = String(objs.length);
        var html = '<div class="h-item ' + (ctx.state.selectedId === '__player__' ? 'selected' : '') + '" data-sel="__player__">' +
          '<div class="h-icon player"></div>' +
          '<div class="h-name">Player</div>' +
          '<div class="h-w">' + FourD.dimensions.label() + '</div>' +
          '</div>';
        objs.forEach(function (o) {
          var sel = ctx.state.selectedId === o.id ? 'selected' : '';
          html += '<div class="h-item ' + sel + '" data-sel="' + o.id + '">' +
            '<div class="h-icon ' + ctx.escapeHtml(o.type) + '"></div>' +
            '<div class="h-name">' + ctx.escapeHtml(o.name || o.type) + '</div>' +
            '<div class="h-w">w' + ctx.fmt(ctx.num(o.w, 0), 1) + '</div>' +
            '</div>';
        });
        list.innerHTML = html;
        list.querySelectorAll('[data-sel]').forEach(function (el) {
          el.addEventListener('click', function () {
            ctx.state.selectedId = el.getAttribute('data-sel');
            ctx.renderHierarchy(); ctx.renderInspector();
          });
        });
      };

      // ---------------- inspector ----------------
      function section(title, content) {
        return '<div class="inspector-section"><div class="inspector-section-title">' + title + '</div>' + content + '</div>';
      }
      function grid(items) { return '<div class="inspector-grid">' + items.join('') + '</div>'; }
      function prop(lb, input, full) { return '<label class="prop' + (full ? ' full' : '') + '"><span>' + lb + '</span>' + input + '</label>'; }
      function numInput(id, val, step) { return '<input class="input" id="' + id + '" type="number" step="' + (step || 1) + '" value="' + val + '" />'; }
      function selInput(id, val, pairs) {
        return '<select class="input" id="' + id + '">' + pairs.map(function (p) {
          return '<option value="' + p[0] + '"' + (String(val) === String(p[0]) ? ' selected' : '') + '>' + p[1] + '</option>';
        }).join('') + '</select>';
      }

      ctx.renderInspector = function () {
        var el = ctx.$('inspector');
        var id = ctx.state.selectedId;
        if (!id) {
          el.innerHTML = '<div class="inspector-empty">Select an object to edit its properties.</div>';
          ctx.$('inspectorId').textContent = 'none';
          return;
        }
        if (id === '__player__') {
          var p = ctx.project.player;
          ctx.$('inspectorId').textContent = 'player';
          el.innerHTML =
            section('PLAYER', grid([
              prop('Name', '<input class="input" value="Player" disabled />', true),
              prop('X', numInput('p_x', p.x)),
              prop('Y', numInput('p_y', p.y)),
              prop('Z', numInput('p_z', p.z, 0.1)),
              prop('W', numInput('p_w', p.w, 0.1)),
              prop('Width', numInput('p_width', p.width, 1)),
              prop('Height', numInput('p_height', p.height, 1)),
              prop('W Size', numInput('p_wSize', p.wSize, 0.1)),
              prop('Z Size', numInput('p_zSize', p.zSize, 0.1))
            ])) +
            '<div class="small muted">Player collides on the world W slice (4D) and at its Z depth (3D). Z/W size = 4D/3D thickness.</div>';
          bindInspectorPlayer();
          return;
        }
        var o = ctx.findObjById(ctx.getObjects(), id);
        if (!o) { el.innerHTML = '<div class="inspector-empty">Object not found.</div>'; ctx.$('inspectorId').textContent = '?'; return; }
        ctx.$('inspectorId').textContent = o.type;

        var typeOpts = TYPE_LIST.map(function (t) {
          return '<option value="' + t + '"' + (o.type === t ? ' selected' : '') + '>' + t + '</option>';
        }).join('');

        var html = section('OBJECT', grid([
          prop('Name', '<input class="input" id="o_name" value="' + ctx.escapeHtml(o.name || '') + '" />', true),
          prop('Type', '<select class="input" id="o_type">' + typeOpts + '</select>'),
          prop('X', numInput('o_x', o.x)),
          prop('Y', numInput('o_y', o.y)),
          prop('Z', numInput('o_z', o.z, 0.1)),
          prop('W', numInput('o_w', o.w, 0.1)),
          prop('Width', numInput('o_width', o.width, 1)),
          prop('Height', numInput('o_height', o.height, 1)),
          prop('W Size', numInput('o_wSize', o.wSize, 0.1)),
          prop('Z Size', numInput('o_zSize', o.zSize, 0.1)),
          prop('Solid', selInput('o_solid', o.solid, [['true', 'true'], ['false', 'false']]))
        ]));

        if (o.type === 'mover' && o.move) {
          html += section('MOVER (4D)', grid([
            prop('Axis', selInput('m_axis', o.move.axis, [['w', 'W (4D)'], ['x', 'X'], ['y', 'Y'], ['z', 'Z']])),
            prop('From', numInput('m_from', o.move.from, 0.1)),
            prop('To', numInput('m_to', o.move.to, 0.1)),
            prop('Speed', numInput('m_speed', o.move.speed, 0.1)),
            prop('Phase', numInput('m_phase', o.move.phase, 0.1))
          ])) + '<div class="small muted">Mover animates along an axis. Use W axis for real 4D moving platforms.</div>';
        }

        if (o.type === 'cpu') {
          if (!o.ai) o.ai = { behavior: 'patrol', speed: 80, range: 140, aggro: 200, jumps: true, kill: true };
          html += section('CPU AI', grid([
            prop('Behavior', selInput('c_behavior', o.ai.behavior, [
              ['patrol', 'Patrol'], ['chase', 'Chase player'], ['guard', 'Guard + lunge'], ['wander', 'Wander']
            ])),
            prop('Speed', numInput('c_speed', o.ai.speed, 5)),
            prop('Range', numInput('c_range', o.ai.range, 10)),
            prop('Aggro', numInput('c_aggro', o.ai.aggro, 10)),
            prop('Jumps', selInput('c_jumps', o.ai.jumps, [['true', 'true'], ['false', 'false']])),
            prop('Kills', selInput('c_kill', o.ai.kill, [['true', 'true'], ['false', 'false']]))
          ])) + '<div class="small muted">CPU enemies respect the dimension mode: in 4D they only threaten entities whose W slice overlaps theirs.</div>';
        }

        if (o.type === 'bot') {
          if (!o.ai) o.ai = { strategy: 'greedy', speed: 200 };
          html += section('BOT RUNNER', grid([
            prop('Strategy', selInput('b_strategy', o.ai.strategy, [
              ['greedy', 'Greedy'], ['cautious', 'Cautious'], ['random', 'Random']
            ])),
            prop('Max Speed', numInput('b_speed', o.ai.speed, 10))
          ])) + '<div class="small muted">Spawns an AI runner at this position when the game starts. The bot navigates W slices (4D) and Z depth (3D) on its own.</div>';
        }

        if (o.type === 'portal') {
          if (!o.portal) o.portal = { toW: 1, rotXW: 0 };
          html += section('W PORTAL', grid([
            prop('To W', numInput('p_toW', o.portal.toW, 0.1)),
            prop('Rot XW ±°', numInput('p_rot', o.portal.rotXW, 5))
          ])) + '<div class="small muted">Teleports the player\'s W slice on touch (4D only).</div>';
        }

        html += '<div class="inspector-actions">' +
          '<button class="btn btn-small" id="btnDup">DUPLICATE</button>' +
          '<button class="btn btn-small btn-danger" id="btnDel">DELETE</button>' +
          '</div>';
        el.innerHTML = html;
        bindInspectorObject(o);
      };

      function bindInspectorPlayer() {
        var p = ctx.project.player;
        ctx.bindNum('p_x', function (v) { p.x = v; });
        ctx.bindNum('p_y', function (v) { p.y = v; });
        ctx.bindNum('p_z', function (v) { p.z = v; });
        ctx.bindNum('p_w', function (v) { p.w = v; });
        ctx.bindNum('p_width', function (v) { p.width = Math.max(8, v); });
        ctx.bindNum('p_height', function (v) { p.height = Math.max(8, v); });
        ctx.bindNum('p_wSize', function (v) { p.wSize = Math.max(0.1, v); });
        ctx.bindNum('p_zSize', function (v) { p.zSize = Math.max(0.1, v); });
      }

      function bindInspectorObject(o) {
        ctx.bindStr('o_name', function (v) { o.name = v; ctx.renderHierarchy(); });
        ctx.bindStr('o_type', function (v) {
          o.type = v;
          o.solid = (v === 'platform' || v === 'mover');
          o.color = ctx.TYPE_COLORS[v] || '#306230';
          if (v === 'cpu' && !o.ai) o.ai = { behavior: 'patrol', speed: 80, range: 140, aggro: 200, jumps: true, kill: true };
          if (v === 'bot' && !o.ai) o.ai = { strategy: 'greedy', speed: 200 };
          if (v === 'portal' && !o.portal) o.portal = { toW: 1, rotXW: 0 };
          ctx.renderHierarchy(); ctx.renderInspector();
        });
        ctx.bindNum('o_x', function (v) { o.x = v; });
        ctx.bindNum('o_y', function (v) { o.y = v; });
        ctx.bindNum('o_z', function (v) { o.z = v; });
        ctx.bindNum('o_w', function (v) { o.w = v; ctx.renderHierarchy(); });
        ctx.bindNum('o_width', function (v) { o.width = Math.max(4, v); });
        ctx.bindNum('o_height', function (v) { o.height = Math.max(4, v); });
        ctx.bindNum('o_wSize', function (v) { o.wSize = Math.max(0.1, v); });
        ctx.bindNum('o_zSize', function (v) { o.zSize = Math.max(0.1, v); });
        ctx.bindStr('o_solid', function (v) { o.solid = (v === 'true'); });

        if (o.type === 'mover' && o.move) {
          ctx.bindStr('m_axis', function (v) { o.move.axis = v; });
          ctx.bindNum('m_from', function (v) { o.move.from = v; });
          ctx.bindNum('m_to', function (v) { o.move.to = v; });
          ctx.bindNum('m_speed', function (v) { o.move.speed = v; });
          ctx.bindNum('m_phase', function (v) { o.move.phase = v; });
        }
        if (o.type === 'cpu' && o.ai) {
          ctx.bindStr('c_behavior', function (v) { o.ai.behavior = v; });
          ctx.bindNum('c_speed', function (v) { o.ai.speed = v; });
          ctx.bindNum('c_range', function (v) { o.ai.range = v; });
          ctx.bindNum('c_aggro', function (v) { o.ai.aggro = v; });
          ctx.bindStr('c_jumps', function (v) { o.ai.jumps = (v === 'true'); });
          ctx.bindStr('c_kill', function (v) { o.ai.kill = (v === 'true'); });
        }
        if (o.type === 'bot' && o.ai) {
          ctx.bindStr('b_strategy', function (v) { o.ai.strategy = v; });
          ctx.bindNum('b_speed', function (v) { o.ai.speed = v; });
        }
        if (o.type === 'portal' && o.portal) {
          ctx.bindNum('p_toW', function (v) { o.portal.toW = v; });
          ctx.bindNum('p_rot', function (v) { o.portal.rotXW = v; });
        }

        var dup = ctx.$('btnDup'); if (dup) dup.addEventListener('click', ctx.duplicateSelected);
        var del = ctx.$('btnDel'); if (del) del.addEventListener('click', ctx.deleteSelected);
      }

      // ---------------- world panel ----------------
      ctx.syncWorldUI = function () {
        var w = ctx.getWorld();
        var set = function (id, v) { var elx = ctx.$(id); if (elx) elx.value = v; };
        set('setGravity', ctx.num(w.gravity, 1500));
        set('setSpeed', ctx.num(w.moveSpeed, 220));
        set('setJump', ctx.num(w.jumpVelocity, 620));
        set('setWRange', ctx.num(w.wRange, 2));
        set('setWSlice', ctx.fmt(ctx.num(w.wSlice, 0), 2));
        set('setRotXW', Math.round(ctx.num(w.rotXW, 0)));
        set('setRotZW', Math.round(ctx.num(w.rotZW, 0)));
        set('setWPull', ctx.num(w.wPull, 0.65));
      };

      ctx.bindWorldUI = function () {
        ctx.bindNum('setGravity', function (v) { ctx.project.world.gravity = v; });
        ctx.bindNum('setSpeed', function (v) { ctx.project.world.moveSpeed = v; });
        ctx.bindNum('setJump', function (v) { ctx.project.world.jumpVelocity = v; });
        ctx.bindNum('setWRange', function (v) { ctx.project.world.wRange = Math.max(0.5, v); });
        ctx.bindNum('setWSlice', function (v) { ctx.project.world.wSlice = v; });
        ctx.bindNum('setRotXW', function (v) { ctx.project.world.rotXW = v; });
        ctx.bindNum('setRotZW', function (v) { ctx.project.world.rotZW = v; });
        ctx.bindNum('setWPull', function (v) { ctx.project.world.wPull = ctx.clamp(v, 0, 1); });
      };

      // ---------------- dimension selector ----------------
      ctx.renderDimensions = function () {
        var wrap = ctx.$('dimensionBtns');
        if (!wrap) return;
        var modes = FourD.dimensions.modes;
        wrap.innerHTML = Object.keys(modes).map(function (k) {
          var m = modes[k];
          var active = FourD.dimensions.mode() === k;
          return '<button class="dim-btn' + (active ? ' active' : '') + '" data-dim="' + k + '" title="' + m.description + '">' +
            '<span class="dim-btn-label">' + m.label + '</span>' +
            '<span class="dim-btn-sub">' + m.axes.length + ' axis' + (m.axes.length === 1 ? '' : 'es') + '</span>' +
            '</button>';
        }).join('');
        wrap.querySelectorAll('[data-dim]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            FourD.dimensions.setMode(btn.getAttribute('data-dim'));
            ctx.renderDimensions();
          });
        });
        var info = ctx.$('dimensionInfo');
        if (info) {
          var c = FourD.dimensions.config();
          info.innerHTML = '<b>' + c.label + '</b> — ' + c.description;
        }
        var sliderRow = ctx.$('wSliceField');
        if (sliderRow) sliderRow.style.opacity = FourD.dimensions.wControls() ? '1' : '0.35';
        // Game Boy B-button label follows the active dimension
        var bLabel = ctx.$('btnBLabel');
        if (bLabel) {
          bLabel.textContent = FourD.dimensions.wControls() ? 'W- (B)' : (FourD.dimensions.zControls() ? 'Z- (B)' : '— (B)');
        }
      };
      FourD.events.on('dimension:change', function () {
        ctx.renderDimensions();
        ctx.renderHierarchy();
      });

      // ---------------- modules panel ----------------
      ctx.renderModules = function () {
        var el = ctx.$('modulesList');
        if (!el) return;
        var mods = ctx.registry.list();
        var mc = ctx.$('moduleCount');
        if (mc) mc.textContent = mods.filter(function (m) { return m.enabled; }).length + '/' + mods.length;
        el.innerHTML = mods.map(function (m) {
          return '<label class="module-item' + (m.core ? ' core' : '') + '">' +
            '<input type="checkbox" data-mod="' + m.name + '"' + (m.enabled ? ' checked' : '') + (m.core ? ' disabled' : '') + ' />' +
            '<span class="module-dot ' + m.category + (m.enabled ? ' on' : '') + '"></span>' +
            '<span class="module-text"><b>' + ctx.escapeHtml(m.title) + '</b>' +
            '<span class="module-desc">' + ctx.escapeHtml(m.description) + '</span></span>' +
            (m.core ? '<span class="module-tag">CORE</span>' : '') +
            '</label>';
        }).join('');
        el.querySelectorAll('[data-mod]').forEach(function (chk) {
          chk.addEventListener('change', function () {
            ctx.registry.setEnabled(chk.getAttribute('data-mod'), chk.checked);
            ctx.renderModules();
          });
        });
      };
      FourD.events.on('module:toggle', function () { ctx.renderModules(); });

      // ---------------- triggers UI ----------------
      ctx.renderTriggers = function () {
        var el = ctx.$('triggersList');
        if (!el) return;
        var list = ctx.project.triggers || [];
        if (!list.length) {
          el.innerHTML = '<div class="muted small">No triggers yet. Add one above (Geometry-Dash-style logic).</div>';
          return;
        }
        var whenLabels = {}, thenLabels = {};
        ctx.TRIGGER_WHENS.forEach(function (p) { whenLabels[p[0]] = p[1]; });
        ctx.TRIGGER_THENS.forEach(function (p) { thenLabels[p[0]] = p[1]; });
        el.innerHTML = list.map(function (t) {
          return '<div class="trigger-item ' + (t.enabled ? '' : 'disabled') + '">' +
            '<div class="trigger-text"><b>WHEN</b> ' + ctx.escapeHtml(whenLabels[t.when] || t.when) + (t.value ? ' <b>=</b> ' + ctx.escapeHtml(String(t.value)) : '') +
            ' &nbsp;<b>THEN</b> ' + ctx.escapeHtml(thenLabels[t.then] || t.then) + (t.arg ? ' <b>→</b> ' + ctx.escapeHtml(String(t.arg)) : '') + '</div>' +
            '<div class="trigger-actions">' +
            '<button class="btn btn-small" data-tog="' + t.id + '">' + (t.enabled ? 'ON' : 'OFF') + '</button>' +
            '<button class="btn btn-small btn-danger" data-deltrig="' + t.id + '">X</button>' +
            '</div></div>';
        }).join('');
        el.querySelectorAll('[data-tog]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-tog');
            list.forEach(function (t) { if (t.id === id) t.enabled = !t.enabled; });
            ctx.renderTriggers(); ctx.saveToStorage();
          });
        });
        el.querySelectorAll('[data-deltrig]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var id = btn.getAttribute('data-deltrig');
            ctx.project.triggers = list.filter(function (t) { return t.id !== id; });
            ctx.renderTriggers(); ctx.saveToStorage();
          });
        });
      };

      function fillSelect(id, pairs) {
        var sel = ctx.$(id);
        if (!sel) return;
        sel.innerHTML = pairs.map(function (p) {
          return '<option value="' + p[0] + '">' + p[1] + '</option>';
        }).join('');
      }

      // ---------------- playtest panel wiring ----------------
      function setupPlaytestUI() {
        var run = ctx.$('btnRunTest');
        if (run) run.addEventListener('click', function () {
          var strat = ctx.$('ptStrategy').value;
          var strategies = strat === 'all' ? ['greedy', 'cautious', 'random'] : [strat];
          ctx.playtest.run({
            strategies: strategies,
            speed: ctx.num(ctx.$('ptSpeed').value, 8),
            timeout: ctx.num(ctx.$('ptTimeout').value, 30)
          });
        });
        var abort = ctx.$('btnAbortTest');
        if (abort) abort.addEventListener('click', function () { ctx.playtest.abort(); });
        if (ctx.playtest) ctx.playtest.renderUI();
      }

      // ---------------- tabs ----------------
      ctx.setupTabs = function () {
        document.querySelectorAll('[data-tab]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            var tab = btn.getAttribute('data-tab');
            document.querySelectorAll('[data-tab]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-tab') === tab); });
            document.querySelectorAll('.tab-pane').forEach(function (p) { p.classList.toggle('active', p.id === 'tab-' + tab); });
            if (tab === 'cartridge') ctx.refreshJsonPreview();
            if (tab === 'audio' && ctx.audio) ctx.audio.renderAudioTab();
            if (tab === 'ai' && ctx.audio) ctx.audio.renderAiTab();
          });
        });
        document.querySelectorAll('[data-view]').forEach(function (btn) {
          btn.addEventListener('click', function () {
            ctx.state.view = btn.getAttribute('data-view');
            document.querySelectorAll('[data-view]').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-view') === ctx.state.view); });
          });
        });
      };

      ctx.refreshJsonPreview = function () {
        ctx.syncProjectFromUI();
        var el = ctx.$('jsonPreview');
        if (el) el.value = JSON.stringify(ctx.project, null, 2);
      };

      ctx.syncProjectFromUI = function () {
        var nameEl = ctx.$('projectName');
        if (nameEl) ctx.project.name = nameEl.value || ctx.project.name;
        var langEl = ctx.$('codeLang');
        if (langEl) ctx.project.code.language = langEl.value;
        var codeEl = ctx.$('codeEditor');
        if (codeEl) ctx.project.code.source = codeEl.value;
      };

      ctx.syncAllUI = function () {
        ctx.$('projectName').value = ctx.project.name || '';
        ctx.$('codeLang').value = ctx.project.code.language || 'javascript';
        ctx.$('codeEditor').value = ctx.project.code.source || ctx.Templates.javascript;
        ctx.$('chkHitboxes').checked = !!ctx.state.showHitboxes;
        ctx.$('chkGrid').checked = !!ctx.state.showGrid;
        ctx.$('chkGhosts').checked = !!ctx.state.showGhosts;
        ctx.syncWorldUI();
        ctx.renderHierarchy();
        ctx.renderInspector();
        ctx.renderTriggers();
        ctx.renderModules();
        ctx.renderDimensions();
        ctx.refreshJsonPreview();
        ctx.updatePlayButtons();
      };

      // ---------------- canvas mouse ----------------
      ctx.setupCanvasInput = function () {
        var screen = ctx.$('screen');
        screen.addEventListener('mousedown', function (e) {
          var rect = screen.getBoundingClientRect();
          var mx = (e.clientX - rect.left) * (screen.width / rect.width);
          var my = (e.clientY - rect.top) * (screen.height / rect.height);
          handlePointerDown(mx, my);
        });
        window.addEventListener('mousemove', function (e) {
          if (!ctx.state.mouse.down) return;
          var rect = screen.getBoundingClientRect();
          var mx = (e.clientX - rect.left) * (screen.width / rect.width);
          var my = (e.clientY - rect.top) * (screen.height / rect.height);
          handlePointerMove(mx, my);
        });
        window.addEventListener('mouseup', function () {
          ctx.state.mouse.down = false; ctx.state.mouse.dragging = false; ctx.state.mouse.dragId = null;
        });
      };

      function handlePointerDown(mx, my) {
        ctx.state.mouse.down = true;
        var ds = ctx.getDrawState();
        var cam = ds.camera;
        var view = ctx.state.view;
        var vw = screen().width;
        if (view === 'split') { vw = screen().width / 2; if (mx > vw) return; }
        var wx = mx + cam.x, wy = my + cam.y;

        var hit = null, hitPos = null;
        for (var i = ds.objects.length - 1; i >= 0; i--) {
          var o = ds.objects[i];
          if (o.collected || o._dead) continue;
          var pos = ctx.getActivePos(o, ds.world);
          if (wx >= pos.x && wx <= pos.x + o.width && wy >= pos.y && wy <= pos.y + o.height) { hit = o; hitPos = pos; break; }
        }
        var p = ds.player;
        if (!hit && wx >= p.x && wx <= p.x + p.width && wy >= p.y && wy <= p.y + p.height) {
          ctx.state.selectedId = '__player__';
          ctx.state.mouse.dragging = true;
          ctx.state.mouse.dragId = '__player__';
          ctx.state.mouse.dragOffX = wx - p.x;
          ctx.state.mouse.dragOffY = wy - p.y;
          ctx.renderHierarchy(); ctx.renderInspector();
          return;
        }
        if (hit) {
          ctx.state.selectedId = hit.id;
          ctx.state.mouse.dragging = true;
          ctx.state.mouse.dragId = hit.id;
          ctx.state.mouse.dragOffX = wx - hitPos.x;
          ctx.state.mouse.dragOffY = wy - hitPos.y;
          ctx.renderHierarchy(); ctx.renderInspector();
        } else {
          ctx.state.selectedId = null;
          ctx.state.mouse.dragging = false;
          ctx.renderHierarchy(); ctx.renderInspector();
        }
      }

      function handlePointerMove(mx, my) {
        if (!ctx.state.mouse.dragging || !ctx.state.mouse.dragId) return;
        if (ctx.state.mode === 'play') return;
        var ds = ctx.getDrawState();
        var wx = mx + ds.camera.x, wy = my + ds.camera.y;
        if (ctx.state.mouse.dragId === '__player__') {
          ctx.project.player.x = Math.round((wx - ctx.state.mouse.dragOffX) / 4) * 4;
          ctx.project.player.y = Math.round((wy - ctx.state.mouse.dragOffY) / 4) * 4;
          ctx.renderInspector();
          ctx.saveToStorage();
          return;
        }
        var o = ctx.findObjById(ctx.project.objects, ctx.state.mouse.dragId);
        if (!o) return;
        o.x = Math.round((wx - ctx.state.mouse.dragOffX) / 4) * 4;
        o.y = Math.round((wy - ctx.state.mouse.dragOffY) / 4) * 4;
        if (ctx.state.selectedId === o.id) {
          var ox = ctx.$('o_x'), oy = ctx.$('o_y');
          if (ox) ox.value = o.x;
          if (oy) oy.value = o.y;
        }
        ctx.saveToStorage();
      }

      function screen() { return ctx.$('screen'); }

      // ---------------- code editor ----------------
      function setupCodeUI() {
        var apply = ctx.$('btnApplyCode');
        if (apply) apply.addEventListener('click', function () {
          ctx.syncProjectFromUI();
          ctx.compileScript();
          ctx.saveToStorage();
          if (ctx.script.ok) ctx.setStatus('Script compiled.');
          else if (ctx.project.code.language !== 'javascript') ctx.setStatus('Template saved (non-JS mode).');
          else ctx.setStatus('Script error. See console.');
        });
        var reset = ctx.$('btnResetCode');
        if (reset) reset.addEventListener('click', function () {
          var lang = ctx.$('codeLang').value;
          ctx.$('codeEditor').value = ctx.Templates[lang] || ctx.Templates.javascript;
          ctx.project.code.source = ctx.$('codeEditor').value;
          ctx.project.code.language = lang;
          ctx.saveToStorage();
          ctx.log('Code template reset for ' + lang, 'sys');
        });
        var langSel = ctx.$('codeLang');
        if (langSel) langSel.addEventListener('change', function () {
          var lang = langSel.value;
          ctx.project.code.language = lang;
          if (ctx.Templates[lang] && (!ctx.$('codeEditor').value.trim() || confirm('Replace editor with ' + lang + ' template? (Cancel keeps current text)'))) {
            ctx.$('codeEditor').value = ctx.Templates[lang];
            ctx.project.code.source = ctx.$('codeEditor').value;
          }
          ctx.saveToStorage();
          ctx.log('Language mode: ' + lang, 'sys');
        });
        var editor = ctx.$('codeEditor');
        if (editor) editor.addEventListener('input', function () { ctx.project.code.source = editor.value; });
      }

      // build trigger WHEN/THEN selects + playtest/code panels.
      // Called during registry.initAll (DOM is parsed — scripts load at body end,
      // and triggers/playtest modules init before this one).
      fillSelect('trigWhen', ctx.TRIGGER_WHENS);
      fillSelect('trigThen', ctx.TRIGGER_THENS);
      setupPlaytestUI();
      setupCodeUI();

      ctx.renderConsole = function () {
        var el = ctx.$('console');
        if (!el) return;
        el.innerHTML = ctx.state.logs.map(function (e) {
          var cls = e.type === 'error' ? 'error' : e.type === 'warn' ? 'warn' : e.type === 'ok' ? 'ok' : e.type === 'sys' ? 'sys' : '';
          return '<div class="log-line ' + cls + '">[' + ctx.escapeHtml(e.t) + '] ' + ctx.escapeHtml(e.msg) + '</div>';
        }).join('');
        el.scrollTop = el.scrollHeight;
      };
    }
  });
})(window);
