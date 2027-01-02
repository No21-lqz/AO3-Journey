# AO3 Journey

**Your personalized "Spotify Wrapped" for Archive of Our Own**

Track your complete AO3 journey as both a creator and reader. Get beautiful annual reports, detailed statistics, and discover your reading patterns!

![License](https://img.shields.io/badge/license-MIT-green)
![Platform](https://img.shields.io/badge/platform-Chrome%20%7C%20Safari-orange)

---

## ☕ Buy Me a Coffee | 请我喝杯咖啡

Enjoyed AO3 Journey? Treat me to a coffee and fuel more updates! ☕✨

喜欢这个小工具吗？请我喝杯咖啡，支持后续更新！中国区用户建议通过微信/支付宝~

[![Ko-fi](https://img.shields.io/badge/Ko--fi-Support-FF5E5B?style=for-the-badge&logo=ko-fi&logoColor=white)](https://ko-fi.com/lqzno21) [![WeChat](https://img.shields.io/badge/微信-Sponsor-07C160?style=for-the-badge&logo=wechat&logoColor=white)](./SPONSOR.md) [![Alipay](https://img.shields.io/badge/支付宝-Sponsor-1677FF?style=for-the-badge&logo=alipay&logoColor=white)](./SPONSOR.md)

---

## ⚡ Quick Start | 开始

### 💻 Chrome Users

| Step | Action |
|:----:|--------|
| 1️⃣ | **[Install Tampermonkey](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)** |
| 2️⃣ | **[Download AO3Journey.user.js](./AO3Journey.user.js?raw=true)** → Click "Install" |

### 📱 Safari Users (iOS/macOS)

| Step | Action |
|:----:|--------|
| 1️⃣ | **[Install Userscripts App](https://apps.apple.com/app/userscripts/id1463298887)** (Free) |
| 2️⃣ | **[Download AO3Journey-Safari.user.js](./AO3Journey-Safari.user.js?raw=true)** → Copy to Userscripts |

---

## ✨ Features  | 主要功能

### 📊 Annual Report ("Wrapped" Style)

- **Reader Report (阅读者报告)**: Your reading journey throughout the year
  - Total works read and word count
  - Most-read fandoms, relationships, and tags
  - Your favorite author and their most-viewed work
  - Reading milestones and fun statistics

- **Creator Report (创作者报告)**: Your creative contributions
  - Works published and total word count
  - Kudos and comments received
  - Your most popular work
  - Loyal readers who support your writing

### 📈 Yearly Statistics

- Detailed breakdown by year
- Top fandoms, relationships, and tropes
- Most revisited works
- Popular works and engagement metrics

### 🎨 Interactive UI

- Swipeable card interface
- Responsive design for desktop, tablet, and mobile
- Gradient backgrounds and smooth animations
- 2026 annual report on pale cream with AO3 red and fine gold borders, both on screen and in PNG exports
- 1.0.19: Anonymous works in creator reports. Before generating a report, authors with anonymous works choose whether to show all details, include only their Kudos and received-comment totals, or exclude them entirely. This also applies to PNG exports. Change the privacy option without rescanning. / 支持匿名作品统计：生成报告前可选择「显示」「仅计入赞评总数」「完全不显示」，页面和导出图片采用同一设置，切换无需重扫。
- 1.0.18: Preserve full-width CJK punctuation spacing in reports and PNG exports, including titles starting with 【 or 《. / 修复作品标题中的中文括号在报告图片中重叠的问题。

### 💾 Smart Caching

**While scanning, pause browsing AO3 on all devices using this account.** Opening works can move entries between pages and make the report inaccurate. You can still view your saved Journey report.

**扫描期间请暂停在其他标签页和设备上用同一账号浏览 AO3。** 打开作品可能改变历史记录的分页，导致统计不准确。仍可查看已保存的 Journey 报告。

- Each AO3 account has its own local cache. When you reopen Journey, you can browse or export your last completed report while it checks for updates. The header shows progress and the time of the last successful update. Keep the AO3 tab open until the update finishes.
- Journey reuses unchanged creator works and skips the inbox when you have no published works. For reading history and inbox activity, it can reuse older entries after eight consecutive matches with the saved list. If the page count drops or IDs are unreliable, it keeps scanning.
- Journey saves each completed page and creator work automatically. After an interruption, open Journey in the same browser and AO3 account and choose **OK** to resume. **Cancel** starts a new scan.
- **Refresh** checks the newest History pages, just like reopening Journey. On a reliable match it stops without fetching older pages. Use **Full check** to find older edits or deletions that leave the page count unchanged. Both actions keep previous years’ reading counts.

**刷新与完整核对**　打开报告或点击「刷新」时，脚本从最新的阅读记录开始，连续匹配 8 条且分页一致后就停止读取旧页。首次建库、分页异常、无法可靠匹配时可能需要读取更多页面。旧页的删改可能不会立即显示，需要时可点「完整核对」。两种操作都会保留往年阅读次数。

**History removals and Deleted Work in 1.0.10**

- If a work disappears from History, Journey rechecks the affected pages before excluding that year's visits. Earlier years stay intact. For example, if you visited a work three times in 2025 and twice in 2026, removing it in 2026 leaves three visits in 2025 and none in 2026. The two visits stay excluded after New Year.
- AO3 does not supply the removal date. Journey uses the year it confirms the absence. If an older entry still appears after an incremental refresh, use **Full check**. If the pages disagree, the saved report stays in place. If the same work, year and visit count return in History, Journey restores the entry. Turning off History hides the report's reading section without marking works as removed.
- A **Deleted Work** entry keeps its known visits, words, rating and tags when its reading ID matches a saved work. Journey retains those details even if the placeholder later disappears. It cannot reconstruct details it never saw.
- These rules change report totals. The browser still stores the local archive and visit counts used to calculate future differences.

**1.0.10 阅读历史移除与作者删文**

- 从 History 移除作品后，Journey 会复查相关页面，只从确认移除当年的报告中扣除这篇作品。比如 2025 年读过 3 次，2026 年又读了 2 次并移除，2025 年保留 3 次，2026 年不再计入这篇作品。跨年后这 2 次也不会重新出现。
- AO3 未提供移除日期，脚本按确认记录消失的年份处理。如果普通刷新没有发现旧页上的变化，请点「完整核对」。复查结果不一致时保留上次报告。如果同一作品在 History 中重新出现且年份、次数与原记录一致，脚本会恢复这条记录。关闭 History 只隐藏阅读报告，不会标记移除。
- 作者删文后，标为 **Deleted Work** 的记录仍会保留。通过阅读记录 ID 匹配到原作品时，已保存的访问次数、字数、分级和标签会保留，即使占位条目随后消失也一样。脚本无法还原从未记录过的信息。
- 从报告中移除作品后，浏览器仍会保留本地存档和累计次数，用于后续计算。

**New in 1.0.9**

- When a scan crosses New Year, Journey preserves the previous years’ visit counts from completed pages before it replaces any checkpoints. A second interruption keeps these counts available.
- Journey remembers AO3 reading IDs alongside work IDs. If an author deletes a work, an exact match keeps its last known details and avoids counting the placeholder twice. Older records without a saved ID pair may be impossible to match. **Full check** can collect these pairs for works still visible.
- If inbox pages overlap or their totals change, Journey rechecks the inbox once. If it still cannot verify the list, it keeps the saved report. Older inbox caches with unverified totals may require a one-time recheck.
- If the browser temporarily blocks access to the v1.0.0 cache, a later update retries the import. The source stays untouched.

**1.0.9 更新**

- 跨年续扫时，脚本会先保存已完成页面中的往年访问次数。再次中断也会保留这些次数。
- 脚本会同时记录作品 ID 和阅读记录 ID。作者删文后，能准确匹配的记录会沿用已保存的作品信息，避免重复计数。升级前已经删除且缺少对应 ID 的作品可能无法匹配。「完整核对」可为仍可见的作品补存这组 ID。
- 收件箱翻页时如果出现重复评论或总数变化，脚本会单独复查一次收件箱。复查后仍不一致时保留上次报告。旧版收件箱的条数无法核实时，升级后可能需要完整核对一次收件箱。
- 如果浏览器暂时无法读取 v1.0.0 缓存，下次更新会重试导入，原缓存保留不变。

**Annual visits** — Journey saves cumulative counts by account, work ID and last-visited year. If a work had 3 visits in 2025 and shows 4 in 2026, the reports show 3 and 1. The first known total goes to its last-visited year. When scans span several years, any increase goes to the most recent visit year. A lower counter never subtracts visits. If AO3 resets a counter, new visits may be undercounted until the old total is exceeded.

**跨年重读**　同一作品在 2025 年累计访问 3 次，2026 年变成 4 次，报告会分别计入 3 次和 1 次。同年反复刷新不会重复计算。首次可查的累计次数归入当时的最后访问年。跨多年缺少记录时，新增次数归入最近访问年。如果 AO3 的计数下降，脚本会保留已知最高值。计数重置后，超过旧值前可能少算。

**Upgrading** — Update in the same browser and AO3 account. Journey uses existing IndexedDB records and looks for a matching v1.0.0 cache on this site. It reads work IDs from saved AO3 links and leaves the old cache untouched. Older title-only records cannot be matched safely. If a legacy entry lacks per-work metadata, the matching work can supply its rating, words and tags. Clearing site data removes local history. A first scan without a compatible feed may need all pages.

**升级提醒**　请在原浏览器、原网站和同一 AO3 账号下更新脚本，保留网站数据。脚本会读取已有的 IndexedDB 记录，并尝试按作品链接里的 ID 导入 v1.0.0 缓存，保留旧缓存原样。仅有标题的记录无法可靠匹配。旧记录缺少分级、字数或标签时会参考匹配作品的信息。缺少兼容列表时，首次扫描仍可能读取全部页面。

**Upgrading from before 1.0.7** — Journey reads your inbox once to save the total number of entries, including those excluded from the report. You can resume this scan after an interruption. Later updates check that total against new entries before reusing older comments. If the heading omits the total, Journey checks the last page. Upgrades from before 1.0.5 also recheck reading history.

**从 1.0.7 之前的版本升级** 后，首次扫描会核对整个收件箱并保存原始条数，包括未计入报告的记录。中断后可以续扫。后续更新会结合新增记录和收件箱总数，判断能否复用旧评论。标题没有总数时会检查末页。从 1.0.5 之前的版本升级还会重新核对阅读历史。

**If several pages shrink to one**, Journey checks again before saving. If only one nonempty page remains, check the list on AO3, then choose **Full check** and confirm the change. When History is off, you can still view and export your creator report. Previously saved reading data stays in this browser and is hidden from the updated report.

**列表突然从多页变成一页时**，Journey 会再次检查。如果仍然只有一页且含有记录，请先在 AO3 核对列表，再点击「完整核对」并确认。关闭 History 后仍可查看和导出创作报告。以前保存的阅读记录会保留在当前浏览器中，更新后的报告会隐藏这些记录。

### How counts work | 统计口径

- **Works and ships** — The annual card counts new works by first publication. The numbered year tabs count works active in that year. Words and Kudos are estimated by days from first publication through last update. Rounding preserves each work’s totals. Each distinct relationship gets one work and its full word allocation for the year. Both popularity lists rank by lifetime Kudos.
- **Comments** — Annual totals count distinct comments in the scanned inbox on works in My Works, including guests and excluding your own replies. Absolute dates take precedence. Relative dates are estimates near year boundaries. Comments removed from the inbox are unavailable on a full scan. Popular work cards show lifetime totals.
- **Yes, Continue** — This estimates visits to Mature and Explicit works using the annual differences above. AO3 History does not provide actual button clicks.

- **创作与 CP**　“开坑”按首次发表年份计数，年份详情的“创作或更新”包含连载年份。字数和 Kudos 按首发至最后更新的天数估算，分年合计与总数一致。一篇 98,000 字的作品同时包含两个 CP 时，两个 CP 各记一篇、各得 98,000 字，作品总字数只记一次。跨年时每个 CP 都获得当年分到的全部字数。两处人气作品都按累计 Kudos 排名。
- **评论**　按收件箱中自己作品收到的评论逐条去重，计入访客留言，排除本人回复。优先采用明确日期，只有相对时间时推算年份，跨年附近可能有误差。完整扫描无法找回已从收件箱移除的评论。热门作品卡片展示累计数据。
- **Yes, Continue**　按 Mature 和 Explicit 分级作品的访问次数估算。使用上述跨年差额计算，无法还原实际点击次数。

### 📸 Export Feature

- Export the selected card or year as a PNG. Journey locks the current year and card while generating the file. Navigation resumes after success or failure.
- 导出时会锁定当前年份和报告页，结束后恢复操作。文件名自动区分创作报告、阅读报告和年份总结。

| Report | Example filename |
| --- | --- |
| Creator · 创作报告 | `AO3-Journey-2026-Creator.png` |
| Reader · 阅读报告 | `AO3-Journey-2026-Reader.png` |
| Summary · 年份总结 | `AO3-Journey-2026-Summary.png` |

- iOS: Native share sheet support
- Perfect for sharing on social media

---

## 📥 Detailed Installation  | 安装方式

### For Chrome

**Step 1: Install Tampermonkey Extension**
- Download from **[Chrome Web Store](https://chrome.google.com/webstore/detail/tampermonkey/dhdgffkkebhmkfjojejmpbldmpobfkfo)**

**Step 2: Install the Script**
- Click **[AO3Journey.user.js](./AO3Journey.user.js?raw=true)**
- Tampermonkey will automatically detect and prompt installation
- Click **"Install"**
- Done! 🎉

### For Safari (iOS/macOS)

**Step 1: Install Userscripts App**
- Download from **[App Store](https://apps.apple.com/app/userscripts/id1463298887)** (Free!)

**Step 2: Enable the Extension**
- **iOS**: Settings → Safari → Extensions → Userscripts → Enable
- **macOS**: Safari → Settings → Extensions → Enable "Userscripts"

**Step 3: Install the Script**
- Open **[AO3Journey-Safari.user.js](./AO3Journey-Safari.user.js?raw=true)**
- Select all and copy the script
- Open Userscripts app → Tap **"+"** → Create new script
- Paste and save
- Done! 🎉

---

## 🚀 How to Use | 使用指南

1. **Navigate to AO3**
   - Go to [archiveofourown.org](https://archiveofourown.org)
   - Make sure you're logged in

2. **Launch AO3 Journey**
   - Click the floating **"📊 My AO3 Journey"** button (bottom-right corner)

3. **Confirm Adult Content Warning**
   - If History is enabled, your reading report may include adult-rated works
   - Click **"Yes, Continue"** to proceed

4. **Check scan progress**
   - First scan may take a few minutes depending on your history size
   - Progress is shown in real-time
   - If interrupted, you can resume from where you left off!
   - On later visits, browse the saved report while Journey updates it in the background

5. **Explore Your Journey**
   - Swipe between Reader and Creator reports
   - Click year tabs to see detailed yearly statistics
   - Use the **Export** button to save images

---

## 🔧 Requirements | 要求

- **AO3 Account**: Must be logged in
- **For reading reports** — Enable History under My Dashboard → Preferences → Misc → Turn on History
- **Browser**: Chrome (with Tampermonkey) or Safari (with Userscripts app)

---

## 📋 Privacy & Permissions | 安全与隐私

This script:
- ✅ Reads your public profile and works
- ✅ Reads your reading history
- ✅ Reads your inbox for dated comments and your work pages for Kudos totals
- ✅ Stores scan results, annual visit counts and progress locally in your browser’s IndexedDB
- ❌ Does **NOT** send any data to external servers
- ❌ Does **NOT** modify any AO3 content

**All data stays on your device!**

---

## 🐛 Troubleshooting

### "No Data Found" Message
- Make sure History is enabled: My Dashboard → Preferences → Misc → Turn on History
- Ensure you're logged into AO3

### Scanning Takes Too Long
- Large histories may take 5-10 minutes on first scan
- Subsequent scans use cached data and are much faster
- If the connection drops, close and reopen Journey to resume. Clearing AO3 site data also clears saved progress.

### Export Issues
- Make sure the report is fully loaded before exporting
- Select a numbered year tab to export the full summary, including any rows below the screen
- On iOS, images can be shared via the native share sheet

### Script Not Appearing
- Refresh the AO3 page
- Check that Tampermonkey/Userscripts extension is enabled
- Verify the script is enabled in your extension settings

---

## 🤝 Contributing | 合作

To run the simulated scan tests, start `python3 -m http.server 8000 --bind 127.0.0.1` from the repository root and open [the test page](http://127.0.0.1:8000/tests/scan.html). It checks all three scripts without an AO3 account.

Contributions are welcome! Feel free to:
- Report bugs
- Suggest new features
- Submit pull requests

---

## 📄 License

MIT License - feel free to use, modify, and distribute!

---

## 👤 Author | 作者

**No21_lqz**

---

## 💖 Acknowledgments | 致谢

- Inspired by LOFTER Wrapped
- Built for the amazing AO3 community
- Thanks to all the fanfic writers and readers!
- Thanks to Cursor, Gemini, Claude, and Deepseek

---

*到了八十岁，也要继续搞同人！* 🌸

*愿你永远热爱，永远年轻*
