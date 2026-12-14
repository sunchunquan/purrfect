/* Two languages, one dictionary. Long-form copy lives here so the HTML stays lean. */

export const LANGS = ['en', 'zh'];

const DICT = {
  en: {
    meta: {
      title: 'Purrfect — Pet a Virtual Cat Online',
      desc: 'Pet a virtual cat in your browser. 13 cats, three snacks, a mood system, a daily cat card, a find-the-cat mini game and a petting journal. No download, no account.'
    },
    brand: { name: 'Purrfect', tag: 'a little cat break' },
    nav: { play: 'Play', games: 'Mini game', atlas: 'Cat atlas', journal: 'Journal', faq: 'FAQ' },
    ui: {
      soundOn: 'Sound on', soundOff: 'Sound off',
      darkOn: 'Switch to moonlight', darkOff: 'Switch to daylight',
      share: 'Share', shareTitle: 'Share this cat break',
      copyLink: 'Copy link', postcard: 'Save postcard', copied: 'Link copied',
      close: 'Close', reset: 'Reset journal', resetAsk: 'Reset your whole petting journal? This cannot be undone.',
      yes: 'Reset', no: 'Keep it',
      language: '中文', languageLabel: 'Switch language'
    },
    hero: {
      title: 'Pet the <em>Cat</em> online',
      sub: 'A minute with a cat, right in your browser. Pick one of 13 cats, stroke slowly behind the ears, and listen for the purr.',
      cta: 'Start petting',
      hint: 'Stroke with a mouse or finger. Space pets the back, T the tail, P a pat.'
    },
    stage: {
      tools: 'Petting tools', accessories: 'Accessories', size: 'Cat size', choose: 'Choose a cat',
      hand: 'Hand', wand: 'Feather wand', laser: 'Laser dot', treat: 'Fish treat',
      none: 'No accessory', crown: 'Crown', ribbon: 'Ribbon', shades: 'Sunglasses', scarf: 'Scarf', flower: 'Flower',
      scene: 'Change scene', custom: 'Upload a photo',
      snacks: 'Snacks', fish: 'Fish treat', nip: 'Catnip', cream: 'Cat stick',
      combo: 'combo', treatLeft: 'treats', pounce: 'Pounce!',
      zones: { head: 'ear scratches', back: 'back strokes', tail: 'tail pulls', butt: 'butt pats' },
      bond: 'Bond',
      toolHint: {
        hand: 'Rub slowly behind the ears, then down the back.',
        wand: 'Wiggle the wand near the cat and wait for the pounce.',
        laser: 'Move the dot across the floor. Cats cannot resist.',
        treat: 'Tap the floor to drop a fish treat.'
      }
    },
    bond: { 0: 'Shy', 1: 'Curious', 2: 'Friendly', 3: 'Best friends', 4: 'Inseparable' },
    mood: {
      low: 'Listless', calm: 'Content', happy: 'Happy', hyper: 'Zoomies',
      label: 'Mood', up: '{cat} is in a better mood', nip: 'Catnip! Rolling around', rough: 'Too fast — the cat flinched'
    },
    daily: {
      kicker: "Today's cat",
      claim: "Collect today's cat",
      claimed: 'Collected today',
      ready: 'Collect for +12 bond and a 50% bonus with this cat all day.',
      done: '50% bond bonus active with {cat} until midnight.',
      streak: '{n}-day streak',
      none: 'No streak yet — collect today to start one.',
      best: 'Best {n}',
      tomorrow: 'Come back tomorrow for a new cat.'
    },
    journal: {
      title: 'Petting journal', saved: 'Saved in this browser',
      strokes: 'Total strokes', time: 'Time together', combo: 'Best combo', treats: 'Treats fed',
      butt: 'Butt pats', pounces: 'Pounces', tail: 'Tail pulls', ears: 'Ear scratches',
      collection: 'Cat collection', discoveries: 'Discoveries', noDiscoveries: 'No discoveries yet.',
      met: 'met', notMet: 'not met yet'
    },
    toast: {
      newCat: 'New entry in your journal: {cat}',
      achievement: 'Discovery unlocked: {name}',
      combo: '{n}× combo!',
      purr: 'Purr…',
      treat: 'Treat eaten',
      allCats: 'All 13 cats collected!',
      postcard: 'Postcard saved',
      daily: "Today's cat: {cat} · +12 bond",
      dailyDone: 'Already collected today — see you tomorrow',
      gameFind: 'Found one! {n} left',
      gameWin: 'All three rooms cleared: +{n} fish',
      gameLose: 'Time up — you found {n} cats'
    },
    game: {
      title: 'Find the cat',
      sub: 'Three attic rooms, a pile of clutter, and cats who are extremely good at hiding.',
      cardTitle: 'A short hidden-object round',
      cardText: 'Play a few rounds, then come back to petting: every cat you spot pays out in fish treats and grows your bond.',
      play: 'Find the cat',
      level: 'Level', found: 'Found', time: 'Time', hint: 'Hint', restart: 'Restart',
      tip: 'Click the cats hiding in the clutter. A wrong click costs three seconds.',
      facts: ['3 rooms, 4–6 cats each', '40–50 seconds per room', 'Every cat found = 1 fish treat'],
      roomClear: 'Room cleared — next one coming up',
      win: 'All three rooms cleared! +{n} fish',
      lose: 'Time up — you found {n} cats'
    },
    how: {
      title: 'How to play',
      items: [
        { t: 'Choose a cat', d: 'Pick any of the 13 cats below the game. The first time you pet one it gets a page in your journal.' },
        { t: 'Stroke the cat', d: 'Rub behind the ears, then make one slow pass down the back. Fast scrubbing breaks the combo — cats prefer slow hands.' },
        { t: 'Play and feed', d: 'Wiggle the feather wand or drag the laser dot and watch the cat pounce. Feed a fish treat to grow the bond faster.' },
        { t: 'Collect and explore', d: 'Claim today\'s cat card for +12 bond and a 50% bonus with that cat all day, then clear the find-the-cat mini game for fish treats.' },
        { t: 'Dress up and unwind', d: 'Add a crown, ribbon or sunglasses, switch to moonlight, and turn sound on for meows and purrs.' }
      ]
    },
    atlas: {
      title: 'The cat atlas',
      sub: 'Thirteen coats and breeds, shot as studio photos and composited live in the browser. Tap a card to hear that cat and start petting.',
      coat: 'Coat or breed', petThis: 'Pet this cat', hear: 'Hear meow'
    },
    places: {
      title: 'Where can you pet a cat?',
      sub: 'Take a cat break at home, after class, or somewhere you can only imagine.',
      items: [
        { id: 'room', t: 'At home', d: 'A sunny cushion, a warm window, and a cat who has nowhere else to be.' },
        { id: 'moonlight', t: 'After dark', d: 'The same room at midnight, with fairy lights and a cat who is finally awake.' },
        { id: 'classroom', t: 'In class', d: 'An imaginary study break beside an open textbook and a chalkboard.' },
        { id: 'cartoon', t: 'Cartoon world', d: 'Candy hills, lollipop trees and a roller-coaster in the distance.' },
        { id: 'moon', t: 'On the Moon', d: 'Outer space, a crater for a cushion, and Earth on the horizon.' },
        { id: 'custom', t: 'Anywhere you like', d: 'Upload a photo and pet the cat wherever you actually are.' }
      ]
    },
    faq: {
      title: 'Questions, answered',
      items: [
        { q: 'Is it free?', a: 'Yes. No account, no download, no ads. Open the page and pet a cat.' },
        { q: 'Does my progress carry over?', a: 'Your journal is stored in this browser only. Same browser, same cats, same bond level. Nothing is sent anywhere.' },
        { q: 'Can I play on my phone?', a: 'Yes. Slide a finger over the cat the same way you would drag a mouse. The layout stacks on narrow screens.' },
        { q: 'Why do some cats have short coats and others are fluffy?', a: 'Each cat is painted from its own palette and fur profile, so a Siamese stays sleek and a Siberian stays thick even at the same body weight.' },
        { q: 'Can I share a cat?', a: 'Use Share to copy a link to that exact cat and scene, or save a postcard of your cat break as a PNG.' },
        { q: 'Does it work offline?', a: 'Once the page has loaded once, yes — the whole thing is a static site with no server calls.' }
      ]
    },
    footer: {
      made: 'Hand-built with canvas, no frameworks, no tracking.',
      note: 'A fan-made cat corner. Cats are drawn procedurally, so every coat is a palette, not a picture.'
    },
    journalStats: { empty: 'Start petting to fill this in.' }
  },

  zh: {
    meta: {
      title: 'Purrfect 喵呜屋 — 在线撸猫',
      desc: '在浏览器里撸一只虚拟猫。13 只猫、三种零食、心情值、每日猫签、找猫小游戏、6 个场景和一本撸猫手账。无需下载，无需账号。'
    },
    brand: { name: 'Purrfect', tag: '喵呜屋 · 片刻撸猫' },
    nav: { play: '开始撸', games: '小游戏', atlas: '猫咪图鉴', journal: '手账', faq: '常见问题' },
    ui: {
      soundOn: '声音已开', soundOff: '声音已关',
      darkOn: '切换到月夜', darkOff: '切换到白天',
      share: '分享', shareTitle: '分享这次撸猫',
      copyLink: '复制链接', postcard: '保存明信片', copied: '链接已复制',
      close: '关闭', reset: '重置手账', resetAsk: '要清空整本撸猫手账吗？此操作不可撤销。',
      yes: '确认重置', no: '再想想',
      language: 'EN', languageLabel: '切换语言'
    },
    hero: {
      title: '在线撸<em>猫</em>',
      sub: '一只猫，一分钟，就在浏览器里。从 13 只猫里挑一只，慢慢从耳后顺到背脊，然后听它打呼噜。',
      cta: '开始撸猫',
      hint: '用鼠标或手指抚摸。空格摸背，T 摸尾巴，P 拍屁股。'
    },
    stage: {
      tools: '撸猫工具', accessories: '猫咪配饰', size: '猫咪大小', choose: '选一只猫',
      hand: '手', wand: '羽毛棒', laser: '激光点', treat: '小鱼干',
      none: '不戴配饰', crown: '小皇冠', ribbon: '蝴蝶结', shades: '墨镜', scarf: '围巾', flower: '小花',
      scene: '切换场景', custom: '上传照片',
      snacks: '零食', fish: '小鱼干', nip: '猫薄荷', cream: '猫条',
      combo: '连击', treatLeft: '小鱼干', pounce: '扑！',
      zones: { head: '耳后按摩', back: '背部抚摸', tail: '尾巴拉扯', butt: '屁股拍打' },
      bond: '亲密度',
      toolHint: {
        hand: '在耳后慢慢画圈，再顺着背脊摸下去。',
        wand: '让羽毛棒在猫面前晃动，等它扑上来。',
        laser: '让红点在地面上移动，猫很难抗拒。',
        treat: '点击地面放下一条小鱼干。'
      }
    },
    bond: { 0: '害羞', 1: '好奇', 2: '亲近', 3: '好朋友', 4: '形影不离' },
    mood: {
      low: '没精神', calm: '平静', happy: '开心', hyper: '超兴奋',
      label: '心情', up: '{cat} 的心情好了一点', nip: '猫薄荷！猫在地上打滚', rough: '手太快了，猫缩了一下'
    },
    daily: {
      kicker: '今日猫签',
      claim: '领取今日猫签',
      claimed: '今日已领取',
      ready: '领取可 +12 亲密度，当日和它互动再享 50% 加成。',
      done: '今天和 {cat} 互动有 50% 亲密度加成。',
      streak: '连续 {n} 天',
      none: '还没有连签，今天领取就是第 1 天。',
      best: '最长 {n} 天',
      tomorrow: '明天再来抽另一只猫。'
    },
    journal: {
      title: '撸猫手账', saved: '保存在此浏览器',
      strokes: '累计抚摸', time: '相处时长', combo: '最高连击', treats: '喂食次数',
      butt: '拍屁股', pounces: '扑击', tail: '摸尾巴', ears: '耳后按摩',
      collection: '猫咪收集', discoveries: '发现', noDiscoveries: '还没有发现。',
      met: '已认识', notMet: '未认识'
    },
    toast: {
      newCat: '手账新增一页：{cat}',
      achievement: '解锁发现：{name}',
      combo: '{n} 连击！',
      purr: '呼噜呼噜…',
      treat: '小鱼干吃掉了',
      allCats: '13 只猫全部收集完成！',
      postcard: '明信片已保存',
      daily: '今日猫签：{cat} · 亲密度 +12',
      dailyDone: '今天已经领过了，明天再来',
      gameFind: '找到一只！还剩 {n} 只',
      gameWin: '三关全部通关：小鱼干 +{n}',
      gameLose: '时间到，找到 {n} 只猫'
    },
    game: {
      title: '找猫小游戏',
      sub: '三间阁楼，一堆杂物，还有几只特别会藏的猫。',
      cardTitle: '一局短的寻物游戏',
      cardText: '玩几局再回去撸猫：每找到一只猫都会换成小鱼干，还能涨亲密度。',
      play: '开始找猫',
      level: '关卡', found: '已找到', time: '剩余', hint: '提示', restart: '重来',
      tip: '点出藏在杂物里的猫。点错一次扣 3 秒。',
      facts: ['3 个房间，每关 4–6 只猫', '每关 40–50 秒', '每找到一只 = 1 条小鱼干'],
      roomClear: '这间找完了，下一间马上来',
      win: '三关全部通关！小鱼干 +{n}',
      lose: '时间到，找到 {n} 只猫'
    },
    how: {
      title: '怎么玩',
      items: [
        { t: '选一只猫', d: '游戏下方有 13 只猫，随便挑。第一次抚摸它时，手账里就会多一页。' },
        { t: '抚摸它', d: '在耳后揉一揉，再顺着背脊慢慢摸下去。手太快会打断连击——猫喜欢慢一点的手。' },
        { t: '陪它玩，喂它吃', d: '晃动羽毛棒，或拖动激光点，看猫扑上去。喂一条小鱼干，亲密度涨得更快。' },
        { t: '收猫签，找猫', d: '领取今日猫签 +12 亲密度，当日和它互动再享 50% 加成；再去「找猫」小游戏里找猫换小鱼干。' },
        { t: '打扮它，放松一下', d: '戴上皇冠、蝴蝶结或墨镜，切换到月夜，打开声音听喵叫和呼噜。' }
      ]
    },
    atlas: {
      title: '猫咪图鉴',
      sub: '13 种毛色与品种，写实照片素材 + 浏览器实时合成。点一张卡片，听它的叫声，然后开始撸。',
      coat: '毛色 / 品种', petThis: '撸这只猫', hear: '听喵叫'
    },
    places: {
      title: '可以去哪里撸猫？',
      sub: '在家、在课间，或者在只能想象的地方，给自己一个撸猫的间隙。',
      items: [
        { id: 'room', t: '在家', d: '一块晒到太阳的软垫、一扇暖窗，还有一只哪儿也不打算去的猫。' },
        { id: 'moonlight', t: '入夜之后', d: '同一间屋子到了午夜，串灯亮着，猫终于精神了。' },
        { id: 'classroom', t: '在教室', d: '摊开的课本旁边，想象中的课间休息。' },
        { id: 'cartoon', t: '糖果世界', d: '糖果山丘、棒棒糖树，远处还有过山车。' },
        { id: 'moon', t: '在月球', d: '外太空，陨石坑当软垫，地平线上是地球。' },
        { id: 'custom', t: '你想的任何地方', d: '上传一张照片，就在你真实所在的地方撸猫。' }
      ]
    },
    faq: {
      title: '常见问题',
      items: [
        { q: '免费吗？', a: '免费。没有账号、不用下载、没有广告。打开页面就能撸。' },
        { q: '进度会保留吗？', a: '手账只存在这个浏览器里。同一个浏览器，同一批猫，同一份亲密度。数据不会上传。' },
        { q: '手机上能玩吗？', a: '可以。用手指在猫身上滑动，跟拖动鼠标一样。窄屏时界面会自动改成上下堆叠。' },
        { q: '为什么有的猫毛短，有的很蓬？', a: '每只猫都有独立的配色和毛发参数，所以同样大小下，暹罗猫依然细滑，西伯利亚猫依然厚实。' },
        { q: '能分享吗？', a: '用「分享」可以复制指向这只猫和场景的链接，也能把这次撸猫存成 PNG 明信片。' },
        { q: '离线能用吗？', a: '页面加载过一次之后就可以。整站是纯静态的，没有任何服务器请求。' }
      ]
    },
    footer: {
      made: '用手写的 Canvas 代码做成，没有框架，没有跟踪。',
      note: '一个爱好者做的小猫角落。猫是程序绘制的，所以每种毛色只是一组配色，不是图片。'
    },
    journalStats: { empty: '开始抚摸，这里就会有数字。' }
  }
};

