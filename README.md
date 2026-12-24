# IELTS Vocab

雅思單字練習 App。用 iPhone 的 Safari 打開，加入主畫面後就能像一般 App 一樣使用。

A home-screen web app for IELTS vocabulary: 33 topics, 1,980 words, British pronunciation. The interface is in English, with word meanings in Traditional Chinese.

## 目的

每個單字都要過三關，才算真的學會：

| 關卡 | 練什麼 | 怎麼練 |
| --- | --- | --- |
| **Recall** | 背 | 看單字，想意思，再翻面核對 |
| **Spell** | 拼 | 聽發音、看中文，打出單字 |
| **Speak** | 唸 | 唸出單字，由 App 辨識，或錄音後和示範發音比較 |

共 33 個主題，每個主題 60 字，分成 5 天，每天 12 字。

## 安裝到 iPhone

1. 用 Safari 打開 App 網址。
2. 按「分享」，選「加入主畫面」。看不到「分享」時，iOS 27 請點網址左邊的「≡」，iOS 26 請點「⋯」，裡面就有。
3. 從主畫面的圖示打開。第一次用 Speak 時，請允許使用麥克風。

有網路時打開一個主題，等畫面顯示 `Audio saved. Works offline.`，之後沒有網路也能練那個主題。右上角的設定可以切換女聲、男聲和語速。

## 目前的限制

- **還沒在 iPhone 實機上測試過**，只在電腦上模擬手機尺寸測試。
- **Speak 不一定能自動辨識。** 從主畫面打開時，iPhone 可能不提供語音辨識，這時會改成錄音比較，再不行就自己聽、自己判斷。App 不會替發音打分數。
- **發音是電腦合成的英式英語**，不是真人錄音。字尾和例句讀音用程式檢查過，但沒有逐一用人耳聽過。
- **單字、中文和例句由 AI 編寫。** 音標和字典比對過，但有些複合詞字典裡沒有，沒比對到。
- **進度只存在這支手機的這個 App 裡**，不會備份，也不會和電腦同步。刪除 App 或清除網站資料，進度就會消失。
- 沒有錯題本。拼錯的字會在同一回合再出現。

## 隱私

- 不需要登入，沒有廣告，也沒有追蹤程式。
- 學習進度和設定只留在手機裡，不會上傳到這個專案。
- 錄音比較時，錄音只暫存在手機裡，不會上傳。
- 如果使用瀏覽器的語音辨識，聲音可能會由瀏覽器廠商（例如 Apple）處理。

## 歡迎一起修改

歡迎幫忙改進這個 App，例如：

- 發音怪、音標錯，或字尾被切掉
- 中文意思或例句不自然
- 在 iPhone 上操作不順，或畫面跑掉
- 想新增單字、主題或功能

**回報問題**：到 [Issues](https://github.com/jazzcheng2000/ielts-vocab/issues) 開一則，寫下主題、單字、用的是女聲還是男聲，以及哪裡不對。

**直接修改**：Fork 這個專案，改好後送出 Pull request，並說明改了什麼、為什麼。

Issues 和 Pull request 都是公開的，請不要放個人資料。

Corrections and improvements are welcome: open an issue or send a pull request.

## 給修改程式的人

全部是靜態檔案，不需要編譯。`words/` 是單字，`audio/` 是發音，依主題和聲音分資料夾。修改 `audio/`、`words/` 以外的檔案後，要把 `sw.js` 裡的 `SHELL` 版本加一，手機才會更新。
