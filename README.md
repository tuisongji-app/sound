# sound

推送姬的音效资源仓库。

## 目录结构

```
sounds/
  {主播名}/
    live/       # 开播音效（文件名自由）
    offline/    # 下播音效（文件名自由）
```

## 添加音效

1. 在 `sounds/{主播名}/live/` 或 `offline/` 下放入音效文件
2. 运行 `bun run check --fix` 同步 manifest

## 校验

```bash
bun run check           # 检查 manifest 是否与实际文件一致
bun run check --fix     # 自动同步 manifest
```
