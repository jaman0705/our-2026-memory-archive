
// ==========================================
// OUR 2026 — Memory Archive
// Monthly Archive + Personal Letter PIN
// ==========================================

const SUPABASE_URL = 'https://lmxawonklhpirubvcero.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VDRwjNg3GxL28blqthxf4A_7IfvMe3x';

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// ==========================================
// STATE
// ==========================================

let userId = null;
let media = [];
let letters = [];

let activeMonth = null;
let activeLetter = null;
let activeMemberKey = null;
let isAdmin = false;

const MONTHS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

const MEMBERS = {
  jimin: { name: '지민', role: 'admin' },
  yongjun: { name: '용준', role: 'friend', position: 1 },
  eomji: { name: '엄지', role: 'friend', position: 2 },
  gangheon: { name: '강헌', role: 'friend', position: 3 },
  siwon: { name: '시원', role: 'friend', position: 4 },
  uhyeok: { name: '우혁', role: 'friend', position: 5 }
};

const params = new URLSearchParams(location.search);
activeMemberKey = params.get('to') || 'jimin';

if (!MEMBERS[activeMemberKey]) {
  activeMemberKey = 'jimin';
}

const currentMember = MEMBERS[activeMemberKey];

// ==========================================
// ELEMENTS
// ==========================================

const $ = (selector) => document.querySelector(selector);

const lockScreen = $('#lockScreen');
const app = $('#app');

const monthView = $('#monthView');
const monthGrid = $('#monthGrid');

const mediaView = $('#mediaView');
const mediaGrid = $('#mediaGrid');
const selectedMonthLabel = $('#selectedMonthLabel');
const backToMonths = $('#backToMonths');

const showUpload = $('#showUpload');
const uploadDialog = $('#uploadDialog');
const uploadForm = $('#uploadForm');
const mediaMonth = $('#mediaMonth');
const mediaFile = $('#mediaFile');
const mediaCaption = $('#mediaCaption');
const uploadStatus = $('#uploadStatus');

const letterList = $('#letterList');
const letterHeading = $('#letterHeading');
const letterBody = $('#letterBody');
const letterRecipient = $('#letterRecipient');
const letterPin = $('#letterPin');
const letterStatus = $('#letterStatus');
const letterForm = $('#letterForm');
const letterDialog = $('#letterDialog');

// ==========================================
// UTILITIES
// ==========================================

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
  if (item.memory_month != null) {
    return Number(item.memory_month);
  }

  if (!item.created_at) return null;

  return new Date(item.created_at).getMonth() + 1;
}

// ==========================================
// LOCK SCREEN CLOCK
// ==========================================

function updateClock() {
  const now = new Date();

  const timeElement = $('#lockTime');
  const dateElement = $('#lockDate');

  if (timeElement) {
    timeElement.textContent = now.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  }

  if (dateElement) {
    dateElement.textContent = now.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    });
  }
}

updateClock();
setInterval(updateClock, 1000);

// ==========================================
// ADMIN INTERFACE
// ==========================================

function updateAdminInterface() {
  if (showUpload) {
    showUpload.hidden = !isAdmin;
  }
}

// ==========================================
// PERSONAL PIN
// ==========================================

