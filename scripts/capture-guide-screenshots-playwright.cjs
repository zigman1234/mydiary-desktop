/**
 * @file capture-guide-screenshots-playwright.cjs
 * @description Playwright 또는 로컬 Chrome/Edge CDP(무의존성 폴백)를 통해 README/HelpModal용
 * 가이드 스크린샷 4종(public/guide/guide_{weekly,diary,students,backup}.png)을 자동 캡처합니다.
 * `--visual-regression` 플래그 전달 시 Chromium/WebKit 라이트·다크 시각 회귀 캡처도 병행합니다.
 */
const http = require('node:http');
const net = require('node:net');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');
const guideDir = path.join(rootDir, 'public', 'guide');
const outDir = path.join(rootDir, 'log', 'visual-regression');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function formatDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function getMonday(baseDate) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d;
}

function addDays(baseDate, offset) {
  const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
  return formatDate(d);
}

function buildSeedData() {
  const today = new Date();
  const mondayDate = getMonday(today);
  const weekKey = formatDate(mondayDate);
  const endDate = addDays(mondayDate, 6);

  const students = [
    {
      id: 'stu-guide-1',
      name: '김민준',
      school_grade: '중앙초 5학년',
      course: '초등 수학 5-2 심화',
      status: 'active',
      first_enrolled_date: '2026-03-02',
      current_term_number: 2,
      terms: [
        { term_number: 1, start_date: '2026-03-02', end_date: '2026-08-28', status: 'completed', pause_reason: '여름방학 특강 종료' },
        { term_number: 2, start_date: '2026-09-01', status: 'active' },
      ],
      payment_type: '지사입금',
      study_method: '방문지도',
      mobile_phone: '010-2345-6789',
      parent_name: '이수진 (모)',
      parent_mobile_phone: '010-9876-5432',
      address: '서울시 강남구 테헤란로 123',
      notes: '도형 감각과 연산 정확도가 뛰어나며 심화 서술형 문제에 적극적입니다.',
      default_schedules: [
        { dayOfWeek: 1, startTime: '14:00', duration: 60, subject: '초등 수학 5-2 심화' },
        { dayOfWeek: 3, startTime: '14:00', duration: 60, subject: '초등 수학 5-2 심화' },
      ],
    },
    {
      id: 'stu-guide-2',
      name: '이서윤',
      school_grade: '서초중 1학년',
      course: '중등 영어 독해·문법',
      status: 'active',
      first_enrolled_date: '2026-05-04',
      current_term_number: 1,
      terms: [{ term_number: 1, start_date: '2026-05-04', status: 'active' }],
      payment_type: '직접결제(카드)',
      study_method: '교실수업',
      mobile_phone: '010-3456-7891',
      parent_name: '박지영 (모)',
      parent_mobile_phone: '010-8765-4321',
      address: '서울시 서초구 반포대로 88',
      notes: '어휘 암기 성실도가 우수하며 문장 구조 분석 연습을 병행 중입니다.',
      default_schedules: [
        { dayOfWeek: 2, startTime: '16:00', duration: 60, subject: '중등 영어 독해' },
        { dayOfWeek: 4, startTime: '16:00', duration: 60, subject: '중등 영어 문법' },
      ],
    },
    {
      id: 'stu-guide-3',
      name: '박도현',
      school_grade: '역삼초 6학년',
      course: '초등 사고력 수학',
      status: 'active',
      first_enrolled_date: '2026-06-08',
      current_term_number: 1,
      terms: [{ term_number: 1, start_date: '2026-06-08', status: 'active' }],
      payment_type: '지사입금',
      study_method: '방문지도',
      mobile_phone: '010-4567-8912',
      parent_name: '박성훈 (부)',
      parent_mobile_phone: '010-7654-3219',
      address: '서울시 강남구 역삼로 45',
      notes: '문제 풀이 속도는 빠르나 검산 습관 정착이 필요합니다.',
      default_schedules: [
        { dayOfWeek: 1, startTime: '16:00', duration: 60, subject: '사고력 수학' },
        { dayOfWeek: 5, startTime: '15:00', duration: 60, subject: '사고력 수학' },
      ],
    },
    {
      id: 'stu-guide-4',
      name: '최수아',
      school_grade: '대치초 4학년',
      course: '국어 논술 · 독서',
      status: 'active',
      first_enrolled_date: '2026-09-07',
      current_term_number: 1,
      terms: [{ term_number: 1, start_date: '2026-09-07', status: 'active' }],
      payment_type: '직접결제(계좌이체)',
      study_method: '교실수업',
      mobile_phone: '010-5678-9123',
      parent_name: '김미영 (모)',
      parent_mobile_phone: '010-6543-2198',
      address: '서울시 강남구 도곡로 210',
      notes: '문단 요약 능력이 좋으며 발표 시 자신감이 향상되고 있습니다.',
      default_schedules: [
        { dayOfWeek: 3, startTime: '16:00', duration: 60, subject: '국어 논술' },
        { dayOfWeek: 6, startTime: '11:00', duration: 60, subject: '독서 토론' },
      ],
    },
    {
      id: 'stu-guide-5',
      name: '정하윤',
      school_grade: '도곡중 2학년',
      course: '중등 수학 2-2',
      status: 'paused',
      first_enrolled_date: '2026-04-06',
      current_term_number: 1,
      terms: [{ term_number: 1, start_date: '2026-04-06', end_date: '2026-11-20', status: 'paused', pause_reason: '기말고사 기간 학교 자습' }],
      payment_type: '지사입금',
      study_method: '교실수업',
      mobile_phone: '010-6789-1234',
      parent_name: '정우성 (부)',
      parent_mobile_phone: '010-5432-1987',
      address: '서울시 강남구 남부순환로 300',
      notes: '시험 종료 후 1월 재수강 예정입니다.',
      default_schedules: [],
    },
  ];

  const records = [];
  const monthCounts = [3, 4, 5, 4, 5, 2];
  for (let mOffset = 5; mOffset >= 0; mOffset--) {
    const count = monthCounts[5 - mOffset];
    for (let k = 0; k < count; k++) {
      let refDate;
      if (mOffset === 0) {
        refDate = new Date(mondayDate.getFullYear(), mondayDate.getMonth(), mondayDate.getDate() - 3 - k * 2);
      } else {
        refDate = new Date(today.getFullYear(), today.getMonth() - mOffset, Math.min(24, 3 + k * 4));
      }
      records.push({
        id: `rec-guide-m${mOffset}-${k}`,
        student_id: 'stu-guide-1',
        class_date: formatDate(refDate),
        class_time: '14:00',
        course: '초등 수학 5-2 심화',
        content: `${6 - mOffset}단원 핵심 개념 정리 및 응용 서술형 ${k + 1}유형 집중 풀이 완료`,
        homework: `심화 워크북 p.${24 + k * 4}~${27 + k * 4} 오답 노트 정리`,
        notes: '수업 집중도가 높고 풀이 과정을 논리적으로 설명함',
        created_at: new Date().toISOString(),
      });
    }
  }

  const monStr = addDays(mondayDate, 0);
  const tueStr = addDays(mondayDate, 1);
  const wedStr = addDays(mondayDate, 2);
  const thuStr = addDays(mondayDate, 3);
  const friStr = addDays(mondayDate, 4);
  const satStr = addDays(mondayDate, 5);

  records.unshift(
    {
      id: 'rec-guide-latest-1',
      student_id: 'stu-guide-1',
      class_date: wedStr,
      class_time: '14:00',
      course: '초등 수학 5-2 심화 (디딤돌 최상위)',
      content:
        '• 4단원 소수의 곱셈 심화 응용 문제 풀이 및 오답 정리\n• 직전 과제 점검: 소수점 자리 이동 실수 유형 3문항 보충 설명 완료\n• 단원 마무리 서술형 평가 95점 달성',
      homework: '최상위 수학 5-2 p.82 ~ p.85 핵심 유형 및 실전 문제 풀이',
      notes: '질문이 매우 적극적이며 검산 습관이 눈에 띄게 좋아졌습니다. 다음 시간 도형의 합동 단원 예습 안내했습니다.',
      created_at: new Date().toISOString(),
    },
    {
      id: 'rec-guide-prev-1',
      student_id: 'stu-guide-1',
      class_date: monStr,
      class_time: '14:00',
      course: '초등 수학 5-2 심화 (디딤돌 최상위)',
      content: '• 소수의 곱셈 계산 원리 복습 및 복합 문장제 문제 풀이 완료',
      homework: '최상위 수학 5-2 p.78 ~ p.81 문장제 오답 정리',
      notes: '과제를 성실히 수행해 왔음',
      created_at: new Date().toISOString(),
    },
    {
      id: 'rec-guide-stu2-1',
      student_id: 'stu-guide-2',
      class_date: tueStr,
      class_time: '16:00',
      course: '중등 영어 독해',
      content: '• 관계대명사 구문 독해 6지문 분석 및 핵심 어휘 40개 테스트 통과',
      homework: 'Unit 5 워크북 지문 2개 해석 및 영작 10문항',
      notes: '어휘 암기 정확도가 매우 높습니다.',
      created_at: new Date().toISOString(),
    },
    {
      id: 'rec-guide-stu3-1',
      student_id: 'stu-guide-3',
      class_date: monStr,
      class_time: '16:00',
      course: '초등 사고력 수학',
      content: '• 경우의 수와 확률 기초 탐색 및 트리 다이어그램 작성 연습',
      homework: '사고력 프린트 12문항 풀어오기',
      notes: '풀이 속도가 빠르므로 조건 누락 여부를 꼭 확인하도록 지도함.',
      created_at: new Date().toISOString(),
    }
  );

  const scheduleItems = [
    {
      id: 'sch-1',
      studentId: 'stu-guide-1',
      studentName: '김민준',
      date: monStr,
      startTime: '14:00',
      duration: 60,
      subject: '초등 수학 5-2 심화',
      course: '초등 수학 5-2 심화',
      statusNote: '',
      paymentType: '지사입금',
      phoneInfo: '(본)010-2345-6789 / (모)010-9876-5432',
      address: '서울시 강남구 테헤란로 123',
    },
    {
      id: 'sch-2',
      studentId: 'stu-guide-3',
      studentName: '박도현',
      date: monStr,
      startTime: '16:00',
      duration: 60,
      subject: '사고력 수학',
      course: '사고력 수학',
      statusNote: '',
      paymentType: '지사입금',
      phoneInfo: '(본)010-4567-8912 / (부)010-7654-3219',
      address: '서울시 강남구 역삼로 45',
    },
    {
      id: 'sch-3',
      studentId: 'stu-guide-4',
      studentName: '최수아',
      date: tueStr,
      startTime: '11:00',
      duration: 60,
      subject: '국어 논술',
      course: '국어 논술',
      statusNote: '시간변경',
      paymentType: '직접결제(계좌이체)',
      phoneInfo: '(본)010-5678-9123 / (모)010-6543-2198',
      address: '서울시 강남구 도곡로 210',
    },
    {
      id: 'sch-4',
      studentId: 'stu-guide-2',
      studentName: '이서윤',
      date: tueStr,
      startTime: '16:00',
      duration: 60,
      subject: '중등 영어 독해',
      course: '중등 영어 독해',
      statusNote: '',
      paymentType: '직접결제(카드)',
      phoneInfo: '(본)010-3456-7891 / (모)010-8765-4321',
      address: '서울시 서초구 반포대로 88',
    },
    {
      id: 'sch-5',
      studentId: 'stu-guide-1',
      studentName: '김민준',
      date: wedStr,
      startTime: '14:00',
      duration: 60,
      subject: '초등 수학 5-2 심화',
      course: '초등 수학 5-2 심화',
      statusNote: '',
      paymentType: '지사입금',
      phoneInfo: '(본)010-2345-6789 / (모)010-9876-5432',
      address: '서울시 강남구 테헤란로 123',
    },
    {
      id: 'sch-6',
      studentId: 'stu-guide-4',
      studentName: '최수아',
      date: wedStr,
      startTime: '16:00',
      duration: 60,
      subject: '독서 토론',
      course: '독서 토론',
      statusNote: '',
      paymentType: '직접결제(계좌이체)',
      phoneInfo: '(본)010-5678-9123 / (모)010-6543-2198',
      address: '서울시 강남구 도곡로 210',
    },
    {
      id: 'sch-7',
      studentId: 'stu-guide-2',
      studentName: '이서윤',
      date: thuStr,
      startTime: '16:00',
      duration: 60,
      subject: '중등 영어 문법',
      course: '중등 영어 문법',
      statusNote: '보강',
      paymentType: '직접결제(카드)',
      phoneInfo: '(본)010-3456-7891 / (모)010-8765-4321',
      address: '서울시 서초구 반포대로 88',
    },
    {
      id: 'sch-8',
      studentId: 'stu-guide-3',
      studentName: '박도현',
      date: friStr,
      startTime: '15:00',
      duration: 60,
      subject: '사고력 수학',
      course: '사고력 수학',
      statusNote: '',
      paymentType: '지사입금',
      phoneInfo: '(본)010-4567-8912 / (부)010-7654-3219',
      address: '서울시 강남구 역삼로 45',
    },
    {
      id: 'sch-9',
      studentId: 'stu-guide-4',
      studentName: '최수아',
      date: satStr,
      startTime: '11:00',
      duration: 60,
      subject: '독서 토론',
      course: '독서 토론',
      statusNote: '',
      paymentType: '직접결제(계좌이체)',
      phoneInfo: '(본)010-5678-9123 / (모)010-6543-2198',
      address: '서울시 강남구 도곡로 210',
    },
  ];

  const weeklyPlans = {
    [weekKey]: {
      weekKey,
      startDate: weekKey,
      endDate,
      mainNotes: '이번 주 목요일 학부모 상담 주간 진행 · 금요일 5학년 단원 평가 및 오답 노트 점검 예정',
      prevAbsentNotes: '',
      specialNotes: '',
      scheduleItems,
      callItems: [],
      updatedAt: new Date().toISOString(),
    },
  };

  const rollbackSnapshot = {
    snapshotCreatedAt: new Date().toISOString(),
    studentsCount: students.length,
    recordsCount: records.length,
    plansCount: 1,
    students,
    records,
    weeklyPlans,
  };

  return { students, records, weeklyPlans, rollbackSnapshot };
}

