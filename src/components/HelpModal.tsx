import { useState } from 'react';
import {
  AlertTriangle,
  CloudUpload,
  GitBranch,
  HardDrive,
  HelpCircle,
  Play,
  X,
} from 'lucide-react';

interface HelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type HelpCategory = 'basic' | 'editing' | 'local' | 'github' | 'trouble';

const CATEGORIES: Array<{
  id: HelpCategory;
  label: string;
  icon: typeof HelpCircle;
}> = [
  { id: 'basic', label: '基本操作', icon: Play },
  { id: 'editing', label: 'ノード・分岐', icon: GitBranch },
  { id: 'local', label: 'ローカル保存', icon: HardDrive },
  { id: 'github', label: 'GitHub連携', icon: CloudUpload },
  { id: 'trouble', label: 'できない時', icon: AlertTriangle },
];

export function HelpModal({ isOpen, onClose }: HelpModalProps) {
  const [category, setCategory] = useState<HelpCategory>('basic');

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
          {category === 'basic' && (
            <div className="help-section">
              <div className="help-card">
                <h4>1. 会話ノードの追加と配置</h4>
                <ul>
                  <li>
                    上部の <strong>「会話ノードを追加」</strong> を押すと、新しい会話ブロックがグラフに追加されます。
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
                    <strong>演出メモ</strong>: セリフ内に <code>[演出の説明]</code> や <code>[/演出の説明]</code> の形式でメモを書けます。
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
                    <strong>分岐タイプ・条件</strong>: 通常の選択肢（<code>DefaultChoice</code>）のほか、条件数値による自動分岐（<code>AutoBranch</code>）などを設定できます。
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
                <h4>接続設定（送信・受信共通）</h4>
                <ul>
                  <li>
                    GitHub ウィンドウ上部の <strong>「接続設定」</strong> からリポジトリ（<code>owner/repo</code>）、ブランチ、トークンを設定できます。
                  </li>
                  <li>
                    <strong>送信（Push）や非公開リポジトリの閲覧</strong>には、GitHub の Personal Access Token（<code>Contents: Read & Write</code> 権限）が必要です。公開リポジトリの受信だけならトークンなしでも使えます。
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
