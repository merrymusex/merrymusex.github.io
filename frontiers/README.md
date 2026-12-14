# Frontiers

复制 template.html.txt，改名为任意 .html 文件，替换标题、正文和原文链接，放在 frontiers/ 或其子文件夹中。也可直接添加现成的 HTML。模板本身不会列出。

在 head 内写入 <code>&lt;meta name="tags" content="AI, Robotics"&gt;</code>，可单选或双选。没有标签的页面仅在 All 下出现。标题取自 title，缺省使用文件名。日期和时间按文件首次提交的 UTC 时间显示，格式为 YYMMDD HHMMSS，非论文发表时间。

上线后点击 Frontiers 会重新读取 GitHub 目录。原站已有的构建脚本同时生成两个栏目索引。无需手动维护 pages.json。本地预览时在仓库根目录执行 python3 scripts/build_explore.py 和 python3 -m http.server 8000，再打开 http://localhost:8000/frontiers.html 。
