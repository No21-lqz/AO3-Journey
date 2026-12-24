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
- 2026 annual report in creamy yellow with goldfish-orange accents, including PNG exports

### 💾 Smart Caching

- Each AO3 account has its own local cache. When you reopen Journey, you can browse or export your last completed report while it checks for updates. The header shows progress and the time of the last successful update. Keep the AO3 tab open until the update finishes.
- Journey reuses unchanged creator works and skips the inbox when you have no published works. For reading history and inbox activity, it can reuse older entries after eight consecutive matches with the saved list. If the page count drops or IDs are unreliable, it keeps scanning. The inbox limit remains 100 pages.
- Journey saves each completed page and creator work automatically. After an interruption, open Journey in the same browser and AO3 account and choose **OK** to resume. **Cancel** starts a new scan.
- Use **Refresh** to rescan all years, including older entries you edited or deleted. The new results replace the previous cache after the scan finishes.

**Upgrading from 1.0.0** — Finish any scan in progress before upgrading. The first scan in 1.0.1 rebuilds the cache using AO3 work IDs so different stories with the same title count separately. This scan can also be resumed.

### 📸 Export Feature

- Export annual reports as high-quality PNG images
- Export yearly statistics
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
   - The script needs to access your reading history which may include adult-rated works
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
- **History Enabled**: Go to My Dashboard → Preferences → Misc → Turn on History
- **Browser**: Chrome (with Tampermonkey) or Safari (with Userscripts app)

---

## 📋 Privacy & Permissions | 安全与隐私

This script:
- ✅ Reads your public profile and works
- ✅ Reads your reading history
- ✅ Reads your inbox for comment/kudos data
- ✅ Stores scan results and progress locally in your browser’s IndexedDB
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
