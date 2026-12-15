# 承运条款人工核验

## 操作步骤

1. 在仓库根目录执行 `node scripts/review-rules.mjs --check`。检查每条记录的 `anchorsMatch`。命中表示原文含有预设片段，人工仍需阅读上下文、例外和适用日期。
2. 对照下表逐条确认。原文改版、抓取失败或锚点缺失时，保留未确认状态。在浏览器打开相应官网核对，并记录具体差异。不得以另一个不对应的入口代替原条款签署。
3. 确认了适用范围与数值后，由核验人亲自执行 `node scripts/review-rules.mjs --reviewer "<代称>" --note "<核查范围与结论>"`。记录写入 `SAI_DATA_DIR/rules.json`，默认路径为 `.app-data/rules.json`。自动化程序不得代填核验人或核查结论。
4. 人工核验记录有效期最多 7 天。系统按查询时刻和出行日中较晚的一项判断有效性，过期后保留原入口并显示风险提示。GitHub Pages 的静态种子不包含本机核验文件。

| 规则 | 官方入口 | 核对事项 |
| --- | --- | --- |
| 国内铁路携带品 | [12306](https://kyfw.12306.cn/otn/gonggao/saleTicketMeans.html?linktypeid=means5) | 核对动车组 130 cm、其他列车 160 cm 的三边和与成人 20 kg 对应条文，核对自用轮椅例外和实际适用范围。 |
| 国航辅助设备 | [中国国际航空](https://m.airchina.com/ac/c/invoke/specialAssistance@pgzhcn?comeFrom=xlxx) | 核对折叠轮椅 33×91×106 cm 的语境、三边比较方式和承运范围。该尺寸属于折叠收运条款，不能用作机舱、门或通道尺寸。 |
| 国航轮椅电池 | [中国国际航空](https://m.airchina.com/ac/c/invoke/specialAssistance@pgzhcn?comeFrom=xlxx) | 核对可拆卸锂电池、单块／双块容量、按单块比较的条件，以及不可拆、电池类型、备用电池与承运范围的例外。Ah×V 只用于换算，需确认铭牌单位。 |

每次填写规则版本、访问时间、核对过的段落、日期与例外、核验人和结论。电池条款的预设锚点未全命中时，保留风险提示，并使用[承运方现有官方入口](https://bj.airchina.com.cn/cn/ysztjzw/497660.shtml)继续人工查证。
