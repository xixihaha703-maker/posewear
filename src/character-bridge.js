'use strict';
(() => {
  const KEY = 'pwCharacterProfiles';
  const $ = (id) => document.getElementById(id);
  const safeText = (v, max = 500) => typeof v === 'string' ? v.trim().slice(0, max) : '';
  const read = () => {
    try {
      const v = JSON.parse(localStorage.getItem(KEY) || '[]');
      return Array.isArray(v) ? v.filter(x => x && typeof x === 'object') : [];
    } catch { return []; }
  };
  const write = (items) => localStorage.setItem(KEY, JSON.stringify(items.slice(0, 100)));

  function normalize(item, index) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const name = safeText(item.姓名 || item.name || item.title, 80);
    if (!name) return null;
    const rawAge = item.年龄 ?? item.age;
    const age = typeof rawAge === 'number' && Number.isFinite(rawAge)
      ? String(rawAge)
      : safeText(rawAge, 20);
    const ageNumber = Number.parseInt(age, 10);
    if ((Number.isFinite(ageNumber) && ageNumber < 18) ||
        /未成年|未满\s*18|儿童|幼儿|少年|少女|under\s*18|minor/i.test(age)) return null;
    const clothing = Array.isArray(item.服装细节)
      ? item.服装细节.map(x => safeText(x, 220)).filter(Boolean).slice(0, 8).join('；')
      : safeText(item.clothingDetails, 1600);
    const tags = Array.isArray(item.标签)
      ? item.标签.map(x => safeText(x, 40)).filter(Boolean).slice(0, 12).join('、')
      : Array.isArray(item.tags) ? item.tags.map(x => safeText(x, 40)).filter(Boolean).slice(0, 12).join('、') : '';
    const face = safeText(item.五官特征 || item.面部特征 || item.faceFeatures || item.facialFeatures, 500);
    const eyes = safeText(item.眼睛 || item.眼部特征 || item.eyes || item.eyeFeatures, 240);
    const skin = safeText(item.肤色 || item.skinTone, 160);
    const body = safeText(item.体型 || item.身材特征 || item.bodyType || item.bodyFeatures, 240);
    const makeup = safeText(item.妆容 || item.makeup, 240);
    const marks = safeText(item.标志特征 || item.识别特征 || item.distinguishingFeatures || item.signatureFeatures, 360);
    const details = [
      safeText(item.外貌描述 || item.appearance, 1200),
      face ? '五官与脸型：' + face : '',
      eyes ? '眼部特征：' + eyes : '',
      skin ? '肤色：' + skin : '',
      body ? '体型与身材：' + body : '',
      makeup ? '妆容：' + makeup : '',
      marks ? '识别特征：' + marks : '',
      safeText(item.发型 || item.hair, 300),
      safeText(item.穿搭摘要 || item.outfitSummary, 800),
      clothing,
      tags ? '标签：' + tags : '',
      Array.isArray(item.色卡) ? '配色：' + item.色卡.map(x => safeText(x, 30)).filter(Boolean).slice(0, 8).join('、') : '',
    ].filter(Boolean);
    const sourceId = safeText(item.id, 80) || 'import-' + index;
    return {
      id: sourceId,
      name,
      title: safeText(item.标题 || item.title, 120),
      category: safeText(item.分类 || item.category, 60) || '未分类',
      style: safeText(item.画风 || item.style, 40),
      gender: safeText(item.性别 || item.gender, 20),
      age,
      height: safeText(item.身高 || item.height, 20),
      hair: safeText(item.发型 || item.hair, 300),
      face,
      eyes,
      skin,
      body,
      makeup,
      marks,
      tags,
      brief: details.join('。').slice(0, 2600),
      source: safeText(item.来源 || item.source, 160) || '用户导入',
    };
  }

  function mergeProfiles(current, incoming) {
    const map = new Map((Array.isArray(current) ? current : []).map(item => [item.id + ':' + item.name, item]));
    let added = 0;
    let updated = 0;
    let rejected = 0;
    const accepted = [];
    const batch = Array.isArray(incoming) ? incoming : [];
    batch.slice(0, 1000).forEach((raw, i) => {
      const item = normalize(raw, i);
      if (!item) { rejected++; return; }
      const key = item.id + ':' + item.name;
      if (map.has(key)) updated++;
      else added++;
      map.delete(key);
      map.set(key, { ...item, id: key });
      accepted.push(item);
    });
    rejected += Math.max(0, batch.length - 1000);
    const all = [...map.values()];
    const items = all.slice(-100);
    return { items, added, updated, rejected, dropped: all.length - items.length, accepted };
  }

  function ensureUI() {
    const box = $('recipeBox');
    const footer = box?.querySelector('.cfg-f');
    if (!box || !footer || $('pwCharacterLibraryBtn')) return;
    const libraryBtn = document.createElement('button');
    libraryBtn.type = 'button';
    libraryBtn.id = 'pwCharacterLibraryBtn';
    libraryBtn.className = 'ghost sm';
    libraryBtn.textContent = '角色档案库';
    footer.insertBefore(libraryBtn, footer.firstChild);

    const panel = document.createElement('section');
    panel.id = 'pwCharacterProfiles';
    panel.hidden = true;
    panel.style.cssText = 'padding:12px;border-top:1px solid var(--line,#ddd);max-height:42vh;overflow:auto';
    panel.innerHTML =
      '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:10px">' +
        '<b>角色档案库</b><span id="pwCharacterCount" class="mu"></span><span id="pwCharacterActive" class="mu" style="font-size:11px"></span><span style="flex:1"></span>' +
        '<button type="button" id="pwCharacterClearBtn" class="ghost sm">清除当前角色</button>' +
        '<button type="button" id="pwCharacterExportBtn" class="ghost sm">导出备份</button>' +
        '<button type="button" id="pwCharacterImportBtn" class="pri sm">导入 JSON</button>' +
        '<button type="button" id="pwCharacterClose" class="ghost sm">收起</button>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:minmax(0,1fr) minmax(110px,180px);gap:8px;margin-bottom:10px">' +
        '<input id="pwCharacterSearch" type="search" placeholder="搜索姓名、穿搭、标签…" aria-label="搜索角色档案">' +
        '<select id="pwCharacterCategory" aria-label="筛选角色分类"><option value="">全部分类</option></select>' +
      '</div>' +
      '<input type="file" id="pwCharacterImportFile" accept=".json,application/json" hidden>' +
      '<div id="pwCharacterList" style="display:grid;gap:8px"></div>' +
      '<p class="mu" style="font-size:11px;margin:10px 0 0">角色资料只保存在当前浏览器；不会自动上传到服务器。已知未满 18 岁的档案不会导入。</p>';
    box.querySelector('.rcp-body')?.after(panel);

    libraryBtn.addEventListener('click', () => {
      panel.hidden = !panel.hidden;
      if (!panel.hidden) render();
    });
    $('pwCharacterClose').addEventListener('click', () => { panel.hidden = true; });
    $('pwCharacterClearBtn').addEventListener('click', () => {
      if (!window.WB?.clearCharacterProfile) return;
      window.WB.clearCharacterProfile();
      render();
      window.APP?.toast('已恢复默认人物设定');
    });
    $('pwCharacterImportBtn').addEventListener('click', () => $('pwCharacterImportFile').click());
    $('pwCharacterExportBtn').addEventListener('click', () => {
      const items = read();
      if (!items.length) return window.APP?.toast('角色档案库为空，暂时没有可导出的内容');
      const blob = new Blob([JSON.stringify({ app: 'PoseWear', type: 'character-profiles', exportedAt: new Date().toISOString(), characters: items }, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'posewear-character-profiles.json';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      window.APP?.toast('已导出 ' + items.length + ' 个角色档案');
    });
    $('pwCharacterSearch').addEventListener('input', render);
    $('pwCharacterCategory').addEventListener('change', render);
    $('pwCharacterImportFile').addEventListener('change', async () => {
      const file = $('pwCharacterImportFile').files?.[0];
      $('pwCharacterImportFile').value = '';
      if (!file) return;
      if (file.size > 8 * 1024 * 1024) return window.APP?.toast('角色档案文件过大（上限 8 MB）');
      try {
        const parsed = JSON.parse(await file.text());
        const incoming = Array.isArray(parsed) ? parsed : (parsed.characters || parsed.items || parsed.data);
        if (!Array.isArray(incoming)) throw Error('schema');
        const result = mergeProfiles(read(), incoming);
        const sample = result.accepted.slice(0, 8).map(x => x.name).join('、');
        const preview = '导入预览\n\n识别到 ' + incoming.length + ' 条记录。\n可用：' +
          result.accepted.length + ' 条（新增 ' + result.added + '，更新 ' + result.updated +
          '）。\n跳过：' + result.rejected + ' 条无效、未成年或超出单次上限的档案。\n本次保存后档案库共 ' +
          result.items.length + ' 条。' + (result.dropped ? '\n因最多保存 100 条，将移除最早的 ' + result.dropped + ' 条档案。' : '') +
          '\n\n角色示例：' + (sample || '无') + (result.accepted.length > 8 ? ' 等' : '') +
          '\n\n确认保存到本机角色档案库？';
        if (!result.accepted.length || !window.confirm(preview)) return;
        write(result.items);
        $('pwCharacterProfiles').hidden = false;
        render();
        window.APP?.toast('导入完成：新增 ' + result.added + ' 个，更新 ' + result.updated + ' 个，跳过 ' + result.rejected + ' 个，当前共 ' + result.items.length + ' 个');
      } catch {
        window.APP?.toast('导入失败：请使用角色档案 JSON 数组或 characters/items/data 格式');
      }
    });
  }

  function render() {
    const panel = $('pwCharacterProfiles');
    const list = $('pwCharacterList');
    if (!panel || !list) return;
    const items = read();
    const query = ($('pwCharacterSearch')?.value || '').trim().toLowerCase();
    const category = $('pwCharacterCategory')?.value || '';
    const categories = [...new Set(items.map(x => x.category).filter(Boolean))].sort((a,b) => a.localeCompare(b,'zh-CN'));
    const select = $('pwCharacterCategory');
    const previous = select.value;
    select.innerHTML = '<option value="">全部分类</option>' + categories.map(x => '<option value="' + esc(x) + '">' + esc(x) + '</option>').join('');
    select.value = categories.includes(previous) ? previous : '';
    const filtered = items.filter(item => {
      if (select.value && item.category !== select.value) return false;
      const haystack = [item.name,item.title,item.category,item.style,item.gender,item.age,item.height,item.hair,item.tags,item.brief].join(' ').toLowerCase();
      return !query || haystack.includes(query);
    });
    $('pwCharacterCount').textContent = filtered.length + ' / ' + items.length + ' 个';
    const active = localStorage.getItem('wbChar') === 'custom' ? (localStorage.getItem('wbCharTxt') || '').split('：')[0] : '';
    $('pwCharacterActive').textContent = active
      ? (window.PWLocale?.t('当前使用：') || '当前使用：') + active
      : (window.PWLocale?.t('当前使用：默认人物') || '当前使用：默认人物');
    list.innerHTML = filtered.map(item =>
      '<article style="display:flex;align-items:center;gap:10px;padding:10px;border:1px solid var(--line,#ddd);border-radius:10px">' +
        '<div style="min-width:0;flex:1">' +
          '<div style="display:flex;align-items:baseline;gap:8px;flex-wrap:wrap"><b>' + esc(item.name) + '</b><span class="mu" style="font-size:11px">' + esc([item.category,item.style,item.age && item.age + '岁',item.height].filter(Boolean).join(' · ')) + '</span></div>' +
          '<div style="font-size:12px;margin-top:3px">' + esc(item.title || item.hair || '') + '</div>' +
          '<div style="font-size:11px;opacity:.72;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + esc(item.brief || item.source) + '</div>' +
        '</div>' +
        '<div style="display:flex;gap:5px;flex-shrink:0"><button type="button" class="pri sm" data-pw-char="' + esc(item.id) + '">用于创作</button>' +
        '<button type="button" class="ghost sm" data-pw-delete="' + esc(item.id) + '" aria-label="删除角色档案">删除</button></div>' +
      '</article>'
    ).join('') || '<p class="mu" style="font-size:12px">' + (items.length ? '没有匹配的角色，请调整搜索或分类。' : '还没有角色档案，点击「导入 JSON」添加角色资料。') + '</p>';
    list.querySelectorAll('[data-pw-char]').forEach(button => button.addEventListener('click', () => {
      const item = items.find(x => x.id === button.dataset.pwChar);
      if (!item || !window.WB?.setCharacterProfile) return;
      if (window.WB.setCharacterProfile(item)) {
        window.PoseWearRecipes?.close();
        render();
        window.APP?.toast('已将「' + item.name + '」载入创作工作台');
      }
    }));
    list.querySelectorAll('[data-pw-delete]').forEach(button => button.addEventListener('click', () => {
      const item = items.find(x => x.id === button.dataset.pwDelete);
      if (!item || !window.confirm('确定删除角色档案「' + item.name + '」？')) return;
      write(items.filter(x => x.id !== item.id));
      if (localStorage.getItem('wbChar') === 'custom' &&
          (localStorage.getItem('wbCharTxt') || '').startsWith(item.name + '：')) {
        window.WB?.clearCharacterProfile?.();
      }
      render();
      window.APP?.toast('已删除角色档案');
    }));
  }

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }

  document.addEventListener('DOMContentLoaded', () => { ensureUI(); render(); });
  ensureUI();
  render();
  window.PoseWearCharacterBridge = { list: read, normalize, mergeProfiles, render, importKey: KEY };
})();