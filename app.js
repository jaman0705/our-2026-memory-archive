
// ==========================================
// OUR 2026 — Memory Archive
// ==========================================

const SUPABASE_URL = 'https://lmxawonklhpirubvcero.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VDRwjNg3GxL28blqthxf4A_7IfvMe3x';

const db = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY
);

let userId = null;
let categories = [];
let media = [];
let activeCategory = 'all';
let activeLetter = null;

const $ = (id) => document.getElementById(id);

const escapeHtml = (s = '') =>
  String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  }[c]));

const visitorName = new URLSearchParams(location.search).get('to');

if (visitorName) {
  const safeName = escapeHtml(visitorName);
  document.querySelector('.hero-copy h1').innerHTML =
    safeName + '<br>2026';

  document.querySelector('.hero-copy>span').textContent =
    safeName + '와 함께한 순간들';
}

// ==========================================
// 시계
// ==========================================

function setLockClock() {
  const d = new Date();

  $('lockTime').textContent =
    d.toLocaleTimeString('ko-KR', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false
    });

  $('lockDate').textContent =
    d.toLocaleDateString('ko-KR', {
      month: 'long',
      day: 'numeric',
      weekday: 'long'
    });
}

setLockClock();

// ==========================================
// 공통 비밀번호 입력 화면
// ==========================================

