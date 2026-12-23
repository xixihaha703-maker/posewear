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

assert.equal(bridge.normalize({ 姓名: '未成年角色', 年龄: '17' }, 1), null,
  'known under-18 profiles are excluded');
assert.equal(bridge.normalize({ 年龄: '25' }, 2), null,
  'records without a name are rejected');
assert.equal(bridge.normalize(null, 3), null,
  'non-object records are rejected');

const long = bridge.normalize({ 姓名: '长文本角色', 外貌描述: 'x'.repeat(5000) }, 4);
assert.ok(long.brief.length <= 2600, 'prompt profile text is bounded');
console.log('character-bridge regressions passed');
