
// ==========================================
// OUR 2026 — Memory Archive
// Personal 4-Digit PIN + Liquid Glass Edition
// ==========================================

const SUPABASE_URL = 'https://lmxawonklhpirubvcero.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VDRwjNg3GxL28blqthxf4A_7IfvMe3x';

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

// ==========================================
// 기본 변수
// ==========================================

let userId = null;
let categories = [];
let media = [];
let letters = [];
let activeCategory = 'all';
let activeLetter = null;
let activeMemberKey = null;
let isAdmin = false;

const $ = id => document.getElementById(id);

// ==========================================
// 회원 정보
// ==========================================

const MEMBERS = {
  jimin: {
    name: '지민',
    role: 'admin'
  },
  yongjun: {
    name: '용준',
    role: 'friend',
    position: 1
  },
  eomji: {
    name: '엄지',
    role: 'friend',
    position: 2
  },
  gangheon: {
    name: '강헌',
    role: 'friend',
    position: 3
  },
  siwon: {
    name: '시원',
    role: 'friend',
    position: 4
  },
  uhyeok: {
    name: '우혁',
    role: 'friend',
    position: 5
  }
};

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

// ==========================================
// NFC 주소에서 회원 코드 읽기
// ==========================================

const params = new URLSearchParams(location.search);
const requestedMember = params.get('to');

activeMemberKey =
  requestedMember && MEMBERS[requestedMember]
    ? requestedMember
    : 'jimin';

const currentMember = MEMBERS[activeMemberKey];

// ==========================================
// 첫 화면 제목
// ==========================================

const heroTitle = document.querySelector('.hero-copy h1');
const heroSubtitle = document.querySelector('.hero-copy>span');

if (heroTitle) {
  heroTitle.innerHTML = 'OUR<br>2026';
}

if (heroSubtitle) {
  heroSubtitle.textContent = '체육국과 함께한 순간들';
}

// ==========================================
// 시계
// ==========================================

function setLockClock() {
  const d = new Date();

  if ($('lockTime')) {
    $('lockTime').textContent = d.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });
  }

  if ($('lockDate')) {
    $('lockDate').textContent = d.toLocaleDateString('ko-KR', {
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    });
  }
}

setLockClock();
setInterval(setLockClock, 30000);

// ==========================================
// 관리자 전용 화면 설정
// ==========================================

function updateAdminInterface() {
  const adminElements = [
    'addCategory',
    'showUpload'
  ];

  adminElements.forEach(id => {
    const element = $(id);

    if (element) {
      element.classList.toggle('hidden', !isAdmin);
    }
  });

  const newCategory = $('newCategory');

  if (newCategory) {
    newCategory.classList.toggle('hidden', !isAdmin);
  }
}

// ==========================================
// 개인 PIN 입력 — 4자리
// ==========================================

