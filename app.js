
// ==========================================
// OUR 2026 — MEMORY ARCHIVE
// Complete App Script
// Monthly Archive + Personal PIN
// Memory Slideshow + Mobile Back Navigation
// ==========================================

const SUPABASE_URL = 'https://lmxawonklhpirubvcero.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VDRwjNg3GxL28blqthxf4A_7IfvMe3x';

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// ==========================================
// MEMBERS
// ==========================================

const MEMBERS = {
  jimin: { name: '지민', role: 'admin' },
  yongjun: { name: '용준', role: 'friend', position: 1 },
  eomji: { name: '엄지', role: 'friend', position: 2 },
  gangheon: { name: '강헌', role: 'friend', position: 3 },
  siwon: { name: '시원', role: 'friend', position: 4 },
  uhyeok: { name: '우혁', role: 'friend', position: 5 }
};

const MONTHS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const params = new URLSearchParams(location.search);
let activeMemberKey = params.get('to') || 'jimin';

if (!MEMBERS[activeMemberKey]) {
  activeMemberKey = 'jimin';
}

const currentMember = MEMBERS[activeMemberKey];

// ==========================================
// STATE
// ==========================================

let userId = null;
let isAdmin = false;
let activeMonth = null;
let activeLetter = null;

let media = [];
let letters = [];

let slideshowIndex = 0;
let slideshowTimer = null;

// ==========================================
// ELEMENTS
// ==========================================

const $ = (selector) => document.querySelector(selector);

const elements = {
  lockScreen: $('#lockScreen'),
  app: $('#app'),
  openArchive: $('#openArchive'),

  lockTime: $('#lockTime'),
  lockDate: $('#lockDate'),

  monthView: $('#monthView'),
  monthGrid: $('#monthGrid'),
  mediaView: $('#mediaView'),
  mediaGrid: $('#mediaGrid'),
  selectedMonthLabel: $('#selectedMonthLabel'),
  backToMonths: $('#backToMonths'),

  slideshow: $('#memorySlideshow'),
  slideshowTrack: $('#slideshowTrack'),

  showUpload: $('#showUpload'),
  uploadDialog: $('#uploadDialog'),
  uploadForm: $('#uploadForm'),
  mediaMonth: $('#mediaMonth'),
  mediaFile: $('#mediaFile'),
  mediaCaption: $('#mediaCaption'),
  uploadStatus: $('#uploadStatus'),

  letterList: $('#letterList'),
  letterDialog: $('#letterDialog'),
  letterForm: $('#letterForm'),
  letterHeading: $('#letterHeading'),
  letterRecipient: $('#letterRecipient'),
  letterBody: $('#letterBody'),
  letterPin: $('#letterPin'),
  letterStatus: $('#letterStatus'),

  backToLock: $('#backToLock')
};

// ==========================================
// SAFE UTILITIES
// ==========================================

function setVisible(element, visible) {
  if (!element) return;

  element.classList.toggle('hidden', !visible);
  element.hidden = !visible;
}

function setText(element, value) {
  if (element) element.textContent = value;
}

function escapeHtml(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[char]);
}

function formatDate(value) {
  if (!value) return '';

  return new Date(value).toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

function getMemoryMonth(item) {
  if (item.memory_month !== null && item.memory_month !== undefined) {
    return Number(item.memory_month);
  }

  if (!item.created_at) return null;

  return new Date(item.created_at).getMonth() + 1;
}

// ==========================================
// INTERNAL NAVIGATION HISTORY
// ==========================================

function pushArchiveState(view) {
  history.pushState(
    {
      our2026: true,
      view
    },
    '',
    location.href
  );
}

function closeLetterWithoutHistory() {
  if (elements.letterDialog?.open) {
    elements.letterDialog.close();
  }
}

function showArchiveHome() {
  activeMonth = null;

  setVisible(elements.mediaView, false);
  setVisible(elements.monthView, true);
  setVisible(elements.app, true);
  setVisible(elements.lockScreen, false);
}

function showMediaView() {
  if (activeMonth === null) return;

  setVisible(elements.monthView, false);
  setVisible(elements.mediaView, true);

  setText(elements.selectedMonthLabel, `${activeMonth}월`);

  renderMedia();
}

// ==========================================
// CLOCK
// ==========================================

function updateClock() {
  const now = new Date();

  setText(
    elements.lockTime,
    now.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    })
  );

  setText(
    elements.lockDate,
    now.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    })
  );
}

