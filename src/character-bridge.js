'use strict';
(() => {
  const KEY = 'pwCharacterProfiles';
  const $ = (id) => document.getElementById(id);
  const safeText = (v, max = 500) => typeof v === 'string' ? v.trim().slice(0, max) : '';
  const read = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(v) ? v : [];
    } catch { return []; }
  };
  const write = (items) => localStorage.setItem(KEY, JSON.stringify(items.slice(0, 100)));

  function normalize(item, index) {
    if (!item || typeof item !== 'object') return null;
    const name = safeText(item.姓名 || item.name || item.title, 80);
    if (!name) return null;
    const details = [
      safeText(item.外貌描述 || item.appearance, 1200),
      safeText(item.发型 || item.hair, 300),
      safeText(item.穿搭摘要 || item.outfitSummary, 800),
      Array.isArray(item.服装细节) ? item.服装细节.map(x => safeText(x, 220)).filter(Boolean).slice(0, 8).join('；') : '',
      Array.isArray(item.标签) ? item.标签.map(x => safeText(x, 40)).filter(Boolean).slice(0, 12).join('、') : '',
    ].filter(Boolean);
    return {
      id: safeText(item.id, 80) || 'import-' + index,
      name,
      title: safeText(item.标题 || item.title, 120),
      category: safeText(item.分类 || item.category, 60),
      style: safeText(item.画风 || item.style, 40),
      age: safeText(item.年龄 || item.age, 20),
      height: safeText(item.身高 || item.height, 20),
      brief: details.join('。').slice(0, 2600),
    };
  }

  function ensureUI() {
    const footer = document.querySelector('#recipeBox .cfg-f');
    if (!footer || $('pwCharacterImportBtn')) return;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'pwCharacterImportBtn';
    btn.className = 'ghost sm';
    btn.textContent = '导入角色档案';
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.hidden = true;
    input.id = 'pwCharacterImportFile';
    footer.insertBefore(btn, footer.firstChild);
    footer.append(input);

    const panel = document.createElement('section');
    panel.id = 'pwCharacterProfiles';
    panel.hidden = true;
    panel.style.cssText = 'padding:12px;border-top:1px solid var(--line,#ddd);max-height:38vh;overflow:auto';
    panel.innerHTML = '<div style="display:flex;align-items:center;gap:8px;margin-bottom:10px"><b>角色档案库</b><span id="pwCharacterCount" class="mu"></span><span style="flex:1"></span><button type="button" id="pwCharacterClose" class="ghost sm">收起</button></div><div id="pwCharacterList" style="display:grid;gap:8px"></div>';
    footer.parentElement.insertBefore(panel, footer);

    btn.addEventListener('click', () => input.click());
    input.addEventListener('change', async () => {
      const file = input.files?.[0];
      input.value = '';
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) return window.APP?.toast('角色档案文件过大（上限 8 MB）');
      try {
        const parsed = JSON.parse(await file.text());
        const incoming = Array.isArray(parsed) ? parsed : (parsed.characters || parsed.items || parsed.data);
        if (!Array.isArray(incoming)) throw Error('schema');
        const current = read();
        const map = new Map(current.map(x => [x.id, x]));
        let added = 0;
        incoming.slice(0, 1000).forEach((raw, i) => {
          const item = normalize(raw, i);
          if (!item) return;
          const key = item.id + ':' + item.name;
          if (!map.has(key)) added++;
          map.set(key, { ...item, id: key });
        });
        write([...map.values()].slice(-100));
        render();
        panel.hidden = false;
        window.APP?.toast('已导入 ' + added + ' 个角色档案（最多保留 100 个）');
      } catch {
        window.APP?.toast('导入失败：请使用角色卡 JSON 数据文件');
      }
    });
    $('pwCharacterClose').addEventListener('click', () => { panel.hidden = true; });
  }

  function render() {
    const panel = $('pwCharacterProfiles');
    const list = $('pwCharacterList');
    if (!panel || !list) return;
    const items = read();
    $('pwCharacterCount').textContent = items.length + ' / 100';
    list.innerHTML = items.map((item, i) =>
      '<article style="display:flex;align-items:center;gap:10px;padding:9px;border:1px solid var(--line,#ddd);border-radius:10px">' +
      '<div style="min-width:0;flex:1"><b>' + esc(item.name) + '</b><div class="mu" style="font-size:12px">' + esc([item.category,item.style,item.age && item.age + '岁',item.height].filter(Boolean).join(' · ')) + '</div>' +
      '<div style="font-size:12px;opacity:.8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(item.brief || item.title) + '</div></div>' +
      '<button type="button" class="pri sm" data-pw-char="' + i + '">用于创作</button></article>'
    ).join('') || '<p class="mu">尚无角色档案，请导入角色卡 JSON。</p>';
    list.querySelectorAll('[data-pw-char]').forEach(button => button.addEventListener('click', () => {
      const item = items[Number(button.dataset.pwChar)];
      if (!item || !window.WB?.setCharacterProfile) return;
      if (window.WB.setCharacterProfile(item)) {
        window.PoseWearRecipes?.close();
        window.APP?.toast('已将「' + item.name + '」载入创作工作台');
      }
    }));
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  document.addEventListener('DOMContentLoaded', () => {
    ensureUI();
    render();
  });
  ensureUI();
  render();
  window.PoseWearCharacterBridge = { list: read, render, importKey: KEY };
})();