function requestMemberPin() {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');
    dialog.className = 'archive-pin-modal';

    dialog.innerHTML = `
      <div class="glass-pin-content">
        <div class="pin-top-icon">✦</div>

        <span class="eyebrow">PRIVATE ARCHIVE</span>
        <h2>우리의 2026</h2>

        <p class="pin-description">
          ${escapeHtml(currentMember.name)}님의 개인 비밀번호를 입력해 주세요.
        </p>

        <div class="pin-dots">
          ${Array.from({ length: 4 }, () =>
            '<span class="pin-dot"></span>'
          ).join('')}
        </div>

        <p id="archivePinStatus" class="pin-status">
          숫자 4자리를 입력해 주세요.
        </p>

        <div class="glass-keypad">
          ${[1,2,3,4,5,6,7,8,9].map(n => `
            <button type="button" class="glass-key" data-number="${n}">
              ${n}
            </button>
          `).join('')}

          <button type="button" class="glass-key keypad-empty" disabled></button>

          <button type="button" class="glass-key" data-number="0">
            0
          </button>

          <button type="button" class="glass-key keypad-delete"
            data-action="delete">
            ⌫
          </button>
        </div>

        <button type="button" id="verifyMemberPin" class="pin-cancel">
          비밀번호 확인
        </button>

        <button type="button" id="archivePinCancel" class="pin-cancel">
          돌아가기
        </button>
      </div>
    `;

    document.body.appendChild(dialog);

    let pin = '';
    let completed = false;
    let checking = false;

    const dots = dialog.querySelectorAll('.pin-dot');
    const status = dialog.querySelector('#archivePinStatus');
    const keys = dialog.querySelectorAll('.glass-key');
    const verifyButton = dialog.querySelector('#verifyMemberPin');

    function finish(result) {
      if (completed) return;

      completed = true;
      dialog.close();
      dialog.remove();
      resolve(result);
    }

    function updateDots() {
      dots.forEach((dot, index) => {
        dot.classList.toggle('filled', index < pin.length);
      });
    }

    function clearPin(message) {
      pin = '';
      updateDots();
      status.textContent = message;
    }

    async function verifyPin() {
      if (checking || pin.length !== 4) {
        return;
      }

      checking = true;

      keys.forEach(key => key.disabled = true);
      verifyButton.disabled = true;

      status.textContent = '개인 인증 확인 중...';

      try {
        const { data, error } = await db.rpc(
          'verify_letter_member',
          {
            p_member_key: activeMemberKey,
            p_pin: pin
          }
        );

        if (error) {
          console.error(error);
          clearPin('인증 오류가 발생했어요. 다시 시도해 주세요.');
          return;
        }

        if (data === true) {
          finish(true);
          return;
        }

        clearPin('비밀번호가 틀렸거나 인증이 제한됐어요.');

      } catch (err) {
        console.error(err);
        clearPin('오류가 발생했어요. 다시 시도해 주세요.');

      } finally {
        checking = false;

        if (!completed) {
          keys.forEach(key => key.disabled = false);
          verifyButton.disabled = false;
        }
      }
    }

    keys.forEach(key => {
      key.addEventListener('click', () => {
        if (checking) return;

        if (key.dataset.number !== undefined) {
          if (pin.length >= 4) return;

          pin += key.dataset.number;
          updateDots();

          status.textContent = `${pin.length}/4자리 입력됨`;
        }

        if (key.dataset.action === 'delete') {
          pin = pin.slice(0, -1);
          updateDots();
          status.textContent = '숫자를 다시 입력해 주세요.';
        }
      });
    });

    verifyButton.onclick = verifyPin;

    dialog.querySelector('#archivePinCancel').onclick = () => {
      finish(false);
    };

    dialog.addEventListener('cancel', e => {
      e.preventDefault();
      finish(false);
    });

    dialog.showModal();
  });
}

// ==========================================
// 첫 화면 및 로그인
// ==========================================

$('openArchive').addEventListener('click', unlock);

$('backToLock').addEventListener('click', () => {
  $('app').classList.add('hidden');
  $('lockScreen').classList.remove('hidden');
  window.scrollTo(0, 0);
});

async function unlock() {
  try {
    const { data, error } = await db.auth.getSession();

    if (error) {
      alert('로그인 확인 실패: ' + error.message);
      return;
    }

    if (!data.session) {
      const sign = await db.auth.signInAnonymously();

      if (sign.error) {
        alert('익명 로그인 실패: ' + sign.error.message);
        return;
      }
    }

    const userResult = await db.auth.getUser();

    if (userResult.error || !userResult.data.user) {
      alert('사용자 정보를 확인할 수 없어요.');
      return;
    }

    userId = userResult.data.user.id;

    const verified = await requestMemberPin();

    if (!verified) return;

    isAdmin = currentMember.role === 'admin';

    updateAdminInterface();

    $('lockScreen').classList.add('hidden');
    $('app').classList.remove('hidden');

    await loadAll();

  } catch (err) {
    console.error(err);
    alert('오류가 발생했어요: ' + err.message);
  }
}

// ==========================================
// 전체 데이터
// ==========================================

async function loadAll() {
  await Promise.all([
    loadCategories(),
    loadMedia(),
    loadLetters()
  ]);
}

// ==========================================
// 카테고리
// ==========================================

async function loadCategories() {
  const { data, error } = await db
    .from('categories')
    .select('*')
    .order('created_at');

  if (error) {
    console.error(error);
    alert('카테고리를 불러오지 못했어요.');
    return;
  }

  categories = data || [];
  renderCategories();
}

function renderCategories() {
  const filters = $('categoryFilters');

  filters.innerHTML =
    '<button class="chip ' +
    (activeCategory === 'all' ? 'active' : '') +
    '" data-category="all">전체</button>' +

    categories.map(c => `
      <button class="chip ${
        activeCategory === c.id ? 'active' : ''
      }" data-category="${c.id}">
        ${escapeHtml(c.name)}
      </button>
    `).join('');

  filters.querySelectorAll('button').forEach(b => {
    b.onclick = () => {
      activeCategory = b.dataset.category;
      renderCategories();
      renderMedia();
    };
  });

  $('mediaCategory').innerHTML = categories.map(c => `
    <option value="${c.id}">${escapeHtml(c.name)}</option>
  `).join('');
}

$('addCategory').onclick = async () => {
  if (!isAdmin) {
    alert('관리자만 카테고리를 추가할 수 있어요.');
    return;
  }

  const name = $('newCategory').value.trim();

  if (!name) {
    alert('카테고리 이름을 입력해 주세요.');
    return;
  }

  const { error } = await db
    .from('categories')
    .insert({
      name,
      created_by: userId
    });

  if (error) {
    alert('카테고리 생성 실패: ' + error.message);
    return;
  }

  $('newCategory').value = '';
  await loadCategories();
};

