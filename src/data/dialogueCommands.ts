export type CommandCategoryId = 'text' | 'audio' | 'ui' | 'screen' | 'system';

export interface DialogueCommandParam {
  name: string;
  detail: string;
  defaultValue?: string;
}

export interface DialogueCommandWrapPair {
  open: string;
  close: string;
  placeholder: string;
}

export interface DialogueCommandExample {
  label: string;
  code: string;
  insertCode: string;
  wrapPair?: DialogueCommandWrapPair;
  description?: string;
}

export interface DialogueCommandDef {
  id: string;
  commandName: string;
  title: string;
  category: CommandCategoryId;
  summary: string;
  syntax: string;
  insertText: string;
  wrapPair?: DialogueCommandWrapPair;
  params: DialogueCommandParam[];
  examples: DialogueCommandExample[];
  keywords: string[];
}

export const COMMAND_CATEGORIES: Array<{
  id: CommandCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'text',
    label: 'テキスト表現・進行',
    shortLabel: 'テキスト・進行',
    description: '文字速度、待機、フォント、文字アニメーション、会話終了など',
  },
  {
    id: 'audio',
    label: '音声（BGM・SE）',
    shortLabel: '音声',
    description: 'BGM の再生・停止や効果音（SE）の再生',
  },
  {
    id: 'ui',
    label: '立ち絵・ウィンドウ',
    shortLabel: '立ち絵・UI',
    description: '立ち絵の表示/表情/退場、ウィンドウ揺れやレイアウト切替',
  },
  {
    id: 'screen',
    label: '画面演出',
    shortLabel: '画面演出',
    description: '画面全体のフェードイン・アウトやビネット効果',
  },
  {
    id: 'system',
    label: 'ゲーム制御',
    shortLabel: 'ゲーム制御',
    description: 'フラグ更新、オブジェクトの表示切替、外部スクリプト実行',
  },
];

