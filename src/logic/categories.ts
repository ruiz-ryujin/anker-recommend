import type { Answers, CategoryLogic, Option, Product, Question } from './types.ts';
import { ANY, yen } from './engine.ts';

/**
 * カテゴリごとの質問（選択のみ）→ 条件 → 点数 → 理由文。設計：recommend/design.md §4。
 * 理由文（why）はスペック・属性に書いてあることだけを使う。記載の無い属性は「合わない」扱い（推測で通さない）。
 * 質問の順番：用途 → 機器・場所 → 重視すること → 予算（design.md 論点A）
 */

// ---------- 小道具 ----------
type A = Product['a'];
const n = (a: A, k: string) => (typeof a[k] === 'number' ? (a[k] as number) : undefined);
const t = (a: A, k: string) => a[k] === true;
const ge = (a: A, k: string, v: number) => (n(a, k) ?? -Infinity) >= v;
const le = (a: A, k: string, v: number) => (n(a, k) ?? Infinity) <= v;
const row = (p: Product, k: string) => p.rows.find((r) => r.k === k)?.v;

function budget(steps: number[], hint = '金額が出なければ「安め」か「気にしない」で大丈夫です'): Question {
  return {
    id: 'budget',
    ask: 'ご予算はどれくらいですか？',
    short: '予算',
    hint,
    kind: 'budget',
    noAny: true,
    options: [
      ...steps.map((v): Option => ({ id: String(v), label: `${yen(v)}まで`, budget: v })),
      // 抽象枠（本人指示 2026-12-10）。「気にしない」は旧「決めていない」と同じ働きなので置き換え（id 'none' はURL互換のため据え置き）
      { id: 'cheap', label: '安め', sub: '条件に合う中で安いほうから', budget: null, cheap: true },
      { id: 'none', label: '気にしない', sub: '予算でしぼらない', budget: null },
    ],
  };
}

const CABLE_WHY: Record<string, string> = {
  builtin: 'USB-Cケーブルが一体で、ケーブルを持ち歩かなくていい',
  retract: '巻取り式USB-Cケーブルが一体で、使う時だけ引き出せる',
  lightning: 'Lightning端子が一体で、ケーブル不要',
  'usbc-connector': 'USB-C端子が一体で、ケーブル不要',
  included: 'USB-Cケーブルが同梱で、買ってすぐ使える',
};

// ---------- 充電器 ----------
const charger: CategoryLogic = {
  id: 'charger',
  questions: [
    {
      id: 'what', ask: '何を充電されますか？', short: '充電するもの',
      hint: '同時に何台つなぐかで、ポートの数が決まります',
      options: [
        { id: 'phone', label: 'スマホ1台', sub: 'iPhone・Android',
          score: (p) => (le(p.a, 'w', 45) ? 2 : 0) + (le(p.a, 'w', 30) ? 1 : 0) - (t(p.a, 'desk') ? 3 : 0),
          why: (p) => (le(p.a, 'w', 45) ? `スマホ1台にちょうどいい最大${n(p.a, 'w')}W` : null) },
        { id: 'multi', label: 'スマホ＋タブレットやイヤホン', sub: '2〜3台を同時に',
          need: (p) => ge(p.a, 'ports', 2),
          score: (p) => (le(p.a, 'ports', 4) ? 2 : 0),
          why: (p) => `${n(p.a, 'ports')}ポートで同時に充電できる` },
        { id: 'laptop', label: 'ノートPCも', sub: 'MacBook・USB-C充電のPC',
          need: (p) => ge(p.a, 'w', 45),
          score: (p) => (ge(p.a, 'w', 65) ? 1 : 0),
          why: (p) => `単ポート最大${n(p.a, 'w')}WでノートPCにも` },
        { id: 'bigpc', label: '高出力のノートPC', sub: '16インチなど100W以上',
          need: (p) => ge(p.a, 'w', 100),
          score: (p) => (ge(p.a, 'w', 140) ? 1 : 0),
          why: (p) => `単ポート最大${n(p.a, 'w')}Wで高出力のノートPCにも` },
        { id: 'many', label: 'PCを含めて4台以上を机で', sub: 'まとめて充電したい',
          need: (p) => ge(p.a, 'ports', 4) && ge(p.a, 'w', 45),
          score: (p) => (t(p.a, 'desk') ? 2 : 0),
          why: (p) => `${n(p.a, 'ports')}台同時・合計最大${n(p.a, 'total')}W` },
      ],
    },
    {
      id: 'where', ask: 'どこで使うことが多いですか？', short: '使う場所',
      options: [
        { id: 'home', label: '家・職場', score: (p) => (t(p.a, 'intl') ? -2 : 0) },
        { id: 'carry', label: '持ち歩く', sub: 'カバン・出張',
          need: (p) => !t(p.a, 'desk'),
          score: (p) => (t(p.a, 'fold') ? 2 : 0) + (le(p.a, 'g', 130) ? 1 : 0) - (t(p.a, 'intl') ? 2 : 0),
          why: (p) => (t(p.a, 'fold') ? '折りたたみ式プラグで持ち歩きやすい' : null) },
        { id: 'abroad', label: '海外でも使う', sub: '旅行・出張',
          need: (p) => t(p.a, 'intl'),
          why: () => '200以上の国と地域（A・C・Gタイプ）のコンセントに対応' },
      ],
    },
    {
      id: 'cable', ask: '充電に使うケーブルはお持ちですか？', short: 'ケーブル',
      hint: 'ケーブルの端子（USB-C／USB-A）を一緒に確認すると確実です',
      options: [
        { id: 'c', label: 'USB-Cのケーブルがある' },
        { id: 'a', label: 'USB-Aのケーブルも使いたい', sub: '昔からのケーブル',
          need: (p) => t(p.a, 'usbA'), why: () => 'USB-Aポートがあり、手持ちのUSB-Aケーブルも使える' },
        { id: 'want', label: 'ケーブルも一緒にほしい',
          score: (p) => (['included', 'builtin', 'retract'].includes(String(p.a.cable)) ? 3 : 0),
          why: (p) => CABLE_WHY[String(p.a.cable)] ?? null },
      ],
    },
    budget([3000, 5000, 10000, 20000]),
  ],
};

