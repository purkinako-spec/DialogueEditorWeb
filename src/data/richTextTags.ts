import type {
  DialogueCommandExample,
  DialogueCommandParam,
  DialogueCommandWrapPair,
} from './dialogueCommands';

export type RichTextCategoryId = 'style' | 'color' | 'size' | 'layout' | 'special';

export interface RichTextColorPreset {
  label: string;
  value: string;
  swatch: string;
}

export interface RichTextTagDef {
  id: string;
  tagName: string;
  title: string;
  category: RichTextCategoryId;
  summary: string;
  syntax: string;
  insertText: string;
  wrapPair?: DialogueCommandWrapPair;
  quickColors?: RichTextColorPreset[];
  params: DialogueCommandParam[];
  examples: DialogueCommandExample[];
  keywords: string[];
}

export const RICH_TEXT_CATEGORIES: Array<{
  id: RichTextCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'style',
    label: '文字スタイル・装飾',
    shortLabel: '装飾・書体',
    description: '太字・斜体・下線・打ち消し線・大文字小文字変換など',
  },
  {
    id: 'color',
    label: '色・透明度・ハイライト',
    shortLabel: '色・背景',
    description: '文字色の変更、半透明、蛍光マーカー風ハイライト、グラデーション',
  },
  {
    id: 'size',
    label: 'サイズ・上下位置・傾き',
    shortLabel: 'サイズ・位置',
    description: '文字の大きさ変更、上付き・下付き、上下オフセット、文字回転',
  },
  {
    id: 'layout',
    label: '配置・字間・余白',
    shortLabel: '配置・余白',
    description: '中央揃え・右揃え、字間、行間、字下げ、固定位置、等幅など',
  },
  {
    id: 'special',
    label: 'フォント・改行・画像・特殊',
    shortLabel: '改行・特殊',
    description: '強制改行、改行禁止、フォント/マテリアル、絵文字スプライト、リンク等',
  },
];

