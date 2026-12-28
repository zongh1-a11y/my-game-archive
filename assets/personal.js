(() => {
  'use strict';
  const key = 'myGameArchive.personal.v1';
  const byId = id => document.getElementById(id);
  const number = new Intl.NumberFormat('zh-CN', {maximumFractionDigits: 2});
  let snapshot = null;

  function element(parent, tag, text) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    parent.append(node);
    return node;
  }

  function normalize(raw) {
    if (!raw || raw.version !== 1 || !Array.isArray(raw.games) || raw.games.length > 10000) throw Error('需要 version: 1 和有效的 games 数组。');
    const fail = field => { throw Error('请检查数据字段 ' + field + '。'); };
    const text = (v, field, max = 240) => v == null ? null :
      typeof v === 'string' && v.trim() && v.length <= max ? v.trim() : fail(field);
    const quantity = (v, field, integer = false) => v == null ? null :
      Number.isFinite(v) && v >= 0 && v <= 1e8 && (!integer || Number.isSafeInteger(v)) ? v : fail(field);
    const date = (v, field) => {
      const value = text(v, field);
      if (value === null) return null;
      const parsed = new Date(value);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(parsed.valueOf()) || parsed.toISOString().slice(0, 10) !== value) fail(field);
      return value;
    };
    const seen = new Set();
    const games = raw.games.map(row => {
      if (!row || !Number.isSafeInteger(row.appid) || row.appid < 1 || seen.has(row.appid)) fail('appid');
      seen.add(row.appid);
      const name = text(row.name, 'name') || fail('name');
      const kind = row.kind ?? 'unknown';
      if (!['game', 'software', 'unknown'].includes(kind)) fail('kind');
      const earned = quantity(row.achievements?.earned, 'achievements.earned', true);
      const total = quantity(row.achievements?.total, 'achievements.total', true);
      if (earned !== null && total !== null && earned > total) fail('achievements');
      const tags = (value, field) => {
        if (value == null) return [];
        if (!Array.isArray(value) || value.length > 40) fail(field);
        return [...new Set(value.map(label => text(label, field, 80) || fail(field)))];
      };
      const genres = tags(row.genres, 'genres');
      const genreSource = text(row.genreSource, 'genreSource');
      if (genres.length && !genreSource) fail('genreSource');
      const score = quantity(row.score, 'score');
      if (score > 10) fail('score');
      return {appid: row.appid, name, kind, hours: quantity(row.hours, 'hours'),
        lastPlayed: date(row.lastPlayed, 'lastPlayed'), completedOn: date(row.completedOn, 'completedOn'),
        achievements: {earned, total}, genres, genreSource, score,
        review: text(row.review, 'review', 20000), tasteTags: tags(row.tasteTags, 'tasteTags')};
    });
    return {version: 1, capturedOn: date(raw.capturedOn, 'capturedOn'),
      achievementSummaryCount: quantity(raw.achievementSummaryCount, 'achievementSummaryCount', true), games};
  }

  function metric(parent, label, value) {
    const card = element(parent, 'article');
    card.className = 'metric';
    element(card, 'strong', value);
    element(card, 'span', label);
  }

  function renderLibrary() {
    const target = byId('records');
    target.replaceChildren();
    if (!snapshot) { byId('count').textContent = '导入 JSON 后显示库记录。'; return; }
    const query = byId('search').value.trim().toLowerCase();
    const rows = snapshot.games.filter(row => row.name.toLowerCase().includes(query));
    byId('count').textContent = '显示 ' + rows.length + ' / ' + snapshot.games.length + ' 项';
    for (const row of rows) {
      const card = element(target, 'article');
      card.id = 'steam-' + row.appid;
      element(card, 'h3', row.name);
      element(card, 'p', '来源 Steam · ' + ({game:'游戏',software:'软件',unknown:'未分类'}[row.kind]));
      element(card, 'p', '时长 ' + (row.hours === null ? '未提供' : number.format(row.hours) + ' 小时'));
      if (row.achievements.earned !== null || row.achievements.total !== null)
        element(card, 'p', '成就 ' + (row.achievements.earned ?? '—') + ' / ' + (row.achievements.total ?? '—'));
      if (row.lastPlayed) element(card, 'p', '最后运行 ' + row.lastPlayed);
      if (row.completedOn) element(card, 'p', '手工通关日期 ' + row.completedOn);
      if (row.score !== null) element(card, 'p', '个人评分 ' + row.score + ' / 10');
      if (row.review) element(card, 'p', row.review);
    }
  }

  function render() {
    const stats = byId('stats'), career = byId('career-detail'), taste = byId('taste-detail');
    for (const node of [stats,career,taste]) node.replaceChildren();
    byId('clear').disabled = byId('search').disabled = !snapshot;
    renderLibrary();
    if (!snapshot || !snapshot.games.length) {
      element(career,'p','暂无本机生涯记录。');
      element(taste,'p','导入带来源的类型标签、个人感想或评分后显示。');
      return;
    }
    const all = snapshot.games;
    const timed = all.filter(row => row.hours !== null);
    const games = all.filter(row => row.kind === 'game');
    const gameTimes = timed.filter(row => row.kind === 'game');
    const hours = rows => rows.length ? number.format(rows.reduce((sum,row) => sum + row.hours,0)) + ' h' : '暂无';
    metric(stats,'全部记录时长',hours(timed));
    metric(stats,'已分类游戏时长',hours(gameTimes));
    metric(stats,'软件时长',hours(timed.filter(row => row.kind === 'software')));
    metric(stats,'有时长条目 / 库条目',timed.length + ' / ' + all.length);
    const softwareCount = all.filter(row => row.kind === 'software').length;
    element(career,'p','分类覆盖 '+(games.length+softwareCount)+' / '+all.length+' 项 · 游戏 '+games.length+' · 软件 '+softwareCount+' · 待分类 '+(all.length-games.length-softwareCount)+'。');
    const uncategorized = timed.filter(row => row.kind === 'unknown');
    if (uncategorized.length) element(career,'p','未分类时长单列 '+hours(uncategorized)+'，待补分类。');
    if (snapshot.capturedOn) element(career,'p','Steam 快照日期 '+snapshot.capturedOn);
    if (snapshot.achievementSummaryCount !== null) element(career,'p','Steam 成就摘要 '+snapshot.achievementSummaryCount+' 项（非通关数）');
    if (gameTimes.length) {
      element(career,'h3','Steam 时长前十 · 仅已分类游戏');
      element(career,'p','排名覆盖 '+gameTimes.length+' / '+timed.length+' 个有时长条目，软件与待分类条目单列。');
      const list = element(career,'ol');
      gameTimes.sort((a,b)=>b.hours-a.hours || a.name.localeCompare(b.name)).slice(0,10)
        .forEach(row=>element(list,'li',row.name+' · '+number.format(row.hours)+' h'));
    }
    const years = new Map();
    for (const row of all) if (row.completedOn) {
      const year = row.completedOn.slice(0,4);
      years.set(year,(years.get(year) || 0)+1);
    }
    element(career,'h3','有手工通关日期的年份');
    if (years.size) {
      const list = element(career,'ul');
      [...years].sort((a,b)=>b[0].localeCompare(a[0])).forEach(([year,count]) => element(list,'li',year+' · '+count+' 项'));
    } else element(career,'p','暂无手工通关日期。');
    element(career,'p','Steam 时长为累计快照，缺少逐年时长明细。');
    element(taste,'h3','已分类且有游玩证据的游戏类型');
    const played = playedGames(games);
    const typed = played.filter(row=>row.genres.length);
    element(taste,'p',typed.length+' / '+played.length+' 款有游玩证据的已分类游戏有来源明确的标签。多标签重复计入，条长按游戏数显示。');
    const genres = new Map();
    for (const row of typed) for (const genre of row.genres) {
      if (!genres.has(genre)) genres.set(genre,{count:0,sources:new Set()});
      const entry = genres.get(genre);
      entry.count++;
      entry.sources.add(row.genreSource);
    }
    if (genres.size) {
      const list = element(taste,'ul');
      list.className = 'genre-bars';
      const sorted = [...genres].sort((a,b)=>b[1].count-a[1].count);
      for (const [label,{count,sources}] of sorted) {
        const item = element(list,'li');
        element(item,'span',label+' · '+count+' 款');
        const bar = element(item,'meter');
        bar.max = sorted[0][1].count;
        bar.value = count;
        bar.setAttribute('aria-label',label+' '+count+' 款');
        element(item,'small','来源 '+[...sources].join('、'));
      }
    }
    element(taste,'h3','个人感想与评分标签');
    const evidence = games.filter(row=>row.review || row.score !== null);
    const tagged = evidence.filter(row=>row.tasteTags.length);
    if (tagged.length) {
      const list = element(taste,'ul');
      tagged.forEach(row=>element(list,'li',row.name+' · '+row.tasteTags.join('、')+
        (row.score === null ? '' : ' · '+row.score+' / 10')));
    }
    element(taste,'p',tagged.length+' / '+evidence.length+' 款有感想或评分的游戏附有手工品味标签。');
  }

  function playedGames(games) {
    return games.filter(row=>row.hours > 0 || row.completedOn || row.review || row.score !== null);
  }

  function showLinkedRecord() {
    const anchor = location.hash.slice(1);
    if (!/^steam-\d+$/.test(anchor)) return;
    const card = byId(anchor);
    if (card) { card.tabIndex = -1; card.focus(); }
    else if (!snapshot) byId('status').textContent = '导入私人 Steam JSON 后可查看该游戏。';
    else byId('status').textContent = '当前导入的库中没有这条游戏记录。';
  }

  byId('import').addEventListener('change', async event => {
    const file = event.target.files[0];
    if (!file) return;
    event.target.disabled = true;
    byId('clear').disabled = true;
    try {
      if (file.size > 8 * 1024 * 1024) throw Error('文件超过 8 MB。');
      const next = normalize(JSON.parse(await file.text()));
      localStorage.setItem(key, JSON.stringify(next));
      snapshot = next;
      byId('search').value = '';
      byId('status').textContent = '已在本机保存 '+next.games.length+' 项。';
      render();
      showLinkedRecord();
    } catch (error) {
      byId('status').textContent = '导入失败，原记录保留。'+error.message;
    } finally {
      event.target.value = '';
      event.target.disabled = false;
      byId('clear').disabled = !snapshot;
    }
  });
  byId('clear').addEventListener('click', () => {
    if (!window.confirm('清除此浏览器的私人游戏数据？原 JSON 文件仍可重新导入。')) return;
    try {
      localStorage.removeItem(key);
      snapshot = null;
      byId('search').value = '';
      render();
      byId('status').textContent = '已清除本机私人数据。';
    } catch {
      byId('status').textContent = '无法清除浏览器存储。';
    }
  });
  byId('search').addEventListener('input', renderLibrary);
  try {
    const saved = localStorage.getItem(key);
    if (saved) snapshot = normalize(JSON.parse(saved));
  } catch {
    byId('status').textContent = '无法读取本机记录，可以重新导入 JSON。';
  }
  render();
  showLinkedRecord();
})();