// ==========================================
// 사진 및 영상 불러오기
// ==========================================

async function loadMedia() {
  const { data, error } = await db
    .from('memories')
    .select('*')
    .order('created_at', { ascending: false });

  if (error) {
    console.error(error);
    alert('추억을 불러오지 못했어요.');
    return;
  }

  media = [];

  for (const item of data || []) {
    const { data: signed, error: signedError } =
      await db.storage
        .from('memories')
        .createSignedUrl(item.storage_path, 3600);

    if (signedError) {
      console.error(signedError);
      continue;
    }

    media.push({
      ...item,
      signed_url: signed.signedUrl
    });
  }

  renderMedia();
}

// ==========================================
// 사진 및 영상 화면
// ==========================================

function renderMedia() {
  const rows = activeCategory === 'all'
    ? media
    : media.filter(m => m.category_id === activeCategory);

  $('mediaGrid').innerHTML = rows.length
    ? rows.map(m => {
        const isVideo = m.mime_type?.startsWith('video/');

        return `
          <article class="media-card">
            ${isVideo
              ? `<video src="${escapeHtml(m.signed_url)}"
                   controls playsinline preload="metadata"></video>`
              : `<img src="${escapeHtml(m.signed_url)}"
                   loading="lazy"
                   alt="${escapeHtml(m.caption || '추억 사진')}">`
            }

            ${isAdmin ? `
              <button class="delete-media" data-id="${escapeHtml(m.id)}">
                삭제
              </button>
            ` : ''}

            <div class="media-meta">
              <p>${escapeHtml(m.caption || '우리의 순간')}</p>
              <small>
                ${escapeHtml(m.category_name || '기록')}
                ·
                ${new Date(m.created_at).toLocaleDateString('ko-KR')}
              </small>
            </div>
          </article>
        `;
      }).join('')
    : `
      <div class="empty-state">
        이곳에는 아직 추억이 없어요.<br>
        사진이나 영상을 추가해 주세요.
      </div>
    `;

  $('mediaGrid').querySelectorAll('.delete-media').forEach(b => {
    b.onclick = () => deleteMemory(b.dataset.id);
  });
}

// ==========================================
// 사진 업로드
// ==========================================

$('showUpload').onclick = () => {
  if (!isAdmin) {
    alert('관리자만 사진과 영상을 추가할 수 있어요.');
    return;
  }

  if (!categories.length) {
    alert('먼저 카테고리를 하나 만들어 주세요.');
    return;
  }

  $('uploadDialog').showModal();
};

$('uploadForm').onsubmit = async e => {
  e.preventDefault();

  if (!isAdmin) {
    alert('관리자만 사진과 영상을 업로드할 수 있어요.');
    return;
  }

  const file = $('mediaFile').files[0];
  if (!file) return;

  if (file.size > 150 * 1024 * 1024) {
    $('uploadStatus').textContent =
      '파일은 150MB 이하로 올려주세요.';
    return;
  }

  if (!file.type.startsWith('image/') &&
      !file.type.startsWith('video/')) {
    $('uploadStatus').textContent =
      '사진 또는 영상 파일만 올릴 수 있어요.';
    return;
  }

  $('uploadStatus').textContent = '업로드 중...';

  const ext = (file.name.split('.').pop() || 'bin')
    .replace(/[^a-zA-Z0-9]/g, '');

  const path = `${userId}/${crypto.randomUUID()}.${ext}`;

  const up = await db.storage
    .from('memories')
    .upload(path, file, {
      upsert: false,
      contentType: file.type
    });

  if (up.error) {
    $('uploadStatus').textContent =
      '업로드 실패: ' + up.error.message;
    return;
  }

  const cat = categories.find(
    c => c.id === $('mediaCategory').value
  );

  const ins = await db
    .from('memories')
    .insert({
      owner_id: userId,
      storage_path: path,
      public_url: null,
      mime_type: file.type,
      caption: $('mediaCaption').value.trim(),
      category_id: cat?.id || null,
      category_name: cat?.name || '기록'
    });

  if (ins.error) {
    await db.storage.from('memories').remove([path]);

    $('uploadStatus').textContent =
      '저장 실패: ' + ins.error.message;
    return;
  }

  $('uploadStatus').textContent = '추억이 추가됐어요!';
  $('uploadForm').reset();

  setTimeout(() => $('uploadDialog').close(), 700);
  await loadMedia();
};

// ==========================================
// 사진 및 영상 삭제
// ==========================================