export const RICH_TEXT_TAGS: RichTextTagDef[] = [
  // --- 1. 文字スタイル・装飾 ---
  {
    id: 'rt-b',
    tagName: 'b',
    title: '太字（ボールド）',
    category: 'style',
    summary: '挟んだ文字を太字にして強調します。',
    syntax: '<b>文字</b>',
    insertText: '<b>ここに文字</b>',
    wrapPair: { open: '<b>', close: '</b>', placeholder: 'ここに文字' },
    params: [],
    examples: [
      {
        label: '重要な単語を太字にする',
        code: 'それが<b>本当の理由</b>だったのか！',
        insertCode: '<b>ここに文字</b>',
        wrapPair: { open: '<b>', close: '</b>', placeholder: 'ここに文字' },
      },
    ],
    keywords: ['太字', 'ボールド', '強調', 'bold', 'b'],
  },
  {
    id: 'rt-i',
    tagName: 'i',
    title: '斜体（イタリック）',
    category: 'style',
    summary: '挟んだ文字を斜めに傾けて、心の声や回想などを表します。',
    syntax: '<i>文字</i>',
    insertText: '<i>ここに文字</i>',
    wrapPair: { open: '<i>', close: '</i>', placeholder: 'ここに文字' },
    params: [],
    examples: [
      {
        label: '心の声や英単語を斜体にする',
        code: '（<i>……まさか、そんなはずがない</i>）',
        insertCode: '<i>ここに文字</i>',
        wrapPair: { open: '<i>', close: '</i>', placeholder: 'ここに文字' },
      },
    ],
    keywords: ['斜体', 'イタリック', 'italic', 'i'],
  },
  {
    id: 'rt-u',
    tagName: 'u',
    title: '下線（アンダーライン）',
    category: 'style',
    summary: '文字の下にラインを引いて目立たせます。',
    syntax: '<u>文字</u>',
    insertText: '<u>ここに文字</u>',
    wrapPair: { open: '<u>', close: '</u>', placeholder: 'ここに文字' },
    params: [],
    examples: [
      {
        label: 'キーワードに下線を引く',
        code: '合言葉は<u>夜明けの鐘</u>だ。忘れるなよ。',
        insertCode: '<u>ここに文字</u>',
        wrapPair: { open: '<u>', close: '</u>', placeholder: 'ここに文字' },
      },
    ],
    keywords: ['下線', 'アンダーライン', 'underline', 'u'],
  },
  {
    id: 'rt-s',
    tagName: 's',
    title: '打ち消し線',
    category: 'style',
    summary: '文字の中央に取り消し線を引き、言い直しや訂正を表します。',
    syntax: '<s>文字</s>',
    insertText: '<s>ここに文字</s>',
    wrapPair: { open: '<s>', close: '</s>', placeholder: 'ここに文字' },
    params: [],
    examples: [
      {
        label: '言い間違いや取り消し表現',
        code: '<s>敵に捕まった</s> いや、ちょっと迷子になっただけだ。',
        insertCode: '<s>ここに文字</s>',
        wrapPair: { open: '<s>', close: '</s>', placeholder: 'ここに文字' },
      },
    ],
    keywords: ['打ち消し', '取り消し線', '訂正', 'strike', 's'],
  },
  {
    id: 'rt-uppercase',
    tagName: 'uppercase',
    title: 'すべて大文字（英字）',
    category: 'style',
    summary: '挟んだアルファベットをすべて大文字で表示します。',
    syntax: '<uppercase>text</uppercase>',
    insertText: '<uppercase>Text</uppercase>',
    wrapPair: {
      open: '<uppercase>',
      close: '</uppercase>',
      placeholder: 'Text',
    },
    params: [],
    examples: [
      {
        label: '英語をすべて大文字にする',
        code: '<uppercase>Warning! System Error!</uppercase>',
        insertCode: '<uppercase>Text</uppercase>',
        wrapPair: {
          open: '<uppercase>',
          close: '</uppercase>',
          placeholder: 'Text',
        },
      },
    ],
    keywords: ['大文字', '英語', 'uppercase'],
  },
  {
    id: 'rt-lowercase',
    tagName: 'lowercase',
    title: 'すべて小文字（英字）',
    category: 'style',
    summary: '挟んだアルファベットをすべて小文字で表示します。',
    syntax: '<lowercase>text</lowercase>',
    insertText: '<lowercase>Text</lowercase>',
    wrapPair: {
      open: '<lowercase>',
      close: '</lowercase>',
      placeholder: 'Text',
    },
    params: [],
    examples: [
      {
        label: '英語をすべて小文字にする',
        code: '<lowercase>HELLO WORLD</lowercase>',
        insertCode: '<lowercase>Text</lowercase>',
        wrapPair: {
          open: '<lowercase>',
          close: '</lowercase>',
          placeholder: 'Text',
        },
      },
    ],
    keywords: ['小文字', '英語', 'lowercase'],
  },
  {
    id: 'rt-smallcaps',
    tagName: 'smallcaps',
    title: 'スモールキャップス（英字）',
    category: 'style',
    summary: '英語の小文字を「一回り小さい大文字」として表示します（タイトル風）。',
    syntax: '<smallcaps>Title</smallcaps>',
    insertText: '<smallcaps>Title</smallcaps>',
    wrapPair: {
      open: '<smallcaps>',
      close: '</smallcaps>',
      placeholder: 'Title',
    },
    params: [],
    examples: [
      {
        label: '章タイトルやロゴ風に表示',
        code: '<smallcaps>Chapter 1: Awakening</smallcaps>',
        insertCode: '<smallcaps>Title</smallcaps>',
        wrapPair: {
          open: '<smallcaps>',
          close: '</smallcaps>',
          placeholder: 'Title',
        },
      },
    ],
    keywords: ['スモールキャップス', 'タイトル', '英字', 'smallcaps'],
  },

  // --- 2. 色・透明度・ハイライト ---
  {
    id: 'rt-color',
    tagName: 'color',
    title: '文字色の変更',
    category: 'color',
    summary: 'カラーコード（#RRGGBB）または色名で文字色を変えます。',
    syntax: '<color=#RRGGBB>文字</color>',
    insertText: '<color=#ff4d4f>ここに文字</color>',
    wrapPair: {
      open: '<color=#ff4d4f>',
      close: '</color>',
      placeholder: 'ここに文字',
    },
    quickColors: [
      { label: '赤', value: '#ff4d4f', swatch: '#ff4d4f' },
      { label: '青', value: '#3b82f6', swatch: '#3b82f6' },
      { label: '黄', value: '#facc15', swatch: '#facc15' },
      { label: '緑', value: '#22c55e', swatch: '#22c55e' },
      { label: '橙', value: '#f97316', swatch: '#f97316' },
      { label: '紫', value: '#a855f7', swatch: '#a855f7' },
      { label: '水色', value: '#06b6d4', swatch: '#06b6d4' },
      { label: '灰', value: '#9ca3af', swatch: '#9ca3af' },
    ],
    params: [
      {
        name: '色指定',
        detail: '#RRGGBB / #RRGGBBAA（透明度付き）または red, blue, yellow, green, white, black 等',
      },
    ],
    examples: [
      {
        label: '赤色で危険や重要語を強調',
        code: 'その扉は<color=#ff4d4f>絶対に開けてはいけない</color>。',
        insertCode: '<color=#ff4d4f>ここに文字</color>',
        wrapPair: {
          open: '<color=#ff4d4f>',
          close: '</color>',
          placeholder: 'ここに文字',
        },
      },
      {
        label: '青色や色名指定（blue / yellow 等）',
        code: '<color=yellow>光の鍵</color>と<color=#3b82f6>水の結晶</color>を手に入れた。',
        insertCode: '<color=yellow>ここに文字</color>',
        wrapPair: {
          open: '<color=yellow>',
          close: '</color>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['色', 'カラー', '赤', '青', '黄', '緑', 'color', '文字色'],
  },
  {
    id: 'rt-alpha',
    tagName: 'alpha',
    title: '文字の透明度（薄くする）',
    category: 'color',
    summary: '以降の文字の不透明度を 16進数（#FF が不透明、#00 が透明）で設定します。',
    syntax: '<alpha=#80>文字<alpha=#FF>',
    insertText: '<alpha=#80>ここに文字<alpha=#FF>',
    wrapPair: {
      open: '<alpha=#80>',
      close: '<alpha=#FF>',
      placeholder: 'ここに文字',
    },
    params: [
      {
        name: '透明度（16進数）',
        detail: '#FF (100%), #CC (80%), #80 (50%), #40 (25%), #00 (0%)',
      },
    ],
    examples: [
      {
        label: '消え入りそうな小声・幽霊風の半透明',
        code: '<alpha=#80>……聞こえますか……<alpha=#FF>',
        insertCode: '<alpha=#80>ここに文字<alpha=#FF>',
        wrapPair: {
          open: '<alpha=#80>',
          close: '<alpha=#FF>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['透明', '半透明', '薄い', 'alpha', 'フェード'],
  },
  {
    id: 'rt-mark',
    tagName: 'mark',
    title: '背景ハイライト（蛍光マーカー）',
    category: 'color',
    summary: '文字の後ろに色の帯を敷きます（末尾2桁で透明度を指定するのがおすすめ）。',
    syntax: '<mark=#RRGGBBAA>文字</mark>',
    insertText: '<mark=#ffff0055>ここに文字</mark>',
    wrapPair: {
      open: '<mark=#ffff0055>',
      close: '</mark>',
      placeholder: 'ここに文字',
    },
    quickColors: [
      { label: '黄マーカー', value: '#ffff0055', swatch: '#facc15' },
      { label: '赤マーカー', value: '#ff4d4f55', swatch: '#ff4d4f' },
      { label: '青マーカー', value: '#3b82f655', swatch: '#3b82f6' },
      { label: '緑マーカー', value: '#22c55e55', swatch: '#22c55e' },
    ],
    params: [
      {
        name: '色（#RRGGBBAA）',
        detail: '下地の文字が見えるよう末尾のアルファ（例: 55 や 80）で半透明にします',
      },
    ],
    examples: [
      {
        label: '黄色マーカーで注目させる',
        code: 'テストに出るのは<mark=#ffff0055>この部分</mark>だ！',
        insertCode: '<mark=#ffff0055>ここに文字</mark>',
        wrapPair: {
          open: '<mark=#ffff0055>',
          close: '</mark>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['ハイライト', 'マーカー', '背景色', 'mark', '蛍光'],
  },
  {
    id: 'rt-gradient',
    tagName: 'gradient',
    title: 'カラーグラデーション',
    category: 'color',
    summary: 'Unity 側の TMP Color Gradient アセット名を指定してグラデーション表示します。',
    syntax: '<gradient="アセット名">文字</gradient>',
    insertText: '<gradient="Gold">ここに文字</gradient>',
    wrapPair: {
      open: '<gradient="Gold">',
      close: '</gradient>',
      placeholder: 'ここに文字',
    },
    params: [
      {
        name: 'アセット名',
        detail: 'Unity の TextMeshPro ColorGradient リソース名',
      },
    ],
    examples: [
      {
        label: '必殺技やレアアイテム名をグラデーションに',
        code: '<gradient="Gold">伝説の聖剣</gradient>を手に入れた！',
        insertCode: '<gradient="Gold">ここに文字</gradient>',
        wrapPair: {
          open: '<gradient="Gold">',
          close: '</gradient>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['グラデーション', 'gradient', '虹', '装飾'],
  },

  // --- 3. サイズ・上下位置・傾き ---
  {
    id: 'rt-size',
    tagName: 'size',
    title: '文字サイズ変更',
    category: 'size',
    summary: '文字の大きさを倍率（150% や 70%）または数値（+10 / 48）で変えます。',
    syntax: '<size=倍率や数値>文字</size>',
    insertText: '<size=140%>ここに文字</size>',
    wrapPair: {
      open: '<size=140%>',
      close: '</size>',
      placeholder: 'ここに文字',
    },
    params: [
      {
        name: 'サイズ値',
        detail: '150%（1.5倍）, 70%（小さめ）, +10 / -6（相対）, 48（絶対pt）など',
      },
    ],
    examples: [
      {
        label: '叫び声や強調で大きく（150%）',
        code: '<size=150%>待ってくれ！！</size>',
        insertCode: '<size=150%>ここに文字</size>',
        wrapPair: {
          open: '<size=150%>',
          close: '</size>',
          placeholder: 'ここに文字',
        },
      },
      {
        label: 'ボソッと小声で小さく（75%）',
        code: '……<size=75%>実はお腹がすいた</size>。',
        insertCode: '<size=75%>ここに文字</size>',
        wrapPair: {
          open: '<size=75%>',
          close: '</size>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['サイズ', '大きい', '小さい', '小声', '叫び', 'size'],
  },
  {
    id: 'rt-sup',
    tagName: 'sup',
    title: '上付き文字',
    category: 'size',
    summary: '文字を小さくして上の位置に表示します（注釈番号・指数・単位など）。',
    syntax: '<sup>文字</sup>',
    insertText: '<sup>ここに文字</sup>',
    wrapPair: { open: '<sup>', close: '</sup>', placeholder: 'ここに文字' },
    params: [],
    examples: [
      {
        label: '注釈番号や単位をつける',
        code: '禁忌の魔法<sup>※1</sup>を使ったな！',
        insertCode: '<sup>※1</sup>',
        wrapPair: { open: '<sup>', close: '</sup>', placeholder: '※1' },
      },
    ],
    keywords: ['上付き', '注釈', '指数', 'sup'],
  },
  {
    id: 'rt-sub',
    tagName: 'sub',
    title: '下付き文字',
    category: 'size',
    summary: '文字を小さくして下の位置に表示します（化学式・添字など）。',
    syntax: '<sub>文字</sub>',
    insertText: '<sub>ここに文字</sub>',
    wrapPair: { open: '<sub>', close: '</sub>', placeholder: 'ここに文字' },
    params: [],
    examples: [
      {
        label: '化学式や番号の添字',
        code: '成分は H<sub>2</sub>O だ。',
        insertCode: '<sub>2</sub>',
        wrapPair: { open: '<sub>', close: '</sub>', placeholder: '2' },
      },
    ],
    keywords: ['下付き', '添字', '化学式', 'sub'],
  },
  {
    id: 'rt-voffset',
    tagName: 'voffset',
    title: '上下オフセット（段差）',
    category: 'size',
    summary: '文字のベースラインを上下にずらします（プラスで上、マイナスで下）。',
    syntax: '<voffset=数値>文字</voffset>',
    insertText: '<voffset=0.4em>ここに文字</voffset>',
    wrapPair: {
      open: '<voffset=0.4em>',
      close: '</voffset>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: 'オフセット値', detail: '0.4em（上へ）/ -0.3em（下へ）/ 10（ピクセル）など' },
    ],
    examples: [
      {
        label: '文字を上下にガタガタさせて不安定感を出す',
        code: 'だ<voffset=0.3em>い</voffset>じょ<voffset=-0.25em>う</voffset>ぶ……？',
        insertCode: '<voffset=0.3em>ここに文字</voffset>',
        wrapPair: {
          open: '<voffset=0.3em>',
          close: '</voffset>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['上下', 'オフセット', 'ずらす', '高さ', 'voffset'],
  },
  {
    id: 'rt-rotate',
    tagName: 'rotate',
    title: '文字ごとの回転',
    category: 'size',
    summary: '範囲内の文字を 1 文字ずつ指定した角度（度）で傾けます。',
    syntax: '<rotate="角度">文字</rotate>',
    insertText: '<rotate="-15">ここに文字</rotate>',
    wrapPair: {
      open: '<rotate="-15">',
      close: '</rotate>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: '角度', detail: '反時計回りの度数（例: "15", "-15"）' },
    ],
    examples: [
      {
        label: '文字を斜めに傾けてポップ・不安定に',
        code: '<rotate="-15">やったーー！</rotate>',
        insertCode: '<rotate="-15">ここに文字</rotate>',
        wrapPair: {
          open: '<rotate="-15">',
          close: '</rotate>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['回転', '傾き', '角度', 'rotate'],
  },

  // --- 4. 配置・字間・余白 ---
  {
    id: 'rt-align',
    tagName: 'align',
    title: '文字揃え（左・中央・右）',
    category: 'layout',
    summary: 'テキストの行揃えを変更します（ナレーションの中央配置などに便利です）。',
    syntax: '<align="center">文字</align>',
    insertText: '<align="center">ここに文字</align>',
    wrapPair: {
      open: '<align="center">',
      close: '</align>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: '位置', detail: 'left / center / right / justified / flush' },
    ],
    examples: [
      {
        label: '中央揃えにする',
        code: '<align="center">―― 第1章 旅立ち ――</align>',
        insertCode: '<align="center">ここに文字</align>',
        wrapPair: {
          open: '<align="center">',
          close: '</align>',
          placeholder: 'ここに文字',
        },
      },
      {
        label: '右揃えにする（手紙の差出人など）',
        code: '<align="right">より</align>',
        insertCode: '<align="right">ここに文字</align>',
        wrapPair: {
          open: '<align="right">',
          close: '</align>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['中央', '右揃え', '左揃え', 'センタリング', 'align'],
  },
  {
    id: 'rt-cspace',
    tagName: 'cspace',
    title: '文字間隔（字間）の調整',
    category: 'layout',
    summary: '文字と文字の間のスペースを広げたり詰めたりします。',
    syntax: '<cspace=数値>文字</cspace>',
    insertText: '<cspace=0.4em>ここに文字</cspace>',
    wrapPair: {
      open: '<cspace=0.4em>',
      close: '</cspace>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: '字間値', detail: '0.4em（広め）/ -0.05em（詰めめ）/ 10（pt）など' },
    ],
    examples: [
      {
        label: '文字間隔を広げて重々しく見せる',
        code: '<cspace=0.4em>それは秘密だ。</cspace>',
        insertCode: '<cspace=0.4em>ここに文字</cspace>',
        wrapPair: {
          open: '<cspace=0.4em>',
          close: '</cspace>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['字間', '間隔', 'スペース', 'cspace'],
  },
  {
    id: 'rt-line-height',
    tagName: 'line-height',
    title: '行間の高さ',
    category: 'layout',
    summary: '行と行の間の高さを変更します（改行が多い文章や詩などで見やすく調整）。',
    syntax: '<line-height=数値>',
    insertText: '<line-height=150%>',
    params: [
      { name: '高さ', detail: '150%（1.5倍）, 80%（狭め）, 40（数値）など' },
    ],
    examples: [
      {
        label: '行間を少し広めにする',
        code: '<line-height=140%>1行目のテキスト\n2行目のテキスト',
        insertCode: '<line-height=140%>',
      },
    ],
    keywords: ['行間', '高さ', 'line-height'],
  },
  {
    id: 'rt-line-indent',
    tagName: 'line-indent',
    title: '1行目の字下げ',
    category: 'layout',
    summary: '段落の先頭行だけを字下げします（小説・日記風など）。',
    syntax: '<line-indent=数値>',
    insertText: '<line-indent=1em>',
    params: [
      { name: '字下げ幅', detail: '1em（1文字分）/ 10% / 20 など' },
    ],
    examples: [
      {
        label: '先頭を1文字ぶん字下げする',
        code: '<line-indent=1em>あの日から、もう三年が経つ。',
        insertCode: '<line-indent=1em>',
      },
    ],
    keywords: ['字下げ', 'インデント', '1行目', 'line-indent'],
  },
  {
    id: 'rt-indent',
    tagName: 'indent',
    title: '左インデント（折り返し含む）',
    category: 'layout',
    summary: '複数行に折り返されても左端を揃えて字下げします（引用や箇条書きに便利）。',
    syntax: '<indent=数値>文字</indent>',
    insertText: '<indent=1.5em>ここに文字</indent>',
    wrapPair: {
      open: '<indent=1.5em>',
      close: '</indent>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: 'インデント幅', detail: '1.5em / 10% / 30 など' },
    ],
    examples: [
      {
        label: '注意書きや引用をインデントする',
        code: '※ 注意事項：\n<indent=1.5em>・長い文章でも左端が揃います。</indent>',
        insertCode: '<indent=1.5em>ここに文字</indent>',
        wrapPair: {
          open: '<indent=1.5em>',
          close: '</indent>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['インデント', '字下げ', '箇条書き', 'indent'],
  },
  {
    id: 'rt-margin',
    tagName: 'margin',
    title: '左右のマージン（余白）',
    category: 'layout',
    summary: 'テキスト枠の内側に左右の余白を設けます。',
    syntax: '<margin=数値>文字</margin>',
    insertText: '<margin=10%>ここに文字</margin>',
    wrapPair: {
      open: '<margin=10%>',
      close: '</margin>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: '余白', detail: '10% / 2em / <margin-left=5%> / <margin-right=5%>' },
    ],
    examples: [
      {
        label: '左右に10%の余白を入れて中央寄りに見せる',
        code: '<margin=10%>石碑には古い文字が刻まれている……。</margin>',
        insertCode: '<margin=10%>ここに文字</margin>',
        wrapPair: {
          open: '<margin=10%>',
          close: '</margin>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['余白', 'マージン', 'margin'],
  },
  {
    id: 'rt-pos',
    tagName: 'pos',
    title: '水平位置の指定',
    category: 'layout',
    summary: '行内の指定した X 位置から文字を開始します（項目と数値の縦揃えに便利）。',
    syntax: '<pos=位置>',
    insertText: '<pos=50%>',
    params: [
      { name: 'X位置', detail: '50%（中央）/ 10em / 200 など' },
    ],
    examples: [
      {
        label: '名前と価格を左右に分けて揃える',
        code: 'やくそう<pos=65%>100G',
        insertCode: '<pos=65%>',
      },
    ],
    keywords: ['位置', 'タブ', '表', '揃え', 'pos'],
  },
  {
    id: 'rt-space',
    tagName: 'space',
    title: '指定幅の空白を入れる',
    category: 'layout',
    summary: '全角スペースよりも正確に空白の幅を指定できます。',
    syntax: '<space=幅>',
    insertText: '<space=2em>',
    params: [
      { name: '空白幅', detail: '2em / 30 / 10% など' },
    ],
    examples: [
      {
        label: '単語の間に2文字分の空白を入れる',
        code: 'はい<space=2em>いいえ',
        insertCode: '<space=2em>',
      },
    ],
    keywords: ['空白', 'スペース', 'あける', 'space'],
  },
  {
    id: 'rt-width',
    tagName: 'width',
    title: '最大表示幅の制限',
    category: 'layout',
    summary: 'テキストを折り返す横幅を制限します。',
    syntax: '<width=幅>文字</width>',
    insertText: '<width=75%>ここに文字</width>',
    wrapPair: {
      open: '<width=75%>',
      close: '</width>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: '最大幅', detail: '75% / 300 / 20em など' },
    ],
    examples: [
      {
        label: '横幅を75%に制限して折り返す',
        code: '<width=75%>この文章は75%の幅で折り返されます。</width>',
        insertCode: '<width=75%>ここに文字</width>',
        wrapPair: {
          open: '<width=75%>',
          close: '</width>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['幅', '折り返し', 'width'],
  },
  {
    id: 'rt-mspace',
    tagName: 'mspace',
    title: '等幅表示（モノスペース）',
    category: 'layout',
    summary: '文字幅がバラバラなフォントでも、1文字ごとの幅を一定に揃えます。',
    syntax: '<mspace=幅>文字</mspace>',
    insertText: '<mspace=0.8em>ここに文字</mspace>',
    wrapPair: {
      open: '<mspace=0.8em>',
      close: '</mspace>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: '1文字の幅', detail: '0.8em / 1em / 24 など' },
    ],
    examples: [
      {
        label: 'パスワードや時刻を等幅で揃える',
        code: '時刻：<mspace=0.7em>12:34:56</mspace>',
        insertCode: '<mspace=0.7em>ここに文字</mspace>',
        wrapPair: {
          open: '<mspace=0.7em>',
          close: '</mspace>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['等幅', 'モノスペース', '数字', 'mspace'],
  },

  // --- 5. フォント・改行・画像・特殊 ---
  {
    id: 'rt-br',
    tagName: 'br',
    title: '強制改行',
    category: 'special',
    summary: 'その位置で必ず改行します。',
    syntax: '<br>',
    insertText: '<br>',
    params: [],
    examples: [
      {
        label: 'セリフの途中で改行する',
        code: 'おや、こんなところに誰かいるのか？<br>……返事がない。',
        insertCode: '<br>',
      },
    ],
    keywords: ['改行', 'br', 'ニューライン'],
  },
  {
    id: 'rt-nobr',
    tagName: 'nobr',
    title: '途中改行を禁止',
    category: 'special',
    summary: '挟んだ語句（固有名詞や数字など）が途中で折り返されないようにします。',
    syntax: '<nobr>文字</nobr>',
    insertText: '<nobr>ここに文字</nobr>',
    wrapPair: { open: '<nobr>', close: '</nobr>', placeholder: 'ここに文字' },
    params: [],
    examples: [
      {
        label: '名前や記号が途中で切れないようにする',
        code: '伝説の勇者<nobr>アレス・フォン・エルド</nobr>の記録だ。',
        insertCode: '<nobr>ここに文字</nobr>',
        wrapPair: { open: '<nobr>', close: '</nobr>', placeholder: 'ここに文字' },
      },
    ],
    keywords: ['改行禁止', '折り返し防止', 'nobr'],
  },
  {
    id: 'rt-font',
    tagName: 'font',
    title: 'TMPro フォント／マテリアル切替',
    category: 'special',
    summary: 'Unity 内の TMP_FontAsset 名や Material プリセット名で書体を部分変更します。',
    syntax: '<font="フォント名">文字</font>',
    insertText: '<font="フォント名">ここに文字</font>',
    wrapPair: {
      open: '<font="フォント名">',
      close: '</font>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: 'フォント名', detail: 'Unity の TMP Font Asset 名' },
      { name: 'material（任意）', detail: '同じフォントの縁取り・発光マテリアル名' },
    ],
    examples: [
      {
        label: '一部だけ別フォントにする',
        code: '古い石板に <font="RunicFont">未知の文字</font> が書かれている。',
        insertCode: '<font="RunicFont">ここに文字</font>',
        wrapPair: {
          open: '<font="RunicFont">',
          close: '</font>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['フォント', '書体', 'font', 'tmpro'],
  },
  {
    id: 'rt-material',
    tagName: 'material',
    title: 'マテリアルプリセット変更',
    category: 'special',
    summary: 'フォントを変えずに、縁取り・影・発光などのマテリアルプリセットだけ切り替えます。',
    syntax: '<material="マテリアル名">文字</material>',
    insertText: '<material="マテリアル名">ここに文字</material>',
    wrapPair: {
      open: '<material="マテリアル名">',
      close: '</material>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: 'マテリアル名', detail: '同じフォントに紐づく Material Preset 名' },
    ],
    examples: [
      {
        label: '発光・縁取りマテリアルを部分適用',
        code: '<material="GlowPreset">覚醒した！</material>',
        insertCode: '<material="GlowPreset">ここに文字</material>',
        wrapPair: {
          open: '<material="GlowPreset">',
          close: '</material>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['マテリアル', '縁取り', '発光', 'material'],
  },
  {
    id: 'rt-sprite',
    tagName: 'sprite',
    title: 'アイコン／スプライト画像挿入',
    category: 'special',
    summary: 'Unity の TMP Sprite Asset に登録したアイコンや絵文字を文中に表示します。',
    syntax: '<sprite=番号> / <sprite name="名前">',
    insertText: '<sprite name="アイコン名">',
    params: [
      { name: '番号 / name', detail: 'スプライトのインデックス番号、またはスプライト名' },
      { name: 'tint / color', detail: 'tint=1 や color=#ff0000 で色付け可' },
    ],
    examples: [
      {
        label: '名前でアイコンを埋め込む',
        code: '決定ボタン <sprite name="btn_a"> を押してね！',
        insertCode: '<sprite name="btn_a">',
      },
      {
        label: 'インデックス番号でアイコンを埋め込む',
        code: 'ハート <sprite=0> を1つ回復した！',
        insertCode: '<sprite=0>',
      },
    ],
    keywords: ['画像', 'アイコン', '絵文字', 'スプライト', 'ボタン', 'sprite'],
  },
  {
    id: 'rt-link',
    tagName: 'link',
    title: 'リンク／用語注釈タグ',
    category: 'special',
    summary: 'クリック判定やツールチップ表示に使えるリンク ID をテキストに付けます。',
    syntax: '<link="ID">文字</link>',
    insertText: '<link="term_id">ここに文字</link>',
    wrapPair: {
      open: '<link="term_id">',
      close: '</link>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: 'ID', detail: 'プログラム側から受け取る識別ID文字列' },
    ],
    examples: [
      {
        label: '用語解説用のリンクを付ける',
        code: 'それは<link="glossary_01"><u>古の契約</u></link>と呼ばれる。',
        insertCode: '<link="glossary_01">ここに文字</link>',
        wrapPair: {
          open: '<link="glossary_01">',
          close: '</link>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['リンク', '注釈', '用語', 'クリック', 'link'],
  },
  {
    id: 'rt-noparse',
    tagName: 'noparse',
    title: 'タグ無効化（そのまま文字表示）',
    category: 'special',
    summary: '挟んだ中身の < > タグを変換せず、記号そのものとして画面に表示します。',
    syntax: '<noparse>文字</noparse>',
    insertText: '<noparse>ここに文字</noparse>',
    wrapPair: {
      open: '<noparse>',
      close: '</noparse>',
      placeholder: 'ここに文字',
    },
    params: [],
    examples: [
      {
        label: '不等号やタグ表記をそのまま見せる',
        code: '例：<noparse><b>太字</b></noparse> と書きます。',
        insertCode: '<noparse>ここに文字</noparse>',
        wrapPair: {
          open: '<noparse>',
          close: '</noparse>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['無効', 'そのまま', 'タグ表示', 'noparse'],
  },
  {
    id: 'rt-page',
    tagName: 'page',
    title: 'ページ送り',
    category: 'special',
    summary: 'TMP_Text の Page モード使用時に、その位置でページを区切ります。',
    syntax: '<page>',
    insertText: '<page>',
    params: [],
    examples: [
      {
        label: '長文の途中でページを分ける',
        code: '1ページ目の内容。<page>2ページ目の内容。',
        insertCode: '<page>',
      },
    ],
    keywords: ['ページ', '改ページ', 'page'],
  },
  {
    id: 'rt-style',
    tagName: 'style',
    title: 'TMPro カスタムスタイル',
    category: 'special',
    summary: 'Unity の TMP StyleSheet に登録したカスタムスタイル名を適用します。',
    syntax: '<style="スタイル名">文字</style>',
    insertText: '<style="Title">ここに文字</style>',
    wrapPair: {
      open: '<style="Title">',
      close: '</style>',
      placeholder: 'ここに文字',
    },
    params: [
      { name: 'スタイル名', detail: 'TMP_StyleSheet に定義されたスタイル名（例: H1, Quote, Title）' },
    ],
    examples: [
      {
        label: 'StyleSheet の定義スタイルを適用',
        code: '<style="Quote">これは引用文です。</style>',
        insertCode: '<style="Quote">ここに文字</style>',
        wrapPair: {
          open: '<style="Quote">',
          close: '</style>',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['スタイル', 'stylesheet', 'style'],
  },
];