function requestArchivePin() {
  return new Promise(resolve => {
    const dialog = document.createElement('dialog');

    dialog.className = 'modal';

    dialog.innerHTML = `
      <form id="archivePinForm">
        <span class="eyebrow">PRIVATE ARCHIVE</span>
        <h2>우리의 2026</h2>
        <p>친구들과 공유한 6자리 비밀번호를 입력해 주세요.</p>

        <label>
          공통 비밀번호
          <input
            id="archivePinInput"
            type="password"
            inputmode="numeric"
            maxlength="6"
            pattern="[0-9]{6}"
            placeholder="6자리 숫자"
            required
          >
        </label>

        <button class="primary-button" type="submit">
          추억 열기
        </button>

        <p id="archivePinStatus" class="status"></p>

        <button
          type="button"
          id="archivePinCancel"
          class="text-button"
        >
          돌아가기
        </button>
      </form>
    `;

    document.body.appendChild(dialog);

    let completed = false;

    function finish(result) {
      if (completed) return;
      completed = true;
      dialog.close();
      dialog.remove();
      resolve(result);
    }

    dialog.querySelector('#archivePinCancel').onclick = () => {
      finish(false);
    };

    dialog.addEventListener('cancel', e => {
      e.preventDefault();
      finish(false);
    });

    dialog.querySelector('#archivePinForm').onsubmit =
      async e => {
        e.preventDefault();

        const pin = $('archivePinInput').value.trim();
        const status = $('archivePinStatus');
        const submit = dialog.querySelector('button[type="submit"]');

        if (!/^[0-9]{6}$/.test(pin)) {
          status.textContent = '6자리 숫자를 입력해 주세요.';
          return;
        }

        submit.disabled = true;
        status.textContent = '확인 중...';

        const { data, error } = await db.rpc(
          'verify_archive_pin',
          { p_pin: pin }
        );

        submit.disabled = false;

        if (error) {
          console.error('인증 오류 상세:', error);
          status.textContent =
            '인증 오류: ' + error.merror.message;
          return;
        }

        if (data === true) {
          finish(true);
        } else {
          status.textContent =
            '비밀번호가 틀렸거나 잠시 이용이 제한됐어요.';
          $('archivePinInput').value = '';
          $('archivePinInput').focus();
        }
      };

    document.body.appendChild(dialog);
    dialog.showModal();
    $('archivePinInput').focus();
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
  if (!db) {
    alert('Supabase 연결을 확인해 주세요.');
    return;
  }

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

  const verified = await requestArchivePin();

  if (!verified) return;

  $('lockScreen').classList.add('hidden');
  $('app').classList.remove('hidden');

  await loadAll();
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
      <button
        class="chip ${activeCategory === c.id ? 'active' : ''}"
        data-category="${c.id}"
      >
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
    <option value="${c.id}">
      ${escapeHtml(c.name)}
    </option>
  `).join('');
}

$('addCategory').onclick = async () => {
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
              ? `<video
                   src="${m.signed_url}"
                   controls
                   playsinline
                   preload="metadata"
                 ></video>`
              : `<img
                   src="${m.signed_url}"
                   loading="lazy"
                   alt="${escapeHtml(m.caption || '추억 사진')}"
                 >`
            }

            <button
              class="delete-media"
              data-id="${m.id}"
            >
              삭제
            </button>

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

  $('mediaGrid')
    .querySelectorAll('.delete-media')
    .forEach(b => {
      b.onclick = () => deleteMemory(b.dataset.id);
    });
}

// ==========================================
// 사진 업로드
// ==========================================

$('showUpload').onclick = () => {
  if (!categories.length) {
    alert('먼저 카테고리를 하나 만들어 주세요.');
    return;
  }

  $('uploadDialog').showModal();
};

$('uploadForm').onsubmit = async e => {
  e.preventDefault();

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

  setTimeout(() => {
    $('uploadDialog').close();
  }, 700);

  await loadMedia();
};

// ==========================================
// 사진 및 영상 삭제
// ==========================================

async function deleteMemory(id) {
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
// 편지 목록
// ==========================================

async function loadLetters() {
  const { data, error } = await db
    .from('letters')
    .select('*')
    .order('position');

  if (error) {
    console.error(error);
    alert('편지를 불러오지 못했어요.');
    return;
  }

  const defaults = [
    '첫 번째 친구',
    '두 번째 친구',
    '세 번째 친구',
    '네 번째 친구',
    '다섯 번째 친구'
  ];

  $('letterList').innerHTML =
    Array.from({ length: 5 }, (_, i) => {
      const l = data?.find(x => x.position === i + 1);

      return `
        <button
          class="letter-item"
          data-position="${i + 1}"
          data-name="${escapeHtml(l?.recipient_name || defaults[i])}"
        >
          <span>
            ${escapeHtml(l?.recipient_name || defaults[i])}
          </span>
          <span>
            ${l?.body ? '편지 읽기' : '편지 쓰기'} ↗
          </span>
        </button>
      `;
    }).join('');

  $('letterList')
    .querySelectorAll('button')
    .forEach(b => {
      b.onclick = () =>
        openLetter(
          Number(b.dataset.position),
          b.dataset.name
        );
    });
}

// ==========================================
// 편지 열기
// ==========================================

async function openLetter(position, name) {
  activeLetter = position;

  $('letterHeading').textContent = name + '에게';

  const { data, error } = await db
    .from('letters')
    .select('*')
    .eq('position', position)
    .maybeSingle();

  if (error) {
    alert('편지를 불러오지 못했어요.');
    return;
  }

  $('letterBody').value = data?.body || '';
  $('letterRecipient').value = data?.recipient_name || name;
  $('letterPin').value = '';
  $('letterStatus').textContent = '';

  $('letterDialog').showModal();
}

// ==========================================
// 편지 저장 및 수정
// ==========================================

$('letterForm').onsubmit = async e => {
  e.preventDefault();

  const body = $('letterBody').value.trim();
  const pin = $('letterPin').value.trim();
  const recipient = $('letterRecipient').value.trim();

  if (!body || !pin || !recipient) {
    $('letterStatus').textContent =
      '편지 내용, 이름, 수정 비밀번호를 입력해 주세요.';
    return;
  }

  if (pin.length < 4 || pin.length > 12) {
    $('letterStatus').textContent =
      '편지 수정 비밀번호는 4~12자리로 입력해 주세요.';
    return;
  }

  const { data, error } = await db.rpc(
    'save_letter',
    {
      p_position: activeLetter,
      p_recipient_name: recipient,
      p_body: body,
      p_pin: pin
    }
  );

  if (error) {
    $('letterStatus').textContent = error.message;
    return;
  }

  if (data !== true) {
    $('letterStatus').textContent = '편지 저장에 실패했어요.';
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
// 기존 안내 문구 수정
// ==========================================

const uploadHint = document.querySelector('#uploadDialog .hint');

if (uploadHint) {
  uploadHint.textContent =
    '친구들과 함께 추억을 공유하고 삭제할 수 있어요.';
}
