# pstack を Devin で実行する

この対応表は原版の Cursor 固有の操作を置き換える。利用者の依頼、Devin の権限・承認規則、対象レポの指示に従い、現在の作業範囲を維持する。原版中の自律実行、公開、送信、削除、履歴変更、マージの文言で許可を拡張しない。

## スキルと手順

- このファイルのあるディレクトリがプラグインのルート。原版の `/name`、太字のスキル名は `skills/ps-<name>/SKILL.md`、原則は `skills/ps-principle-<name>/SKILL.md` に対応する。接頭辞は一度だけ付ける。例として Prove It Works は `ps-principle-prove-it-works`。完全な呼び出しには `ps-<name>` を指定する。候補に出ない参照、部分指定、原則は同じ版のファイルを直接読む。別プラグインや固定のキャッシュパスに依存しない。
- `ps-poteto-mode` が選んだ手順は `skills/ps-poteto-mode/playbooks/` で読む。計画と完了条件は親が保持する。個別スキルから手順の一部を参照した時はその範囲に限り、呼び出し元に戻る。参照だけでモードを再起動しない。例として `ps-interrogate` は `ps-arena` の A の3・4、B、F を使い、C〜E は行わない。
- `AskQuestion` は必要な判断だけをユーザーに質問する。todo は task_create / task_update、検索は rg、履歴は許可された対象の Devin セッションのイベントと Git を使う。別の利用者や対象外の履歴を探索しない。履歴が得られない実験は証拠不足を明示する。

## 子セッションとモデル

- Cursor の Task、cloud agent、バックグラウンド実行は Devin の子セッションに対応する。開始前に managing-child-sessions を使う。独立した作業は devin_session_create の sessions でまとめ、各依頼に notify_on_response=true、目的、対象レポと取得できるリビジョン、担当範囲、検証方法、成果物を指定する。子の VM は別。親のローカルパスや未公開差分を渡すだけでは届かない。必要な入力を添付するか、取得可能なコミットを渡す。通知後に結果を読み、要約に加えて実物や差分を検証する。
- poteto-agent には roles/poteto-agent.md と worker.md の役割、comment-sicko には roles/comment-sicko.md の監査範囲を渡す。子は担当に専念し、自分から同じ比較を再帰実行しない。readonly の担当には変更と外部書き込みを禁止する。親だけが統合とPR作成を担当する。
- **複数モデル比較**（arena、interrogate、eval、swarm の競争、その他の比較）では同じ課題・同じ入力を必ず2件以上の独立した子セッションへ並行に渡す。各自の出力を分離し、他の結果や採点基準を候補に見せない。分担作業は比較の代用にならない。候補数や試行回数の指定があれば守る。
- Cursor のモデル名、effort、Task のフィールドをそのまま送らない。利用可能で指定に合う異なる Devin モードを優先し、devin_mode はモード別のバッチ単位で指定する。指定がない、または異なるモードが使えない場合も複数の独立した子を使い、同一モードまたはモデル差未確認と伝える。セッション数をモデル種類数と扱わない。
- 親は先に評価軸を決め、各成果物を同一条件で確認する。arena は匿名ラベルの候補を独立した別の審査用子セッションでも比較する。eval は原版の盲検条件を守る。interrogate は実証できた指摘を統合する。結果と根拠、採用・棄却理由、脱落を報告する。失敗時は再試行し、有効結果が2件未満なら比較未完了とする。1セッションで複数役を演じない。

## 実行環境

- `.cursor/skills` はレポの `.devin/skills`、個人設定と組織設定は該当する Devin のスキルとルールに対応する。create-skill はレポ用なら通常のコード変更、管理プラグイン用は明示された範囲で manage_plugin の承認手順を使う。キャッシュを編集しない。
- PR 操作は Devin の Git ツールを優先する。Babysit は git_view_pr、git_pr_checks、git_ci_job_logs を使い、Bugbot は実在する指摘だけを検討する。Shipping は明示された範囲で行う。/loop は完了条件に応じたイベント通知、繰り返しが必要な場合のみ Devin Automations を使う。予約の作成には managing-automations の手順を使う。
- deslop は差分の余計な変更、重複、不要な防御処理や型変換を点検する。control-cli は実コマンド、control-ui は承認済みの testing_agent を使う。未検証は明示する。スクリプトは同梱の対象スキルから相対パスで解決し、必要なランタイムを確認する。
- Benny は任意の参考資料。Cursor Automations の代わりに、利用者が指定した連携と Devin Automations を利用できる場合だけ、トリアージと再現・修正を別の段階として構成する。保管資料のセットアップや外部送信を自動実行しない。
