# 資料稽核
[北水處大臺北地區消防栓分布點位圖](https://data.gov.tw/dataset/128639) · [臺北市資料大平臺 CSV](https://data.taipei/api/dataset/c106a00b-5a21-4393-b213-475a0ece9f2b/resource/b9f8154d-c627-48a8-b3ef-512ed9cde9e7/download) 已下載。政府資料開放授權條款第1版。序號、圖號、編號、WPID、97X/Y、WGS84經度及緯度、型式、所在地區。使用具名經緯欄，無門牌、堪用或查察資料。詮釋資料時間不代表測量日期。
[內政部國土測繪中心鄉鎮市區界線](https://data.gov.tw/dataset/7441) · [ZIP](https://maps.nlsc.gov.tw/download/%E9%84%89%E9%8E%AE%E5%B8%82%E5%8D%80%E7%95%8C%E7%B7%9A(TWD97%E7%B6%93%E7%B7%AF%E5%BA%A6).zip) 1120317 版，同授權。TWD97經緯度以零位移近似 WGS84，邊界判斷僅供篩查。
[台灣自來水股份有限公司消防栓資料](https://data.gov.tw/dataset/44642) · [ZIP](https://www.water.gov.tw/opendata/prot7.zip) 新北市消防栓.csv，政府資料開放授權條款第1版。依官方資源說明 0 至 3 地上、4 與 5 地下、空值未知。行政區由界線空間比對取得。保留識別碼前導零。資料集詮釋時間與壓縮檔時間均不作為點位更新日。
依[台水測點規格](https://www.moea.gov.tw/Mns/cnc/content/wHandMenuFile.ashx?file_id=34106&menu_id=42253)的 TWD97 二度分帶 X、Y 及[本島 121 分帶](https://epsg.io/3826)，使用 pyproj EPSG:3826 → EPSG:4326，always_xy。相距 5 m 內僅提示查核，不合併。