updateClock();
setInterval(updateClock, 1000);

// ==========================================
// INITIAL SCREEN
// ==========================================

function initializeScreen() {
  setVisible(elements.lockScreen, true);
  setVisible(elements.app, false);

  setVisible(elements.monthView, true);
  setVisible(elements.mediaView, false);

  setVisible(elements.showUpload, false);
}

initializeScreen();

// ==========================================
// PIN DIALOG
// ==========================================

function requestMemberPin() {
  return new Promise((resolve) => {
    const oldDialog = $('#memberPinDialog');

    if (oldDialog) oldDialog.remove();

    const dialog = document.createElement('dialog');

    dialog.id = 'memberPinDialog';
    dialog.className = 'modal';

    dialog.innerHTML = `
      <div class="pin-content">
        <span class="eyebrow">PERSONAL ACCESS</span>

        <h2>${escapeHtml(currentMember.name)}</h2>

        <p class="pin-description">
          개인 비밀번호 4자리를 입력해주세요.
        </p>

        <div class="pin-dots">
          <span></span>
          <span></span>
          <span></span>
          <span></span>
        </div>

        <div class="pin-keypad">
          ${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'delete', 0, 'confirm']
            .map((number) => `
              <button type="button" data-key="${number}">
                ${number === 'delete' ? '⌫' :
                  number === 'confirm' ? '확인' : number}
              </button>
            `).join('')}
        </div>

        <p class="pin-error" aria-live="polite"></p>
      </div>
    `;

    document.body.appendChild(dialog);
    dialog.showModal();

    let pin = '';
    let verifying = false;
    let finished = false;

    const dots = dialog.querySelectorAll('.pin-dots span');
    const error = dialog.querySelector('.pin-error');
    const keypad = dialog.querySelector('.pin-keypad');

    function updateDots() {
      dots.forEach((dot, index) => {
        dot.classList.toggle('active', index < pin.length);
      });
    }

    function finish(result) {
      if (finished) return;

      finished = true;
      dialog.close();
      dialog.remove();
      resolve(result);
    }

    async function verify() {
      if (verifying || finished) return;

      if (pin.length !== 4) {
        error.textContent = '숫자 4자리를 입력해주세요.';
        return;
      }

      verifying = true;

      keypad.querySelectorAll('button').forEach((button) => {
        button.disabled = true;
      });

      error.textContent = '확인 중...';

      try {
        const { data, error: rpcError } = await db.rpc(
          'verify_letter_member',
          {
            p_member_key: activeMemberKey,
            p_pin: pin
          }
        );

        if (rpcError) throw rpcError;

        if (data === true) {
          finish(true);
          return;
        }

        pin = '';
        updateDots();

        error.textContent = '비밀번호가 올바르지 않습니다.';

      } catch (err) {
        console.error('PIN verification error:', err);

        pin = '';
        updateDots();

        error.textContent = '인증 오류가 발생했습니다.';

      } finally {
        verifying = false;

        if (!finished) {
          keypad.querySelectorAll('button').forEach((button) => {
            button.disabled = false;
          });
        }
      }
    }

    keypad.addEventListener('click', (event) => {
      const button = event.target.closest('button');

      if (!button || button.disabled || verifying) return;

      const key = button.dataset.key;

      if (key === 'delete') {
        pin = pin.slice(0, -1);
        error.textContent = '';
        updateDots();
        return;
      }

      if (key === 'confirm') {
        verify();
        return;
      }

      if (/^\d$/.test(key) && pin.length < 4) {
        pin += key;
        error.textContent = '';
        updateDots();
      }
    });

    dialog.addEventListener('cancel', (event) => {
      event.preventDefault();
      finish(false);
    });

    updateDots();
  });
}

// ==========================================
// LOGIN
// ==========================================

