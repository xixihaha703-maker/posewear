const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', 'src', 'director-studio.js'), 'utf8');
const sandbox = { window: {}, document: { getElementById: () => null } };
vm.runInNewContext(source, sandbox);
const director = sandbox.window.PoseWearDirector;
assert.ok(director, 'Director Studio exposes its project model helpers');

const created = director.createProject('春季时装企划');
assert.equal(created.name, '春季时装企划');
assert.equal(created.scenes.length, 1);
assert.equal(created.scenes[0].shots.length, 1);
const orderScene = { shots: [{ id: 'a' }, { id: 'b' }, { id: 'c' }] };
assert.equal(director.moveShot(orderScene, 'b', -1), true);
assert.deepEqual(orderScene.shots.map(shot => shot.id), ['b', 'a', 'c']);
assert.equal(director.moveShot(orderScene, 'b', -1), false);
assert.equal(director.moveShot(orderScene, 'c', 1), false);
assert.equal(director.moveShot(orderScene, 'missing', 1), false);
assert.equal(director.moveShot(orderScene, 'a', 0), false);

const project = director.normalizeProject({
  name: '品牌春夏大片',
  brief: '克制、现代、具有电影感的春夏时装叙事',
  character: {
    name: '林清禾',
    identity: '鹅蛋脸、深棕杏眼、自然中性肤色、固定中长发',
    outfit: '炭灰色长外套、奶油白针织、黑色短靴',
    palette: '炭灰、奶油白、酒红',
    lighting: '阴天柔光，左后方轮廓光',
  },
  scenes: [{
    name: '城市街角',
    location: '东京代官山',
    environment: '雨后石板路，极简建筑立面，柔和反射',
    shots: [{
      name: '主视觉全身',
      size: '全身',
      angle: '三分之四侧面',
      lens: '85mm 人像',
      pose: '人物自然站立，身体微侧，重心落在后腿',
      action: '目光越过镜头，情绪克制而坚定',
      notes: '人物位于画面右侧三分线，左侧保留标题留白',
    }],
  }],
});
assert.equal(project.version, 1);
assert.equal(project.scenes[0].shots[0].size, '全身');
assert.equal(project.character.name, '林清禾');
const scene = project.scenes[0], shot = scene.shots[0];
const prompt = director.composeShotPrompt(project, scene, shot);
for (const phrase of [
  '品牌春夏大片', '林清禾', '鹅蛋脸、深棕杏眼', '炭灰色长外套',
  '炭灰、奶油白、酒红', '东京代官山', '85mm 人像',
  '人物自然站立', '画面右侧三分线', '连续性要求',
]) assert.ok(prompt.includes(phrase), 'director shot prompt includes ' + phrase);
assert.ok(prompt.length <= 6000, 'shot prompt remains bounded');
const promptPack = director.composeShotPack(project);
assert.ok(promptPack.startsWith('# 品牌春夏大片｜导演分镜提示词包'));
assert.ok(promptPack.includes('## 场景 01｜城市街角'));
assert.ok(promptPack.includes('### 镜头 01｜主视觉全身'));
assert.ok(promptPack.includes('人物自然站立'));
assert.ok(promptPack.includes('镜头总数：1'));
assert.equal(director.composeShotPack(null), '');
const multiShotProject = director.normalizeProject({
  name: '多镜头测试',
  scenes: [
    { name: '场景 A', shots: [{ name: '镜头 A1' }, { name: '镜头 A2' }] },
    { name: '场景 B', shots: [{ name: '镜头 B1' }] },
  ],
});
const multiShotPack = director.composeShotPack(multiShotProject);
assert.ok(multiShotPack.includes('镜头总数：3'));
assert.ok(multiShotPack.indexOf('镜头 A2') < multiShotPack.indexOf('场景 B'));


const sanitized = director.normalizeProject({
  name: 'x'.repeat(200),
  brief: 'b'.repeat(3000),
  scenes: Array.from({ length: 60 }, (_, i) => ({
    name: '场景' + i,
    shots: Array.from({ length: 110 }, (_, j) => ({ name: '镜头' + j, notes: 'n'.repeat(2000) })),
  })),
});
assert.equal(sanitized.name.length, 80);
assert.equal(sanitized.brief.length, 1600);
assert.ok(sanitized.scenes.length <= 50, 'scene count is bounded');
assert.equal(sanitized.scenes[0].shots.length, 100);
assert.ok(sanitized.scenes.reduce((count, scene) => count + scene.shots.length, 0) <= 200,
  'total project shots are capped to bound local storage usage');
assert.equal(sanitized.scenes[0].shots[0].notes.length, 1200);
assert.ok(director.normalizeProject(null) === null);
assert.ok(director.normalizeProject([]) === null);

const html = fs.readFileSync(path.join(__dirname, '..', 'src', 'index.html'), 'utf8');
const build = fs.readFileSync(path.join(__dirname, '..', 'post.py'), 'utf8');
const sw = fs.readFileSync(path.join(__dirname, '..', 'src', 'sw.js'), 'utf8');
const studio = fs.readFileSync(path.join(__dirname, '..', 'src', 'studio.js'), 'utf8');
assert.match(html, /id="wbDirectorOpen"/);
assert.match(html, /id="dsStoryboard"/);
assert.match(html, /id="dsBoardSummary"/);
assert.match(html, /id="dsExportShotPack"/);
assert.ok(source.includes("function composeShotPack(project)"));
assert.ok(source.includes("已导出 "));
assert.ok(source.includes("function renderStoryboard()"));
assert.ok(source.includes("data-story-move"));
assert.match(html, /id="directorStudio"/);
assert.match(html, /id="dsCharacterProfile"/);
assert.match(html, /id="dsLoadCharacterProfile"/);
assert.match(html, /src="director-studio\.js"/);
assert.ok(html.indexOf('src="studio.js"') < html.indexOf('src="director-studio.js"'),
  'Director Studio loads after the generation workbench');
assert.match(build, /'director-studio\.js'/, 'build fingerprints and precaches the Director Studio module');
assert.match(sw, /'director-studio\.js'/, 'development service worker precaches the Director Studio module');
assert.match(studio, /applyDirectorShot\(directorPrompt\)/);
assert.match(source, /PoseWearCharacterBridge\?\.list/);
assert.match(source, /dsLoadCharacterProfile/);
console.log('Director Studio regressions passed');