function getSeedScript(seed) {
  return `
    (() => {
      localStorage.clear();
      localStorage.setItem('@mydiary:initialized', 'true');
      localStorage.setItem('mydiary_theme_id', 'ocean');
      localStorage.setItem('@mydiary:students', ${JSON.stringify(JSON.stringify(seed.students))});
      localStorage.setItem('@mydiary:records', ${JSON.stringify(JSON.stringify(seed.records))});
      localStorage.setItem('@mydiary:weekly_plans', ${JSON.stringify(JSON.stringify(seed.weeklyPlans))});
      localStorage.setItem('@mydiary:rollback_snapshot', ${JSON.stringify(JSON.stringify(seed.rollbackSnapshot))});
    })();
  `;
}

function startStaticServer() {
  return new Promise((resolve, reject) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      const relPath = urlPath === '/' ? 'index.html' : urlPath.replace(/^\/+/, '');
      const fullPath = path.join(distDir, relPath);
      if (!fullPath.startsWith(distDir) || !fs.existsSync(fullPath)) {
        res.writeHead(404);
        res.end('Not Found');
        return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME_TYPES[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.on('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({ server, url: `http://127.0.0.1:${addr.port}/` });
    });
  });
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

function findLocalChromiumExecutable() {
  const candidates = process.platform === 'win32'
    ? [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
        'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
      ]
    : process.platform === 'darwin'
      ? [
          '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
          '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
        ]
      : ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/microsoft-edge'];

  return candidates.find((p) => fs.existsSync(p)) || null;
}

class SimpleCdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.ws.addEventListener('message', (event) => {
      const msg = JSON.parse(event.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) {
          reject(new Error(`${msg.error.message} (${msg.error.code})`));
        } else {
          resolve(msg.result || {});
        }
      }
    });
  }

  async connect() {
    if (this.ws.readyState === WebSocket.OPEN) return;
    await new Promise((resolve, reject) => {
      this.ws.addEventListener('open', resolve, { once: true });
      this.ws.addEventListener('error', (err) => reject(err.error || new Error('WebSocket error')), { once: true });
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  async evaluate(expression) {
    const res = await this.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || 'Runtime.evaluate exception');
    }
    return res.result ? res.result.value : undefined;
  }

  close() {
    try {
      this.ws.close();
    } catch (_) {}
  }
}