function requestMemberPin() {
  return new Promise((resolve) => {
    const existing = document.querySelector('#memberPinDialog');

    if (existing) existing.remove();

    const dialog = document.createElement('dialog');
    dialog.id = 'memberPinDialog';

    dialog.innerHTML = `
      <div class="pin-content">
        <p class="eyebrow">PERSONAL ACCESS</p>
        <h2>${escapeHtml(currentMember.name)}</h2>
        <p class="pin-description">개인 비밀번호 4자리를 입력해주세요.</p>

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
    let finished = false;

    const dots = dialog.querySelectorAll('.pin-dots span');
    const error = dialog.querySelector('.pin-error');

    function finish(value) {
      if (finished) return;
      finished = true;
      dialog.close();
      dialog.remove();
      resolve(value);
    }

    function updateDots() {
      dots.forEach((dot, index) => {
        dot.classList.toggle('active', index < pin.length);
      });
    }

    async function verifyPin() {
      if (pin.length !== 4) {
        error.textContent = '숫자 4자리를 입력해주세요.';
        return;
      }

      const buttons = dialog.querySelectorAll('button');
      buttons.forEach((button) => button.disabled = true);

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
        console.error(err);
        pin = '';
        updateDots();
        error.textContent = '인증 오류가 발생했습니다. 잠시 후 다시 시도해주세요.';
      } finally {
        if (!finished) {
          buttons.forEach((button) => button.disabled = false);
        }
      }
    }

    dialog.querySelector('.pin-keypad').addEventListener('click', (event) => {
      const button = event.target.closest('button');
      if (!button || button.disabled) return;

      const key = button.dataset.key;

      if (key === 'delete') {
        pin = pin.slice(0, -1);
        error.textContent = '';
        updateDots();
        return;
      }

      if (key === 'confirm') {
        verifyPin();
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
  const openButton = $('#openArchive');

  if (openButton) openButton.disabled = true;

  try {
    const { data: sessionData } = await db.auth.getSession();

    if (!sessionData.session) {
      const { error } = await db.auth.signInAnonymously();
      if (error) throw error;
    }

    const { data: userData, error: userError } = await db.auth.getUser();

    if (userError) throw userError;

    userId = userData.user.id;

    const verified = await requestMemberPin();

    if (!verified) return;

    isAdmin = currentMember.role === 'admin';

    updateAdminInterface();

    lockScreen.hidden = true;
    app.hidden = false;

    await loadAll();

  } catch (error) {
    console.error(error);
    alert('접속 중 오류가 발생했습니다. 다시 시도해주세요.');
  } finally {
    if (openButton) openButton.disabled = false;
  }
}

$('#openArchive')?.addEventListener('click', unlock);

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
// MONTHS
// ==========================================

function renderMonths() {
  if (!monthGrid) return;

  monthGrid.innerHTML = MONTHS.map((month) => `
    <button
      type="button"
      class="month-tile"
      data-month="${month}"
    >
      <span>${month}월</span>
    </button>
  `).join('');

  monthGrid.querySelectorAll('[data-month]').forEach((button) => {
    button.addEventListener('click', () => {
      openMonth(Number(button.dataset.month));
    });
  });

  if (mediaMonth) {
    mediaMonth.innerHTML = MONTHS.map((month) => `
      <option value="${month}">${month}월</option>
    `).join('');
  }
}

function openMonth(month) {
  activeMonth = month;

  if (monthView) monthView.hidden = true;
  if (mediaView) mediaView.hidden = false;

  if (selectedMonthLabel) {
    selectedMonthLabel.textContent = `${month}월`;
  }

  if (mediaMonth) {
    mediaMonth.value = String(month);
  }

  renderMedia();
}

function returnToMonths() {
  activeMonth = null;

  if (mediaView) mediaView.hidden = true;
  if (monthView) monthView.hidden = false;
}

backToMonths?.addEventListener('click', returnToMonths);

// ==========================================
// LOAD MEDIA
// ==========================================

async function loadMedia() {
  const { data, error } = await db
    .from('memories')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    throw error;
  }

  media = data || [];

  await Promise.all(media.map(async (item) => {
    if (!item.storage_path) return;

    const { data: signedData, error: signedError } = await db.storage
      .from('memories')
      .createSignedUrl(item.storage_path, 3600);

    if (!signedError && signedData) {
      item.signed_url = signedData.signedUrl;
    }
  }));

  renderMedia();
}

// ==========================================
// RENDER MEDIA
// ==========================================

function renderMedia() {
  if (!mediaGrid) return;

  if (activeMonth === null) {
    mediaGrid.innerHTML = '';
    return;
  }

  const filtered = media.filter((item) => {
    return getMemoryMonth(item) === activeMonth;
  });

  if (filtered.length === 0) {
    mediaGrid.innerHTML = `
      <div class="empty-state">
        <p>${activeMonth}월의 기록이 아직 없습니다.</p>
        <span>이 달의 순간들이 이곳에 모일 거예요.</span>
      </div>
    `;
    return;
  }

  mediaGrid.innerHTML = filtered.map((item) => {
    const isVideo = item.mime_type?.startsWith('video/');

    const mediaElement = item.signed_url
      ? isVideo
        ? `<video src="${escapeHtml(item.signed_url)}" controls playsinline></video>`
        : `<img src="${escapeHtml(item.signed_url)}" alt="${escapeHtml(item.caption || '추억 사진')}" loading="lazy">`
      : `<div class="media-unavailable">미디어를 불러올 수 없습니다.</div>`;

    return `
      <article class="media-card">
        <div class="media-frame">
          ${mediaElement}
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
    mediaGrid.querySelectorAll('[data-delete]').forEach((button) => {
      button.addEventListener('click', () => {
        deleteMemory(button.dataset.delete);
      });
    });
  }
}

// ==========================================
// UPLOAD
// ==========================================

showUpload?.addEventListener('click', () => {
  if (!isAdmin) return;

  if (mediaMonth) {
    mediaMonth.value = String(activeMonth || 2);
  }

  if (uploadStatus) uploadStatus.textContent = '';

  uploadDialog?.showModal();
});

uploadForm?.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!isAdmin || !userId) return;

  const file = mediaFile?.files?.[0];
  const month = Number(mediaMonth?.value);
  const caption = mediaCaption?.value?.trim() || '';

  if (!file) {
    uploadStatus.textContent = '파일을 선택해주세요.';
    return;
  }

  if (!MONTHS.includes(month)) {
    uploadStatus.textContent = '올바른 월을 선택해주세요.';
    return;
  }

  if (!file.type.startsWith('image/') && !file.type.startsWith('video/')) {
    uploadStatus.textContent = '사진 또는 영상 파일만 업로드할 수 있습니다.';
    return;
  }

  if (file.size > 150 * 1024 * 1024) {
    uploadStatus.textContent = '파일은 150MB 이하만 업로드할 수 있습니다.';
    return;
  }

  const submitButton = uploadForm.querySelector('[type="submit"]');

  if (submitButton) submitButton.disabled = true;

  uploadStatus.textContent = '업로드 중입니다...';

  const extension = file.name.split('.').pop() || 'file';
  const storagePath = `${userId}/${crypto.randomUUID()}.${extension}`;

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
      await db.storage.from('memories').remove([storagePath]);
      throw insertError;
    }

    uploadStatus.textContent = '업로드 완료!';

    uploadForm.reset();

    if (mediaMonth) {
      mediaMonth.value = String(month);
    }

    await loadMedia();

    if (activeMonth === month) {
      renderMedia();
    }

    setTimeout(() => {
      uploadDialog?.close();
    }, 500);

  } catch (error) {
    console.error(error);
    uploadStatus.textContent = '업로드 실패: ' + (error.message || '오류가 발생했습니다.');
  } finally {
    if (submitButton) submitButton.disabled = false;
  }
});