// ---------- モバイルバッテリー ----------
const battery: CategoryLogic = {
  id: 'battery',
  questions: [
    {
      id: 'what', ask: '何を充電されますか？', short: '充電するもの',
      hint: 'iPhoneは15以降がUSB-C、14以前がLightningです',
      options: [
        { id: 'c', label: 'USB-Cのスマホ', sub: 'Android・iPhone 15以降',
          need: (p) => p.a.cable !== 'lightning',
          score: (p) => (t(p.a, 'laptop') ? -1 : 0) },
        { id: 'lightning', label: 'Lightningのスマホ', sub: 'iPhone 14以前',
          need: (p) => p.a.cable !== 'usbc-connector',
          score: (p) => (t(p.a, 'lightning') ? 3 : 0),
          why: (p) => (p.a.cable === 'lightning' ? 'Lightning端子に直接挿せてケーブル不要' : t(p.a, 'lightning') ? 'Lightningケーブルを内蔵' : null) },
        { id: 'laptop', label: 'ノートPCも', sub: 'USB-Cで充電するPC',
          need: (p) => ge(p.a, 'out', 45),
          score: (p) => (t(p.a, 'laptop') ? 2 : 0),
          why: (p) => `USB-C最大${n(p.a, 'out')}WでノートPCにも` },
      ],
    },
    {
      id: 'cap', ask: 'スマホを何回くらい充電したいですか？', short: '容量',
      hint: '目安：5000mAhで約1回、10000mAhで約2回、20000mAhで約4回（公式記載の目安）',
      options: [
        { id: '1', label: '1回分で十分', sub: '軽さ優先（5000mAh前後）',
          score: (p) => (le(p.a, 'mah', 5000) ? 2 : 0) + (le(p.a, 'g', 150) ? 1 : 0),
          why: (p) => (le(p.a, 'g', 150) ? `約${n(p.a, 'g')}gと軽い` : null) },
        { id: '2', label: '2回分くらい', sub: '10000mAh前後',
          need: (p) => ge(p.a, 'mah', 9600),
          score: (p) => (le(p.a, 'mah', 10000) ? 2 : 0),
          why: (p) => `${n(p.a, 'mah')?.toLocaleString('ja-JP')}mAh` },
        { id: '4', label: '4回分以上', sub: '20000mAh以上',
          need: (p) => ge(p.a, 'mah', 20000),
          why: (p) => `${n(p.a, 'mah')?.toLocaleString('ja-JP')}mAhの大容量` },
      ],
    },
    {
      id: 'style', ask: 'いちばん重視することは？', short: '重視',
      options: [
        { id: 'nocable', label: 'ケーブルを持ち歩きたくない',
          need: (p) => ['builtin', 'retract', 'lightning', 'usbc-connector'].includes(String(p.a.cable)),
          why: (p) => CABLE_WHY[String(p.a.cable)] },
        { id: 'magnet', label: 'iPhoneにマグネットで付けたい', sub: 'ワイヤレスで充電',
          need: (p) => t(p.a, 'magnet'),
          score: (p) => (ge(p.a, 'wl', 15) ? 2 : 0),
          why: (p) => `マグネットで付けてワイヤレス最大${n(p.a, 'wl')}W` },
        { id: 'fusion', label: '充電器も兼ねたい', sub: 'コンセントに挿せる',
          need: (p) => t(p.a, 'fusion'),
          why: () => 'コンセントに挿せば充電器になり、本体も充電される' },
        { id: 'thin', label: '薄さ・軽さ',
          score: (p) => (le(p.a, 'thick', 10) ? 3 : le(p.a, 'thick', 16) ? 2 : 0) + (le(p.a, 'g', 150) ? 1 : 0),
          why: (p) => (n(p.a, 'thick') !== undefined ? `厚さ約${n(p.a, 'thick')}mm` : null) },
        { id: 'display', label: '残量を数字で見たい',
          need: (p) => t(p.a, 'display'),
          why: () => 'ディスプレイで残量などが見える' },
      ],
    },
    budget([5000, 8000, 12000, 25000]),
  ],
};