function saveValidatedPng(base64OrBuffer, outPath) {
  const buf = Buffer.isBuffer(base64OrBuffer)
    ? base64OrBuffer
    : Buffer.from(base64OrBuffer, 'base64');
  if (!buf || buf.length < 20000) {
    throw new Error(`캡처된 이미지 크기가 비정상적으로 작습니다 (${buf?.length || 0} bytes): ${outPath}`);
  }
  fs.writeFileSync(outPath, buf);
  console.log(`✅ 가이드 캡처 완료: ${path.relative(rootDir, outPath)} (${(buf.length / 1024).toFixed(1)} KB)`);
}

async function runGuideCaptureSequence(evalFn, screenshotFn, reloadFn) {
  fs.mkdirSync(guideDir, { recursive: true });
  const seed = buildSeedData();

  await evalFn(getSeedScript(seed));
  await reloadFn();
  await evalFn('document.fonts.ready');
  await sleep(700);

  const checkOverflow = async (label) => {
    const overflow = await evalFn('document.documentElement.scrollWidth > window.innerWidth');
    if (overflow) {
      throw new Error(`[${label}] 수평 오버플로우 감지됨`);
    }
  };

  // 1. 주간 시간표
  await checkOverflow('guide_weekly');
  saveValidatedPng(await screenshotFn(), path.join(guideDir, 'guide_weekly.png'));

  // 2. 수업 일지 탭
  await evalFn(`(() => {
    const tabs = Array.from(document.querySelectorAll('.nav-tab-btn'));
    const diaryTab = tabs.find((el) => el.textContent.includes('수업 일지'));
    if (diaryTab) diaryTab.click();
  })()`);
  await sleep(450);
  await evalFn(`(() => {
    const stuBtns = Array.from(document.querySelectorAll('.rail-student-item'));
    const minjunBtn = stuBtns.find((el) => el.textContent.includes('김민준'));
    if (minjunBtn) minjunBtn.click();
  })()`);
  await sleep(300);
  await evalFn(`(() => {
    const cards = document.querySelectorAll('.diary-item-card');
    if (cards.length > 0) cards[0].click();
  })()`);
  await sleep(450);
  await checkOverflow('guide_diary');
  saveValidatedPng(await screenshotFn(), path.join(guideDir, 'guide_diary.png'));

  // 3. 학생 관리 탭
  await evalFn(`(() => {
    const tabs = Array.from(document.querySelectorAll('.nav-tab-btn'));
    const stuTab = tabs.find((el) => el.textContent.includes('학생 관리'));
    if (stuTab) stuTab.click();
  })()`);
  await sleep(500);
  await checkOverflow('guide_students');
  saveValidatedPng(await screenshotFn(), path.join(guideDir, 'guide_students.png'));

  // 4. 백업 및 설정 탭
  await evalFn(`(() => {
    const tabs = Array.from(document.querySelectorAll('.nav-tab-btn'));
    const backupTab = tabs.find((el) => el.textContent.includes('백업'));
    if (backupTab) backupTab.click();
  })()`);
  await sleep(450);
  await checkOverflow('guide_backup');
  saveValidatedPng(await screenshotFn(), path.join(guideDir, 'guide_backup.png'));
}

