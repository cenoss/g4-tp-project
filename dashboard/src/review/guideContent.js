// The control room's step-by-step guide (#/review/guide), in both languages. Names match the room's own labels
// (lib/i18n.jsx: roomH2…, agentName…, approve…). `go` is the room section a step links to.

export const GUIDE = {
  en: {
    title: 'How to use the control room',
    lead: 'Every week, three AI agents draft the work and the team checks it at three review gates before anything reaches the main site. Follow these steps in order.',
    startTitle: 'Before you start',
    start: [
      'Open the control room, choose your name under "Who is entering?", type the team access code and press Open.',
      'Press "Sign in to review" in the top band and enter your own password. Without it the room is read-only: you can look, but not decide.',
      'Your name goes on every decision you make in this browser session. To work as someone else, press Lock and enter again.',
    ],
    colorsTitle: 'Read the colours',
    colors: {
      stages: 'Each part of the week has its own colour, on the side menu, the page header, the pipeline and every item:',
      kinds: 'Each item shows its kind with an icon, in its gate\'s colour:',
      states: 'Each item state has one colour, always with an icon and a word:',
      buttons: 'The three decision buttons:',
    },
    stageNames: { week: 'This week', agent: 'Agents', h2: 'H2 · Data check', h3: 'H3 · Ratings', h4: 'H4 · Publication', record: 'History' },
    stateNames: { running: 'Agent running', changes: 'Changes requested', rejected: 'Rejected', approved: 'Approved' },
    flowTitle: 'The weekly flow, step by step',
    flow: [
      { stage: 'agent', go: 'evidence-analyst', name: 'Evidence Analyst collects', steps: [
        'Runs by itself every Monday at 09:00 Taipei time. To run it now, open its page and press Run now.',
        'It collects public moves and figures, tags them and stages them for H2. Watch progress in the top band.',
      ] },
      { stage: 'h2', go: 'h2', name: 'H2 · Data check', steps: [
        'Open H2. Each row is one collected record.',
        'For every row choose Keep or Drop, and fix or add a note if something is wrong.',
        'Press Save choices. Peter then presses Apply, which writes the kept rows as verified records.',
        'Missing something? Use Upload a file (one CSV) or Add a record (one event you checked yourself).',
      ] },
      { stage: 'agent', go: 'research-synthesist', name: 'Research Synthesist rates', steps: [
        'After H2 is applied it drafts the platform verdicts and rival ratings. Press Run now on its page if it has not run.',
      ] },
      { stage: 'h3', go: 'h3', name: 'H3 · Ratings', steps: [
        'Open H3. Work through the groups from the top: Re-review (revised), Second sign-off, then First review.',
        'Open each item and decide (see "Reviewing one item" below).',
        'Every item needs two different members to approve it. Your own approval shows as "You signed".',
      ] },
      { stage: 'agent', go: 'business-strategist', name: 'Business Strategist advises', steps: [
        'Once the ratings are approved it drafts the action cards and the weekly brief with its headline. Press Run now if needed.',
      ] },
      { stage: 'h4', go: 'h4', name: 'H4 · Publication', steps: [
        'Open H4. Review every action card and the weekly brief, including the headline shown on Harbor.',
        'H4 warns while H3 still has open ratings: finish H3 first.',
        'Again, two different members must approve each item.',
      ] },
      { stage: 'week', go: undefined, name: 'Published', steps: [
        'About two minutes after the last approval the main site updates by itself. Reload Harbor to see it (your browser may keep the old page for up to 10 minutes).',
        'This week shows every step as Clear when the week is done.',
      ] },
    ],
    itemTitle: 'Reviewing one item',
    item: [
      'Click an item in the list (or move with ↑ ↓ and press Enter). The right side shows the claim in English and Chinese, the rule checks, the evidence and who has signed.',
      'Open the evidence links to check the sources.',
      'Approve (key a) if it is right. Request changes (key c) and write what should change if an agent should fix it. Reject (key r) and give the reason if it should not be published.',
      'After Request changes, press Run now on the job card. When the agent finishes, the item comes back under Re-review (revised) with the changes marked. Review it again.',
      'After each decision the next item that needs you is selected. Use My work (key m) to see only what still waits for you.',
    ],
    keysTitle: 'Keyboard',
    keys: [['↑ ↓ / j k', 'Move in the list'], ['Enter', 'Open the item'], ['Esc', 'Back to the list'], ['a', 'Approve'], ['c', 'Request changes'], ['r', 'Reject'], ['m', 'My work'], ['/', 'Filter'], ['?', 'Every shortcut']],
    troubleTitle: 'When something is wrong',
    trouble: [
      ['"The review service is not answering"', 'The review API is down. Wait and press Retry now; tell the team if it lasts.'],
      ['Approve is greyed out', 'You are not signed in, you already signed, or an agent revision is still waiting for this item.'],
      ['"Too many attempts"', 'Five wrong passwords for your name. Wait five minutes.'],
      ['"Halted"', 'The AI provider hit a limit. Decisions still work; agent runs resume after about 15 minutes.'],
      ['The main site has not changed', 'Wait two minutes after the last approval, then reload. An item needs two approvals before it shows.'],
    ],
    go: 'Open',
    open: 'Open the guide',
  },
  zh: {
    title: '控制室使用說明',
    lead: '每週由三位 AI 代理起草，團隊在三道審閱關卡逐一檢查後，內容才會出現在主網站。請依序完成以下步驟。',
    startTitle: '開始之前',
    start: [
      '開啟控制室，在「由誰進入？」選擇你的名字，輸入團隊存取碼後按「開啟」。',
      '按上方的「登入以審閱」並輸入你自己的密碼。未登入時控制室為唯讀：可以查看，但不能做決定。',
      '你在此瀏覽器工作階段中的每項決定都會記上你的名字。要換人操作，請按「上鎖」後重新進入。',
    ],
    colorsTitle: '看懂顏色',
    colors: {
      stages: '每週流程的每個階段各有顏色，出現在側選單、頁首、流程圖與每個項目上：',
      kinds: '每個項目以圖示標示類型，並使用所屬關卡的顏色：',
      states: '每種項目狀態有固定顏色，並一律附上圖示與文字：',
      buttons: '三個決定按鈕：',
    },
    stageNames: { week: '本週', agent: 'AI 代理', h2: 'H2 · 資料檢查', h3: 'H3 · 評等', h4: 'H4 · 發布', record: '紀錄' },
    stateNames: { running: '代理執行中', changes: '已要求修改', rejected: '已退回', approved: '已核准' },
    flowTitle: '每週流程，逐步說明',
    flow: [
      { stage: 'agent', go: 'evidence-analyst', name: '證據分析員：蒐集', steps: [
        '每週一台北時間 09:00 自動執行。要立即執行，請開啟其頁面並按「立即執行」。',
        '它會蒐集公開動態與數據、加上標籤，並暫存供 H2 檢查。進度顯示在上方狀態列。',
      ] },
      { stage: 'h2', go: 'h2', name: 'H2 · 資料檢查', steps: [
        '開啟 H2。每一列是一筆蒐集到的紀錄。',
        '逐列選擇「保留」或「捨棄」；如有錯誤，請修正或加上備註。',
        '按「儲存選擇」。接著由 Peter 按「套用」，將保留的列寫入為已驗證紀錄。',
        '有遺漏？使用「上傳檔案」（一個 CSV）或「新增紀錄」（一則你親自查核的事件）。',
      ] },
      { stage: 'agent', go: 'research-synthesist', name: '研究綜合員：評等', steps: [
        'H2 套用後，它會起草平台判定與對手評等。若尚未執行，請在其頁面按「立即執行」。',
      ] },
      { stage: 'h3', go: 'h3', name: 'H3 · 評等', steps: [
        '開啟 H3。由上而下處理各組：修訂後重審、第二次簽核，再到首次審閱。',
        '開啟每個項目並做出決定（見下方「審閱一個項目」）。',
        '每個項目都需要兩位不同成員核准。你自己的核准會顯示為「你已簽核」。',
      ] },
      { stage: 'agent', go: 'business-strategist', name: '商業策略師：建議', steps: [
        '評等核准後，它會起草行動卡與每週簡報（含標題）。必要時請按「立即執行」。',
      ] },
      { stage: 'h4', go: 'h4', name: 'H4 · 發布', steps: [
        '開啟 H4。審閱每張行動卡與每週簡報，包括顯示在港灣頁的標題。',
        'H3 仍有未完成的評等時，H4 會提出警告：請先完成 H3。',
        '同樣地，每個項目都需要兩位不同成員核准。',
      ] },
      { stage: 'week', go: undefined, name: '已發布', steps: [
        '最後一次核准約兩分鐘後，主網站會自動更新。重新整理港灣頁即可看到（瀏覽器可能保留舊頁面最多 10 分鐘）。',
        '一週完成時，「本週」頁的每個步驟都會顯示為完成。',
      ] },
    ],
    itemTitle: '審閱一個項目',
    item: [
      '在清單中點選項目（或用 ↑ ↓ 移動後按 Enter）。右側會顯示中英文內容、規則檢查、證據與已簽核的人。',
      '開啟證據連結以核對來源。',
      '內容正確就按「核准」（鍵 a）。需要代理修正就按「要求修改」（鍵 c）並寫下要改什麼。不應發布就按「退回」（鍵 r）並說明原因。',
      '要求修改後，請在工作卡上按「立即執行」。代理完成後，項目會回到「修訂後重審」並標出修改處，請再審閱一次。',
      '每次決定後，會自動選取下一個需要你處理的項目。按「我的工作」（鍵 m）只看仍在等你的項目。',
    ],
    keysTitle: '鍵盤',
    keys: [['↑ ↓ / j k', '在清單中移動'], ['Enter', '開啟項目'], ['Esc', '回到清單'], ['a', '核准'], ['c', '要求修改'], ['r', '退回'], ['m', '我的工作'], ['/', '篩選'], ['?', '所有快捷鍵']],
    troubleTitle: '遇到問題時',
    trouble: [
      ['「審閱服務沒有回應」', '審閱 API 停止運作。請稍候並按「立即重試」；持續發生請通知團隊。'],
      ['「核准」按鈕無法按', '你尚未登入、已經簽核過，或此項目仍在等待代理修訂。'],
      ['「嘗試次數過多」', '你的名字已輸錯密碼五次。請等待五分鐘。'],
      ['「已暫停」', 'AI 服務達到用量上限。仍可做決定；代理約 15 分鐘後恢復執行。'],
      ['主網站沒有變化', '最後一次核准後請等兩分鐘再重新整理。項目需兩次核准才會顯示。'],
    ],
    go: '開啟',
    open: '開啟使用說明',
  },
};