// ---------- ワイヤレス充電 ----------
const wireless: CategoryLogic = {
  id: 'wireless',
  questions: [
    {
      id: 'n', ask: '何を充電されますか？', short: '充電するもの',
      options: [
        { id: '1', label: 'スマホだけ', score: (p) => (n(p.a, 'n') === 1 ? 1 : 0) },
        { id: '3', label: 'iPhone＋Apple Watch＋イヤホン', sub: '3台まとめて',
          need: (p) => n(p.a, 'n') === 3, why: () => 'iPhone・Apple Watch・イヤホンを3台同時に' },
      ],
    },
    {
      id: 'where', ask: 'どこで使いますか？', short: '使う場所',
      options: [
        { id: 'desk', label: '机・ベッドの横', need: (p) => !t(p.a, 'car'), score: (p) => (t(p.a, 'stand') ? 1 : 0) },
        { id: 'travel', label: '旅行・出張にも持って行く', need: (p) => !t(p.a, 'car'),
          score: (p) => (t(p.a, 'travel') ? 3 : 0) - (le(p.a, 'g', 200) ? 0 : 1),
          why: (p) => (t(p.a, 'travel') && t(p.a, 'fold') ? '折りたたんで持ち運べる' : null) },
        { id: 'car', label: '車の中', need: (p) => t(p.a, 'car'), why: () => '車のエアコン吹き出し口に取り付ける' },
      ],
    },
    {
      id: 'prio', ask: 'いちばん重視することは？', short: '重視',
      options: [
        { id: 'fast', label: '充電の速さ',
          score: (p) => (ge(p.a, 'phone', 25) ? 3 : ge(p.a, 'phone', 15) ? 1 : 0) + (t(p.a, 'cool') ? 1 : 0),
          why: (p) => (ge(p.a, 'phone', 25) ? 'スマホ最大25W（Qi2 25W）で速い' + (t(p.a, 'cool') ? '・冷却付き' : '') : null) },
        { id: 'stand', label: '立てて画面を見ながら', need: (p) => t(p.a, 'stand'), why: () => '立てたまま使える（スタンドになる）' },
        { id: 'set', label: '充電器もセットでほしい',
          score: (p) => (t(p.a, 'inbox') ? 3 : 0),
          why: (p) => (t(p.a, 'inbox') ? '充電器とケーブルが同梱' : null) },
        { id: 'cheap', label: 'なるべく安く', score: (p) => (p.price <= 3000 ? 3 : p.price <= 5000 ? 1 : 0) },
      ],
    },
    budget([3000, 5000, 15000, 25000]),
  ],
};

// ---------- デスク周り ----------
const deskIs = (a: Answers, ...g: string[]) => g.includes(a.goal);
const desk: CategoryLogic = {
  id: 'desk',
  questions: [
    {
      id: 'goal', ask: '何をしたいですか？', short: 'したいこと', noAny: true,
      options: [
        { id: 'outlet', label: 'コンセント・USBを増やしたい', sub: '電源タップ', need: (p) => p.a.kind === 'strip' },
        { id: 'dock', label: 'ノートPCをモニターにつなぎたい', sub: 'ドッキングステーション', need: (p) => p.a.kind === 'dock' },
        { id: 'sd', label: 'SDカードの写真をiPhoneへ', sub: 'カードリーダー', need: (p) => p.a.kind === 'reader',
          why: () => 'SD・microSDの写真をiPhoneに取り込める' },
        { id: 'hdmi', label: 'テレビ・ゲーム機をつなぐケーブル', sub: 'HDMI', need: (p) => p.a.kind === 'cable-video',
          why: () => 'HDMI 2.1で4K（120Hz）／8K（60Hz）' },
        { id: 'usbc', label: 'ノートPCの充電用ケーブル', sub: 'USB-C', need: (p) => p.a.kind === 'cable-power',
          why: () => '最大240Wで高出力のノートPCにも' },
        { id: 'base', label: 'Prime Power Bankの充電台', need: (p) => p.a.kind === 'base', withAddons: true,
          why: () => 'Prime Power Bankを置くだけで充電' },
      ],
    },
    {
      id: 'place', ask: 'どう置きますか？', short: '置き方', showIf: (a) => deskIs(a, 'outlet'),
      options: [
        { id: 'top', label: '机の上に置く', score: (p) => (t(p.a, 'travel') ? -1 : 0) },
        { id: 'clamp', label: '机の天板に固定したい', need: (p) => t(p.a, 'clamp'), why: () => '工具不要で机の天板に挟んで固定' },
        { id: 'travel', label: '持ち運んで使う', sub: 'ホテル・出張', score: (p) => (t(p.a, 'travel') ? 3 : 0),
          why: (p) => (t(p.a, 'travel') ? '薄型で持ち運び向き' : null) },
      ],
    },
    {
      id: 'usb', ask: 'USBで何を充電しますか？', short: 'USBで充電', showIf: (a) => deskIs(a, 'outlet'),
      options: [
        { id: 'phone', label: 'スマホやタブレット中心' },
        { id: 'laptop', label: 'ノートPCも', need: (p) => t(p.a, 'laptop'), why: (p) => `USB合計最大${n(p.a, 'usb')}W` },
        { id: 'cable', label: 'USB-Cケーブルも付いているといい', score: (p) => (p.a.cable === 'retract' ? 3 : 0),
          why: (p) => (p.a.cable === 'retract' ? '巻取り式USB-Cケーブルを内蔵' : null) },
      ],
    },
    {
      id: 'mon', ask: 'モニターは何枚つなぎますか？', short: 'モニター', showIf: (a) => deskIs(a, 'dock'),
      options: [
        { id: '2', label: '4Kモニターを2枚', need: (p) => t(p.a, 'dual'), why: () => 'HDMI×2で4Kデュアルディスプレイ' },
        { id: 'tb', label: 'Thunderbolt対応のPCで高速に', need: (p) => t(p.a, 'tb'), why: () => 'Thunderbolt 5で最大120Gbps' },
      ],
    },
    { ...budget([5000, 10000, 20000, 50000]), showIf: (a) => deskIs(a, 'outlet', 'dock') },
  ],
};

