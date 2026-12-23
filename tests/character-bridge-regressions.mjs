import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../src/character-bridge.js', import.meta.url), 'utf8');
const context = {
  window: {},
  document: {
    addEventListener() {},
    getElementById() { return null; },
    querySelector() { return null; },
  },
  localStorage: { getItem() { return null; }, setItem() {} },
  console,
};
vm.runInNewContext(source, context);
const bridge = context.window.PoseWearCharacterBridge;
assert.ok(bridge, 'bridge exports a public API');

const profile = bridge.normalize({
  id: 'char_001',
  姓名: '林清禾',
  年龄: '23',
  身高: '166 cm',
  分类: '日韩日常',
  画风: '写实',
  发型: '深栗棕中长层次发',
  标题: '焦糖百褶裙套装',
  穿搭摘要: '针织衫 + 百褶裙',
  外貌描述: '成年女性，自然面部特征。',
  服装细节: ['针织上衣', '百褶裙'],
  标签: ['秋冬', '针织'],
  色卡: ['米白', '焦糖棕'],
}, 0);

assert.equal(profile.name, '林清禾');
assert.equal(profile.category, '日韩日常');
assert.equal(profile.age, '23');
assert.match(profile.brief, /成年女性/);
assert.match(profile.brief, /针织上衣/);
assert.match(profile.brief, /配色：米白、焦糖棕/);
assert.equal(profile.source, '用户导入');

const visual = bridge.normalize({
  姓名: '视觉档案角色', 年龄: 26,
  五官特征: '鹅蛋脸，清晰下颌线',
  眼睛: '深棕色杏眼',
  肤色: '自然中性肤色',
  体型: '匀称修长',
  妆容: '低饱和自然妆',
  标志特征: '左侧眉尾一颗小痣',
}, 8);
assert.equal(visual.face, '鹅蛋脸，清晰下颌线');
assert.equal(visual.eyes, '深棕色杏眼');
assert.equal(visual.skin, '自然中性肤色');
assert.equal(visual.body, '匀称修长');
assert.equal(visual.makeup, '低饱和自然妆');
assert.equal(visual.marks, '左侧眉尾一颗小痣');
for (const detail of ['五官与脸型：', '眼部特征：', '肤色：', '体型与身材：', '妆容：', '识别特征：']) {
  assert.ok(visual.brief.includes(detail), 'prompt brief includes ' + detail);
}
const englishVisual = bridge.normalize({
  name: 'English profile', age: 29, faceFeatures: 'oval face',
  eyeFeatures: 'dark almond eyes', skinTone: 'warm beige',
  bodyType: 'athletic', makeup: 'natural', distinguishingFeatures: 'small cheek mole',
}, 9);
assert.match(englishVisual.brief, /oval face/);
assert.match(englishVisual.brief, /dark almond eyes/);
assert.match(englishVisual.brief, /small cheek mole/);
assert.ok(bridge.normalize({
  姓名: '边界长度', 年龄: 25, 五官特征: 'x'.repeat(900),
}, 10).face.length <= 500, 'visual identity fields are individually bounded');

assert.equal(bridge.normalize({ 姓名: '未成年角色', 年龄: '17' }, 1), null,
  'known under-18 profiles are excluded');
assert.equal(bridge.normalize({ 姓名: '数字年龄未成年角色', 年龄: 17 }, 1), null,
  'numeric ages are checked rather than silently ignored');
assert.equal(bridge.normalize({ 姓名: '年龄文字未成年角色', 年龄: '少女' }, 1), null,
  'explicit underage age labels are excluded');
assert.equal(bridge.normalize({ 年龄: '25' }, 2), null,
  'records without a name are rejected');
assert.equal(bridge.normalize(null, 3), null,
  'non-object records are rejected');

const long = bridge.normalize({ 姓名: '长文本角色', 外貌描述: 'x'.repeat(5000) }, 4);
assert.ok(long.brief.length <= 2600, 'prompt profile text is bounded');

const merged = bridge.mergeProfiles(
  [{ id: 'keep', name: '旧档案', brief: 'old' }],
  [
    { id: 'char_001', 姓名: '林清禾', 年龄: '23', 外貌描述: '更新后的描述' },
    { id: 'minor', 姓名: '未成年角色', 年龄: '16' },
    { 姓名: '新角色', 年龄: '28' },
  ],
);
assert.equal(merged.added, 1);
assert.equal(merged.updated, 1);
assert.equal(merged.rejected, 1);
assert.equal(merged.items.length, 2);
assert.equal(merged.items[1].name, '新角色');
assert.equal(merged.items[0].brief, '更新后的描述');

const full = bridge.mergeProfiles(
  Array.from({ length: 100 }, (_, i) => ({ id: 'old-' + i, name: '旧角色' + i })),
  [{ id: 'new', 姓名: '新加入角色', 年龄: '30' }],
);
assert.equal(full.items.length, 100, 'the local profile library is capped at 100');
assert.equal(full.dropped, 1, 'capacity eviction is reported before saving');
assert.equal(full.items.at(-1).name, '新加入角色');

const refreshed = bridge.mergeProfiles(
  Array.from({ length: 100 }, (_, i) => ({ id: 'old-' + i, name: '旧角色' + i })),
  [{ id: 'old-0', 姓名: '更新的旧角色', 年龄: '30' }],
);
assert.equal(refreshed.items.at(-1).name, '更新的旧角色',
  'updating an existing profile moves it to the newest position');

const oversized = bridge.mergeProfiles([], Array.from({ length: 1001 }, (_, i) => ({
  id: 'batch-' + i, 姓名: '角色' + i, 年龄: '30',
})));
assert.equal(oversized.accepted.length, 1000, 'one import batch is bounded to 1000 records');
assert.equal(oversized.rejected, 1, 'records beyond the import batch limit are reported');
assert.equal(oversized.items.length, 100);
assert.equal(oversized.dropped, 900);

console.log('character-bridge regressions passed');
