(function () {
    const DAYS_PER_STUDY = 10;

    // ---------- Telegram WebApp setup ----------
    const tg = window.Telegram && window.Telegram.WebApp ? window.Telegram.WebApp : null;
    const hasCloud = !!(tg && tg.CloudStorage);
    if (tg) {
        tg.ready();
        tg.expand();
    }

    // ---------- build 90-day plan from STUDIES_DATA ----------
    function buildDayItems(study) {
        let items = [];
        items.push({
            type: 'intro', label: 'መግቢያና ንባብ',
            text: study.intro + " ዛሬ ሙሉውን ክፍል (" + study.passage + ") በጸሎት መንፈስ ቀስ ብለው ያንብቡ፤ የመጀመሪያ ግንዛቤዎን ይመዝግቡ።"
        });
        study.discussion.forEach(function (q, i) {
            items.push({ type: 'question', label: 'የመወያያ ጥያቄ ' + (i + 1), text: q });
        });
        study.life.forEach(function (q, i) {
            items.push({ type: 'life', label: 'ከሕይወት ጋር ማዛመድ ' + (i + 1), text: q });
        });
        while (items.length < DAYS_PER_STUDY - 2) {
            items.push({ type: 'reflect', label: 'ተጨማሪ ማሰላሰያ', text: 'ዛሬ ትናንት የተማራችሁትን መልሶ በማንበብ በጸሎት አስቡበት፤ ማንኛውንም ተጨማሪ ግንዛቤ ወይም ጥያቄ ይመዝግቡ።' });
    }
        items = items.slice(0, DAYS_PER_STUDY - 2);
        items.push({ type: 'memory', label: 'የቃል ጥናት', text: '“' + study.keyVerseText + '” (' + study.keyVerseRef + ') ደጋግመው በቃል ይያዙ፤ በቀኑ ውስጥ ብዙ ጊዜ ይድገሙት።' });
        items.push({ type: 'summary', label: 'የጥናቱ ማጠቃለያ', text: study.summary });
        return items;
    }

    const STUDIES = STUDIES_DATA;
    const ALL_DAYS = [];
    STUDIES.forEach(function (study) {
        const items = buildDayItems(study);
        items.forEach(function (item, i) {
            ALL_DAYS.push({
                studyNum: study.num, studyTitle: study.title, theme: study.theme,
                passage: study.passage, dayInStudy: i + 1, item: item,
                keyVerseRef: study.keyVerseRef, keyVerseText: study.keyVerseText, summary: study.summary
            });
        });
    });
    const TOTAL_DAYS = ALL_DAYS.length;

    // ---------- data layer: Telegram CloudStorage, with in-memory fallback ----------
    const memoryStore = {};   // used only when not running inside Telegram (e.g. local preview)
    const cache = {};         // idx -> entry object, populated lazily / on bulk load

    function defaultEntry() {
        return { understanding: '', keyVerse: '', prayer: '', journal: '', share: '', done: false };
    }

    function cloudGetItem(key) {
        return new Promise(function (resolve) {
            if (hasCloud) {
                tg.CloudStorage.getItem(key, function (err, value) {
                    resolve(err ? null : (value || null));
                });
            } else {
                resolve(memoryStore[key] || null);
            }
        });
    }

    function cloudSetItem(key, value) {
        return new Promise(function (resolve) {
            if (hasCloud) {
                tg.CloudStorage.setItem(key, value, function (err, ok) { resolve(!!ok); });
            } else {
                memoryStore[key] = value;
                resolve(true);
            }
        });
    }

    function cloudGetAllDayKeys() {
        return new Promise(function (resolve) {
            if (!hasCloud) {
                resolve(Object.keys(memoryStore).filter(function (k) { return k.indexOf('day_') === 0; }));
                return;
            }
            tg.CloudStorage.getKeys(function (err, keys) {
                if (err || !keys) { resolve([]); return; }
                resolve(keys.filter(function (k) { return k.indexOf('day_') === 0; }));
            });
        });
    }

    function cloudGetItems(keys) {
        return new Promise(function (resolve) {
            if (!keys.length) { resolve({}); return; }
            if (!hasCloud) {
                const out = {};
                keys.forEach(function (k) { out[k] = memoryStore[k]; });
                resolve(out);
                return;
            }
            tg.CloudStorage.getItems(keys, function (err, items) {
                resolve(err ? {} : (items || {}));
            });
        });
    }

    async function loadEntry(idx) {
        if (cache[idx]) return cache[idx];
        const raw = await cloudGetItem('day_' + idx);
        let entry = defaultEntry();
        if (raw) {
            try { entry = Object.assign(defaultEntry(), JSON.parse(raw)); } catch (e) { /* ignore corrupt entry */ }
        }
        cache[idx] = entry;
        return entry;
    }

    async function saveEntry(idx, entry) {
        cache[idx] = entry;
        await cloudSetItem('day_' + idx, JSON.stringify(entry));
    }

    async function preloadAllProgress() {
        const keys = await cloudGetAllDayKeys();
        if (!keys.length) return;
        const items = await cloudGetItems(keys);
        keys.forEach(function (k) {
            const idx = parseInt(k.split('_')[1], 10);
            if (isNaN(idx) || !items[k]) return;
            try { cache[idx] = Object.assign(defaultEntry(), JSON.parse(items[k])); } catch (e) { /* skip */ }
        });
    }

    // ---------- state ----------
    let currentDayIndex = 0;

    // ---------- DOM refs ----------
    const loadingScreen = document.getElementById('loadingScreen');
    const app = document.getElementById('app');
    const dayDisplay = document.getElementById('dayDisplay');
    const studyDisplay = document.getElementById('studyDisplay');
    const themeDisplay = document.getElementById('themeDisplay');
    const passageRange = document.getElementById('passageRange');
    const focusTitle = document.getElementById('focusTitle');
    const focusPrompt = document.getElementById('focusPrompt');
    const understandingInput = document.getElementById('understandingInput');
    const keyVerseInput = document.getElementById('keyVerseInput');
    const prayerInput = document.getElementById('prayerInput');
    const journalInput = document.getElementById('journalInput');
    const shareInput = document.getElementById('shareInput');
    const dotsContainer = document.getElementById('dotsContainer');
    const memoryVerseDisplay = document.getElementById('memoryVerseDisplay');
    const studySelector = document.getElementById('studySelector');
    const summaryBox = document.getElementById('summaryBox');
    const resetBtn = document.getElementById('resetBtn');
    const markDoneBtn = document.getElementById('markDoneBtn');
    const statusNote = document.getElementById('statusNote');

    function updateMarkDoneBtn(isDone) {
        if (isDone) {
            markDoneBtn.classList.add('completed');
            markDoneBtn.innerHTML = '<i class="fas fa-check-circle"></i> ተጠናቋል';
        } else {
            markDoneBtn.classList.remove('completed');
            markDoneBtn.innerHTML = '<i class="far fa-circle"></i> ተጠናቋል';
        }
    }

    function renderStudySelector(activeStudyNum) {
        studySelector.innerHTML = '';
        STUDIES.forEach(function (s) {
            const btn = document.createElement('button');
            btn.className = 'chap-btn' + (s.num === activeStudyNum ? ' active' : '');
            btn.textContent = 'ጥናት ' + s.num;
            btn.type = 'button';
            btn.addEventListener('click', function () {
                goToDay((s.num - 1) * DAYS_PER_STUDY);
            });
            studySelector.appendChild(btn);
        });
    }

    function renderDots(activeIndex) {
        dotsContainer.innerHTML = '';
        STUDIES.forEach(function (study, sIdx) {
            const row = document.createElement('div');
            row.className = 'study-dot-row';
            const label = document.createElement('div');
            label.className = 'study-dot-label';
            label.textContent = study.title + ' — ' + study.theme;
            row.appendChild(label);
            const dotsWrap = document.createElement('div');
            dotsWrap.className = 'progress-dots';
            for (let d = 0; d < DAYS_PER_STUDY; d++) {
                const globalIdx = sIdx * DAYS_PER_STUDY + d;
                const entry = cache[globalIdx] || defaultEntry();
                const dot = document.createElement('div');
                let cls = 'dot';
                if (entry.done) cls += ' done';
                if (globalIdx === activeIndex) cls += ' today';
                dot.className = cls;
                dot.textContent = entry.done ? '✓' : (d + 1);
                dot.addEventListener('click', function () { goToDay(globalIdx); });
                dotsWrap.appendChild(dot);
            }
            row.appendChild(dotsWrap);
            dotsContainer.appendChild(row);
        });
    }

    async function loadDay(idx) {
        const dayInfo = ALL_DAYS[idx];
        const entry = await loadEntry(idx);

        dayDisplay.textContent = 'ቀን ' + (idx + 1);
        studyDisplay.textContent = dayInfo.studyTitle;
        themeDisplay.textContent = dayInfo.theme;
        passageRange.innerHTML = '<i class="fas fa-book"></i> ' + dayInfo.passage;
        focusTitle.textContent = dayInfo.item.label;
        focusPrompt.textContent = dayInfo.item.text;
        updateMarkDoneBtn(entry.done);

        understandingInput.value = entry.understanding || '';
        keyVerseInput.value = entry.keyVerse || '';
        prayerInput.value = entry.prayer || '';
        journalInput.value = entry.journal || '';
        shareInput.value = entry.share || '';

        const verse = (entry.keyVerse && entry.keyVerse.trim() !== '')
            ? entry.keyVerse
            : (dayInfo.keyVerseRef + ' — ' + dayInfo.keyVerseText);
        memoryVerseDisplay.textContent = verse;
        summaryBox.innerHTML = '<b>የ' + dayInfo.studyTitle + ' ማጠቃለያ፦</b> ' + dayInfo.summary;

        renderStudySelector(dayInfo.studyNum);
        renderDots(idx);
    }

    async function goToDay(idx) {
        await saveCurrentDay();
        currentDayIndex = idx;
        await loadDay(idx);
    }

    let saveTimer = null;
    function scheduleSave() {
        statusNote.textContent = 'በማስቀመጥ ላይ...';
        if (saveTimer) clearTimeout(saveTimer);
        saveTimer = setTimeout(saveCurrentDay, 500);
    }

    async function saveCurrentDay() {
        const entry = cache[currentDayIndex] || defaultEntry();
        entry.understanding = understandingInput.value;
        entry.keyVerse = keyVerseInput.value;
        entry.prayer = prayerInput.value;
        entry.journal = journalInput.value;
        entry.share = shareInput.value;
        if (entry.journal && entry.journal.trim() !== '') { entry.done = true; }
        await saveEntry(currentDayIndex, entry);
        updateMarkDoneBtn(entry.done);
        renderDots(currentDayIndex);
        statusNote.textContent = hasCloud ? 'ተቀምጧል ✓' : 'ተቀምጧል (በዚህ ክፍለ ጊዜ ብቻ — Telegram ውጭ እየሞከሩ ነው)';
    }

    function attachAutoSave() {
        [understandingInput, keyVerseInput, prayerInput, journalInput, shareInput].forEach(function (field) {
            field.addEventListener('input', scheduleSave);
        });
    }

    function attachMarkDoneBtn() {
        markDoneBtn.addEventListener('click', async function () {
            const entry = cache[currentDayIndex] || defaultEntry();
            entry.done = !entry.done;
            await saveEntry(currentDayIndex, entry);
            updateMarkDoneBtn(entry.done);
            renderDots(currentDayIndex);
        });
    }

    function attachResetBtn() {
        resetBtn.addEventListener('click', async function () {
            const entry = defaultEntry();
            await saveEntry(currentDayIndex, entry);
            await loadDay(currentDayIndex);
        });
    }

    async function init() {
        await preloadAllProgress();
        await loadDay(currentDayIndex);
        attachAutoSave();
        attachMarkDoneBtn();
        attachResetBtn();
        loadingScreen.classList.add('hidden');
        app.classList.remove('hidden');
        if (!hasCloud) {
            statusNote.textContent = 'ማሳሰቢያ፦ ይህ ገጽ በ Telegram ውጭ እየታየ ነው፤ የተቀመጡ ማስታወሻዎች ይህ ገጽ ሲዘጋ ይጠፋሉ።';
        }
    }

    init();
})();