// ---------- イヤホン ----------
const isOpen = (p: Product) => String(p.a.type ?? '').startsWith('open');
const ncWhy = (p: Product) => {
  const v = n(p.a, 'nc');
  return v === undefined ? null : v === 1 ? 'アクティブノイズキャンセリング' : `ウルトラノイズキャンセリング${v.toFixed(1)}`;
};
const earbuds: CategoryLogic = {
  id: 'earbuds',
  questions: [
    {
      id: 'use', ask: 'どんな時に使うことが多いですか？', short: '使い方',
      options: [
        { id: 'commute', label: '通勤・電車', sub: '周りの音を減らしたい',
          need: (p) => n(p.a, 'nc') !== undefined,
          score: (p) => (ge(p.a, 'nc', 4) ? 3 : ge(p.a, 'nc', 3.5) ? 2 : 1),
          why: ncWhy },
        { id: 'sport', label: '運動・ジム', sub: '汗・外れにくさ',
          score: (p) => (t(p.a, 'sport') ? 4 : 0) + (['IP67', 'IP68', 'IP57'].includes(String(p.a.ip)) ? 2 : 0) + (p.a.type === 'open-hook' ? 2 : 0),
          why: (p) => (t(p.a, 'sport') ? '伸縮・角度調整できるイヤーフック付き・IP68' : p.a.type === 'open-hook' ? `耳に掛けるイヤーフック型・${p.a.ip}` : p.a.ip ? `防塵防水${p.a.ip}` : null) },
        { id: 'call', label: '会議・通話', sub: '声をはっきり届けたい',
          score: (p) => (ge(p.a, 'mic', 8) ? 3 : ge(p.a, 'mic', 6) ? 2 : ge(p.a, 'mic', 4) ? 1 : 0) + (t(p.a, 'recorder') ? 1 : 0),
          why: (p) => (row(p, 'マイク') && row(p, 'マイク') !== '記載なし' ? `マイク：${row(p, 'マイク')}` : null) },
        { id: 'aware', label: 'ながら聴き', sub: '耳をふさがずに',
          need: isOpen,
          why: (p) => `耳をふさがないオープンイヤー（${p.a.type === 'open-hook' ? 'イヤーフック型' : 'イヤーカフ型'}）` },
      ],
    },
    {
      id: 'fit', ask: '着け方の好みはありますか？', short: '着け方', showIf: (a) => a.use !== 'aware' && a.use !== 'commute',
      options: [
        { id: 'in', label: '耳に入れるタイプ', sub: 'オープンイヤー以外', need: (p) => !isOpen(p) },
        { id: 'open', label: '耳をふさがないタイプ', sub: 'オープンイヤー', need: isOpen,
          why: () => '耳をふさがないオープンイヤー' },
      ],
    },
    {
      id: 'form', ask: '耳への着け方は？', short: '着け方', showIf: (a) => a.use === 'aware',
      options: [
        { id: 'cuff', label: '耳に挟む', sub: 'イヤーカフ型', need: (p) => p.a.type === 'open-cuff' },
        { id: 'hook', label: '耳に掛ける', sub: 'イヤーフック型', need: (p) => p.a.type === 'open-hook',
          why: () => '耳に掛けるイヤーフック型で角度調整4段階' },
      ],
    },
    {
      id: 'prio', ask: 'いちばん重視することは？', short: '重視',
      options: [
        { id: 'quiet', label: '静かさ', sub: 'ノイズキャンセリングの強さ',
          need: (p) => n(p.a, 'nc') !== undefined,
          score: (p) => (ge(p.a, 'nc', 4) ? 3 : ge(p.a, 'nc', 3.5) ? 2 : 1), why: ncWhy },
        { id: 'sound', label: '音質', sub: 'LDAC対応', need: (p) => p.a.ldac === true, why: () => '高音質のLDACに対応' },
        { id: 'battery', label: '電池の長さ',
          score: (p) => (ge(p.a, 'case', 40) ? 3 : ge(p.a, 'case', 32) ? 2 : ge(p.a, 'case', 30) ? 1 : 0),
          why: (p) => (n(p.a, 'case') !== undefined ? `ケース込み最大${n(p.a, 'case')}時間` : null) },
        { id: 'wlc', label: 'ケースを置くだけで充電', sub: 'ワイヤレス充電', need: (p) => p.a.wlc === true,
          why: () => '充電ケースがワイヤレス充電に対応' },
      ],
    },
    budget([6000, 10000, 15000, 25000]),
  ],
};

