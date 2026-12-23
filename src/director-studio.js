'use strict';
(() => {
  const KEY = 'pwDirectorProjectsV1';
  const ACTIVE = 'pwDirectorActiveV1';
  const text = (value, max = 1200) => typeof value === 'string' ? value.trim().slice(0, max) : '';
  const id = () => 'ds-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  const shotDefaults = () => ({
    id: id(), name: '新镜头', size: '全身', angle: '平视', lens: '50mm',
    pose: '', action: '', notes: '',
  });
  function createProject(name = '未命名导演项目') {
    const scene = {
      id: id(), name: '场景 01', location: '', environment: '',
      shots: [shotDefaults()],
    };
    return {
      version: 1, id: id(), name: text(name, 80) || '未命名导演项目',
      brief: '', character: { name: '', identity: '', outfit: '', palette: '', lighting: '' },
      scenes: [scene], createdAt: Date.now(), updatedAt: Date.now(),
    };
  }
  function normalizeProject(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    let shotBudget = 200;
    const scenes = (Array.isArray(raw.scenes) ? raw.scenes : []).slice(0, 50).map((scene, i) => {
      if (!scene || typeof scene !== 'object' || shotBudget <= 0) return null;
      const shots = (Array.isArray(scene.shots) ? scene.shots : []).slice(0, Math.min(100, shotBudget)).map(shot => {
        if (!shot || typeof shot !== 'object') return null;
        return {
          id: text(shot.id, 80) || id(), name: text(shot.name, 80) || '未命名镜头',
          size: text(shot.size, 40) || '全身', angle: text(shot.angle, 60) || '平视',
          lens: text(shot.lens, 40), pose: text(shot.pose, 500), action: text(shot.action, 500),
          notes: text(shot.notes, 1200),
        };
      }).filter(Boolean);
      const normalizedShots = shots.length ? shots : [shotDefaults()];
      shotBudget -= normalizedShots.length;
      return {
        id: text(scene.id, 80) || id(), name: text(scene.name, 80) || '场景 ' + String(i + 1).padStart(2, '0'),
        location: text(scene.location, 160), environment: text(scene.environment, 500),
        shots: normalizedShots,
      };
    }).filter(Boolean);
    if (!scenes.length) scenes.push({ id: id(), name: '场景 01', location: '', environment: '', shots: [shotDefaults()] });
    const c = raw.character && typeof raw.character === 'object' ? raw.character : {};
    return {
      version: 1, id: text(raw.id, 80) || id(), name: text(raw.name, 80) || '未命名导演项目',
      brief: text(raw.brief, 1600),
      character: {
        name: text(c.name, 100), identity: text(c.identity, 900), outfit: text(c.outfit, 700),
        palette: text(c.palette, 240), lighting: text(c.lighting, 360),
      },
      scenes, createdAt: Number(raw.createdAt) || Date.now(), updatedAt: Number(raw.updatedAt) || Date.now(),
    };
  }
  function composeShotPrompt(project, scene, shot) {
    const p = normalizeProject(project);
    if (!p || !scene || !shot) return '';
    const lines = [
      'DIRECTOR SHOT BRIEF / 导演镜头指令',
      '项目名称：' + p.name,
      p.brief && '项目基调：' + p.brief,
      p.character.name && '人物身份：' + p.character.name,
      p.character.identity && '人物一致性：' + p.character.identity,
      p.character.outfit && '服装连续性：' + p.character.outfit,
      p.character.palette && '统一配色：' + p.character.palette,
      p.character.lighting && '统一光影：' + p.character.lighting,
      '场景：' + scene.name,
      scene.location && '地点：' + scene.location,
      scene.environment && '场景氛围：' + scene.environment,
      '当前镜头：' + shot.name,
      '景别：' + shot.size,
      '机位与角度：' + shot.angle,
      shot.lens && '镜头语言：' + shot.lens,
      shot.pose && '人物姿势：' + shot.pose,
      shot.action && '动作与情绪：' + shot.action,
      shot.notes && '导演备注：' + shot.notes,
      '连续性要求：保持同一人物身份、面部特征、年龄感、肤色、身材比例、发型、服装、配饰、色彩体系与场景光线；只改变当前镜头明确指定的姿势、动作、景别和机位。画面只呈现当前单一镜头，不生成分镜拼图或多格排版。',
    ].filter(Boolean);
    return lines.join('\n').slice(0, 6000);
  }
  function composeShotPack(project) {
    const p = normalizeProject(project);
    if (!p) return '';
    const lines = [
      '# ' + p.name + '｜导演分镜提示词包',
      '',
      p.brief && '> 项目基调：' + p.brief,
      '',
      '镜头总数：' + p.scenes.reduce((count, scene) => count + scene.shots.length, 0),
      '',
    ].filter(line => line !== false);
    p.scenes.forEach((scene, sceneIndex) => {
      lines.push('## 场景 ' + String(sceneIndex + 1).padStart(2, '0') + '｜' + scene.name);
      if (scene.location) lines.push('地点：' + scene.location);
      if (scene.environment) lines.push('环境：' + scene.environment);
      lines.push('');
      scene.shots.forEach((shot, shotIndex) => {
        lines.push('### 镜头 ' + String(shotIndex + 1).padStart(2, '0') + '｜' + shot.name);
        lines.push('');
        lines.push(composeShotPrompt(p, scene, shot));
        lines.push('');
        lines.push('---');
        lines.push('');
      });
    });
    return lines.join('\n').slice(0, 1300000);
  }
  function moveShot(scene, shotId, offset) {
    if (!scene || !Array.isArray(scene.shots) || (offset !== -1 && offset !== 1)) return false;
    const index = scene.shots.findIndex(shot => shot.id === shotId);
    const next = index + offset;
    if (index < 0 || next < 0 || next >= scene.shots.length) return false;
    [scene.shots[index], scene.shots[next]] = [scene.shots[next], scene.shots[index]];
    return true;
  }
  window.PoseWearDirector = { createProject, normalizeProject, composeShotPrompt, composeShotPack, moveShot };

  const root = document.getElementById('directorStudio');
  if (!root) return;
  const $ = selector => root.querySelector(selector);
  const safeRead = () => {
    try {
      const parsed = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(parsed) ? parsed.map(normalizeProject).filter(Boolean).slice(0, 20) : [];
    } catch { return []; }
  };
  let projects = safeRead();
  if (!projects.length) projects = [createProject()];
  let activeId = projects[0].id;
  try { activeId = text(localStorage.getItem(ACTIVE), 80) || activeId; } catch {}
  if (!projects.some(project => project.id === activeId)) activeId = projects[0].id;
  let activeSceneId = activeProject().scenes[0].id;
  let activeShotId = activeProject().scenes[0].shots[0].id;
  let dirty = false;
  let saveTimer;
  const activeProject = () => projects.find(p => p.id === activeId) || projects[0];
  const activeScene = () => activeProject().scenes.find(s => s.id === activeSceneId) || activeProject().scenes[0];
  const activeShot = () => activeScene().shots.find(s => s.id === activeShotId) || activeScene().shots[0];
  const setValue = (selector, value) => { const el = $(selector); if (el) el.value = value || ''; };
  function persist() {
    try {
      const p = activeProject();
      p.updatedAt = Date.now();
      localStorage.setItem(KEY, JSON.stringify(projects.slice(-20)));
      localStorage.setItem(ACTIVE, p.id);
      dirty = false;
      $('#dsSaveState').textContent = '已保存在本机';
    } catch {
      $('#dsSaveState').textContent = '保存失败：浏览器存储空间不足';
    }
  }
  function scheduleSave() {
    dirty = true;
    $('#dsSaveState').textContent = '正在保存…';
    clearTimeout(saveTimer);
    saveTimer = setTimeout(persist, 180);
  }
  function makeButton(label, className, attrs = {}) {
    const button = document.createElement('button');
    button.type = 'button'; button.textContent = label;
    if (className) button.className = className;
    Object.entries(attrs).forEach(([key, value]) => button.setAttribute(key, value));
    return button;
  }
  function renderProjectOptions() {
    const select = $('#dsProjectSelect');
    select.replaceChildren();
    projects.forEach(p => {
      const option = document.createElement('option');
      option.value = p.id; option.textContent = p.name;
      select.append(option);
    });
    select.value = activeId;
  }
  function renderStoryboard() {
    const board = $('#dsStoryboard');
    board.replaceChildren();
    const project = activeProject();
    let total = 0;
    project.scenes.forEach((scene, sceneIndex) => {
      const group = document.createElement('section');
      group.className = 'ds-story-group';
      const heading = document.createElement('div');
      heading.className = 'ds-story-group-head';
      const name = document.createElement('b');
      name.textContent = String(sceneIndex + 1).padStart(2, '0') + ' / ' + scene.name;
      const detail = document.createElement('small');
      detail.textContent = scene.shots.length + ' 镜头' + (scene.location ? ' · ' + scene.location : '');
      heading.append(name, detail);
      const strip = document.createElement('div');
      strip.className = 'ds-story-strip';
      strip.setAttribute('role', 'list');
      scene.shots.forEach((shot, shotIndex) => {
        total += 1;
        const active = scene.id === activeSceneId && shot.id === activeShotId;
        const card = document.createElement('article');
        card.className = 'ds-story-card' + (active ? ' is-active' : '');
        card.setAttribute('role', 'listitem');
        const select = makeButton('', 'ds-story-select', {
          'data-scene-id': scene.id, 'data-story-shot': shot.id, 'aria-pressed': String(active),
        });
        const number = document.createElement('span');
        number.className = 'ds-story-number';
        number.textContent = 'SCENE ' + String(sceneIndex + 1).padStart(2, '0') + ' / SHOT ' + String(shotIndex + 1).padStart(2, '0');
        const title = document.createElement('strong');
        title.textContent = shot.name;
        const meta = document.createElement('span');
        meta.className = 'ds-story-meta';
        meta.textContent = [shot.size, shot.angle, shot.lens].filter(Boolean).join(' · ');
        const description = document.createElement('span');
        description.className = 'ds-story-description';
        description.textContent = [shot.pose, shot.action].filter(Boolean).join(' / ') || '待补充姿势、动作与情绪';
        select.append(number, title, meta, description);
        const actions = document.createElement('div');
        actions.className = 'ds-story-actions';
        const earlier = makeButton('←', 'ds-story-move', {
          'data-scene-id': scene.id, 'data-story-shot': shot.id, 'data-story-move': '-1',
          'aria-label': '镜头前移', title: '向前移动镜头',
        });
        const later = makeButton('→', 'ds-story-move', {
          'data-scene-id': scene.id, 'data-story-shot': shot.id, 'data-story-move': '1',
          'aria-label': '镜头后移', title: '向后移动镜头',
        });
        earlier.disabled = shotIndex === 0;
        later.disabled = shotIndex === scene.shots.length - 1;
        actions.append(earlier, later);
        card.append(select, actions);
        strip.append(card);
      });
      group.append(heading, strip);
      board.append(group);
    });
    $('#dsBoardSummary').textContent = project.scenes.length + ' 个场景 · ' + total + ' 个镜头';
  }
  function renderLists() {
    const sceneList = $('#dsSceneList'), shotList = $('#dsShotList');
    sceneList.replaceChildren(); shotList.replaceChildren();
    activeProject().scenes.forEach((scene, index) => {
      const btn = makeButton((String(index + 1).padStart(2, '0')) + '  ' + scene.name, 'ds-list-item' + (scene.id === activeSceneId ? ' is-active' : ''), { 'data-scene-id': scene.id });
      const count = document.createElement('small'); count.textContent = scene.shots.length + ' 镜头'; btn.append(count);
      sceneList.append(btn);
    });
    activeScene().shots.forEach((shot, index) => {
      const btn = makeButton((String(index + 1).padStart(2, '0')) + '  ' + shot.name, 'ds-list-item ds-shot-item' + (shot.id === activeShotId ? ' is-active' : ''), { 'data-shot-id': shot.id });
      const meta = document.createElement('small'); meta.textContent = [shot.size, shot.angle].filter(Boolean).join(' · '); btn.append(meta);
      shotList.append(btn);
    });
    $('#dsSceneCount').textContent = activeProject().scenes.length + ' 个场景';
    $('#dsShotCount').textContent = activeProject().scenes.reduce((n, s) => n + s.shots.length, 0) + ' 个镜头';
    renderStoryboard();
  }
  function renderEditor() {
    const p = activeProject(), scene = activeScene(), shot = activeShot();
    setValue('#dsProjectName', p.name); setValue('#dsProjectBrief', p.brief);
    setValue('#dsCharacterName', p.character.name); setValue('#dsIdentity', p.character.identity);
    setValue('#dsOutfit', p.character.outfit); setValue('#dsPalette', p.character.palette);
    setValue('#dsLighting', p.character.lighting);
    setValue('#dsSceneName', scene.name); setValue('#dsLocation', scene.location);
    setValue('#dsEnvironment', scene.environment);
    setValue('#dsShotName', shot.name); setValue('#dsShotSize', shot.size);
    setValue('#dsShotAngle', shot.angle); setValue('#dsLens', shot.lens);
    setValue('#dsPose', shot.pose); setValue('#dsAction', shot.action); setValue('#dsNotes', shot.notes);
    renderProjectOptions(); renderLists();
    $('#dsSaveState').textContent = dirty ? '有未保存更改' : '已保存在本机';
  }
  function updateField(selector, target, key, max) {
    const el = $(selector);
    el.addEventListener('input', () => {
      target()[key] = text(el.value, max);
      scheduleSave();
      if (selector === '#dsProjectName') renderProjectOptions();
      if (selector === '#dsSceneName' || selector === '#dsShotName') renderLists();
    });
  }
  updateField('#dsProjectName', activeProject, 'name', 80);
  updateField('#dsProjectBrief', activeProject, 'brief', 1600);
  updateField('#dsCharacterName', () => activeProject().character, 'name', 100);
  updateField('#dsIdentity', () => activeProject().character, 'identity', 900);
  updateField('#dsOutfit', () => activeProject().character, 'outfit', 700);
  updateField('#dsPalette', () => activeProject().character, 'palette', 240);
  updateField('#dsLighting', () => activeProject().character, 'lighting', 360);
  updateField('#dsSceneName', activeScene, 'name', 80);
  updateField('#dsLocation', activeScene, 'location', 160);
  updateField('#dsEnvironment', activeScene, 'environment', 500);
  updateField('#dsShotName', activeShot, 'name', 80);
  updateField('#dsShotSize', activeShot, 'size', 40);
  updateField('#dsShotAngle', activeShot, 'angle', 60);
  updateField('#dsLens', activeShot, 'lens', 40);
  updateField('#dsPose', activeShot, 'pose', 500);
  updateField('#dsAction', activeShot, 'action', 500);
  updateField('#dsNotes', activeShot, 'notes', 1200);

  function refreshCharacterProfiles() {
    const select = $('#dsCharacterProfile');
    const profiles = window.PoseWearCharacterBridge?.list?.() || [];
    select.replaceChildren();
    const placeholder = document.createElement('option');
    placeholder.value = ''; placeholder.textContent = profiles.length ? '选择已保存角色档案…' : '角色档案库暂无资料';
    select.append(placeholder);
    profiles.forEach(profile => {
      const option = document.createElement('option');
      option.value = profile.id;
      option.textContent = profile.name + (profile.category ? ' · ' + profile.category : '');
      select.append(option);
    });
  }
  $('#dsLoadCharacterProfile').addEventListener('click', () => {
    const profiles = window.PoseWearCharacterBridge?.list?.() || [];
    const profile = profiles.find(item => item.id === $('#dsCharacterProfile').value);
    if (!profile) {
      $('#dsSaveState').textContent = '请先选择一个已保存的角色档案';
      return;
    }
    const character = activeProject().character;
    character.name = profile.name || '';
    character.identity = [
      profile.age && profile.age + ' 岁成年角色',
      profile.height && '身高 ' + profile.height,
      profile.brief,
      profile.hair && '发型：' + profile.hair,
    ].filter(Boolean).join('；').slice(0, 900);
    const palette = String(profile.brief || '').match(/配色：([^。；]+)/);
    if (palette) character.palette = palette[1].slice(0, 240);
    renderEditor();
    scheduleSave();
    $('#dsSaveState').textContent = '角色档案已载入项目连续性圣经';
  });

  function open() {
    root.hidden = false;
    refreshCharacterProfiles();
    renderEditor();
    $('#dsProjectName').focus();
  }
  function close() { root.hidden = true; if (dirty) persist(); }
  $('#wbDirectorOpen')?.addEventListener('click', open);
  $('#dsClose')?.addEventListener('click', close);
  root.addEventListener('click', event => { if (event.target === root) close(); });
  $('#dsProjectSelect').addEventListener('change', event => {
    if (dirty) persist();
    activeId = event.target.value;
    activeSceneId = activeProject().scenes[0].id;
    activeShotId = activeScene().shots[0].id;
    renderEditor();
  });
  $('#dsNewProject').addEventListener('click', () => {
    const p = createProject('新导演项目 ' + (projects.length + 1));
    if (projects.length >= 20) projects.shift();
    projects.push(p); activeId = p.id; activeSceneId = p.scenes[0].id; activeShotId = p.scenes[0].shots[0].id;
    persist(); renderEditor();
  });
  $('#dsAddScene').addEventListener('click', () => {
    const p = activeProject(), scene = { id: id(), name: '场景 ' + String(p.scenes.length + 1).padStart(2, '0'), location: '', environment: '', shots: [shotDefaults()] };
    p.scenes.push(scene); activeSceneId = scene.id; activeShotId = scene.shots[0].id; scheduleSave(); renderEditor();
  });
  $('#dsAddShot').addEventListener('click', () => {
    const scene = activeScene(), shot = shotDefaults(); shot.name = '镜头 ' + String(scene.shots.length + 1).padStart(2, '0');
    scene.shots.push(shot); activeShotId = shot.id; scheduleSave(); renderEditor();
  });
  $('#dsDuplicateShot').addEventListener('click', () => {
    const source = activeShot(), copy = { ...source, id: id(), name: source.name + '（副本）' };
    activeScene().shots.splice(activeScene().shots.indexOf(source) + 1, 0, copy);
    activeShotId = copy.id; scheduleSave(); renderEditor();
  });
  $('#dsDeleteShot').addEventListener('click', () => {
    const scene = activeScene();
    if (scene.shots.length <= 1) { $('#dsSaveState').textContent = '每个场景至少保留一个镜头'; return; }
    scene.shots = scene.shots.filter(s => s.id !== activeShotId); activeShotId = scene.shots[0].id;
    scheduleSave(); renderEditor();
  });
  $('#dsDeleteScene').addEventListener('click', () => {
    const p = activeProject();
    if (p.scenes.length <= 1) { $('#dsSaveState').textContent = '每个项目至少保留一个场景'; return; }
    p.scenes = p.scenes.filter(s => s.id !== activeSceneId); activeSceneId = p.scenes[0].id; activeShotId = activeScene().shots[0].id;
    scheduleSave(); renderEditor();
  });
  $('#dsSceneList').addEventListener('click', event => {
    const btn = event.target.closest('[data-scene-id]'); if (!btn) return;
    activeSceneId = btn.dataset.sceneId; activeShotId = activeScene().shots[0].id; renderEditor();
  });
  $('#dsExportShotPack').addEventListener('click', () => {
    const project = activeProject();
    const content = composeShotPack(project);
    if (!content) {
      $('#dsSaveState').textContent = '当前项目没有可导出的镜头';
      return;
    }
    persist();
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = (project.name || 'posewear-storyboard').replace(/[\\/:*?"<>|]/g, '_') + '-镜头提示词.md';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    const count = project.scenes.reduce((total, scene) => total + scene.shots.length, 0);
    $('#dsSaveState').textContent = '已导出 ' + count + ' 个镜头提示词';
  });
  $('#dsStoryboard').addEventListener('click', event => {
    const move = event.target.closest('[data-story-move]');
    if (move) {
      const scene = activeProject().scenes.find(item => item.id === move.dataset.sceneId);
      if (!scene) return;
      activeSceneId = scene.id;
      activeShotId = move.dataset.storyShot;
      if (moveShot(scene, activeShotId, Number(move.dataset.storyMove))) {
        scheduleSave();
        renderEditor();
      }
      return;
    }
    const select = event.target.closest('[data-story-shot]');
    if (!select) return;
    activeSceneId = select.dataset.sceneId;
    activeShotId = select.dataset.storyShot;
    renderEditor();
  });
  $('#dsShotList').addEventListener('click', event => {
    const btn = event.target.closest('[data-shot-id]'); if (!btn) return;
    activeShotId = btn.dataset.shotId; renderEditor();
  });
  $('#dsExport').addEventListener('click', () => {
    persist();
    const blob = new Blob([JSON.stringify(activeProject(), null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = (activeProject().name || 'posewear-director').replace(/[\\/:*?"<>|]/g, '_') + '.json';
    link.click(); URL.revokeObjectURL(url);
  });
  $('#dsImportButton').addEventListener('click', () => $('#dsImport').click());
  $('#dsImport').addEventListener('change', async event => {
    const file = event.target.files?.[0]; if (!file) return;
    try {
      if (file.size > 1024 * 1024) throw new Error('文件超过 1 MB');
      const imported = normalizeProject(JSON.parse(await file.text()));
      if (!imported) throw new Error('不是有效的 PoseWear 导演项目');
      imported.id = id();
      imported.name = (imported.name + '（导入）').slice(0, 80);
      if (projects.length >= 20) projects.shift();
      projects.push(imported); activeId = imported.id;
      activeSceneId = imported.scenes[0].id; activeShotId = activeScene().shots[0].id;
      persist(); renderEditor();
    } catch (error) { $('#dsSaveState').textContent = '导入失败：' + error.message; }
    event.target.value = '';
  });
  $('#dsApplyShot').addEventListener('click', () => {
    const prompt = composeShotPrompt(activeProject(), activeScene(), activeShot());
    if (!window.WB?.applyDirectorShot?.(prompt)) {
      $('#dsSaveState').textContent = '请先打开创作工作台并确认没有正在生成的任务';
      return;
    }
    close();
  });
  $('#dsSaveNow').addEventListener('click', () => { persist(); $('#dsSaveState').textContent = '已保存'; });
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !root.hidden) close(); });
  renderEditor();
  window.DirectorStudio = { open, close, getProject: () => structuredClone(activeProject()), getPrompt: () => composeShotPrompt(activeProject(), activeScene(), activeShot()) };
})();