async function captureWithCdp(url) {
  const exePath = findLocalChromiumExecutable();
  if (!exePath) {
    throw new Error('Playwright 및 로컬 Chrome/Edge 실행 파일이 모두 없어 캡처할 수 없습니다.');
  }

  const port = await getFreePort();
  const userDataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mydiary-cdp-capture-'));
  console.log(`🌐 로컬 브라우저 CDP 캡처 시작: ${path.basename(exePath)} (port ${port})`);

  const child = spawn(
    exePath,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      `--remote-debugging-port=${port}`,
      '--window-size=1360,860',
      '--force-device-scale-factor=1',
      `--user-data-dir=${userDataDir}`,
      url,
    ],
    { stdio: 'ignore', detached: false }
  );

  let client = null;
  try {
    let targetWsUrl = null;
    for (let i = 0; i < 40; i++) {
      try {
        const res = await fetch(`http://127.0.0.1:${port}/json/list`);
        if (res.ok) {
          const targets = await res.json();
          const pageTarget = targets.find((t) => t.type === 'page' && t.webSocketDebuggerUrl);
          if (pageTarget) {
            targetWsUrl = pageTarget.webSocketDebuggerUrl;
            break;
          }
        }
      } catch (_) {}
      await sleep(150);
    }

    if (!targetWsUrl) {
      throw new Error('CDP 디버깅 WebSocket 엔드포인트를 찾지 못했습니다.');
    }

    client = new SimpleCdpClient(targetWsUrl);
    await client.connect();
    await client.send('Page.enable');
    await client.send('Runtime.enable');
    await client.send('Emulation.setDeviceMetricsOverride', {
      width: 1360,
      height: 860,
      deviceScaleFactor: 1,
      mobile: false,
    });

    // 초기 페이지 로드 완료 대기
    for (let i = 0; i < 40; i++) {
      const ready = await client.evaluate('document.readyState === "complete" && !!document.querySelector(".nav-tab-btn")');
      if (ready) break;
      await sleep(150);
    }

    await runGuideCaptureSequence(
      (expr) => client.evaluate(expr),
      async () => {
        const res = await client.send('Page.captureScreenshot', { format: 'png' });
        return res.data;
      },
      async () => {
        await client.send('Page.reload', { ignoreCache: true });
        for (let i = 0; i < 40; i++) {
          const ready = await client.evaluate('document.readyState === "complete" && !!document.querySelector(".nav-tab-btn")');
          if (ready) break;
          await sleep(150);
        }
      }
    );
  } finally {
    if (client) client.close();
    try {
      child.kill();
    } catch (_) {}
    await sleep(300);
    try {
      fs.rmSync(userDataDir, { recursive: true, force: true });
    } catch (_) {}
  }
}