const state = { lang: 'en' };

export function setLang(lang) {
  state.lang = LANGS.includes(lang) ? lang : 'en';
  document.documentElement.lang = state.lang === 'zh' ? 'zh-CN' : 'en';
  return state.lang;
}

export function getLang() { return state.lang; }

export function dict() { return DICT[state.lang]; }

/* t('journal.title') or t('toast.newCat', {cat: 'Momo'}) */
export function t(path, vars) {
  const parts = path.split('.');
  let node = DICT[state.lang];
  for (const p of parts) {
    if (node == null) break;
    node = node[p];
  }
  if (node == null) {
    node = DICT.en;
    for (const p of parts) {
      if (node == null) break;
      node = node[p];
    }
  }
  if (typeof node !== 'string') return node;
  if (!vars) return node;
  return node.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
}

export function pick(obj) {
  if (obj == null) return '';
  if (typeof obj === 'string') return obj;
  return obj[state.lang] || obj.en || '';
}

/* Fill every [data-i18n] / [data-i18n-attr] node in the document. */
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    const key = el.getAttribute('data-i18n');
    const val = t(key);
    if (typeof val === 'string') {
      if (el.hasAttribute('data-i18n-html')) el.innerHTML = val;
      else el.textContent = val;
    }
  });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    const spec = el.getAttribute('data-i18n-attr');
    spec.split(',').forEach((pair) => {
      const [attr, key] = pair.split(':').map((x) => x.trim());
      if (attr && key) el.setAttribute(attr, t(key));
    });
  });
  document.title = t('meta.title');
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute('content', t('meta.desc'));
}

