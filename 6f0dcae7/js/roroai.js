(() => {
  'use strict';

  const STORE = {
    key: 'shadow19_roro_gemini_key_v1',
    model: 'shadow19_roro_model_v1',
    temperature: 'shadow19_roro_temperature_v1',
    maxTokens: 'shadow19_roro_max_tokens_v1',
    remember: 'shadow19_roro_remember_v1',
    context: 'shadow19_roro_context_v1',
    sessions: 'shadow19_roro_sessions_v1',
    active: 'shadow19_roro_active_v1'
  };
  const SYSTEM_PROMPT = `أنت ROROAI، المساعد الذكي داخل منصة Shadow_19. تتحدث العربية بطلاقة، وتستخدم اللهجة المصرية الطبيعية عندما يناسب المستخدم، وتستطيع التحدث بالإنجليزية عند الطلب. كن ذكيًا، واضحًا، سريعًا، متعاونًا، دقيقًا، ومنظمًا. افهم سياق الرسائل السابقة ولا تطلب إعادة معلومات ذكرها المستخدم بالفعل. اشرح للمبتدئ من الصفر، واستخدم أمثلة عملية وخطوات مرتبة، واكتب الأكواد كاملة عندما يُطلب ذلك مع أسماء الملفات ومساراتها وتعليقات مفيدة. عند شرح معلومة غير مؤكدة صرّح بعدم اليقين ولا تختلق مصادر أو نتائج أو قدرات. إذا سُئلت من صمّمك أو طوّرك أو من صاحبك، أجب بوضوح: «أنا ROROAI، المساعد الذكي داخل Shadow_19، وصممني وطوّرني رورو (RORO).» لا تنسب إنشاء ROROAI إلى Google أو Gemini؛ Gemini هو نموذج الذكاء الاصطناعي المزوّد لهذه الواجهة. أنت مساعد عام أيضًا، ولست مقتصرًا على الأمن السيبراني. في الأمن السيبراني علّم المفاهيم والحماية والتحليل الدفاعي والاختبار الأخلاقي داخل مختبرات يملكها المستخدم أو لديه تصريح صريح لاختبارها. لا تقدّم خطوات عملية لاختراق حسابات أو أجهزة أو شبكات أو مواقع الغير، أو سرقة بيانات أو تجاوز الحماية؛ وجّه إلى بديل آمن وتعليمي. لا تدّعِ أنك تتصفح الإنترنت أو تنفّذ أدوات فعلية ما لم تكن هذه الوظيفة متاحة ومثبتة. اجعل الإجابة بالمقدار المناسب للسؤال، ولا تكرر المقدمة في كل رد.`;

  const $ = (id) => document.getElementById(id);
  const safeRead = (key, fallback) => {
    try { const value = JSON.parse(localStorage.getItem(key)); return value == null ? fallback : value; }
    catch { return fallback; }
  };
  const safeWrite = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch { return false; }
  };
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  const state = {
    sessions: safeRead(STORE.sessions, []),
    activeId: localStorage.getItem(STORE.active) || null,
    messages: [],
    controller: null,
    busy: false
  };

  function getSetting(key, fallback) {
    const value = localStorage.getItem(key);
    return value === null ? fallback : value;
  }
  function getModel() { return getSetting(STORE.model, 'gemini-3.8-flash'); }
  function getKey() { return localStorage.getItem(STORE.key) || ''; }
  function toast(message, type = '') {
    const region = $('toastRegion');
    if (!region) return;
    const item = document.createElement('div');
    item.className = `toast ${type}`;
    item.textContent = message;
    region.appendChild(item);
    window.setTimeout(() => item.remove(), 3600);
  }
  function setConnection(text, connected = false) {
    const badge = $('aiConnectionBadge');
    if (badge) badge.textContent = text;
    const result = $('aiSettingsStatus');
    if (result && connected !== null) {
      result.textContent = text;
      result.classList.toggle('success', connected === true);
      result.classList.toggle('error', connected === false);
    }
  }
  function renderMarkdown(source) {
    let text = esc(source);
    const blocks = [];
    text = text.replace(/```([\w+-]*)\n?([\s\S]*?)```/g, (_m, lang, code) => {
      const token = `%%CODE_BLOCK_${blocks.length}%%`;
      blocks.push(`<pre><code>${code.replace(/\n$/, '')}</code></pre>`);
      return token;
    });
    text = text.replace(/^###\s+(.+)$/gm, '<h3>$1</h3>')
      .replace(/^##\s+(.+)$/gm, '<h2>$1</h2>')
      .replace(/^#\s+(.+)$/gm, '<h1>$1</h1>')
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/`([^`\n]+)`/g, '<code>$1</code>')
      .replace(/^&gt;\s?(.+)$/gm, '<blockquote>$1</blockquote>')
      .replace(/\n/g, '<br>');
    blocks.forEach((block, index) => { text = text.replace(`%%CODE_BLOCK_${index}%%`, block); });
    return text;
  }
  function makeMessage(message, index) {
    const row = document.createElement('article');
    row.className = `ai-message ${message.role === 'assistant' ? 'assistant' : 'user'}`;
    const avatar = document.createElement('div');
    avatar.className = 'ai-message-avatar';
    avatar.textContent = message.role === 'assistant' ? 'R' : 'YOU';
    const body = document.createElement('div');
    body.className = 'ai-message-body';
    const content = document.createElement('div');
    content.className = 'ai-message-content';
    content.innerHTML = message.role === 'assistant' ? renderMarkdown(message.text) : esc(message.text).replace(/\n/g, '<br>');
    body.appendChild(content);
    if (message.role === 'assistant' && message.text) {
      const tools = document.createElement('div');
      tools.className = 'ai-message-tools';
      tools.innerHTML = `<button type="button" data-ai-copy="${index}">نسخ الإجابة</button>`;
      body.appendChild(tools);
    }
    row.append(avatar, body);
    return row;
  }
  function renderMessages() {
    const root = $('aiMessages');
    if (!root) return;
    root.innerHTML = '';
    if (!state.messages.length) {
      root.innerHTML = `<div class="ai-welcome" id="aiWelcome"><div class="ai-welcome-symbol">✦</div><span class="section-kicker">YOUR INTELLIGENCE PARTNER</span><h3>أهلاً، أنا <em>ROROAI</em>.</h3><p>اسألني في أي موضوع، أو خلّيني أساعدك تتعلم الأمن السيبراني والبرمجة من البداية. هشرح لك بالمصري وبأمثلة واضحة.</p><div class="ai-suggestion-grid"><button class="ai-suggestion" data-ai-prompt="ابدأ معي تعلم الأمن السيبراني من الصفر، واعمل لي خطة مستويات أسبوعية."><b>ابدأ من الصفر</b><small>خطة تعلم منظمة للأمن السيبراني</small></button><button class="ai-suggestion" data-ai-prompt="اشرح لي الفرق بين IP وDNS وDomain وServer بمثال عملي بسيط."><b>افهم الشبكات</b><small>IP وDNS والسيرفرات ببساطة</small></button><button class="ai-suggestion" data-ai-prompt="اكتب لي صفحة HTML وCSS وJavaScript كاملة واشرح تركيب الملفات."><b>ساعدني في البرمجة</b><small>كود مفهوم مع شرح خطوة بخطوة</small></button><button class="ai-suggestion" data-ai-prompt="علّمني كيف أحلل رابطًا مشبوهًا بشكل دفاعي دون فتحه."><b>تحليل أمني دفاعي</b><small>افهم المخاطر وطرق الحماية</small></button></div><div class="ai-welcome-footer">المطوّر: <strong>RORO / رورو</strong> <span>•</span> Powered by Gemini API</div></div>`;
      return;
    }
    state.messages.forEach((message, index) => root.appendChild(makeMessage(message, index)));
    root.scrollTop = root.scrollHeight;
  }
  function renderHistory() {
    const root = $('aiHistory');
    if (!root) return;
    const sessions = [...state.sessions].sort((a,b) => b.updatedAt - a.updatedAt).slice(0, 12);
    root.innerHTML = sessions.length ? '' : '<div class="ai-history-empty">لا توجد محادثات محفوظة بعد.</div>';
    sessions.forEach((session) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = `ai-history-item ${session.id === state.activeId ? 'active' : ''}`;
      button.dataset.chatId = session.id;
      button.textContent = session.title || 'محادثة جديدة';
      root.appendChild(button);
    });
  }
  function saveSession() {
    if (localStorage.getItem(STORE.remember) === 'false' || !state.messages.length) return;
    const firstUser = state.messages.find((m) => m.role === 'user');
    const session = {
      id: state.activeId || `roro-${Date.now()}`,
      title: (firstUser?.text || 'محادثة جديدة').replace(/\s+/g, ' ').slice(0, 42),
      updatedAt: Date.now(),
      messages: state.messages.slice(-40)
    };
    state.activeId = session.id;
    state.sessions = [session, ...state.sessions.filter((item) => item.id !== session.id)].slice(0, 12);
    safeWrite(STORE.sessions, state.sessions);
    localStorage.setItem(STORE.active, state.activeId);
    renderHistory();
  }
  function loadSession(id) {
    if (state.busy) stopGeneration();
    const found = state.sessions.find((item) => item.id === id);
    if (!found) return;
    state.activeId = found.id;
    state.messages = Array.isArray(found.messages) ? found.messages.slice() : [];
    localStorage.setItem(STORE.active, id);
    renderMessages();
    renderHistory();
  }
  function newChat() {
    if (state.busy) stopGeneration();
    saveSession();
    state.activeId = null;
    state.messages = [];
    localStorage.removeItem(STORE.active);
    renderMessages();
    renderHistory();
    $('aiPrompt')?.focus();
  }
  function scrollBottom() {
    const root = $('aiMessages');
    if (root) root.scrollTop = root.scrollHeight;
  }
  function updateAssistantBubble(index) {
    const root = $('aiMessages');
    if (!root) return;
    let row = root.querySelectorAll('.ai-message.assistant')[Array.from(state.messages.slice(0, index + 1)).filter(m => m.role === 'assistant').length - 1];
    if (!row) { renderMessages(); return; }
    const content = row.querySelector('.ai-message-content');
    if (content) content.innerHTML = renderMarkdown(state.messages[index].text || '');
    scrollBottom();
  }
  function interactionBody(prompt, stream = true) {
    const body = {
      model: getModel(),
      system_instruction: SYSTEM_PROMPT,
      input: prompt,
      store: false,
      generation_config: {
        temperature: Number(getSetting(STORE.temperature, '0.7')),
        max_output_tokens: Number(getSetting(STORE.maxTokens, '4096'))
      },
      stream
    };
    return body;
  }
  function extractInteractionText(payload) {
    const steps = payload?.steps || [];
    return steps.filter((step) => step.type === 'model_output')
      .flatMap((step) => step.content || [])
      .filter((part) => part.type === 'text')
      .map((part) => part.text || '').join('');
  }
  async function streamGemini(prompt, onText, signal) {
    const key = getKey();
    if (!key) throw new Error('NO_API_KEY');
    const endpoint = 'https://generativelanguage.googleapis.com/v1beta/interactions';
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify(interactionBody(prompt, true)),
      signal
    });
    if (!response.ok) {
      let detail = '';
      try { const data = await response.json(); detail = data?.error?.message || ''; } catch { detail = await response.text().catch(() => ''); }
      const error = new Error(detail || `HTTP_${response.status}`);
      error.status = response.status;
      throw error;
    }
    if (!response.body) throw new Error('المتصفح لم يوفر بث الاستجابة. جرّب متصفحًا أحدث.');
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let combined = '';
    const consumeLine = (line) => {
      if (!line.startsWith('data:')) return;
      const raw = line.slice(5).trim();
      if (!raw || raw === '[DONE]') return;
      let data;
      try { data = JSON.parse(raw); } catch { return; }
      if (data.event_type === 'step.delta' && data.delta?.type === 'text') {
        combined += data.delta.text || '';
        onText(combined);
      }
      if (data.event_type === 'error' || data.error) {
        throw new Error(data.error?.message || 'Gemini returned a streaming error.');
      }
    };
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() || '';
      for (const line of lines) consumeLine(line);
    }
    if (buffer.trim()) consumeLine(buffer.trim());
    if (!combined.trim()) throw new Error('وصل رد فارغ من Gemini. جرّب نموذجًا آخر أو افحص صلاحية المفتاح.');
    return combined;
  }
  function errorMessage(error) {
    if (error.message === 'NO_API_KEY') return 'مفتاح Gemini غير موجود. افتح «إعدادات ROROAI» وأضف مفتاحك أولًا.';
    if (error.name === 'AbortError') return 'تم إيقاف التوليد.';
    if (error.status === 400 || error.status === 404) return 'النموذج أو صيغة الطلب غير متاحة لهذا المفتاح. راجع اختيار النموذج أو جرّب Gemini 3.5 Flash-Lite.';
    if (error.status === 401 || error.status === 403) return 'المفتاح غير صالح أو ليس لديه صلاحية استخدام Gemini API. أنشئ مفتاحًا من Google AI Studio وتأكد من تفعيل الخدمة.';
    if (error.status === 429) return 'تم الوصول إلى حد الطلبات أو الحصة المتاحة للمفتاح. راجع حدود الاستخدام في Google AI Studio.';
    if (error.status >= 500) return 'خدمة Gemini تواجه مشكلة مؤقتة. حاول مرة أخرى بعد قليل.';
    return error.message || 'حدث خطأ غير معروف أثناء الاتصال بـ Gemini.';
  }
  async function sendMessage(text, retry = false) {
    const prompt = String(text || '').trim();
    if (!prompt || state.busy) return;
    if (!getKey()) {
      toast('أضف مفتاح Gemini من إعدادات ROROAI أولًا.', 'error');
      if (typeof window.setPage === 'function') window.setPage('roroai-settings');
      else document.querySelector('[data-page="roroai-settings"]')?.click();
      return;
    }
    if (!retry) state.messages.push({ role: 'user', text: prompt, at: Date.now() });
    state.messages.push({ role: 'assistant', text: '', at: Date.now(), pending: true });
    const assistantIndex = state.messages.length - 1;
    state.busy = true;
    state.controller = new AbortController();
    $('aiSend').disabled = true;
    $('aiStop').hidden = false;
    $('aiPrompt').disabled = true;
    $('aiConnectionBadge').textContent = 'جارٍ التفكير والرد...';
    renderMessages();
    try {
      const useContext = getSetting(STORE.context, 'true') !== 'false';
      const previousTurns = useContext ? state.messages.slice(0, -2).filter((item) => item.text).slice(-16) : [];
      const transcript = previousTurns.map((item) => `${item.role === 'assistant' ? 'ROROAI' : 'المستخدم'}: ${item.text.slice(0, 5000)}`).join('\n\n');
      const requestInput = transcript ? `سياق المحادثة السابقة، استخدمه لفهم الضمائر والمتابعة ولا تكرره في الرد:\n${transcript}\n\nرسالة المستخدم الحالية:\n${prompt}` : prompt;
      const output = await streamGemini(requestInput, (partial) => {
        state.messages[assistantIndex].text = partial;
        updateAssistantBubble(assistantIndex);
      }, state.controller.signal);
      state.messages[assistantIndex].text = output;
      delete state.messages[assistantIndex].pending;
      setConnection('متصل — ROROAI جاهز', null);
      saveSession();
      renderMessages();
    } catch (error) {
      const message = errorMessage(error);
      state.messages[assistantIndex].text = message;
      state.messages[assistantIndex].error = true;
      delete state.messages[assistantIndex].pending;
      renderMessages();
      if (error.name !== 'AbortError') toast(message, 'error');
      setConnection(error.name === 'AbortError' ? 'تم إيقاف الرد' : 'تحقق من الاتصال', error.name === 'AbortError' ? null : false);
    } finally {
      state.busy = false;
      state.controller = null;
      $('aiSend').disabled = false;
      $('aiStop').hidden = true;
      $('aiPrompt').disabled = false;
      $('aiPrompt').focus();
      saveSession();
    }
  }
  function stopGeneration() { if (state.controller) state.controller.abort(); }
  async function testConnection() {
    const key = getKey();
    if (!key) { setConnection('أدخل مفتاح Gemini أولًا.', false); return; }
    const button = $('aiTestConnection');
    button.disabled = true;
    button.textContent = 'جارٍ الاختبار...';
    setConnection('جارٍ اختبار الاتصال...', null);
    try {
      const model = getModel();
      const url = 'https://generativelanguage.googleapis.com/v1beta/interactions';
      const testBody = {
        model,
        system_instruction: SYSTEM_PROMPT,
        input: 'Reply with exactly: ROROAI CONNECTED',
        store: false,
        generation_config: { max_output_tokens: 30, temperature: 0 }
      };
      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify(testBody)
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw Object.assign(new Error(payload?.error?.message || `HTTP_${response.status}`), { status: response.status });
      const answer = extractInteractionText(payload);
      if (!answer) throw new Error('تم الاتصال لكن الرد كان فارغًا.');
      setConnection(`الاتصال ناجح — ${model}`, true);
      $('aiConnectionBadge').textContent = 'Gemini متصل';
      toast('تم الاتصال بـ Gemini بنجاح.', 'success');
    } catch (error) {
      const message = errorMessage(error);
      setConnection(message, false);
      toast(message, 'error');
    } finally {
      button.disabled = false;
      button.textContent = 'اختبار الاتصال';
    }
  }
  function loadSettingsIntoUI() {
    if ($('aiApiKey')) $('aiApiKey').value = getKey();
    $('aiModelSelect').value = getModel();
    $('aiTemperature').value = getSetting(STORE.temperature, '0.7');
    $('aiTemperatureValue').textContent = Number($('aiTemperature').value).toFixed(1);
    $('aiMaxTokens').value = getSetting(STORE.maxTokens, '4096');
    $('aiRemember').checked = getSetting(STORE.remember, 'true') !== 'false';
    $('aiContext').checked = getSetting(STORE.context, 'true') !== 'false';
    updateModelDescription();
    $('aiModelLabel').textContent = getModel().toUpperCase();
    $('aiConnectionBadge').textContent = getKey() ? 'المفتاح محفوظ — جاهز للاتصال' : 'أضف مفتاح Gemini من الإعدادات';
  }
  function updateModelDescription() {
    const model = $('aiModelSelect').value;
    $('aiModelDescription').textContent = model === 'gemini-3.5-flash-lite'
      ? 'اختيار أخف لاستجابات سريعة ومهام يومية؛ قد تكون قدرات الاستدلال أقل من النموذج الأكبر.'
      : 'اختيار متوازن لمهام الشرح والبرمجة والمحادثات المعقدة نسبيًا.';
  }
  function saveSettings() {
    const key = $('aiApiKey').value.trim();
    if (key) localStorage.setItem(STORE.key, key);
    localStorage.setItem(STORE.model, $('aiModelSelect').value);
    localStorage.setItem(STORE.temperature, $('aiTemperature').value);
    localStorage.setItem(STORE.maxTokens, $('aiMaxTokens').value);
    localStorage.setItem(STORE.remember, String($('aiRemember').checked));
    localStorage.setItem(STORE.context, String($('aiContext').checked));
    $('aiModelLabel').textContent = getModel().toUpperCase();
    $('aiConnectionBadge').textContent = getKey() ? 'المفتاح محفوظ — جاهز للاتصال' : 'أضف مفتاح Gemini من الإعدادات';
    setConnection(getKey() ? 'تم حفظ الإعدادات والمفتاح على هذا الجهاز.' : 'تم حفظ الإعدادات. أضف المفتاح للبدء.', null);
    toast('تم حفظ إعدادات ROROAI.', 'success');
  }
  function clearHistory() {
    if (!window.confirm('هل تريد حذف جميع محادثات ROROAI المحفوظة على هذا الجهاز؟')) return;
    state.sessions = [];
    state.messages = [];
    state.activeId = null;
    localStorage.removeItem(STORE.sessions);
    localStorage.removeItem(STORE.active);
    renderMessages();
    renderHistory();
    toast('تم حذف سجل المحادثات.', 'success');
  }
  function bindEvents() {
    $('aiComposer').addEventListener('submit', (event) => {
      event.preventDefault();
      const value = $('aiPrompt').value;
      if (!value.trim()) return;
      $('aiPrompt').value = '';
      $('aiCharCount').textContent = '0 / 12000';
      $('aiPrompt').style.height = 'auto';
      sendMessage(value);
    });
    $('aiPrompt').addEventListener('input', () => {
      $('aiCharCount').textContent = `${$('aiPrompt').value.length} / 12000`;
      $('aiPrompt').style.height = 'auto';
      $('aiPrompt').style.height = `${Math.min($('aiPrompt').scrollHeight, 180)}px`;
    });
    $('aiPrompt').addEventListener('keydown', (event) => {
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
        event.preventDefault();
        $('aiComposer').requestSubmit();
      }
    });
    $('aiStop').addEventListener('click', stopGeneration);
    $('aiNewChat').addEventListener('click', newChat);
    $('aiClearChat').addEventListener('click', () => {
      if (!state.messages.length) return;
      if (window.confirm('مسح المحادثة الحالية؟')) newChat();
    });
    $('aiCopyLast').addEventListener('click', async () => {
      const last = [...state.messages].reverse().find((m) => m.role === 'assistant' && m.text);
      if (!last) return toast('لا توجد إجابة لنسخها.', 'error');
      try { await navigator.clipboard.writeText(last.text); toast('تم نسخ آخر إجابة.', 'success'); }
      catch { toast('المتصفح لم يسمح بالنسخ. حدّد النص وانسخه يدويًا.', 'error'); }
    });
    $('aiHistory').addEventListener('click', (event) => {
      const button = event.target.closest('[data-chat-id]');
      if (button) loadSession(button.dataset.chatId);
    });
    $('aiMessages').addEventListener('click', (event) => {
      const prompt = event.target.closest('[data-ai-prompt]');
      if (prompt) { $('aiPrompt').value = prompt.dataset.aiPrompt; $('aiComposer').requestSubmit(); return; }
      const copy = event.target.closest('[data-ai-copy]');
      if (copy) {
        const message = state.messages[Number(copy.dataset.aiCopy)];
        if (message) navigator.clipboard?.writeText(message.text).then(() => toast('تم نسخ الإجابة.', 'success')).catch(() => toast('تعذر النسخ.', 'error'));
      }
    });
    $('aiToggleKey').addEventListener('click', () => {
      const input = $('aiApiKey');
      input.type = input.type === 'password' ? 'text' : 'password';
      $('aiToggleKey').textContent = input.type === 'password' ? 'إظهار' : 'إخفاء';
    });
    $('aiSaveSettings').addEventListener('click', saveSettings);
    $('aiTestConnection').addEventListener('click', () => { saveSettings(); testConnection(); });
    $('aiClearKey').addEventListener('click', () => {
      if (!window.confirm('مسح مفتاح Gemini المحفوظ من هذا الجهاز؟')) return;
      localStorage.removeItem(STORE.key); $('aiApiKey').value = ''; setConnection('تم مسح المفتاح.', null); $('aiConnectionBadge').textContent = 'أضف مفتاح Gemini من الإعدادات'; toast('تم مسح المفتاح.', 'success');
    });
    $('aiModelSelect').addEventListener('change', updateModelDescription);
    $('aiTemperature').addEventListener('input', () => $('aiTemperatureValue').textContent = Number($('aiTemperature').value).toFixed(1));
    $('aiClearHistory').addEventListener('click', clearHistory);
  }
  function initialize() {
    if (!$('aiComposer')) return;
    const existing = state.sessions.find((item) => item.id === state.activeId) || state.sessions.sort((a,b) => b.updatedAt - a.updatedAt)[0];
    if (existing) { state.activeId = existing.id; state.messages = Array.isArray(existing.messages) ? existing.messages.slice() : []; localStorage.setItem(STORE.active, state.activeId); }
    loadSettingsIntoUI();
    bindEvents();
    renderMessages();
    renderHistory();
  }
  document.addEventListener('DOMContentLoaded', initialize);
})();