async function captureWithPlaywright(playwright, url, runVisualRegression) {
  const browser = await playwright.chromium.launch();
  try {
    const context = await browser.newContext({ viewport: { width: 1360, height: 860 } });
    const page = await context.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });

    await runGuideCaptureSequence(
      (expr) => page.evaluate(expr),
      () => page.screenshot({ type: 'png' }),
      () => page.reload({ waitUntil: 'networkidle' })
    );
    await context.close();
  } finally {
    await browser.close();
  }

  if (!runVisualRegression) return;

  fs.mkdirSync(outDir, { recursive: true });
  for (const engineName of ['chromium', 'webkit']) {
    const browserType = playwright[engineName];
    if (!browserType) continue;
    const vrBrowser = await browserType.launch();
    try {
      for (const themeId of ['ocean', 'dark']) {
        const context = await vrBrowser.newContext({ viewport: { width: 1360, height: 880 } });
        const page = await context.newPage();
        await page.addInitScript((theme) => {
          localStorage.setItem('mydiary_theme_id', theme);
          localStorage.setItem('@mydiary:initialized', 'true');
        }, themeId);
        await page.goto(url, { waitUntil: 'networkidle' });
        await page.evaluate(() => document.fonts.ready);

        const hasHorizontalOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth
        );
        if (hasHorizontalOverflow) {
          throw new Error(`[${engineName}/${themeId}] 수평 오버플로우 감지됨`);
        }

        const outFile = path.join(outDir, `weekly_${engineName}_${themeId}.png`);
        await page.screenshot({ path: outFile });
        console.log(`✅ 시각 회귀 통과: ${path.relative(rootDir, outFile)}`);
        await context.close();
      }
    } finally {
      await vrBrowser.close();
    }
  }
}

async function main() {
  if (!fs.existsSync(path.join(distDir, 'index.html'))) {
    console.error('❌ dist/index.html이 없습니다. 먼저 `npm run build`를 실행하세요.');
    process.exit(1);
  }

  const runVisualRegression = process.argv.includes('--visual-regression');
  let playwright = null;
  try {
    playwright = require('playwright');
  } catch (_) {}

  const { server, url } = await startStaticServer();
  try {
    if (playwright) {
      await captureWithPlaywright(playwright, url, runVisualRegression);
    } else {
      await captureWithCdp(url);
    }
  } finally {
    server.close();
  }
}

main().catch((err) => {
  console.error('❌ 가이드 스크린샷 캡처 실패:', err);
  process.exit(1);
});
