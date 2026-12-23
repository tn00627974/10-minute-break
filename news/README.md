# 最新消息的圖片

- `news/lobby/img/`：大廳一般消息（新遊戲、大廳功能、修正）的配圖
- `news/pet/img/`：寵物（我的寵物、衣櫃、活動禮物）相關消息的配圖

用法：在 `news.json` 那一則消息加上 `"img": "news/lobby/img/檔名.webp"`（路徑從網站根目錄算），可以再加 `"alt": "圖片說明"`。
建議寬 800px 的 WebP，每張 100 KB 以內；圖片要跟 news.json 一起 commit、push，網站上才看得到。
