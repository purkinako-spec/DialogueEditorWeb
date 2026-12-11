import { useState } from 'react';
import {
  AlertTriangle,
  CloudUpload,
  Compass,
  GitBranch,
  HardDrive,
  HelpCircle,
  KeyRound,
  Play,
  X,
} from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type HelpCategory =
  | 'start'
  | 'basic'
  | 'editing'
  | 'local'
  | 'github'
  | 'trouble';

const CATEGORIES: Array<{
  id: HelpCategory;
  label: string;
  icon: typeof HelpCircle;
}> = [
  { id: 'start', label: '始め方', icon: Compass },
  { id: 'basic', label: '基本操作', icon: Play },
  { id: 'editing', label: 'ノード・分岐', icon: GitBranch },
  { id: 'local', label: 'ローカル保存', icon: HardDrive },
  { id: 'github', label: 'GitHub連携', icon: CloudUpload },
  { id: 'trouble', label: 'できない時', icon: AlertTriangle },
];

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  const [category, setCategory] = useState<HelpCategory>('start');

  if (!isOpen) return null;

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card modal-card-wide"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h3>
            <HelpCircle size={16} /> 使い方ヘルプ
          </h3>
          <button
            type="button"
            className="btn-icon"
            onClick={onClose}
            aria-label="閉じる"
          >
            <X size={18} />
          </button>
        </div>

        <div className="modal-tabs help-tabs">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            return (
              <button
                key={cat.id}
                type="button"
                className={`modal-tab ${category === cat.id ? 'active' : ''}`}
                onClick={() => setCategory(cat.id)}
              >
                <Icon size={14} /> {cat.label}
              </button>
            );
          })}
        </div>

        <div className="modal-body help-body">
          {category === 'start' && (
            <div className="help-section">
              <div className="help-card help-card-accent">
                <h4>
                  <KeyRound size={14} /> GitHubトークンについて
                </h4>
                <ul>
                  <li>
                    <strong>入手方法</strong>: <strong>きなこに問い合わせる</strong>、または<strong>持っている人にもらう</strong>
                  </li>
                  <li>
                    <strong>設定場所</strong>: 上部の <strong>「GitHub送信」</strong> → <strong>「接続設定」</strong> → <strong>「GitHubトークン」</strong> に入力して <strong>「保存」</strong>
                  </li>
                </ul>
              </div>

              <div className="help-card">
                <h4>① セットアップと最初の会話の作り方</h4>
                <p className="help-lead">
                  初めて会話を作ってGitHubへ送るまでの基本の流れです。上から順番に進めてください。
                </p>
                <ol className="help-step-list">
                  <li className="help-step-item">
                    <span className="help-step-badge">1</span>
                    <div className="help-step-content">
                      <div className="help-step-title">
                        GitHubトークン（データを送るための鍵）を入力する
                      </div>
                      <p className="help-step-desc">
                        上部ツールバーの <strong>「GitHub送信」</strong> → ウィンドウ上部の{' '}
                        <strong>「接続設定」</strong> を開き、GitHubトークンを入力して{' '}
                        <strong>「保存」</strong> を押します。
                      </p>
                      <div className="help-step-note">
                        補足：ウィンドウ右上のバッジが緑色の <strong>「送信可」</strong>{' '}
                        になっていれば準備完了です（トークンを入力しただけでは反映されないため、必ず「保存」を押してください）。
                      </div>
                    </div>
                  </li>

                  <li className="help-step-item">
                    <span className="help-step-badge">2</span>
                    <div className="help-step-content">
                      <div className="help-step-title">会話の名前を決める</div>
                      <p className="help-step-desc">
                        画面左上の <strong>「会話名」</strong> 入力欄に、作る会話のタイトルやシーン名（例：
                        <code>第1章_村人との会話</code>）を入力します。
                      </p>
                      <div className="help-step-note">
                        補足：ここで入力した名前は「ローカルデータ」一覧での見分け用になるほか、GitHub送信時の「保存ファイル名」にも自動でそのまま使われます。
                      </div>
                    </div>
                  </li>

                  <li className="help-step-item">
                    <span className="help-step-badge">3</span>
                    <div className="help-step-content">
                      <div className="help-step-title">
                        話者名・セリフ・[演出] を入れ、会話の流れをつなぐ
                      </div>
                      <p className="help-step-desc">
                        グラフ上のノードをクリックすると右側に <strong>「会話の編集」</strong>{' '}
                        が開きます。<strong>話者名</strong>と<strong>セリフ・本文</strong>を入力します（演出はセリフ欄上の <strong>「コマンド挿入」</strong> から選べます。書き方がわからない場合は{' '}
                        <code>[笑顔]</code> や <code>[画面を揺らす]</code> のように{' '}
                        <code>[演出の説明]</code> だけ書いても問題ありません／継続演出の終わりは{' '}
                        <code>[/演出名]</code>）。次に <strong>「会話ノードを追加」</strong>{' '}
                        で会話ブロックを増やし、ノード右側の丸から次のノード左側の丸へドラッグして流れをつなぎます（スマホでは丸をタップ→接続先の丸をタップ）。
                      </p>
                      <div className="help-step-note">
                        補足：分岐を作りたいときは編集パネルの <strong>「選択肢を追加」</strong>{' '}
                        を使います。流れができたらツールバーの <strong>「テスト再生」</strong>{' '}
                        で開始地点から実際の会話を確認できます。
                      </div>
                    </div>
                  </li>

                  <li className="help-step-item">
                    <span className="help-step-badge">4</span>
                    <div className="help-step-content">
                      <div className="help-step-title">
                        会話の流れが完成したら「GitHub送信」でデータを送る
                      </div>
                      <p className="help-step-desc">
                        ツールバーの <strong>「GitHub送信」</strong> を開き、右下の{' '}
                        <strong>「GitHubへ送信する」</strong> を押します。
                      </p>
                      <div className="help-step-note">
                        補足：送信先リポジトリや保存ファイル名・コミットメッセージなどは<strong>基本的には自動で入力される</strong>ため、そのまま「GitHubへ送信する」を押すだけで問題ありません。
                      </div>
                      <div className="help-step-note help-step-note-warn">
                        注意：もし <strong>「送信には GitHub トークン (PAT) が必要です。」</strong>{' '}
                        と表示された場合は、手順1のトークン設定がうまくいっていません。同じ画面内の{' '}
                        <strong>「接続設定を開く」</strong> からトークンを入力し直して「保存」を押してください。
                      </div>
                    </div>
                  </li>
                </ol>
              </div>

              <div className="help-card">
                <h4>② データの受け取りと編集</h4>
                <p className="help-lead">
                  すでにGitHub上にある会話データを受け取って直し、もう一度送り直すまでの流れです。
                </p>
                <ol className="help-step-list">
                  <li className="help-step-item">
                    <span className="help-step-badge">1</span>
                    <div className="help-step-content">
                      <div className="help-step-title">
                        「GitHub受信」から受け取るデータを選択して、「ローカルに新規追加」を押す
                      </div>
                      <p className="help-step-desc">
                        上部ツールバーの <strong>「GitHub受信」</strong> を押し、一覧から受け取りたいファイルを選びます。必要なら <strong>「プレビューを見る」</strong> で中身を確認し、<strong>「ローカルに新規追加」</strong> を押します。
                      </p>
                      <div className="help-step-note">
                        補足：すでに同じファイルから受け取ったデータがローカルにある場合は、<strong>「〇〇を最新に更新」</strong>（上書き）と{' '}
                        <strong>「別データとして新規追加」</strong> のどちらかを選べます。
                      </div>
                    </div>
                  </li>

                  <li className="help-step-item">
                    <span className="help-step-badge">2</span>
                    <div className="help-step-content">
                      <div className="help-step-title">
                        編集するデータを左上の「ローカルデータ」から選択する
                      </div>
                      <p className="help-step-desc">
                        画面左上の <strong>「ローカルデータ」</strong> ボタンを押し、保存一覧から先ほど取り込んだデータ（または編集したいデータ）をクリックして選びます。選んだらセリフや分岐を編集してください。
                      </p>
                      <div className="help-step-note">
                        補足：受信した直後はそのまま編集画面が開きますが、別の会話と切り替えたり後から作業を再開したりしたいときは、左上の「ローカルデータ」からいつでも選べます（現在開いているデータには <strong>「編集中」</strong> バッジが付きます）。
                      </div>
                    </div>
                  </li>

                  <li className="help-step-item">
                    <span className="help-step-badge">3</span>
                    <div className="help-step-content">
                      <div className="help-step-title">
                        「再送信」から新しいデータを送信する
                      </div>
                      <p className="help-step-desc">
                        編集が終わったら、左上の <strong>「ローカルデータ」</strong> 一覧にある該当データの右側{' '}
                        <strong>「再送信」</strong> ボタン（または上部ツールバーの{' '}
                        <strong>「GitHub送信」</strong>）を押し、<strong>「GitHubへ送信する」</strong>{' '}
                        を実行します。
                      </p>
                      <div className="help-step-note">
                        補足：受信時につながった保存先パスやリポジトリ情報が自動で引き継がれているため、そのまま送信するだけでGitHub上の元ファイルが新しい内容に更新されます。
                      </div>
                    </div>
                  </li>
                </ol>
              </div>
            </div>
          )}

          {category === 'basic' && (
            <div className="help-section">
              <div className="help-card">
                <h4>1. 会話ノードの追加と配置</h4>
                <ul>
                  <li>
                    上部の <strong>「会話ノードを追加」</strong>、またはグラフ上の空いている場所を <strong>右クリック →「ここに会話ノードを追加」</strong> を押すと、新しい会話ブロックが追加されます。
                  </li>
                  <li>
                    ノードはドラッグして自由に移動できます。重なった場合は左上の{' '}
                    <strong>「自動整列」</strong> で開始ノードから順に整頓できます。
                  </li>
                </ul>
              </div>

              <div className="help-card">
                <h4>2. 会話のつなぎ方・線の消し方</h4>
                <ul>
                  <li>
                    ノード右側の丸（出力ハンドル）から、つなぎたい次のノード左側の丸へドラッグすると接続できます（スマホでは丸をタップしてから接続先の丸をタップすることでも接続できます）。
                  </li>
                  <li>
                    接続線を消したい場合は、線をクリック/タップして選択し、<code>Delete</code> / <code>Backspace</code> キー、または画面下の <strong>「選択中の線を削除」</strong> を押します。
                  </li>
                </ul>
              </div>

              <div className="help-card">
                <h4>3. テスト再生で確認</h4>
                <ul>
                  <li>
                    ツールバーの <strong>「テスト再生」</strong> を押すと、今編集している会話を開始地点から実際に選択肢を選びながら確認できます。
                  </li>
                </ul>
              </div>
            </div>
          )}

          {category === 'editing' && (
            <div className="help-section">
              <div className="help-card">
                <h4>ノードの基本項目</h4>
                <ul>
                  <li>
                    <strong>ノードID</strong>: プログラムから識別するための名前です。同じコンテナ内で重複するIDや空文字には変更できません（変更すると接続元からの参照も自動で書き換わります）。
                  </li>
                  <li>
                    <strong>開始地点にする</strong>: 会話が一番最初に始まるノードを1つ指定します。「開始」バッジが付きます。
                  </li>
                  <li>
                    <strong>演出コマンド・リッチテキスト・演出メモ</strong>: セリフ欄上の <strong>「コマンド挿入」</strong> から演出コマンド、<strong>「リッチテキスト」</strong> から文字色・太字・サイズ・配置などの TextMeshPro タグを選べます。わからない場合は <code>[笑顔]</code> や <code>[画面を揺らす]</code> のように <code>[演出の説明]</code> だけ書いておくだけでも問題ありません（継続する演出の終わりは <code>[/演出の説明]</code>）。
                  </li>
                  <li>
                    <strong>便利な編集・チェック機能</strong>: 編集パネルの「この会話の次にノードを追加」やノード複製、グラフ左上の <strong>「元に戻す」「検索」「会話チェック」</strong>（孤立ノード・リンク切れ診断や、自由記述の <code>[演出メモ]</code> 一覧抽出）も活用できます。
                  </li>
                </ul>
              </div>

              <div className="help-card">
                <h4>「次の会話」と「選択肢分岐」の違い</h4>
                <ul>
                  <li>
                    <strong>選択肢が0件のとき</strong>: 「次の会話」で1本道につなぐか、「なし / 会話終了」にできます。
                  </li>
                  <li>
                    <strong>選択肢が1件以上のとき</strong>: 「次の会話」は無効になり、各選択肢ごとの「分岐先の会話」へ進むようになります。
                  </li>
                  <li>
                    <strong>分岐タイプ・条件</strong>: 通常の選択肢（<code>DefaultChoiceHandler</code>）のほか、自動分岐（<code>AutoBranchHandler</code>）、キー操作UI（<code>KeyNavBranchHandler</code>）、独自プレハブUI（<code>PrefabUIBranchHandler</code>）、ランダム分岐（<code>RandomChoiceHandler</code>）などを設定できます。
                  </li>
                </ul>
              </div>
            </div>
          )}

          {category === 'local' && (
            <div className="help-section">
              <div className="help-card">
                <h4>ブラウザ内への自動保存</h4>
                <ul>
                  <li>
                    編集内容はすべて<strong>このブラウザ内（ローカルストレージ）</strong>に自動保存されます。
                  </li>
                  <li>
                    別のパソコンや別のブラウザには自動共有されないため、共有やバックアップをしたい場合は <strong>「JSON書き出し」</strong> または <strong>「GitHub送信」</strong> を使ってください。
                  </li>
                </ul>
              </div>

              <div className="help-card">
                <h4>「ローカルデータ」ウィンドウでできること</h4>
                <ul>
                  <li>
                    <strong>保存一覧タブ</strong>: 会話コンテナの切り替え、新規作成、名前変更、複製、削除、GitHub送信状況の確認ができます。
                  </li>
                  <li>
                    <strong>書き出し・読み込み・リセットタブ</strong>: JSONファイルの保存・コピー、ファイルや貼り付けでの取り込み（「新規追加」か「編集中のデータを上書き」を選択可能）、データの初期化ができます。
                  </li>
                </ul>
              </div>
            </div>
          )}

          {category === 'github' && (
            <div className="help-section">
              <div className="help-card">
                <h4>GitHubトークン (PAT) の仕組みと詳細</h4>
                <ul>
                  <li>
                    <strong>役割</strong>: 作成した会話データを自分のブラウザから GitHub リポジトリへ直接送信（保存）するための「鍵」です。
                  </li>
                  <li>
                    <strong>ブラウザへの保存</strong>: 一度「保存」したトークンはこのブラウザ内に記録されるため、同じブラウザで作業する間は毎回入力し直す必要はありません。
                  </li>
                  <li>
                    <strong>必要な権限</strong>: 送信（Push）や非公開リポジトリの閲覧には、<code>Contents: Read &amp; Write</code> 権限付きの Personal Access Token が必要です。設定できている場合は画面右上に緑色で <strong>「送信可」</strong> と表示されます。
                  </li>
                  <li>
                    <strong>受信だけの場合</strong>: 公開リポジトリの会話を見る・受け取るだけなら、トークンなしでも利用できます。
                  </li>
                </ul>
              </div>

              <div className="help-card">
                <h4>接続設定（送信・受信共通）</h4>
                <ul>
                  <li>
                    GitHub ウィンドウ上部の <strong>「接続設定」</strong> からリポジトリ（<code>owner/repo</code>）、ブランチ、トークンを設定できます。リポジトリとブランチは通常自動設定されているため、変更が必要な場合のみ編集してください。
                  </li>
                </ul>
              </div>

              <div className="help-card">
                <h4>送信と受信の仕組み</h4>
                <ul>
                  <li>
                    <strong>GitHub送信</strong>: コンテナ名または入力したファイル名で <code>dialogueContainers/ファイル名.json</code> に保存（コミット）されます。
                  </li>
                  <li>
                    <strong>GitHub受信・プレビュー</strong>: リポジトリ内のJSONを選び、会話をシミュレーション確認したうえでローカルに取り込めます。同じパスのデータがすでにある場合は「最新に更新」、ない場合は「新規追加」できます。
                  </li>
                </ul>
              </div>
            </div>
          )}

          {category === 'trouble' && (
            <div className="help-section">
              <div className="help-card help-card-warn">
                <h4>「GitHubへ送信する」ボタンが押せない</h4>
                <ul>
                  <li>
                    <strong>トークン未設定</strong>: 「接続設定」から GitHub トークン (PAT) を入力・保存してください。
                  </li>
                  <li>
                    <strong>リポジトリ未指定</strong>: 「接続設定」に <code>owner/repo</code> 形式で入力してください。
                  </li>
                  <li>
                    <strong>ファイル名未入力</strong>: 送信タブの「保存ファイル名」を入力してください（上部のコンテナ名を入れると自動入力されます）。
                  </li>
                </ul>
              </div>

              <div className="help-card help-card-warn">
                <h4>受信時に 404 / 403 / 401 エラーが出る</h4>
                <ul>
                  <li>
                    <strong>401</strong>: トークンが間違っているか期限切れです。再発行して設定してください。
                  </li>
                  <li>
                    <strong>403</strong>: トークンに書き込み権限（<code>Contents: Read & Write</code>）がありません。
                  </li>
                  <li>
                    <strong>404</strong>: リポジトリ・ブランチ・フォルダ名が違うか、非公開リポジトリなのにトークンが未設定です。
                  </li>
                </ul>
              </div>

              <div className="help-card help-card-warn">
                <h4>ノードID変更・ローカルデータ削除ができない</h4>
                <ul>
                  <li>
                    <strong>ノードIDを変更できない</strong>: 同じIDがすでに他のノードで使われているか、空欄になっています。別の名前を入力してください。
                  </li>
                  <li>
                    <strong>ローカルデータを削除できない</strong>: ローカルデータは最低1件必要なため最後の1件は削除できません。初期化したい場合は「書き出し・読み込み・リセット」タブのリセットを使ってください。
                  </li>
                </ul>
              </div>
            </div>
          )}
        </div>

        <div className="modal-footer help-footer">
          <button type="button" className="btn-primary" onClick={onClose}>
            閉じる
          </button>
        </div>
      </div>
    </div>
  );
}
