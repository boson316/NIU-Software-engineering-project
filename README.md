# 排球比賽紀錄儲存與查詢

這個分支提供排球計分系統的 SQLite 資料庫模組，以及比賽紀錄的儲存和查詢邏輯。每場比賽以 ID 識別，未完賽和已完賽的紀錄都能查詢。

## 檔案與資料庫

| 檔案 | 用途 |
| --- | --- |
| [`database.py`](database.py) | `connect_database()` 開啟 SQLite 連線，離開 `with` 區塊時關閉連線。`initialize_database()` 在缺少資料表時建立 `rosters` 和 `matches`。 |
| [`matches.py`](matches.py) | `get_matches()` 查詢比賽列表或單場紀錄。`save_match()` 驗證並儲存比賽狀態。 |

SQLite 檔案 `rosters.sqlite3` 位於 `database.py` 的同一層，由初始化程式建立。可重複執行初始化，既有資料會保留。

| 資料表 | 欄位 |
| --- | --- |
| `rosters` | `id` 為主鍵，`name` 為唯一隊名，`players` 儲存球員名單的 JSON。 |
| `matches` | `id` 為比賽主鍵，`revision` 為版本號，`snapshot` 儲存完整紀錄的 JSON，`updated_at` 記錄最近一次成功寫入的時間。 |

## 比賽紀錄 API

以下路由由完整專案的 `server.py` 提供，並呼叫 `matches.py` 處理資料。

| 方法與路徑 | 行為 |
| --- | --- |
| `GET /api/matches` | 依最後更新時間由新到舊回傳摘要。每筆包含 `id`、`updatedAt`、`teams`（隊名）、`wins`（勝局數）、`scores`（目前比分）、`sets`（已完成各局比分）和 `finished`（是否完賽）。 |
| `GET /api/matches/{id}` | 回傳指定比賽的完整紀錄。找不到該 ID 時回傳 `404`。 |
| `POST /api/matches` | 接收 `application/json`，驗證並儲存比賽狀態。成功時回傳 `200` 及資料庫目前保存的 `revision`，紀錄格式無效時回傳 `400`。 |

儲存時使用 `id`、`revision`、`game`，也可帶入 `previous`。`game` 是目前的比賽狀態，包含賽制、雙方隊伍與比分、陣容、發球方、各局歷史和暫停或換人事件。`previous` 可填入上一個完整比賽狀態，供前端復原，也可以是 `null`。

同一場比賽只有在收到更大的 `revision` 時才會更新。若資料庫已有版本 `2`，接著收到版本 `1`，伺服器會保留版本 `2` 的內容並回傳 `{"revision": 2}`。這樣可以避免延遲送達的請求覆蓋較新的比分。

## 初始化與本機執行

使用 Python 3.9 以上和內建的 `sqlite3`。在分支根目錄執行下列指令即可初始化資料庫。

```powershell
python -c "from database import initialize_database; initialize_database()"
```

本分支提供 `database.py` 和 `matches.py`。其中 `matches.py` 會匯入完整專案 `rosters.py` 的 `valid_name()`。要從瀏覽器操作，請在包含 `server.py`、`rosters.py` 及 `volleyball.html`、`volleyball.css`、`volleyball.js` 的完整專案目錄執行下列指令，然後開啟 `http://127.0.0.1:8000`。`server.py` 啟動時會自動初始化資料庫。

```powershell
python server.py
```
