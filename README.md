# FireWater 雙北消防水源通
僅供救災輔助，不能取代官方水源系統及現場確認。無機關背書。查無點位不代表現場沒有水源。官方資料沒有堪用、壓力、流量、口徑、查察日期或完整門牌。請勿據此判斷供水能力。
## 本機啟動
Node 22 LTS 建議，內含初始正式資料。於專案目錄執行
```powershell
npm.cmd ci
npm.cmd run dev
```
開啟終端機顯示的網址，預設 http://localhost:5173/firewater-taipei/ 。要測 PWA 請改用以下指令。
```powershell
npm.cmd run build
npm.cmd run preview
```
預覽預設 http://localhost:4173/firewater-taipei/ 。手機請使用 HTTPS。Safari 分享選單選加入主畫面，Android Chrome 選單選安裝或加入主畫面。安裝後重新確認下載範圍。裝置清理網站資料可能清除離線紀錄。
## 勤務輔助操作
1. 開啟網頁會自動請求定位，請允許位置存取並確認時間及誤差。定位前或失敗時預設中心為臺北市政府，可按重新定位。首次半徑 300 公尺，之後沿用個人設定。火場優先於 GPS。持續追蹤需在設定啟用後再定位，按停止可停用本次追蹤。地圖可自由拖曳，圖釘按鈕回搜尋中心。
2. 按設定火場後選擇地圖選點、GPS 或搜尋。也可長按地圖，桌機用右鍵。可輸入 25.0375,121.5637、帶座標的 Google 地圖長連結、里名、WPID、圖號-編號或編號。短連結請先自行開啟複製經緯度。地址、道路、路口及巷弄用自由文字送查，不能保證命中。確認後才設火場。火焰可拖曳，管理火場可解除。
3. 點半徑或篩選。編號可能重複，核對圖號及位置。藍色下為地下式，紅色上為地上式，灰色問號為未知，警告為待核對，數字圈為群聚。水源清單與距離以搜尋中心為準，篩選會影響最近點。
4. 點消防栓查看詳細資料，或按水帶。已有火場時自動連終點，點選地圖空白處新增轉折，拖曳調整。平面路徑乘以一加預留比例再加額外公尺，除以每條長度後向上取整。未含高差、樓層、摩擦與障礙等因素，按現場及勤務規範判斷。分享僅傳預覽摘要，不含自動定位軌跡。請確認分享對象和內容。
5. 離線資料選全部、縣市或單區。每次會讀取全區精簡點位檔並只保存所選範圍。等待顯示完成後再斷網測試。刪除全部請選全部再按刪除。資料與內建版本不同或距匯入逾 100 日會提醒。未下載地區無法查詢。無離線道路圖，仍有經緯網、比例尺及測量。衛星未設定。
## 資料與服務
[資料清單](DATA_SOURCES.md) · [品質](reports/data-quality.md) · [行政區](reports/district-coverage.csv) · [異常明細](reports/data-validation.json)。臺北 12 區有紀錄，新北 29 區有紀錄，詳表以最新匯入為準。兩來源相距 5 公尺內保留並警示。台水長識別碼清單僅顯示末八碼，詳情可查完整編號。實際原始欄與系統加工欄見 scripts/build.py。顯示建置時間，遠端發布時間以 Actions 紀錄為準。
定位在裝置內計算，地圖供應商可由圖磚推知檢視區域。公開地址送出前需同意，不得輸入勤務機密或個資。查詢快取在單一頁面記憶體，間隔至少 1.5 秒，無自動完成。僅適合低流量測試，無跨裝置全站節流。正式多人使用前應以 VITE_GEOCODER 換成具授權的相容服務並審查流量及隱私。外部導航會帶入目的地，不保證消防車可通行。
© [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [圖磚政策](https://operations.osmfoundation.org/policies/tiles/) · [Nominatim 政策](https://operations.osmfoundation.org/policies/nominatim/)。不批次快取圖磚。
## 更新與測試
Python 3.12 與 curl。更新命令在暫存區下載三組來源和授權頁。資料欄位、授權、數量及座標異常會中止。DROP_LIMIT 預設 0.10 為避免截斷檔或缺區直接取代舊版所選的保守門檻，同時檢查整體與個別區，並非官方標準。界線檔名或來源連結異動須人工查驗。未異動不改匯入時間。不可關閉 Python assertions。
```powershell
python -m pip install -r requirements.txt
python scripts/update.py
python scripts/validate.py
npm.cmd test
npm.cmd run build
npm.cmd run e2e
```
本機 e2e 使用已安裝的桌面 Chrome。CI 使用 Playwright Chromium。詳 [測試報告](reports/tests.md) 和 docs 截圖。核心模組為 src/core.ts、Map.tsx、gps.ts、search.ts、hose.ts、offline.ts，App.tsx 負責整合。
## GitHub Pages
[開啟 FireWater](https://ems1130601.github.io/firewater-taipei/) · [部署紀錄](https://github.com/ems1130601/firewater-taipei/actions)

網站透過 GitHub Actions 從 main 建置。請以最近一次 Pages 成功部署為準。複製專案時，請到 Settings → Pages 選 GitHub Actions，倉庫改名須同步修改 vite.config.ts 和 playwright.config.ts。每年1月1日臺灣時間 04:23 排程檢查（亦可手動執行），官方網路限制或驗證失敗會阻止新資料發布。已下載區域須自行更新。

程式碼公開供檢視，未另授開源授權。資料及圖資各依來源授權，詳見 LICENSE。
