<p align="center">
  <img src="./图标/桌面图标对齐.png" width="108" height="108" alt="桌面图标对齐应用图标">
</p>

<h1 align="center">DesktopAlign</h1>

<p align="center">
  <strong>对齐 Mac 桌面图标，保留你习惯的分组和留白。</strong><br>
  Straighten the icons on your Mac desktop while keeping your layout.
</p>

<p align="center">
  <a href="https://github.com/hobkun-star/DesktopAlign/archive/refs/heads/main.zip">下载源码 ZIP</a> ·
  <a href="./使用说明.md">使用说明</a> ·
  <a href="https://github.com/hobkun-star/DesktopAlign/issues">反馈问题</a> ·
  <a href="./LICENSE">MIT</a>
</p>

你可以把常用文件放在左边，把截图放在右边，中间留空。先用鼠标摆出大致的行列，DesktopAlign 会微调相近的图标，让行列对齐、间距更均匀。可能造成重叠的调整会自动跳过。

## 从源码安装

**v1.2 仅支持单显示器。** 应用使用 macOS 自带的 JavaScript for Automation（JXA），无需安装 Node.js。

1. [下载源码](https://github.com/hobkun-star/DesktopAlign/archive/refs/heads/main.zip)并解压。
2. 打开「终端」，输入 `cd`，敲一个空格，把解压后的文件夹拖进终端窗口，按回车。
3. 运行下面的命令，在当前文件夹生成 `桌面图标对齐.app`。

```sh
/bin/zsh 源码/build.sh
```

将生成的应用拖到「应用程序」文件夹。首次打开时，允许它控制「访达」，以便读取和调整图标位置。

## 对齐和撤销

1. **摆好分组。** 右键点桌面空白处，关闭「使用叠放」，将「排序方式」设为「无」或「贴紧网格」。想自由摆放时，选「无」。
2. **查看预览。** 打开「桌面图标对齐」，先看有多少图标会移动、哪个移得最远。下面是一次示例预览。

   > 将对齐 6 个图标。  
   > 移动最多的是「笔记」，约 6 点。

3. **确认调整。** 点「对齐」应用更改，或点「取消」保留原位。若有图标被跳过，可以先把挨得太近的图标稍微拉开。

想恢复原来的位置，重新打开应用，点 **「撤销上次」**。撤销只针对最近一次对齐，且需要屏幕布局保持一致。对齐后你又手动挪过的图标会留在新位置，已移除或恢复时可能重叠的图标也会跳过。

## 权限与隐私

应用通过访达读取桌面项目的名称、文件路径和图标坐标。它只调整图标位置，不读写文件内容，也不联网。为支持撤销，应用会在本机偏好设置中保存屏幕布局、移动过的项目路径和调整前后的坐标。

如果首次运行时拒绝了权限，可在「系统设置 → 隐私与安全性 → 自动化」中允许「桌面图标对齐」控制「访达」，然后重新打开应用。

<details>
<summary>English · Quick start</summary>

DesktopAlign v1.2 works with a single display. [Download the source ZIP](https://github.com/hobkun-star/DesktopAlign/archive/refs/heads/main.zip), extract it, and run `/bin/zsh 源码/build.sh` from the project folder in Terminal. Move `桌面图标对齐.app` to Applications.

Turn off **Use Stacks** and set **Sort By** to **None** or **Snap to Grid**. Arrange your icons roughly in rows and columns. Open the app, allow it to control Finder, review the proposed changes, and click **对齐** (Align).

To undo the last alignment, reopen the app with the same display layout and click **撤销上次** (Undo). Icons you moved manually stay where you put them. The app works offline and stores the last layout change locally.

</details>
