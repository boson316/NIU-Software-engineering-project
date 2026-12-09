# 排球賽務台 Volleyball Match Desk

宜蘭大學 115-1 軟體工程期末專案 · 第 11 組

在瀏覽器上完成排球比賽的賽前設定、即時計分、場上站位與換人管理，以及比賽紀錄存檔。不需安裝任何第三方套件，只要有 Python 就能執行。

## 功能特色

- **賽前設定**：輸入兩隊隊名與球員背號，可選三局兩勝或五局三勝；名單可存入資料庫，下次直接載入、改名或刪除；也能一鍵載入示範隊伍。
- **計分與勝負判定**：一般局 25 分、決勝局 15 分，皆須領先 2 分才算勝局；自動累計局數、判定全場勝負，比賽結束後停用加分按鈕。
- **場上管理**：顯示六人站位，得到發球權時自動輪轉；可指定自由球員與攔中、點位換人；決勝局一方先到 8 分自動提示換邊；每局每隊 2 次暫停。
- **紀錄與還原**：每一分都可「還原上一步」；換人、暫停事件逐筆記錄；比賽自動存檔，未完成的比賽可繼續，已結束的比賽列入歷史戰績。

## 執行方式

需求：Python 3.10 以上（只用標準函式庫）。

```powershell
git clone https://github.com/boson316/NIU-Software-engineering-project.git
cd NIU-Software-engineering-project
python server.py
```

看到 `http://127.0.0.1:8000` 後，用瀏覽器開啟該網址即可。第一次啟動會自動建立 `rosters.sqlite3` 資料庫。按 `Ctrl + C` 結束伺服器。

## 操作流程

1. 在「隊伍設定」輸入兩隊隊名與名單，或按「載入示範隊伍」。
2. 選擇賽制（三局兩勝／五局三勝），按「開始比賽」。
3. 按各隊的「+1」加分；需要時按「暫停」、點場上位置換人。
4. 按錯時按「還原上一步」。
5. 一局結束後依提示進入下一局；全場結束後可在「歷史戰績」查看結果。

## 系統架構

```
瀏覽器（HTML + CSS + JavaScript）
   │  fetch JSON
   ▼
server.py（Python http.server，127.0.0.1:8000）
   ├─ rosters.py  → /api/rosters
   └─ matches.py  → /api/matches
          │
          ▼
database.py（SQLite：rosters、matches 兩個資料表）
```

前端各模組共用 `volleyball.js` 中的 `game` 物件（賽制、兩隊比分、局數、站位、發球權、歷史紀錄），每次改變狀態都透過 `change()` 先保存快照，以支援還原與自動存檔。

## 模組分工

| 模組 | 負責人 | 分支 | 檔案 |
|---|---|---|---|
| A 賽前設定 | 黃辰希 | `feature/s1-setup` | `volleyball-setup.js`、`rosters.py` |
| B 計分與勝負判定 | 黃柏森 | `feature/s2-scoring` | `volleyball-scoring.js` |
| C 場上管理 | 邱怡華 | `feature/s3-court` | `volleyball-court.js`、`volleyball.css` |
| D 存檔與整合 | 呂秉翰 | `feature/s4-records` | `volleyball-records.js`、`volleyball.js`、`volleyball.html`、`server.py`、`matches.py`、`database.py` |

## 檔案結構

| 檔案 | 說明 |
|---|---|
| `server.py` | HTTP 伺服器，提供靜態檔案與 API 路由 |
| `database.py` | 建立與連線 SQLite 資料庫 |
| `rosters.py` | 名單 API：查詢、新增、改名、刪除 |
| `matches.py` | 比賽紀錄 API：查詢、存檔（含版本號避免覆蓋） |
| `volleyball.html` | 單頁介面 |
| `volleyball.css` | 介面樣式 |
| `volleyball.js` | 共用狀態、對話框、畫面切換 |
| `volleyball-setup.js` | 隊伍設定、名單管理、開始比賽 |
| `volleyball-scoring.js` | 計分、勝局與全場勝負判定、比分看板 |
| `volleyball-court.js` | 站位、輪轉、換人、暫停、換邊 |
| `volleyball-records.js` | 自動存檔、未完成比賽、歷史戰績 |

## API

| 方法 | 路徑 | 說明 |
|---|---|---|
| GET | `/api/rosters` | 取得所有已儲存名單 |
| POST | `/api/rosters` | 新增或更新名單 |
| POST | `/api/rosters/rename` | 名單改名 |
| POST | `/api/rosters/delete` | 刪除名單 |
| GET | `/api/matches` | 取得比賽列表 |
| GET | `/api/matches/{id}` | 取得單場比賽 |
| POST | `/api/matches` | 儲存比賽進度 |

POST 一律使用 `Content-Type: application/json`。

## 開發流程

- `main` 受保護，所有變更都要從功能分支發 Pull Request，並經至少 1 位組員 approve 後才能合併。
- 每個模組在自己的分支開發，以多次小 commit 記錄進度。