async function unlock() {
  if (!elements.openArchive || elements.openArchive.dataset.loading === 'true') {
    return;
  }

  elements.openArchive.dataset.loading = 'true';

  try {
    const { data: sessionData, error: sessionError } =
      await db.auth.getSession();

    if (sessionError) throw sessionError;

    if (!sessionData.session) {
      const { error } = await db.auth.signInAnonymously();

      if (error) throw error;
    }

    const { data: userData, error: userError } =
      await db.auth.getUser();

    if (userError) throw userError;

    userId = userData.user.id;

    const verified = await requestMemberPin();

    if (!verified) return;

    isAdmin = currentMember.role === 'admin';

    updateAdminInterface();

    setVisible(elements.lockScreen, false);
    setVisible(elements.app, true);

    await loadAll();

    pushArchiveState('home');

  } catch (error) {
    console.error('Login error:', error);

    alert(
      '접속 중 오류가 발생했습니다.\n' +
      (error.message || '잠시 후 다시 시도해주세요.')
    );

  } finally {
    if (elements.openArchive) {
      delete elements.openArchive.dataset.loading;
    }
  }
}

elements.openArchive?.addEventListener('click', unlock);

elements.openArchive?.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    unlock();
  }
});

// ==========================================
// ADMIN UI
// ==========================================

function updateAdminInterface() {
  setVisible(elements.showUpload, isAdmin);
}

// ==========================================
// LOAD ALL
// ==========================================

async function loadAll() {
  await Promise.all([
    loadMedia(),
    loadLetters()
  ]);

  renderMonths();
}

// ==========================================
// MONTH GRID
// ==========================================

function renderMonths() {
  const grid = elements.monthGrid;

  if (!grid) return;

  grid.innerHTML = MONTHS.map((month) => `
    <button
      type="button"
      class="month-tile"
      data-month="${month}"
    >
      <span>${month}월</span>
    </button>
  `).join('');

  grid.querySelectorAll('[data-month]').forEach((button) => {
    button.addEventListener('click', () => {
      openMonth(Number(button.dataset.month));
    });
  });

  if (elements.mediaMonth) {
    elements.mediaMonth.innerHTML = MONTHS.map((month) => `
      <option value="${month}">${month}월</option>
    `).join('');
  }
}

function openMonth(month) {
  if (!MONTHS.includes(month)) return;

  activeMonth = month;

  setVisible(elements.monthView, false);
  setVisible(elements.mediaView, true);

  setText(elements.selectedMonthLabel, `${month}월`);

  if (elements.mediaMonth) {
    elements.mediaMonth.value = String(month);
  }

  renderMedia();

  pushArchiveState('media');
}

function returnToMonths() {
  activeMonth = null;

  setVisible(elements.mediaView, false);
  setVisible(elements.monthView, true);
}

elements.backToMonths?.addEventListener('click', () => {
  if (history.state?.our2026 && history.state.view === 'media') {
    history.back();
  } else {
    returnToMonths();
  }
});

// ==========================================
// LOAD MEDIA
// ==========================================

async function loadMedia() {
  const { data, error } = await db
    .from('memories')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) throw error;

  media = data || [];

  await Promise.all(media.map(async (item) => {
    if (!item.storage_path) return;

    const { data: signedData, error: signedError } =
      await db.storage
        .from('memories')
        .createSignedUrl(item.storage_path, 3600);

    if (!signedError && signedData) {
      item.signed_url = signedData.signedUrl;
    }
  }));

  renderMedia();
  renderSlideshow();
}

// ==========================================
// RENDER MEDIA
// ==========================================