// ---------- ヘッドホン ----------
const headphones: CategoryLogic = {
  id: 'headphones',
  questions: [
    {
      id: 'use', ask: 'どんな時に使うことが多いですか？', short: '使い方',
      options: [
        { id: 'move', label: '通勤・移動中', score: (p) => (ge(p.a, 'nc', 3.5) ? 2 : 0) + (t(p.a, 'fold') ? 2 : 0),
          why: (p) => (t(p.a, 'fold') ? '折りたためて持ち運びやすい' : null) },
        { id: 'home', label: '家でじっくり音楽', score: (p) => (p.a.ldac === true ? 2 : 0), why: (p) => (p.a.ldac === true ? '高音質のLDACに対応' : null) },
        { id: 'work', label: '在宅ワーク・会議', score: (p) => (t(p.a, 'mp') ? 2 : 0), why: (p) => (t(p.a, 'mp') ? 'マルチポイント対応' : null) },
      ],
    },
    {
      id: 'prio', ask: 'いちばん重視することは？', short: '重視',
      options: [
        { id: 'quiet', label: '静かさ', sub: 'ノイズキャンセリングの強さ',
          score: (p) => (ge(p.a, 'nc', 4) ? 3 : ge(p.a, 'nc', 3.5) ? 2 : ge(p.a, 'nc', 1) ? 1 : 0), why: ncWhy },
        { id: 'battery', label: '電池の長さ', score: (p) => (ge(p.a, 'ncHours', 50) ? 3 : ge(p.a, 'ncHours', 40) ? 1 : 0),
          why: (p) => `最大${n(p.a, 'hours')}時間（NC ONで${n(p.a, 'ncHours')}時間）` },
        { id: 'sound', label: '音質', sub: 'LDAC対応', need: (p) => p.a.ldac === true, why: () => '高音質のLDACに対応' },
        { id: 'fold', label: '折りたたんで持ち運ぶ', need: (p) => t(p.a, 'fold'), why: () => '折りたたみ可能（FlexiCurve構造）' },
      ],
    },
    budget([10000, 15000, 20000]),
  ],
};

// ---------- スピーカー ----------
const speaker: CategoryLogic = {
  id: 'speaker',
  questions: [
    {
      id: 'where', ask: 'どこで使いますか？', short: '使う場所',
      options: [
        { id: 'home', label: '家の中' },
        { id: 'out', label: 'アウトドア・キャンプ', score: (p) => (ge(p.a, 'hours', 24) ? 2 : 0),
          why: (p) => `最大${n(p.a, 'hours')}時間・${p.a.ip}` },
        { id: 'sea', label: '海・水辺', score: (p) => (t(p.a, 'sea') ? 4 : p.a.ip === 'IP67' ? 1 : 0),
          why: (p) => (t(p.a, 'sea') ? 'IP68・耐海水・水に浮く' : `防水${p.a.ip}`) },
      ],
    },
    {
      id: 'prio', ask: 'いちばん重視することは？', short: '重視',
      options: [
        { id: 'loud', label: '大きな音', score: (p) => (ge(p.a, 'wout', 50) ? 3 : ge(p.a, 'wout', 16) ? 2 : ge(p.a, 'wout', 12) ? 1 : 0),
          why: (p) => `出力${n(p.a, 'wout')}W` },
        { id: 'light', label: '軽さ', score: (p) => (le(p.a, 'g', 300) ? 3 : le(p.a, 'g', 400) ? 2 : le(p.a, 'g', 500) ? 1 : 0),
          why: (p) => `約${n(p.a, 'g')}g` },
        { id: 'long', label: '電池の長さ', score: (p) => (ge(p.a, 'hours', 24) ? 2 : ge(p.a, 'hours', 20) ? 1 : 0),
          why: (p) => `最大${n(p.a, 'hours')}時間` },
        { id: 'multi', label: '2台以上で鳴らしたい', need: (p) => row(p, '2台以上で鳴らす') !== '記載なし',
          why: (p) => row(p, '2台以上で鳴らす') },
      ],
    },
    budget([5000, 10000]),
  ],
};