// ==========================================
// DELETE MEDIA
// ==========================================

async function deleteMemory(id) {
  if (!isAdmin) return;

  const confirmed = confirm('이 기록을 삭제할까요?');

  if (!confirmed) return;

  const item = media.find((memory) => String(memory.id) === String(id));

  if (!item) return;

  try {
    const { error: deleteError } = await db
      .from('memories')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;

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
    console.error(error);
    alert('삭제에 실패했습니다.');
  }
}

// ==========================================
// LETTERS
// ==========================================

async function loadLetters() {
  const { data, error } = await db.rpc('get_accessible_letters');

  if (error) {
    console.error(error);
    throw error;
  }

  letters = data || [];
  renderLetters();
}

function renderLetters() {
  if (!letterList) return;

  letterList.innerHTML = letters.map((letter) => `
    <button
      type="button"
      class="letter-card"
      data-letter="${escapeHtml(letter.position)}"
    >
      <span class="letter-number">LETTER ${escapeHtml(letter.position)}</span>
      <span>${escapeHtml(letter.recipient_name || '편지')}</span>
    </button>
  `).join('');

  letterList.querySelectorAll('[data-letter]').forEach((button) => {
    button.addEventListener('click', () => {
      openLetter(Number(button.dataset.letter));
    });
  });
}

function openLetter(position) {
  const letter = letters.find((item) => Number(item.position) === position);

  if (!letter) return;

  activeLetter = letter;

  const friendMode = !isAdmin;

  if (letterHeading) {
    letterHeading.textContent = 'A LETTER FOR YOU';
  }

  if (letterBody) {
    letterBody.value = letter.body || '';
    letterBody.readOnly = friendMode;
  }

  if (letterRecipient) {
    letterRecipient.value = letter.recipient_name || '';
    letterRecipient.readOnly = friendMode;
  }

  if (letterPin) {
    letterPin.value = '';
    letterPin.hidden = friendMode;
  }

  const recipientLabel = document.querySelector(
    'label[for="letterRecipient"]'
  );

  const pinLabel = document.querySelector(
    'label[for="letterPin"]'
  );

  const saveButton = letterForm?.querySelector('[type="submit"]');

  if (recipientLabel) recipientLabel.hidden = friendMode;
  if (pinLabel) pinLabel.hidden = friendMode;
  if (saveButton) saveButton.hidden = friendMode;

  if (letterStatus) letterStatus.textContent = '';

  letterDialog?.showModal();
}

// ==========================================
// SAVE LETTER — ADMIN ONLY
// ==========================================

letterForm?.addEventListener('submit', async (event) => {
  event.preventDefault();

  if (!isAdmin || !activeLetter) return;

  const recipient = letterRecipient?.value?.trim() || '';
  const body = letterBody?.value?.trim() || '';
  const pin = letterPin?.value?.trim() || '';

  if (!recipient || !body || !/^\d{4,12}$/.test(pin)) {
    letterStatus.textContent = '받는 사람, 편지 내용, 숫자 비밀번호를 확인해주세요.';
    return;
  }

  const saveButton = letterForm.querySelector('[type="submit"]');

  if (saveButton) saveButton.disabled = true;

  letterStatus.textContent = '저장 중...';

  try {
    const { data, error } = await db.rpc('save_letter', {
      p_position: activeLetter.position,
      p_recipient_name: recipient,
      p_body: body,
      p_pin: pin
    });

    if (error) throw error;

    if (data !== true) {
      throw new Error('편지 저장 권한을 확인해주세요.');
    }

    letterStatus.textContent = '저장되었습니다.';

    await loadLetters();

    setTimeout(() => {
      letterDialog?.close();
    }, 500);

  } catch (error) {
    console.error(error);
    letterStatus.textContent = '저장 실패: ' + (error.message || '오류가 발생했습니다.');
  } finally {
    if (saveButton) saveButton.disabled = false;
  }
});

// ==========================================
// DIALOG CLOSE
// ==========================================

document.querySelectorAll('[data-close]').forEach((button) => {
  button.addEventListener('click', () => {
    button.closest('dialog')?.close();
  });
});

// ==========================================
// INITIAL UI
// ==========================================

if (app) app.hidden = true;
if (monthView) monthView.hidden = false;
if (mediaView) mediaView.hidden = true;

console.log('OUR 2026 archive ready.');