function renderMedia() {
  const grid = elements.mediaGrid;

  if (!grid) return;

  if (activeMonth === null) {
    grid.innerHTML = '';
    return;
  }

  const filtered = media.filter((item) => {
    return getMemoryMonth(item) === activeMonth;
  });

  if (filtered.length === 0) {
    grid.innerHTML = `
      <div class="empty-state">
        <p>${activeMonth}월의 기록이 아직 없습니다.</p>
        <span>이 달의 순간들이 이곳에 모일 거예요.</span>
      </div>
    `;
    return;
  }

  grid.innerHTML = filtered.map((item) => {
    const isVideo = item.mime_type?.startsWith('video/');

    let content = '';

    if (!item.signed_url) {
      content = `
        <div class="media-unavailable">
          미디어를 불러올 수 없습니다.
        </div>
      `;
    } else if (isVideo) {
      content = `
        <video
          src="${escapeHtml(item.signed_url)}"
          controls
          playsinline
        ></video>
      `;
    } else {
      content = `
        <img
          src="${escapeHtml(item.signed_url)}"
          alt="${escapeHtml(item.caption || '추억 사진')}"
          loading="lazy"
        >
      `;
    }

    return `
      <article class="media-card">
        <div class="media-frame">
          ${content}
        </div>

        <div class="media-info">
          <p>${escapeHtml(item.caption || '')}</p>
          <span>${escapeHtml(formatDate(item.created_at))}</span>

          ${isAdmin ? `
            <button
              type="button"
              class="delete-media"
              data-delete="${escapeHtml(item.id)}"
            >삭제</button>
          ` : ''}
        </div>
      </article>
    `;
  }).join('');

  if (isAdmin) {
    grid.querySelectorAll('[data-delete]').forEach((button) => {
      button.addEventListener('click', () => {
        deleteMemory(button.dataset.delete);
      });
    });
  }
}

// ==========================================
// MEMORY SLIDESHOW
// ==========================================

function stopSlideshow() {
  if (slideshowTimer) {
    clearInterval(slideshowTimer);
    slideshowTimer = null;
  }
}

function renderSlideshow() {
  const track = elements.slideshowTrack;

  if (!track) return;

  stopSlideshow();

  const items = media.filter((item) => {
    return Boolean(item.signed_url);
  });

  if (items.length === 0) {
    slideshowIndex = 0;

    track.innerHTML = `
      <div class="slideshow-empty">
        우리의 사진이 이곳에 모일 거예요.
      </div>
    `;

    setText($('#slideshowCounter'), '01 / 01');
    return;
  }

  slideshowIndex = slideshowIndex % items.length;

  function showCurrentSlide() {
    const item = items[slideshowIndex];
    const isVideo = item.mime_type?.startsWith('video/');

    if (isVideo) {
      track.innerHTML = `
        <video
          class="slideshow-media"
          src="${escapeHtml(item.signed_url)}"
          autoplay
          muted
          playsinline
          loop
        ></video>
      `;
    } else {
      track.innerHTML = `
        <img
          class="slideshow-media"
          src="${escapeHtml(item.signed_url)}"
          alt="${escapeHtml(item.caption || '우리의 추억')}"
        >
      `;
    }

    setText(
      $('#slideshowCounter'),
      `${String(slideshowIndex + 1).padStart(2, '0')} / ${String(items.length).padStart(2, '0')}`
    );
  }

  showCurrentSlide();

  if (items.length > 1) {
    slideshowTimer = setInterval(() => {
      slideshowIndex = (slideshowIndex + 1) % items.length;
      showCurrentSlide();
    }, 5000);
  }
}

// ==========================================
// OPEN UPLOAD
// ==========================================

elements.showUpload?.addEventListener('click', () => {
  if (!isAdmin) return;

  if (elements.mediaMonth) {
    elements.mediaMonth.value = String(activeMonth || 2);
  }

  setText(elements.uploadStatus, '');

  elements.uploadDialog?.showModal();
});

// ==========================================
// UPLOAD MEDIA
// ==========================================