// ---------- プロジェクター ----------
const hasCeilingStand = (p: Product) => p.addons.some((x) => x === 'b26' || x === 'b31');
const projector: CategoryLogic = {
  id: 'projector',
  questions: [
    {
      id: 'where', ask: 'どこで見ることが多いですか？', short: '見る場所',
      options: [
        { id: 'living', label: 'リビングの大画面', need: (p) => p.a.kind !== 'stand', score: (p) => (ge(p.a, 'lm', 1000) ? 2 : 0) + (p.a.res === '4K' ? 1 : 0),
          why: (p) => `最大${n(p.a, 'maxIn')}インチ` },
        { id: 'ceiling', label: '寝室で天井に映したい', need: (p) => hasCeilingStand(p) && p.a.kind !== 'stand',
          why: () => '別売りのジンバルスタンドで天井投影ができる' },
        { id: 'camp', label: 'キャンプ・持ち出し', sub: '電源がない場所も', need: (p) => ge(p.a, 'battery', 1),
          score: (p) => (le(p.a, 'kg', 1) ? 2 : 0) + (ge(p.a, 'battery', 5) ? 1 : 0),
          why: (p) => `バッテリー内蔵（${row(p, 'バッテリー')}）` },
        { id: 'stand', label: 'スタンドだけほしい', sub: 'プロジェクターは持っている', withAddons: true,
          need: (p) => p.a.kind === 'stand',
          why: (p) => `対応機種：${row(p, '対応機種')}` },
      ],
    },
    {
      id: 'room', ask: 'お部屋はどれくらい暗くできますか？', short: '部屋の明るさ', showIf: (a) => a.where !== 'stand',
      hint: '明るい部屋ほど、ANSIルーメンの大きい機種が向きます',
      options: [
        { id: 'dark', label: '暗くできる', sub: 'カーテンを閉められる' },
        { id: 'bright', label: '少し明るいまま見たい', score: (p) => (ge(p.a, 'lm', 3000) ? 4 : ge(p.a, 'lm', 1000) ? 3 : ge(p.a, 'lm', 600) ? 1 : 0),
          why: (p) => `${n(p.a, 'lm')}ANSIルーメン` },
      ],
    },
    {
      id: 'res', ask: '画質の希望はありますか？', short: '画質', showIf: (a) => a.where !== 'stand',
      options: [
        { id: '4k', label: '4Kで見たい', need: (p) => p.a.res === '4K', why: () => '4K解像度' },
        { id: 'fhd', label: 'フルHDで十分', score: (p) => (p.a.res === 'FHD' ? 1 : 0) },
      ],
    },
    { ...budget([100000, 150000, 200000]), showIf: (a) => a.where !== 'stand' },
  ],
};

// ---------- ポータブル電源 ----------
const power: CategoryLogic = {
  id: 'power',
  questions: [
    {
      id: 'use', ask: '主な使い道は？', short: '使い道',
      hint: '使いたい家電の消費電力（W）を聞くと確実です',
      options: [
        { id: 'outage', label: '停電への備え', score: (p) => (ge(p.a, 'wh', 2000) ? 1 : 0), why: () => '停電時の自動切替に対応' },
        { id: 'car', label: '車中泊・キャンプ', score: (p) => (le(p.a, 'kg', 12) ? 2 : 0), why: (p) => `約${n(p.a, 'kg')}kg` },
      ],
    },
    {
      id: 'carry', ask: '持ち運びますか？', short: '持ち運び',
      options: [
        { id: 'carry', label: '運ぶので軽い方がいい', score: (p) => (le(p.a, 'kg', 12) ? 3 : 0), why: (p) => `約${n(p.a, 'kg')}kg` },
        { id: 'stay', label: 'ほぼ置きっぱなし', score: (p) => (ge(p.a, 'wh', 2000) ? 2 : 0), why: (p) => `容量${n(p.a, 'wh')}Wh・定格${n(p.a, 'acW')}W` },
      ],
    },
    {
      id: 'expand', ask: 'あとから容量を増やしたいですか？', short: '拡張',
      options: [
        { id: 'yes', label: '増やしたい', need: (p) => t(p.a, 'expand'), why: () => '拡張バッテリーで最大5120Whまで増やせる' },
        { id: 'no', label: '今の容量で十分' },
      ],
    },
    budget([130000]),
  ],
};