export const ACHIEVEMENTS = [
  { id: 'first_pet', icon: '🐾', name: { en: 'First touch', zh: '第一次触碰' }, desc: { en: 'Pet any cat for the first time.', zh: '第一次抚摸任意一只猫。' } },
  { id: 'combo_15', icon: '💫', name: { en: 'Steady hand', zh: '稳定的手' }, desc: { en: 'Reach a 15-stroke combo.', zh: '达成 15 连击。' } },
  { id: 'combo_40', icon: '✨', name: { en: 'Cat whisperer', zh: '猫语者' }, desc: { en: 'Reach a 40-stroke combo.', zh: '达成 40 连击。' } },
  { id: 'all_cats', icon: '🏆', name: { en: 'Full album', zh: '全收集' }, desc: { en: 'Meet all 13 cats.', zh: '认识全部 13 只猫。' } },
  { id: 'treats_5', icon: '🐟', name: { en: 'Snack time', zh: '加餐时间' }, desc: { en: 'Feed five fish treats.', zh: '喂下 5 条小鱼干。' } },
  { id: 'tail_20', icon: '🎏', name: { en: 'Tail enthusiast', zh: '尾巴爱好者' }, desc: { en: 'Pull the tail 20 times.', zh: '摸尾巴 20 次。' } },
  { id: 'butt_10', icon: '👋', name: { en: 'Pat patrol', zh: '拍屁屁专员' }, desc: { en: 'Give 10 butt pats.', zh: '拍屁股 10 次。' } },
  { id: 'pounce_10', icon: '🪶', name: { en: 'Pounce champion', zh: '扑击冠军' }, desc: { en: 'Make a cat pounce 10 times.', zh: '让猫扑击 10 次。' } },
  { id: 'night_owl', icon: '🌙', name: { en: 'Night owl', zh: '夜猫子' }, desc: { en: 'Spend a minute in the moonlight.', zh: '在月夜场景待满一分钟。' } },
  { id: 'long_stay', icon: '🕰️', name: { en: 'Long cat break', zh: '长长的猫间隙' }, desc: { en: 'Stay with a cat for ten minutes.', zh: '单次陪伴满 10 分钟。' } },
  { id: 'purr_master', icon: '🎵', name: { en: 'Purr engine', zh: '呼噜发动机' }, desc: { en: 'Keep a cat purring for 30 seconds in total.', zh: '累计让猫呼噜 30 秒。' } },
  { id: 'daily_7', icon: '📅', name: { en: 'Seven days running', zh: '七日陪伴' }, desc: { en: 'Visit seven days in a row.', zh: '连续七天回来撸猫。' } },
  { id: 'catnip_5', icon: '🌿', name: { en: 'Nip head', zh: '薄荷上头' }, desc: { en: 'Feed five sprigs of catnip.', zh: '喂下 5 次猫薄荷。' } },
  { id: 'find_cat', icon: '🔍', name: { en: 'Cat spotter', zh: '寻猫高手' }, desc: { en: 'Clear all three rooms of the find-the-cat game.', zh: '通关找猫小游戏的全部三关。' } },
  { id: 'mood_90', icon: '😻', name: { en: 'Over the moon', zh: '心花怒放' }, desc: { en: 'Get a cat above 90 mood.', zh: '让任意一只猫的心情超过 90。' } },
  { id: 'postcard', icon: '📮', name: { en: 'Postcard sender', zh: '明信片寄出' }, desc: { en: 'Save a postcard of your cat break.', zh: '导出一张撸猫明信片。' } }
];