elements.uploadForm?.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!isAdmin || !userId) return;

  const file = elements.mediaFile?.files?.[0];
  const month = Number(elements.mediaMonth?.value);
  const caption = elements.mediaCaption?.value?.trim() || '';

  if (!file) {
    setText(elements.uploadStatus, '파일을 선택해주세요.');
    return;
  }

  if (!MONTHS.includes(month)) {
    setText(elements.uploadStatus, '저장할 월을 선택해주세요.');
    return;
  }

  if (
    !file.type.startsWith('image/') &&
    !file.type.startsWith('video/')
  ) {
    setText(elements.uploadStatus, '사진 또는 영상 파일만 가능합니다.');
    return;
  }

  if (file.size > 150 * 1024 * 1024) {
    setText(elements.uploadStatus, '파일은 150MB 이하만 가능합니다.');
    return;
  }

  const submitButton =
    elements.uploadForm.querySelector('[type="submit"]');

  if (submitButton) submitButton.disabled = true;

  setText(elements.uploadStatus, '업로드 중입니다...');

  const extension = file.name.split('.').pop() || 'file';
  const storagePath =
    `${userId}/${crypto.randomUUID()}.${extension}`;

  try {
    const { error: uploadError } = await db.storage
      .from('memories')
      .upload(storagePath, file, {
        contentType: file.type,
        upsert: false
      });

    if (uploadError) throw uploadError;

    const { error: insertError } = await db
      .from('memories')
      .insert({
        owner_id: userId,
        storage_path: storagePath,
        public_url: null,
        mime_type: file.type,
        caption,
        memory_month: month,
        category_id: null,
        category_name: `${month}월`
      });

    if (insertError) {
      await db.storage
        .from('memories')
        .remove([storagePath]);

      throw insertError;
    }

    await loadMedia();

    if (activeMonth === month) {
      renderMedia();
    }

    setText(elements.uploadStatus, '업로드가 완료되었습니다.');

    elements.uploadForm.reset();

    if (elements.mediaMonth) {
      elements.mediaMonth.value = String(month);
    }

    setTimeout(() => {
      elements.uploadDialog?.close();
    }, 700);

  } catch (error) {
    console.error('Upload error:', error);

    setText(
      elements.uploadStatus,
      '업로드 실패: ' + (error.message || '오류가 발생했습니다.')
    );

  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

// ==========================================
// DELETE MEDIA
// ==========================================

async function deleteMemory(id) {
  if (!isAdmin) return;

  if (!confirm('이 추억을 삭제할까요?')) return;

  const item = media.find((memory) => {
    return String(memory.id) === String(id);
  });

  if (!item) return;

  try {
    const { error } = await db
      .from('memories')
      .delete()
      .eq('id', id);

    if (error) throw error;

    if (item.storage_path) {
      const { error: storageError } = await db.storage
        .from('memories')
        .remove([item.storage_path]);

      if (storageError) {
        console.error('Storage deletion error:', storageError);
      }
    }

    await loadMedia();

  } catch (error) {
    console.error('Delete error:', error);
    alert('삭제에 실패했습니다.');
  }
}

// ==========================================
// LOAD LETTERS
// ==========================================

async function loadLetters() {
  const { data, error } = await db.rpc('get_accessible_letters');

  if (error) throw error;

  letters = data || [];

  renderLetters();
}

// ==========================================
// RENDER LETTERS
// ==========================================

function renderLetters() {
  const list = elements.letterList;

  if (!list) return;

  list.innerHTML = letters.map((letter) => `
    <button
      type="button"
      class="letter-card"
      data-letter="${escapeHtml(letter.position)}"
    >
      <span class="letter-number">
        LETTER ${escapeHtml(letter.position)}
      </span>

      <span>
        ${escapeHtml(letter.recipient_name || '편지')}
      </span>
    </button>
  `).join('');

  list.querySelectorAll('[data-letter]').forEach((button) => {
    button.addEventListener('click', () => {
      openLetter(Number(button.dataset.letter));
    });
  });
}

// ==========================================
// OPEN LETTER
// ==========================================

function openLetter(position) {
  const letter = letters.find((item) => {
    return Number(item.position) === position;
  });

  if (!letter) return;

  activeLetter = letter;

  const friendMode = !isAdmin;

  setText(elements.letterHeading, 'A LETTER FOR YOU');

  if (elements.letterBody) {
    elements.letterBody.value = letter.body || '';
    elements.letterBody.readOnly = friendMode;
  }

  if (elements.letterRecipient) {
    elements.letterRecipient.value = letter.recipient_name || '';
    elements.letterRecipient.readOnly = friendMode;
  }

  if (elements.letterPin) {
    elements.letterPin.value = '';
    elements.letterPin.hidden = friendMode;
    elements.letterPin.classList.toggle('hidden', friendMode);
    elements.letterPin.style.display = friendMode ? 'none' : 'block';
  }

  const recipientLabel = document.querySelector(
    'label[for="letterRecipient"]'
  );

  const pinLabel = document.querySelector(
    'label[for="letterPin"]'
  );

  const saveButton = elements.letterForm?.querySelector(
    '[type="submit"]'
  );

  setVisible(recipientLabel, !friendMode);
  setVisible(pinLabel, !friendMode);
  setVisible(saveButton, !friendMode);

  setText(elements.letterStatus, '');

  if (!elements.letterDialog?.open) {
    elements.letterDialog?.showModal();

    pushArchiveState('letter');
  }
}

// ==========================================
// LETTER DIALOG CLOSE
// ==========================================

elements.letterDialog?.addEventListener('cancel', (event) => {
  event.preventDefault();
  elements.letterDialog.close();
});

elements.letterDialog?.addEventListener('click', (event) => {
  if (event.target === elements.letterDialog) {
    elements.letterDialog.close();
  }
});

elements.letterDialog?.addEventListener('close', () => {
  if (
    history.state?.our2026 &&
    history.state.view === 'letter'
  ) {
    history.back();
  }
});

// ==========================================
// SAVE LETTER
// ==========================================

elements.letterForm?.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!isAdmin || !activeLetter) return;

  const recipient =
    elements.letterRecipient?.value?.trim() || '';

  const body =
    elements.letterBody?.value?.trim() || '';

  const pin =
    elements.letterPin?.value?.trim() || '';

  if (!recipient || !body || !/^\d{4,12}$/.test(pin)) {
    setText(
      elements.letterStatus,
      '받는 사람, 편지 내용, 숫자 비밀번호를 확인해주세요.'
    );
    return;
  }

  const saveButton =
    elements.letterForm.querySelector('[type="submit"]');

  if (saveButton) saveButton.disabled = true;

  setText(elements.letterStatus, '저장 중입니다...');

  try {
    const { data, error } = await db.rpc('save_letter', {
      p_position: activeLetter.position,
      p_recipient_name: recipient,
      p_body: body,
      p_pin: pin
    });

    if (error) throw error;

    if (data !== true) {
      throw new Error('편지를 저장할 수 없습니다.');
    }

    await loadLetters();

    setText(elements.letterStatus, '저장되었습니다.');

    setTimeout(() => {
      elements.letterDialog?.close();
    }, 700);

  } catch (error) {
    console.error('Letter save error:', error);

    setText(
      elements.letterStatus,
      '저장 실패: ' + (error.message || '오류가 발생했습니다.')
    );

  } finally {
    if (saveButton) saveButton.disabled = false;
  }
});