// ---------- ロボット掃除機 ----------
const vacuum: CategoryLogic = {
  id: 'vacuum',
  questions: [
    {
      id: 'mop', ask: '水拭きもしたいですか？', short: '水拭き',
      options: [
        { id: 'yes', label: '水拭きもしたい', need: (p) => p.a.mop != null, why: (p) => `水拭き：${row(p, '水拭き')}` },
        { id: 'no', label: '吸うだけでいい', score: (p) => (p.a.mop == null ? 3 : 0),
          why: (p) => (t(p.a, 'autoEmpty') ? '自動ゴミ収集付きで手間が少ない' : null) },
      ],
    },
    {
      id: 'floor', ask: '床に段差やラグはありますか？', short: '床',
      hint: '段差は部屋の境目の高さ、ラグは厚みを聞きます',
      options: [
        { id: 'step', label: '3cmくらいの段差がある', need: (p) => ge(p.a, 'climb', 30),
          score: (p) => (ge(p.a, 'climb', 40) ? 2 : 0), why: (p) => `段差を約${n(p.a, 'climb')}mmまで乗り越える` },
        { id: 'rug', label: 'ラグ・カーペットがある', score: (p) => (ge(p.a, 'lift', 28) ? 3 : ge(p.a, 'lift', 11) ? 1 : 0),
          why: (p) => (n(p.a, 'lift') !== undefined ? `モップを約${n(p.a, 'lift')}mm持ち上げる` : null) },
        { id: 'flat', label: '特にない' },
      ],
      noAny: true,
    },
    {
      id: 'prio', ask: 'いちばん重視することは？', short: '重視',
      options: [
        { id: 'care', label: 'お手入れを減らしたい',
          score: (p) => (t(p.a, 'hotwash') ? 2 : 0) + (t(p.a, 'autoDet') ? 2 : 0) + (t(p.a, 'autoEmpty') ? 2 : 0),
          why: (p) => (t(p.a, 'autoDet') ? 'モップの温水洗浄・温風乾燥・洗剤の自動投入' : t(p.a, 'autoEmpty') ? '自動ゴミ収集' : null) },
        { id: 'suction', label: '吸引力', score: (p) => (ge(p.a, 'pa', 35000) ? 3 : ge(p.a, 'pa', 30000) ? 2 : 0),
          why: (p) => `吸引力${n(p.a, 'pa')?.toLocaleString('ja-JP')}Pa` },
        { id: 'clean', label: '除菌（子ども・ペット）', score: (p) => (t(p.a, 'sanitize') ? 4 : t(p.a, 'ozone') ? 2 : 0),
          why: (p) => (t(p.a, 'sanitize') || t(p.a, 'ozone') ? `除菌：${row(p, '除菌')}` : null) },
      ],
    },
    budget([30000, 100000, 130000, 200000]),
  ],
};

// ---------- 見守り・防犯カメラ ----------
const camera: CategoryLogic = {
  id: 'camera',
  questions: [
    {
      id: 'place', ask: 'どこに付けますか？', short: '場所', noAny: true,
      options: [
        { id: 'in', label: '家の中', sub: 'ペット・子ども・留守番', need: (p) => p.a.place === 'in' || p.a.place === 'both' },
        { id: 'out', label: '家の外', sub: '玄関・駐車場・庭', need: (p) => p.a.place === 'out' || p.a.place === 'both' },
        { id: 'base', label: '録画の保存・映像を見る機器', sub: 'HomeBase・画面', withAddons: true,
          need: (p) => p.a.kind === 'base' || p.a.kind === 'display' },
      ],
    },
    {
      id: 'want', ask: 'いちばん大事なことは？', short: '大事なこと', showIf: (a) => a.place !== 'base',
      options: [
        { id: 'track', label: '動くものを自動で追う', sub: '首振り・自動追尾', need: (p) => t(p.a, 'ptz'),
          why: (p) => `首振り：${row(p, '首振り')}` },
        { id: 'color', label: '夜もカラーで見たい', need: (p) => p.a.night === 'color', why: () => '夜もカラーで映る（カラーナイトビジョン）' },
        { id: 'light', label: 'ライトで照らしたい', sub: '屋外', need: (p) => t(p.a, 'light'), why: () => 'センサーライト一体型' },
        { id: 'sharp', label: '画質（4K）', score: (p) => (String(p.a.res).startsWith('4K') ? 3 : String(p.a.res).startsWith('3K') ? 2 : 0),
          why: (p) => `解像度：${row(p, '解像度')}` },
      ],
    },
    {
      id: 'power', ask: '電源はどうしますか？', short: '電源', showIf: (a) => a.place !== 'base',
      options: [
        { id: 'wired', label: 'コンセントから', sub: '充電の手間なし', need: (p) => p.a.power === 'wired', why: () => '電源ケーブルで動くので充電の手間がない' },
        { id: 'battery', label: 'バッテリー（配線なし）', need: (p) => p.a.power === 'battery',
          why: (p) => (n(p.a, 'days') !== undefined ? `バッテリー約${n(p.a, 'days')}日` : null) },
        { id: 'solar', label: 'ソーラーで充電の手間を減らす', need: (p) => t(p.a, 'solar'), why: () => 'ソーラーパネルで充電' },
      ],
    },
    { ...budget([5000, 10000, 15000, 30000]), showIf: (a) => a.place !== 'base' },
  ],
};

