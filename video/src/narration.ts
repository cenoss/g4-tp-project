// All spoken and subtitle text (EN | zh-TW). Exact wording from the brief, Section 3 N4.
// Do not rewrite or retranslate: change wording here only, then run `npm run voice`.

export type Sentence = {
  /** 1-based sentence number, also used in clip file names: sNN_kk.wav */
  n: number;
  scene: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  en: string;
  zh: string;
};

export const SENTENCES: Sentence[] = [
  // S1 Hook
  { n: 1, scene: 1, en: "Search engines now answer readers' questions directly.", zh: "搜尋引擎現在直接回答讀者的問題。" },
  { n: 2, scene: 1, en: "Social platforms limit links.", zh: "社群平台限制貼文連結。" },
  { n: 3, scene: 1, en: "Fewer readers click through to news sites like ETtoday.", zh: "點進 ETtoday 等新聞網站的讀者越來越少。" },
  // S2 The Game Keeps Changing
  { n: 4, scene: 2, en: "And the players keep changing roles.", zh: "而且各方的角色不斷改變。" },
  { n: 5, scene: 2, en: "Google sends readers, but its AI answers keep them.", zh: "Google 帶來讀者，但它的 AI 回答也把讀者留住。" },
  { n: 6, scene: 2, en: "LINE TODAY carries ETtoday, and now carries Reuters too.", zh: "LINE TODAY 刊登 ETtoday，現在也刊登路透社。" },
  { n: 7, scene: 2, en: "Today a platform is your complementor.", zh: "今天，平台是你的互補者。" },
  { n: 8, scene: 2, en: "Tomorrow it can be your biggest rival.", zh: "明天，它可能是你最大的對手。" },
  // S3 Why We Built ET Lighthouse
  { n: 9, scene: 3, en: "So we built ET Lighthouse to answer one question for EMI:", zh: "因此我們打造 ET Lighthouse，為東森國際回答一個問題：" },
  { n: 10, scene: 3, en: "which platforms to partner with, and which to treat as rivals?", zh: "該與哪些平台合作，又該把哪些平台視為對手？" },
  // S4 Who Uses It
  { n: 11, scene: 4, en: "EMI senior management decides.", zh: "東森國際高層負責決策。" },
  { n: 12, scene: 4, en: "Our strategy team prepares and checks.", zh: "我們的策略團隊負責準備與審核。" },
  { n: 13, scene: 4, en: "Function owners act.", zh: "各部門負責人負責執行。" },
  { n: 14, scene: 4, en: "The agents draft. People decide.", zh: "AI 代理負責起草，由人來做決定。" },
  // S5 The News Factory
  { n: 15, scene: 5, en: "Here is the news factory.", zh: "這裡是新聞工廠。" },
  { n: 16, scene: 5, en: "Every day, scripts collect moves only from sites that allow us.", zh: "每天，程式只從允許我們存取的網站收集動態。" },
  { n: 17, scene: 5, en: "The Evidence Analyst tags each move as cooperation, competition, or both.", zh: "Evidence Analyst 將每則動態標記為合作、競爭或兩者皆是。" },
  { n: 18, scene: 5, en: "A person checks every fact against its source.", zh: "每項事實都由人對照來源查核。" },
  { n: 19, scene: 5, en: "The Research Synthesist rates each platform and rival.", zh: "Research Synthesist 為每個平台與對手評級。" },
  { n: 20, scene: 5, en: "Two members must approve, or send it back for changes.", zh: "必須由兩位成員核准，或退回修改。" },
  { n: 21, scene: 5, en: "The Business Strategist turns the ratings into action cards.", zh: "Business Strategist 把評級轉成行動卡。" },
  { n: 22, scene: 5, en: "Two members approve again, and only approved work reaches management.", zh: "兩位成員再次核准，只有核准的內容才會送到管理層。" },
  // S6 Business Intelligence
  { n: 23, scene: 6, en: "The charts show the picture.", zh: "圖表呈現整體情況。" },
  { n: 24, scene: 6, en: "ETtoday is read more than TVBS, but trusted less.", zh: "ETtoday 的讀者比 TVBS 多，但信任度較低。" },
  { n: 25, scene: 6, en: "Google, LINE and YouTube are both partner and rival.", zh: "Google、LINE 和 YouTube 既是夥伴，也是對手。" },
  { n: 26, scene: 6, en: "TVBS and SETN need the closest watch, and they publish far more video.", zh: "TVBS 和三立最需要密切關注，而且它們發布的影片多得多。" },
  // S7 How EMI Uses It
  { n: 27, scene: 7, en: "Every Monday, management reads six screens in about ten minutes,", zh: "每週一，管理層用約十分鐘看完六個畫面，" },
  { n: 28, scene: 7, en: "decides, and assigns owners.", zh: "做出決定並指派負責人。" },
  { n: 29, scene: 7, en: "Then the factory watches again.", zh: "接著，工廠再次開始監看。" },
  // S8 Close
  { n: 30, scene: 8, en: "ET Lighthouse. Agents draft. People decide.", zh: "ET Lighthouse：AI 代理起草，由人來決定。" },
];