async function deleteMemory(id) {
  if (!isAdmin) {
    alert('관리자만 추억을 삭제할 수 있어요.');
    return;
  }

  if (!confirm('이 추억을 삭제할까요?')) return;

  const item = media.find(m => m.id === id);
  if (!item) return;

  const del = await db
    .from('memories')
    .delete()
    .eq('id', id);

  if (del.error) {
    alert('삭제 실패: ' + del.error.message);
    return;
  }

  const storageDelete = await db.storage
    .from('memories')
    .remove([item.storage_path]);

  if (storageDelete.error) {
    console.error(storageDelete.error);
    alert('게시물은 삭제했지만 저장 파일 삭제에 실패했어요.');
  }

  await loadMedia();
}

// ==========================================
// 개인별 편지 목록
// ==========================================

async function loadLetters() {
  const { data, error } = await db.rpc(
    'get_accessible_letters'
  );

  if (error) {
    console.error(error);
    alert('편지를 불러오지 못했어요: ' + error.message);
    return;
  }

  letters = data || [];

  $('letterList').innerHTML = letters.map(l => `
    <button
      class="letter-item"
      data-position="${l.position}"
      data-name="${escapeHtml(l.recipient_name)}"
    >
      <span>${escapeHtml(l.recipient_name)}</span>
      <span>편지 읽기 ↗</span>
    </button>
  `).join('');

  $('letterList').querySelectorAll('button').forEach(b => {
    b.onclick = () => openLetter(
      Number(b.dataset.position),
      b.dataset.name
    );
  });
}

// ==========================================
// 편지 열기
// 관리자: 읽기 및 수정
// 친구: 읽기 전용
// ==========================================

async function openLetter(position, name) {
  const data = letters.find(
    l => l.position === position
  );

  if (!data) {
    alert('이 편지를 열람할 권한이 없어요.');
    return;
  }

  activeLetter = position;

  $('letterHeading').textContent = name + '에게';
  $('letterBody').value = data.body || '';
  $('letterRecipient').value = data.recipient_name || name;
  $('letterPin').value = '';
  $('letterStatus').textContent = '';

  // 친구는 편지 읽기만 가능
  $('letterBody').readOnly = !isAdmin;

  // 받는 사람 이름 입력란
  const recipientLabel =
    $('letterRecipient').closest('label');

  if (recipientLabel) {
    recipientLabel.classList.toggle('hidden', !isAdmin);
  }

  // 수정 비밀번호 입력란
  const pinLabel =
    $('letterPin').closest('label');

  if (pinLabel) {
    pinLabel.classList.toggle('hidden', !isAdmin);
  }

  // 저장 버튼
  const submitButton = $('letterForm').querySelector(
    '[type="submit"]'
  );

  if (submitButton) {
    submitButton.classList.toggle('hidden', !isAdmin);
  }

  $('letterRecipient').disabled = !isAdmin;
  $('letterPin').disabled = !isAdmin;

  $('letterDialog').showModal();
}

// ==========================================
// 편지 저장 및 수정 — 관리자 전용
// ==========================================

$('letterForm').onsubmit = async e => {
  e.preventDefault();

  if (!isAdmin) {
    $('letterStatus').textContent =
      '관리자만 편지를 수정할 수 있어요.';
    return;
  }

  const body = $('letterBody').value.trim();
  const pin = $('letterPin').value.trim();
  const recipient = $('letterRecipient').value.trim();

  if (!body || !pin || !recipient) {
    $('letterStatus').textContent =
      '편지 내용, 이름, 수정 비밀번호를 입력해 주세요.';
    return;
  }

  if (!/^[0-9]{4,12}$/.test(pin)) {
    $('letterStatus').textContent =
      '편지 수정 비밀번호는 숫자 4~12자리로 입력해 주세요.';
    return;
  }

  const { data, error } = await db.rpc('save_letter', {
    p_position: activeLetter,
    p_recipient_name: recipient,
    p_body: body,
    p_pin: pin
  });

  if (error) {
    $('letterStatus').textContent = error.message;
    return;
  }

  if (data !== true) {
    $('letterStatus').textContent =
      '편지 저장에 실패했어요.';
    return;
  }

  $('letterStatus').textContent = '편지를 저장했어요!';
  await loadLetters();
};

// ==========================================
// 창 닫기
// ==========================================

document.querySelectorAll('[data-close]').forEach(b => {
  b.onclick = () => $(b.dataset.close).close();
});

// ==========================================
// 업로드 안내 문구
// ==========================================

const uploadHint = document.querySelector(
  '#uploadDialog .hint'
);

if (uploadHint) {
  uploadHint.textContent =
    '친구들과 함께 추억을 공유하고 관리할 수 있어요.';
}
