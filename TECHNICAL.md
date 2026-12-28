# 技术说明

## 技术栈

- Phaser 3.90.0
- TypeScript 5.9.3
- Vite 7.3.8
- Vitest 3.2.7

版本已写入 `package.json` 与锁文件。

## 结构

- `src/scenes`：启动、主菜单、柳溪镇自由行走、探索、战斗、结局
- `src/systems`：游戏状态与各子系统
- `src/platform`：Web / 微信平台适配
- `src/data`：角色、武学、物品、地图、对话、任务、结局
- `public/assets`：序章场景、立绘与界面素材

剧情、任务和战斗遭遇均由 JSON 驱动，不把长篇对白写进场景代码。

## 平台适配

业务层只调用 `PlatformAdapter`。H5 使用 `localStorage`。微信适配层保留存储与分享接口，待 P6 真机接入。

## 存档

- 自动存档：场景切换与关键节点后写入
- 手动存档：三个槽位
- 键名：`jiuzhoujie:auto`、`jiuzhoujie:slot:1..3`、`jiuzhoujie:town`

## 设计分辨率

750 × 1334，`Phaser.Scale.FIT` 适配手机屏幕，并预留安全区 padding。