// ==========================================
// BACK TO LOCK SCREEN
// ==========================================

elements.backToLock?.addEventListener('click', () => {
  closeLetterWithoutHistory();

  activeMonth = null;

  setVisible(elements.mediaView, false);
  setVisible(elements.monthView, true);

  setVisible(elements.app, false);
  setVisible(elements.lockScreen, true);

  history.replaceState(
    {
      our2026: true,
      view: 'locked'
    },
    '',
    location.href
  );
});

// ==========================================
// PHONE / BROWSER BACK BUTTON
// ==========================================

window.addEventListener('popstate', (event) => {
  const state = event.state;

  if (state?.our2026 && state.view === 'home') {
    closeLetterWithoutHistory();

    activeMonth = null;

    setVisible(elements.mediaView, false);
    setVisible(elements.monthView, true);

    setVisible(elements.app, true);
    setVisible(elements.lockScreen, false);

    return;
  }

  if (state?.our2026 && state.view === 'media') {
    closeLetterWithoutHistory();

    setVisible(elements.app, true);
    setVisible(elements.lockScreen, false);

    showMediaView();

    return;
  }

  if (state?.our2026 && state.view === 'locked') {
    closeLetterWithoutHistory();

    activeMonth = null;

    setVisible(elements.mediaView, false);
    setVisible(elements.monthView, true);

    setVisible(elements.app, false);
    setVisible(elements.lockScreen, true);

    return;
  }

  if (elements.app && !elements.app.classList.contains('hidden')) {
    closeLetterWithoutHistory();

    activeMonth = null;

    setVisible(elements.mediaView, false);
    setVisible(elements.monthView, true);

    setVisible(elements.app, false);
    setVisible(elements.lockScreen, true);

    history.pushState(
      {
        our2026: true,
        view: 'locked'
      },
      '',
      location.href
    );
  }
});

// ==========================================
// DIALOG CLOSE BUTTONS
// ==========================================

document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => {
    const dialog = button.closest('dialog');

    if (dialog) dialog.close();
  });
});

// ==========================================
// READY
// ==========================================

console.log('OUR 2026 — Archive initialized.');