// ---------- 紛失防止タグ ----------
const tracker: CategoryLogic = {
  id: 'tracker',
  questions: [
    {
      id: 'os', ask: 'お使いのスマホは？', short: 'スマホ', noAny: true,
      hint: 'iPhone用とAndroid用は別の商品です。必ず確認します',
      options: [
        { id: 'ios', label: 'iPhone', need: (p) => p.a.os === 'ios', why: () => 'Appleの「探す」に対応' },
        { id: 'android', label: 'Android', need: (p) => p.a.os === 'android', why: () => 'Googleの「Find Hub」に対応' },
      ],
    },
    {
      id: 'form', ask: '何に付けますか？', short: '付けるもの',
      options: [
        { id: 'card', label: '財布', need: (p) => p.a.form === 'card', why: () => '財布に入るカード型' },
        { id: 'tag', label: '鍵・バッグ', need: (p) => p.a.form === 'tag', why: () => 'キーチェーンに付けられるタグ型' },
      ],
    },
    {
      id: 'batt', ask: '電池はどうしたいですか？', short: '電池',
      options: [
        { id: '3y', label: '交換せずに約3年', score: (p) => (p.a.batt === '3y' ? 3 : 0), why: (p) => (p.a.batt === '3y' ? '電池最大3年（交換不可）' : null) },
        { id: 'charge', label: '充電して繰り返し使う', score: (p) => (p.a.batt === 'charge' ? 3 : 0), why: (p) => (p.a.batt === 'charge' ? '充電式（1回で最長1年）' : null) },
        { id: 'swap', label: '電池を交換して長く使う', score: (p) => (p.a.batt === 'cr2032' ? 3 : 0), why: (p) => (p.a.batt === 'cr2032' ? 'ボタン電池（CR2032）を交換できる' : null) },
      ],
    },
  ],
};

// ---------- UVプリンター ----------
const uvprinter: CategoryLogic = {
  id: 'uvprinter',
  questions: [
    {
      id: 'own', ask: 'UVプリンター本体はお持ちですか？', short: '本体', noAny: true,
      options: [
        { id: 'no', label: 'まだ持っていない', sub: '本体を検討', need: (p) => p.a.kind === 'body', why: () => '本体・インク・クリーニングのセット' },
        { id: 'yes', label: '持っている', sub: '買い足し', withAddons: true, need: (p) => p.a.kind !== 'body' },
      ],
    },
    {
      id: 'goal', ask: '何をしたいですか？', short: 'したいこと', showIf: (a) => a.own === 'yes',
      options: [
        { id: 'rotary', label: 'マグカップなど曲面に印刷', need: (p) => p.a.kind === 'rotary', why: () => 'マグカップ等の曲面プリント用' },
        { id: 'film', label: 'A3より大きいシール', need: (p) => p.a.kind === 'film', why: () => 'A3サイズを超える大型シール用' },
        { id: 'laminator', label: 'シールのラミネート加工', need: (p) => p.a.kind === 'laminator', why: () => 'A3サイズまでのシール加工' },
        { id: 'ink', label: 'インクの補充', need: (p) => p.a.kind === 'ink', why: () => 'UVインク6色＋クリーニングカートリッジ' },
      ],
    },
  ],
};

// ---------- ポーチ・その他 ----------
const other: CategoryLogic = {
  id: 'other',
  questions: [
    {
      id: 'what', ask: '何をお探しですか？', short: '探しもの', noAny: true,
      options: [
        { id: 'travel', label: '旅行用ポーチ', sub: 'バッテリー・パスポート', need: (p) => p.a.kind === 'pouch-travel', why: () => '25000mAhのバッテリーとパスポートが入る' },
        { id: 'stationery', label: '文具も入るポーチ', sub: '開いて自立', need: (p) => p.a.kind === 'pouch-stationery', why: () => 'コクヨ共同開発・開いた状態で自立' },
        { id: 'holder', label: 'ケーブルを机でまとめたい', need: (p) => p.a.kind === 'cable-holder', why: () => 'マグネットでケーブルを固定' },
        { id: 'scale', label: '体重計', sub: '体組成も', need: (p) => p.a.kind === 'scale', why: () => '心拍数を含む16項目を測定' },
        { id: 'recorder', label: '会議の録音・文字起こし', need: (p) => p.a.kind === 'recorder', why: () => 'AI文字起こし（話者識別）・要約' },
      ],
    },
  ],
};

export const LOGIC: Record<string, CategoryLogic> = Object.fromEntries(
  [charger, battery, wireless, desk, earbuds, headphones, speaker, projector, power, vacuum, camera, tracker, uvprinter, other].map((c) => [c.id, c]),
);

/** 「わからない・特にない」を足した選択肢 */
export function optionsWithAny(q: Question): Option[] {
  return q.noAny ? q.options : [...q.options, { id: ANY, label: 'わからない・特にない' }];
}