export const DIALOGUE_COMMANDS: DialogueCommandDef[] = [
  // --- 1. テキスト表現・進行 ---
  {
    id: 'speed',
    commandName: 'speed',
    title: '文字送り速度の変更',
    category: 'text',
    summary: '1文字あたりの表示間隔（秒）を変更します。数値が小さいほど速く表示されます。',
    syntax: '[speed:val=秒数]',
    insertText: '[speed:val=0.02]',
    params: [
      {
        name: 'val（省略記法も可）',
        detail: '1文字表示するまでの秒数（0.01〜0.1 程度が目安）',
        defaultValue: '0.05',
      },
    ],
    examples: [
      {
        label: '早口・勢いよく表示',
        code: '[speed:val=0.015]急いで！もう時間がないんだ！',
        insertCode: '[speed:val=0.015]',
      },
      {
        label: 'ゆっくり強調して表示（省略記法）',
        code: '[speed:0.12]……本当なのか？',
        insertCode: '[speed:0.12]',
      },
    ],
    keywords: ['スピード', '速度', '早口', 'ゆっくり', '文字送り'],
  },
  {
    id: 'wait',
    commandName: 'wait',
    title: '会話の一時停止（間）',
    category: 'text',
    summary: '指定した秒数だけ文字送りを止めて「間」を作ります。',
    syntax: '[wait:time=秒数]',
    insertText: '[wait:time=1.0]',
    params: [
      {
        name: 'time',
        detail: '待機する時間（秒）',
        defaultValue: '1.0',
      },
    ],
    examples: [
      {
        label: '1秒の沈黙を入れる',
        code: '実はね……[wait:time=1.0]君に伝えたいことがあるんだ。',
        insertCode: '[wait:time=1.0]',
      },
      {
        label: '短い間を入れて区切る',
        code: 'まさか[wait:time=0.4]……あなたが！？',
        insertCode: '[wait:time=0.4]',
      },
    ],
    keywords: ['ウェイト', '待機', '間', 'ポーズ', '沈黙'],
  },
  {
    id: 'textanim',
    commandName: 'textanim',
    title: '文字アニメーション',
    category: 'text',
    summary:
      '挟んだ文字を波打ち・震え・跳ねなどで動かします。[/textanim] を省略すると文末まで続きます。',
    syntax: '[textanim:mode=演出名, amp=振幅, speed=速度]文字[/textanim]',
    insertText: '[textanim:mode=wave]ここに文字[/textanim]',
    wrapPair: {
      open: '[textanim:mode=wave]',
      close: '[/textanim]',
      placeholder: 'ここに文字',
    },
    params: [
      {
        name: 'mode（省略記法可）',
        detail: 'wave（波打ち）/ alternate・alt（交互上下）/ shake（震え）/ bounce（跳ね）',
        defaultValue: 'wave',
      },
      { name: 'amp', detail: '揺れの大きさ（ピクセル）', defaultValue: '5.0' },
      { name: 'speed', detail: '動きの速さ・周期倍率', defaultValue: '6.0' },
      { name: 'phase', detail: '文字ごとの位相差（ラジアン）', defaultValue: '0.6' },
      { name: 'duration', detail: '持続時間（秒、0以下で永続）', defaultValue: '0.0' },
    ],
    examples: [
      {
        label: '波打ち演出（基本）',
        code: 'なんだか[textanim:wave]ふわふわ[/textanim]した気分だなぁ。',
        insertCode: '[textanim:wave]ここに文字[/textanim]',
        wrapPair: {
          open: '[textanim:wave]',
          close: '[/textanim]',
          placeholder: 'ここに文字',
        },
      },
      {
        label: '恐怖・寒さで震える文字',
        code: '[textanim:mode=shake, amp=3, speed=12]う、うしろに誰かいる…！[/textanim]',
        insertCode: '[textanim:mode=shake, amp=3, speed=12]ここに文字[/textanim]',
        wrapPair: {
          open: '[textanim:mode=shake, amp=3, speed=12]',
          close: '[/textanim]',
          placeholder: 'ここに文字',
        },
      },
      {
        label: '喜びで跳ねる文字',
        code: 'やったー！[textanim:mode=bounce, amp=8, speed=7]大成功だ！[/textanim]',
        insertCode: '[textanim:mode=bounce, amp=8, speed=7]ここに文字[/textanim]',
        wrapPair: {
          open: '[textanim:mode=bounce, amp=8, speed=7]',
          close: '[/textanim]',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['アニメ', '揺れ', '震え', '波', 'バウンス', 'textanim', 'テキスト'],
  },
  {
    id: 'scramble',
    commandName: 'scramble',
    title: '文字化け・デコード演出',
    category: 'text',
    summary:
      'ランダムな数字や記号から元の文字へ確定させる演出です。[/scramble] を省略すると文末まで続きます。',
    syntax: '[scramble:chars=文字種, duration=秒]文字[/scramble]',
    insertText: '[scramble:chars=all, duration=1.0]ここに文字[/scramble]',
    wrapPair: {
      open: '[scramble:chars=all, duration=1.0]',
      close: '[/scramble]',
      placeholder: 'ここに文字',
    },
    params: [
      {
        name: 'chars（省略記法可）',
        detail: 'all（混合）/ number・num（数字）/ symbol（記号）/ binary（0と1）',
        defaultValue: 'all',
      },
      { name: 'duration', detail: '確定までの時間（秒）', defaultValue: '1.0' },
      { name: 'speed', detail: '文字切替速度（回/秒）', defaultValue: '20.0' },
      { name: 'sequential', detail: 'trueで左から順に確定 / falseで一斉確定', defaultValue: 'true' },
    ],
    examples: [
      {
        label: '暗号デコード演出',
        code: 'ターゲットの名前は [scramble]コードネーム・ゼロ[/scramble] だ。',
        insertCode: '[scramble]ここに文字[/scramble]',
        wrapPair: {
          open: '[scramble]',
          close: '[/scramble]',
          placeholder: 'ここに文字',
        },
      },
      {
        label: '数字解析演出',
        code: 'アクセスコード [scramble:chars=number, duration=1.5]849201[/scramble] を入力した。',
        insertCode: '[scramble:chars=number, duration=1.5]ここに文字[/scramble]',
        wrapPair: {
          open: '[scramble:chars=number, duration=1.5]',
          close: '[/scramble]',
          placeholder: 'ここに文字',
        },
      },
      {
        label: '記号ノイズ（一斉確定）',
        code: '[scramble:chars=symbol, duration=1.2, sequential=false]ここには誰もいない[/scramble]…はずだった。',
        insertCode: '[scramble:chars=symbol, duration=1.2, sequential=false]ここに文字[/scramble]',
        wrapPair: {
          open: '[scramble:chars=symbol, duration=1.2, sequential=false]',
          close: '[/scramble]',
          placeholder: 'ここに文字',
        },
      },
    ],
    keywords: ['文字化け', 'スクランブル', '暗号', 'デコード', 'ノイズ', 'バイナリ'],
  },
  {
    id: 'font',
    commandName: 'font',
    title: 'フォントスタイル切替',
    category: 'text',
    summary: '表示中のフォントスタイルを切り替えます（reset で標準に戻ります）。',
    syntax: '[font:style=スタイル名, keep=false]',
    insertText: '[font:style=horror]',
    params: [
      {
        name: 'style（省略記法可）',
        detail: 'DialogueFontDatabase の登録名（例: horror, robot, pixel, cute, default）',
        defaultValue: 'default',
      },
      {
        name: 'keep / persistent',
        detail: 'true で次のセリフ以降も維持（false はそのセリフ限り）',
        defaultValue: 'false',
      },
      {
        name: 'reset',
        detail: '[font:reset] で即座に話者の標準フォントへ復帰',
      },
    ],
    examples: [
      {
        label: 'ホラー系フォントを一時適用',
        code: 'あいつが… [font:style=horror]後ろにいる…！',
        insertCode: '[font:style=horror]',
      },
      {
        label: 'ロボット風を維持して表示',
        code: '[font:style=robot, keep=true]システム起動。オールグリーン。',
        insertCode: '[font:style=robot, keep=true]',
      },
      {
        label: '標準フォントに戻す',
        code: '[font:reset]ふぅ、元に戻った。',
        insertCode: '[font:reset]',
      },
    ],
    keywords: ['フォント', '書体', 'ホラー', 'ロボット', 'リセット'],
  },
  {
    id: 'advance',
    commandName: 'advance',
    title: '次の会話へ強制進行',
    category: 'text',
    summary: 'プレイヤーの入力を待たずに次の会話ノードへ自動で進みます。',
    syntax: '[advance]',
    insertText: '[advance]',
    params: [],
    examples: [
      {
        label: '少し待ってから自動で次へ',
        code: 'よし、今だ！[wait:time=0.5][advance]',
        insertCode: '[wait:time=0.5][advance]',
      },
    ],
    keywords: ['自動送り', '次へ', '強制進行', 'advance'],
  },
  {
    id: 'end_dialogue',
    commandName: 'end_dialogue',
    title: '会話を安全に終了',
    category: 'text',
    summary: 'ダイアログUIをフェードアウトさせてから会話を終了します。',
    syntax: '[end_dialogue:fade=秒数]',
    insertText: '[end_dialogue:fade=0.5]',
    params: [
      {
        name: 'fade',
        detail: 'UIをフェードアウトさせる秒数',
        defaultValue: '0.5',
      },
    ],
    examples: [
      {
        label: '0.5秒かけてフェードアウトし会話終了',
        code: 'それじゃあ、またな！[end_dialogue:fade=0.5]',
        insertCode: '[end_dialogue:fade=0.5]',
      },
    ],
    keywords: ['終了', '閉じる', 'フェードアウト', 'end'],
  },

  // --- 2. 音声（BGM・SE） ---
  {
    id: 'bgm',
    commandName: 'bgm',
    title: 'BGM の再生・停止',
    category: 'audio',
    summary: 'DialogueAudioDatabase に登録された BGM を再生または停止します。',
    syntax: '[bgm:name=曲名, loop=true] / [bgm:stop=true]',
    insertText: '[bgm:name=MainTheme]',
    params: [
      { name: 'name / clip', detail: '再生する BGM の登録名' },
      { name: 'loop', detail: 'ループ再生するか（true / false）', defaultValue: 'true' },
      { name: 'stop', detail: 'true を指定すると BGM を停止', defaultValue: 'false' },
    ],
    examples: [
      {
        label: 'BGM を再生する',
        code: '[bgm:name=MainTheme]静かな朝がやってきた。',
        insertCode: '[bgm:name=MainTheme]',
      },
      {
        label: 'ループなしで再生',
        code: '[bgm:name=Fanfare, loop=false]ステージクリア！',
        insertCode: '[bgm:name=Fanfare, loop=false]',
      },
      {
        label: 'BGM を停止する',
        code: '[bgm:stop=true]あたりが急に静まり返った……。',
        insertCode: '[bgm:stop=true]',
      },
    ],
    keywords: ['bgm', '音楽', '曲', '再生', '停止', 'ループ'],
  },
  {
    id: 'se',
    commandName: 'se',
    title: '効果音（SE）の再生',
    category: 'audio',
    summary: 'DialogueAudioDatabase に登録された効果音を再生します。',
    syntax: '[se:name=SE名]',
    insertText: '[se:name=SE名]',
    params: [
      { name: 'name / clip', detail: '再生する SE（効果音）の登録名' },
    ],
    examples: [
      {
        label: '決定音や驚きの効果音を鳴らす',
        code: '[se:name=決定音]見つけたぞ！',
        insertCode: '[se:name=決定音]',
      },
      {
        label: 'クリップ名指定（clip=）',
        code: '[se:clip=door_open]ギィ…と重い扉が開いた。',
        insertCode: '[se:clip=door_open]',
      },
    ],
    keywords: ['se', '効果音', 'サウンド', '音'],
  },

  // --- 3. 立ち絵・ウィンドウ ---
  {
    id: 'portrait',
    commandName: 'portrait',
    title: '立ち絵の表示・表情・消去',
    category: 'ui',
    summary: 'キャラクター立ち絵の表示、表情や位置の変更、モーション再生、非表示を行います。',
    syntax: '[portrait:target=キャラID, exp=表情, pos=位置, fade=秒]',
    insertText: '[portrait:target=hero, exp=default, pos=center, fade=0.3]',
    params: [
      { name: 'target', detail: 'キャラID（clear で立ち絵を消去）' },
      { name: 'exp', detail: 'CharacterProfile の表情ID', defaultValue: 'default' },
      { name: 'pos', detail: 'スロット位置（left / center / right 等、clear時は all 可）', defaultValue: 'center' },
      { name: 'fade', detail: 'フェード時間（秒）', defaultValue: '0' },
      { name: 'moveTime', detail: 'スロット移動時間（秒）', defaultValue: '0' },
      { name: 'motion', detail: 'Animator の Trigger 名（例: nod, shake）' },
    ],
    examples: [
      {
        label: '立ち絵を左にフェード表示',
        code: '[portrait:target=hero, exp=smile, pos=left, fade=0.5]おはよう！',
        insertCode: '[portrait:target=hero, exp=smile, pos=left, fade=0.5]',
      },
      {
        label: '表情とモーションを変更',
        code: '[portrait:target=hero, exp=angry, pos=left, motion=shake]なんだって！？',
        insertCode: '[portrait:target=hero, exp=angry, pos=left, motion=shake]',
      },
      {
        label: '全立ち絵をフェードアウトして消去',
        code: '[portrait:target=clear, pos=all, fade=0.5]みんな立ち去った。',
        insertCode: '[portrait:target=clear, pos=all, fade=0.5]',
      },
    ],
    keywords: ['立ち絵', '表情', 'キャラ', 'portrait', '消去', 'モーション'],
  },
  {
    id: 'shake',
    commandName: 'shake',
    title: 'ウィンドウ／画面の揺れ',
    category: 'ui',
    summary: '会話ウィンドウや CanvasGroup を揺らして衝撃や驚きを表現します。',
    syntax: '[shake:target=window, magnitude=5, time=0.5, mode=pos]',
    insertText: '[shake:target=window, magnitude=8, time=0.4, mode=pos]',
    params: [
      { name: 'target', detail: 'window / canvas / both', defaultValue: 'window' },
      { name: 'magnitude', detail: '揺れの大きさ', defaultValue: '5' },
      { name: 'time', detail: '揺れの継続時間（秒）', defaultValue: '0.5' },
      { name: 'mode', detail: 'pos（位置）/ rot（回転）/ both（両方）', defaultValue: 'pos' },
    ],
    examples: [
      {
        label: 'セリフと同時にウィンドウを揺らす',
        code: '[shake:target=window, magnitude=10, time=0.35, mode=pos]うわっ、地震だ！',
        insertCode: '[shake:target=window, magnitude=10, time=0.35, mode=pos]',
      },
      {
        label: 'CanvasGroup を強めに揺らす',
        code: '[shake:target=canvas, magnitude=15, time=0.5, mode=both]ドゴォォン！！',
        insertCode: '[shake:target=canvas, magnitude=15, time=0.5, mode=both]',
      },
    ],
    keywords: ['揺れ', 'シェイク', '振動', '地震', '衝撃', 'shake'],
  },
  {
    id: 'layout',
    commandName: 'layout',
    title: 'ウィンドウレイアウト切替',
    category: 'ui',
    summary: '会話ウィンドウの見た目・表示スタイル（通常、ナレーション、全画面など）を切り替えます。',
    syntax: '[layout:name=レイアウト名]',
    insertText: '[layout:name=Normal]',
    params: [
      { name: 'name', detail: 'レイアウト名（例: Normal, Narration, FullScreen）', defaultValue: 'Normal' },
    ],
    examples: [
      {
        label: 'ナレーション枠に切り替え',
        code: '[layout:name=Narration]――それから数日が過ぎた。',
        insertCode: '[layout:name=Narration]',
      },
      {
        label: '標準枠に戻す',
        code: '[layout:name=Normal]ただいま！',
        insertCode: '[layout:name=Normal]',
      },
    ],
    keywords: ['レイアウト', '枠', 'ナレーション', '全画面', 'ui', 'layout'],
  },
  {
    id: 'dialogue_fade',
    commandName: 'dialogue_fade',
    title: '会話ウィンドウのフェード',
    category: 'ui',
    summary: 'ダイアログウィンドウ全体の透明度をフェードイン／フェードアウトします。',
    syntax: '[dialogue_fade:type=in|out, time=秒数]',
    insertText: '[dialogue_fade:type=in, time=0.5]',
    params: [
      { name: 'type', detail: 'in（表示）/ out（非表示）', defaultValue: 'in' },
      { name: 'time', detail: 'フェードにかかる秒数', defaultValue: '0.5' },
    ],
    examples: [
      {
        label: 'ウィンドウを1秒かけて消す',
        code: '[dialogue_fade:type=out, time=1.0]',
        insertCode: '[dialogue_fade:type=out, time=1.0]',
      },
      {
        label: 'ウィンドウを0.5秒で表示',
        code: '[dialogue_fade:type=in, time=0.5]会話が再開した。',
        insertCode: '[dialogue_fade:type=in, time=0.5]',
      },
    ],
    keywords: ['ウィンドウ', 'フェード', '透明', '表示', '非表示'],
  },

  // --- 4. 画面演出 ---
  {
    id: 'fade_in',
    commandName: 'fade_in',
    title: '画面フェードイン（明転）',
    category: 'screen',
    summary: '暗転状態から画面を徐々に明るくします。',
    syntax: '[fade_in:time=秒数]',
    insertText: '[fade_in:time=1.0]',
    params: [
      { name: 'time', detail: '明るくなるまでの時間（秒）', defaultValue: '1.0' },
    ],
    examples: [
      {
        label: '暗転から1秒かけて明るくする',
        code: '[fade_in:time=1.0]……ここは、どこだ？',
        insertCode: '[fade_in:time=1.0]',
      },
    ],
    keywords: ['フェードイン', '明転', '暗転解除', '画面'],
  },
  {
    id: 'fade_out',
    commandName: 'fade_out',
    title: '画面フェードアウト（暗転）',
    category: 'screen',
    summary: '画面を徐々に暗転させます。',
    syntax: '[fade_out:time=秒数]',
    insertText: '[fade_out:time=1.0]',
    params: [
      { name: 'time', detail: '暗転するまでの時間（秒）', defaultValue: '1.0' },
    ],
    examples: [
      {
        label: '1秒かけて暗転させる',
        code: 'おやすみ……。[fade_out:time=1.0]',
        insertCode: '[fade_out:time=1.0]',
      },
    ],
    keywords: ['フェードアウト', '暗転', '画面'],
  },
  {
    id: 'vignette',
    commandName: 'vignette',
    title: 'ビネット効果（画面周囲の暗化）',
    category: 'screen',
    summary: '画面の四隅を暗くしたり解除したりして、緊張感や集中演出を行います。',
    syntax: '[vignette:state=T|F, time=0.5, intensity=0.8]',
    insertText: '[vignette:state=T, time=0.5, intensity=0.8]',
    params: [
      { name: 'state', detail: 'T（有効）/ F（解除）', defaultValue: 'T' },
      { name: 'time / duration', detail: 'アニメーション時間（秒）', defaultValue: '0.5' },
      { name: 'intensity', detail: '暗さの強さ（0.0〜1.0）', defaultValue: '0.8' },
    ],
    examples: [
      {
        label: '周囲を暗くして緊迫感を出す',
        code: '[vignette:state=T, time=0.5, intensity=0.8]まずい、囲まれた……！',
        insertCode: '[vignette:state=T, time=0.5, intensity=0.8]',
      },
      {
        label: 'ビネットを解除する',
        code: '[vignette:state=F, time=0.5]ふう、助かった。',
        insertCode: '[vignette:state=F, time=0.5]',
      },
    ],
    keywords: ['ビネット', '暗く', '視界', '緊張', 'ポストプロセス'],
  },

  // --- 5. ゲーム制御 ---
  {
    id: 'set_flag',
    commandName: 'set_flag',
    title: 'フラグ・変数の更新',
    category: 'system',
    summary: 'FlagManager のフラグや変数の値を設定します（選択肢の条件分岐と連携可能）。',
    syntax: '[set_flag:key=変数名, val=数値]',
    insertText: '[set_flag:key=フラグ名, val=1]',
    params: [
      { name: 'key', detail: '設定するフラグ／変数名' },
      { name: 'val', detail: '設定する整数値', defaultValue: '1' },
    ],
    examples: [
      {
        label: '鍵を入手したフラグを 1 にする',
        code: '古い鍵を手に入れた！[set_flag:key=has_key, val=1]',
        insertCode: '[set_flag:key=has_key, val=1]',
      },
      {
        label: 'フラグを 0 に戻す',
        code: '[set_flag:key=quest_clear, val=0]',
        insertCode: '[set_flag:key=quest_clear, val=0]',
      },
    ],
    keywords: ['フラグ', '変数', '分岐条件', 'flag', 'set_flag'],
  },
  {
    id: 'active',
    commandName: 'active',
    title: 'オブジェクトの表示／非表示',
    category: 'system',
    summary: 'Unity シーン内の GameObject のアクティブ状態（T/F）を切り替えます。',
    syntax: '[active:mode=name, target=対象名, state=T|F]',
    insertText: '[active:mode=name, target=対象オブジェクト名, state=T]',
    params: [
      { name: 'mode', detail: 'name（オブジェクト名）/ tag（タグ名）/ direct（Inspector登録）', defaultValue: 'name' },
      { name: 'target', detail: '対象のオブジェクト名・タグ名・登録キー' },
      { name: 'state', detail: 'T（表示/有効）/ F（非表示/無効）', defaultValue: 'T' },
    ],
    examples: [
      {
        label: '壁オブジェクトを消す',
        code: '[active:mode=name, target=Wall_Right, state=F]道が開いた！',
        insertCode: '[active:mode=name, target=Wall_Right, state=F]',
      },
      {
        label: '非アクティブな扉を表示する',
        code: '[active:mode=direct, target=SecretDoor, state=T]隠し扉が現れた。',
        insertCode: '[active:mode=direct, target=SecretDoor, state=T]',
      },
    ],
    keywords: ['表示', '非表示', 'オブジェクト', 'active', '消す', '出す'],
  },
  {
    id: 'call',
    commandName: 'call',
    title: '任意スクリプトのメソッド実行',
    category: 'system',
    summary: 'GameObject に付いているスクリプトのメソッドを会話中から呼び出します。',
    syntax: '[call:script=クラス名, method=メソッド名, arg=引数]',
    insertText: '[call:script=スクリプト名, method=メソッド名]',
    params: [
      { name: 'script', detail: '呼び出すスクリプトのクラス名（推奨）' },
      { name: 'method', detail: '実行するメソッド名（必須）' },
      { name: 'arg', detail: 'メソッドに渡す引数（任意：string/int/float/bool）' },
      {
        name: 'mode',
        detail: 'target（会話相手）/ nearest（最近接）/ tag（DialogueCustomTag）/ direct（登録名）',
        defaultValue: 'target',
      },
      { name: 'tag / target', detail: 'mode=tag の時は tag=、mode=direct の時は target= を指定' },
    ],
    examples: [
      {
        label: 'シーン遷移メソッドを呼ぶ',
        code: '[call:script=SceneLoader, method=LoadScene, arg=Minigame1]',
        insertCode: '[call:script=SceneLoader, method=LoadScene, arg=Minigame1]',
      },
      {
        label: '話しかけているNPCにアイテムを渡す',
        code: '[call:script=NPCController, method=ReceiveItem, arg=Potion]これを受け取って！',
        insertCode: '[call:script=NPCController, method=ReceiveItem, arg=Potion]',
      },
    ],
    keywords: ['call', 'スクリプト', 'メソッド', '関数', 'イベント', 'シーン'],
  },
];
