# 游玩清单自助管理补丁（含 JSON 导入/导出）

这是增量补丁，不会覆盖你当前网页中的文字描述、queue.html 内容或 style.css。

## 安装

将本压缩包解压到 `my-game-archive` 仓库根目录，使文件位于：

```text
assets/queue-manager.js
```

如果你的 `queue.html` 还没有引入脚本，请在 `</body>` 前加入：

```html
<script src="assets/queue-manager.js"></script>
```

如果已经有这一行，不需要重复添加。

## 功能

- 添加游戏
- 编辑游戏
- 删除游戏
- 平台选择：PC / NS1 / NS2 / GBA / 3DS / 其他
- 状态选择：正在玩 / 准备玩
- 自定义备注
- localStorage 本地保存
- 导出 JSON
- 导入 JSON

## 导出 JSON

点击“导出 JSON”后，会下载类似：

```text
my-game-archive-queue-2026-09-29.json
```

这个文件保存你当前浏览器里的清单修改，可作为备份，也可以带到另一台电脑。

## 导入 JSON

点击“导入 JSON”，选择之前导出的文件。

导入会覆盖当前浏览器中的游玩清单修改，因此程序会先弹窗确认。建议导入前先导出一份备份。

## 适合你的工作流

1. 本地网页里添加、编辑游戏
2. 导出 JSON 作为备份
3. 如换电脑或浏览器，导入 JSON 恢复
4. HTML / CSS / JS 的修改继续通过 GitHub Desktop 一次 Commit + Push
5. 当前这版 JSON 是“浏览器数据备份”，不会自动改 GitHub 仓库文件

https://zongh1-a11y.github.io/my-game-archive/

## V2 · 官方游戏资料

- 已归档与游玩清单共享适配系统明暗模式的界面，原有评价、游戏状态和浏览器存储键不变。
- 清单自动匹配已核实的 Nintendo / Steam 官方资料；图片是商店宣传图，未必等同实体盒装封面。资料来源、发行日期（官方页面提供时）与个人实际游玩平台分开显示。
- 添加或编辑游戏时，可按目录名称匹配资料，或提供 Nintendo / Steam 官方 URL。任意 Steam AppID 链接可尝试直接加载官方 CDN 图片；若图像不可用，保留文字封面。已入库来源显示详细资料。
- GitHub Pages 是静态服务，浏览器通常无法跨域读取官方商店接口。没有使用第三方代理或公开密钥。未收录的 Nintendo/Steam 详细资料可从仓库运行以下命令安全抓取，并提交两份生成文件；也可直接让 Dot 处理。

```bash
python scripts/refresh_metadata.py
python scripts/refresh_metadata.py --add "新游戏名称" "https://store.steampowered.com/app/123456/"
```

脚本仅从官方 Nintendo 产品页提取公开元数据、Steam 官方商店接口提取结构化资料，失败时保留同源上次结果；不会修改评分、备注、截图或游玩清单。请核对游戏版本后添加来源；不会把不同版本的发行时间当作用户的游玩日期。个人编辑仍保存在浏览器，JSON 导入导出保持兼容。

## 2026-12-26 · 通关与在玩更新

- GAME 004：《影之刃零》已通关占位；游戏时间、时长、实际平台、评分、感想待补。
- GAME 005：《剑星》已通关占位；沿用 PC 平台，日期、时长、评分、感想待补。
- 「磕磕绊绊圆舞曲」（也称「摇摇晃晃圆舞曲」）进入正在玩，实际平台待补。
- 旧有个人本地编辑仍使用原 localStorage key；不会主动清除记录；升级前可导出 JSON 备份。
- 封面来自 PlayStation 和 Steam 官方素材，需联网加载，断链使用本地文字备用图。

https://zongh1-a11y.github.io/my-game-archive/
