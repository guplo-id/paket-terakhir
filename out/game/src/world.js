// Game state and rules for PAKET TERAKHIR.
// A point-and-click night shift: take 3 parcels at the hub, cross the rainy
// gang, and deliver them before dawn (05:00). Pure logic — no drawing here.
import {
  DAWN_SECONDS,
  PARCEL_PAY,
  RAIN_NAMES,
  clockString,
  dawnCountdown,
  rupiah,
} from './config.js';
import { sfx } from './audio.js';

export const SCENES = ['hub', 'street', 'sariDoor', 'sariRoom', 'darsoDoor', 'warung'];
export const SCENE_NAMES = {
  hub: 'GUDANG HUB — 03:30',
  street: 'GANG MELATI — HUJAN',
  sariDoor: 'RUMAH BU SARI',
  sariRoom: 'RUANG TAMU BU SARI',
  darsoDoor: 'RUMAH PAK DARSO',
  warung: 'WARUNG BU TINI',
};

export const ITEMS = {
  tas: { name: 'Tas Paket', desc: 'Tas kurir berisi paket malam ini.' },
  senter: { name: 'Senter', desc: 'Senter tangan. Butuh baterai.' },
  baterai: { name: 'Baterai AA', desc: 'Baterai baru, masih segel.' },
  lakban: { name: 'Lakban', desc: 'Untuk menyegel paket dari hujan.' },
  kunci: { name: 'Kunci Bu Sari', desc: 'Kunci pintu Bu Sari — dari bawah pot.' },
  ikan: { name: 'Ikan Asin', desc: 'Kesukaan Mochi. Kucing ingat kebaikan.' },
  senterNyala: { name: 'Senter Menyala', desc: 'Senter + baterai. Terang!' },
  koin: { name: 'Koin Keberuntungan', desc: 'Pemberian Mochi. “Meong.”' },
};

const VERB_LABELS = { look: 'LIHAT', use: 'PAKAI', talk: 'BICARA' };

export function createWorld(random) {
  const state = freshState();
  state.random = random;
  return state;
}

function freshState() {
  return {
    screen: 'title',
    scene: 'hub',
    elapsed: 0,
    dawnIn: DAWN_SECONDS,
    cod: 0,
    delivered: { A: false, B: false, C: false },
    tasCount: 0,
    inventory: [],
    selected: null,
    verb: 'use',
    flags: {
      gateOpen: false,
      talkedBudi: false,
      talkedRT: false,
      keyFound: false,
      roomLit: false,
      lampOn: false,
      fedMochi: false,
      shortcut: false,
      darsoDone: false,
      gotIkan: false,
      gerobakSeen: false,
    },
    dialogue: null,
    decision: null,
    popup: null,
    popups: [],
    rain: 1,
    rainClock: 0,
    patience: 3,
    journal: [],
    courier: { x: 512, y: 430, tx: 512, ty: 430, face: 1 },
    lightning: 0,
    thunderIn: 18,
    stars: 0,
    score: 0,
    best: 0,
    muted: false,
    showStrip: false,
    hintText: '',
    log: [],
    random: null,
    rainDrops: [],
    time: 0,
  };
}

export function resetWorld(state) {
  const random = state.random;
  const best = state.best;
  Object.assign(state, freshState());
  state.random = random;
  state.best = best;
}

// ---------- inventory helpers ----------

export function hasItem(state, id) {
  return state.inventory.includes(id);
}
export function giveItem(state, id) {
  if (!hasItem(state, id)) state.inventory.push(id);
}
export function takeItem(state, id) {
  state.inventory = state.inventory.filter((i) => i !== id);
  if (state.selected === id) state.selected = null;
}
export function parcelsLeft(state) {
  return ['A', 'B', 'C'].filter((p) => !state.delivered[p]).length;
}

// ---------- feedback ----------

export function say(state, speaker, color, lines, onDone) {
  state.dialogue = { speaker, color, lines, idx: 0, onDone: onDone || null };
  sfx.talk();
}
export function narrate(state, lines, onDone) {
  say(state, '', '#8fa3c0', lines, onDone);
}
export function advanceDialogue(state) {
  const d = state.dialogue;
  if (!d) return false;
  if (d.idx < d.lines.length - 1) {
    d.idx += 1;
    sfx.click();
    return true;
  }
  state.dialogue = null;
  const done = d.onDone;
  if (done) done();
  return true;
}
export function addPopup(state, text, x, y) {
  state.popups.push({ text, x, y, t: 0 });
  sfx.coin();
}
export function addJournal(state, text) {
  if (!state.journal.includes(text)) state.journal.push(text);
}
export function spendTime(state, seconds, why) {
  state.dawnIn = Math.max(0, state.dawnIn - seconds);
  if (why) state.log.push(`${why}: -${seconds} dtk`);
}
export function gainCod(state, amount, x, y) {
  state.cod += amount;
  addPopup(state, `+${rupiah(amount)} TERKIRIM ✓`, x, y);
}

// ---------- combining ----------

export function tryCombine(state, a, b) {
  const pair = [a, b].sort().join('+');
  if (pair === 'baterai+senter') {
    takeItem(state, 'senter');
    takeItem(state, 'baterai');
    giveItem(state, 'senterNyala');
    state.selected = 'senterNyala';
    addJournal(state, 'Senter + baterai = cahaya');
    narrate(state, [
      'Klik! Senter menyala terang.',
      'Sekarang ruangan gelap bukan masalah lagi.',
    ]);
    sfx.pickup();
    return true;
  }
  narrate(state, ['Dua benda itu tidak cocok digabung.']);
  return false;
}

// ---------- scene travel ----------

export function goScene(state, scene, cost = 6) {
  state.scene = scene;
  state.dialogue = null;
  state.decision = null;
  state.selected = null;
  state.courier.x = 512;
  state.courier.tx = 512;
  if (cost > 0) spendTime(state, cost, `Jalan ke ${SCENE_NAMES[scene]}`);
  sfx.click();
}

// ---------- delivery ----------

function deliver(state, parcel, x, y) {
  state.delivered[parcel] = true;
  state.tasCount -= 1;
  gainCod(state, PARCEL_PAY[parcel], x, y);
  addJournal(state, `Paket ${parcel} terkirim — ${rupiah(PARCEL_PAY[parcel])}`);
  if (parcelsLeft(state) === 0) {
    finishShift(state, true);
  }
}

export function finishShift(state, won) {
  // Ending the shift closes any open dialogue or decision first.
  state.dialogue = null;
  state.decision = null;
  if (won) {
    state.score = state.cod + Math.round(state.dawnIn) * 10 + state.patience * 500;
    state.stars = state.dawnIn >= 120 ? 3 : state.dawnIn >= 60 ? 2 : 1;
    state.screen = 'win';
    sfx.win();
  } else {
    state.score = state.cod;
    state.stars = 0;
    state.screen = 'lose';
    sfx.lose();
  }
  if (state.score > state.best) state.best = state.score;
}

// ---------- hotspot actions ----------
// Each hotspot: { id, label, x, y, w, h, when?, look, use, talk }
// `when` hides it. Handlers receive (state) and may open dialogue, move,
// give items, or open the decision modal.

function hotspot(id, label, x, y, w, h, actions) {
  return { id, label, x, y, w, h, ...actions };
}

export function hotspotsFor(state) {
  const f = state.flags;
  switch (state.scene) {
    case 'hub':
      return [
        hotspot('rak', 'Rak Paket', 80, 150, 220, 180, {
          look: (s) => narrate(s, ['Rak penuh paket. Tiga paket malam ini sudah disiapkan — atas nama Fajar.']),
          use: (s) => {
            if (s.tasCount > 0) { narrate(s, ['Tas paket sudah di pundakmu. Tiga paket, satu malam.']); return; }
            s.tasCount = 3;
            giveItem(s, 'tas');
            addJournal(s, 'Ambil 3 paket di gudang');
            addJournal(s, 'Tanya Satpam Budi soal gerbang');
            narrate(s, ['Tas paket naik ke pundak. Beratnya pas — 3 paket: Bu Sari, Pak Darso, Bu Tini.']);
            sfx.pickup();
          },
          talk: (s) => narrate(s, ['Rak tidak menjawab. Rak memang begitu.']),
        }),
        hotspot('senter', 'Senter', 330, 205, 100, 80, {
          when: (s) => !hasItem(s, 'senter') && !hasItem(s, 'senterNyala'),
          look: (s) => narrate(s, ['Senter tangan, agak penyok. Masih bisa menyala — kalau ada baterai.']),
          use: (s) => { giveItem(s, 'senter'); narrate(s, ['Senter masuk saku. Tinggal cari baterai.']); sfx.pickup(); },
        }),
        hotspot('baterai', 'Baterai AA', 450, 230, 90, 70, {
          when: (s) => !hasItem(s, 'baterai') && !hasItem(s, 'senterNyala'),
          look: (s) => narrate(s, ['Baterai AA baru, masih segel. Pas untuk senter.']),
          use: (s) => { giveItem(s, 'baterai'); narrate(s, ['Baterai masuk saku.']); sfx.pickup(); },
        }),
        hotspot('lakban', 'Lakban', 560, 200, 95, 70, {
          when: (s) => !hasItem(s, 'lakban'),
          look: (s) => narrate(s, ['Lakban cokelat. Kalau hujan deras, paket harus disegel.']),
          use: (s) => { giveItem(s, 'lakban'); narrate(s, ['Lakban masuk tas. Hujan tidak akan merusak paket.']); sfx.pickup(); },
        }),
        hotspot('mochi', 'Mochi si Kucing', 700, 330, 120, 110, {
          look: (s) => narrate(s, ['Mochi, kucing gudang. Matanya mengikutimu — ia ingat siapa yang baik padanya.']),
          talk: (s) => {
            if (hasItem(s, 'ikan')) {
              takeItem(s, 'ikan');
              f.fedMochi = true;
              f.shortcut = true;
              giveItem(s, 'koin');
              state.patience = Math.min(3, state.patience + 1);
              addJournal(s, 'Beri Mochi ikan — ia ingat kebaikan');
              say(s, 'Mochi 🐾', '#f59e0b', [
                'Mrrp! (Mochi melahap ikan asin itu, lalu menggesekkan kepala ke kakimu.)',
                '(Ia berlari ke lorong belakang dan menoleh — jalan pintas ke warung terbuka. Kucing memang ingat.)',
                '(Di bawah kakimu: sebuah koin keberuntungan.)',
              ]);
              sfx.pickup();
            } else if (f.fedMochi) {
              say(s, 'Mochi 🐾', '#f59e0b', ['Mrrp. (Mochi mengedip pelan. Jalan pintas itu tetap terbuka untukmu.)']);
            } else {
              say(s, 'Mochi 🐾', '#f59e0b', ['Mrrp? (Mochi menatap tasmu… lalu perutnya. Ia lapar. Ikan asin, mungkin?)']);
            }
          },
          use: (s) => {
            if (hasItem(s, 'ikan')) hotspotsFor(s).find((h) => h.id === 'mochi').talk(s);
            else narrate(s, ['Mochi menghindar pelan. Ia mau ikan, bukan elusan.']);
          },
        }),
        hotspot('budi', 'Satpam Budi', 855, 170, 115, 270, {
          look: (s) => narrate(s, ['Satpam Budi, penjaga gudang. Seragamnya rapi meski jam 3 pagi.']),
          talk: (s) => {
            f.talkedBudi = true;
            if (s.tasCount === 0) {
              say(s, 'Satpam Budi', '#7dd3fc', [
                'Malam, Fajar. Gerbang baru kubuka kalau tas paket sudah di pundakmu.',
                'Tiga paket malam ini — jangan sampai ada yang ketinggalan di rak.',
              ]);
            } else if (!f.gateOpen) {
              f.gateOpen = true;
              addJournal(s, 'Gerbang dibuka Satpam Budi');
              say(s, 'Satpam Budi', '#7dd3fc', [
                'Nah, begitu. Tas di pundak, semangat di dada.',
                'Hujan deras di luar. Gerbang kubuka — hati-hati di Gang Melati, jalannya licin.',
                '(Budi mengingatmu menolongnya mendorong motor mogok kemarin. Ia tersenyum.)',
              ]);
              sfx.pickup();
            } else {
              say(s, 'Satpam Budi', '#7dd3fc', ['Gerbang sudah terbuka. Subuh tinggal sebentar — cepat, tapi selamat.']);
            }
          },
          use: (s) => hotspotsFor(s).find((h) => h.id === 'budi').talk(s),
        }),
        hotspot('pintu', 'Pintu Gerbang →', 30, 350, 120, 130, {
          look: (s) => narrate(s, ['Gerbang besi gudang. Di baliknya: Gang Melati, hujan, dan tiga alamat.']),
          use: (s) => {
            if (s.tasCount === 0) {
              say(s, 'Satpam Budi', '#7dd3fc', ['Eh, tas paketmu dulu. Tanpa tas, kamu cuma orang kehujanan.']);
              return;
            }
            if (!f.gateOpen) {
              say(s, 'Satpam Budi', '#7dd3fc', ['Gerbangnya masih kukunci. Sini dulu, ngobrol sebentar.']);
              return;
            }
            goScene(s, 'street');
          },
        }),
      ];
    case 'street':
      return [
        hotspot('rumahSari', 'Rumah Bu Sari', 60, 140, 200, 290, {
          look: (s) => narrate(s, ['Rumah Bu Sari: jendela gelap, pot bunga di teras. Lampunya mati — entah tidur atau hemat listrik.']),
          use: (s) => goScene(s, 'sariDoor'),
        }),
        hotspot('rumahDarso', 'Rumah Pak Darso', 300, 140, 200, 290, {
          look: (s) => narrate(s, ['Rumah Pak Darso: pagar tinggi, bel berkarat. Katanya ia mudah marah kalau dibangunkan.']),
          use: (s) => goScene(s, 'darsoDoor'),
        }),
        hotspot('pakRT', 'Pak RT', 540, 220, 100, 210, {
          look: (s) => narrate(s, ['Pak RT berdiri di bawah lampu jalan, payung di tangan. Ia kenal semua orang di gang ini.']),
          talk: (s) => {
            if (s.flags.rain === 2) {
              say(s, 'Pak RT', '#a7f3d0', ['Badai begini jangan ngobrol di jalan, Nak. Berteduh dulu — nanti hujannya reda.']);
              return;
            }
            f.talkedRT = true;
            addJournal(s, 'Kunci Bu Sari di bawah pot bunga');
            say(s, 'Pak RT', '#a7f3d0', [
              'Fajar! Bu Sari itu tidurnya nyenyak — pintunya dikunci, kuncinya di bawah pot bunga teras.',
              'Pak Darso? Jangan diketuk keras-keras. Orangnya baik, tapi kalau dibangunkan… yah, kau tahu sendiri.',
              'Oh, dan warung Bu Tini masih buka. Ia menunggu paketnya.',
            ]);
          },
          use: (s) => hotspotsFor(s).find((h) => h.id === 'pakRT').talk(s),
        }),
        hotspot('gerobak', 'Gerobak', 660, 330, 100, 100, {
          look: (s) => {
            f.gerobakSeen = true;
            narrate(s, ['Gerobak bakso kosong, ditutup terpal. Di bawahnya ada genangan yang memantulkan lampu jalan.']);
          },
          use: (s) => narrate(s, ['Terpalnya berat dan basah. Tidak ada yang perlu diambil di sini.']),
        }),
        hotspot('warung', 'Warung Bu Tini →', 780, 180, 200, 250, {
          look: (s) => narrate(s, ['Warung Bu Tini: lampu kuning hangat, uap dari panci. Satu-satunya tempat terang di gang ini.']),
          use: (s) => goScene(s, 'warung'),
        }),
        hotspot('pintas', 'Jalan Pintas →', 880, 60, 120, 46, {
          when: (s) => s.flags.shortcut,
          look: (s) => narrate(s, ['Lorong belakang yang ditunjukkan Mochi. Lewat sini, warung tinggal selangkah.']),
          use: (s) => { goScene(s, 'warung', 0); narrate(s, ['Lorong belakang Mochi — cepat dan kering. Kucing memang tahu jalan.']); },
        }),
        hotspot('hub', '← Kembali ke Hub', 12, 86, 130, 46, {
          look: (s) => narrate(s, ['Gudang hub — kalau ada yang ketinggalan, balik sebentar.']),
          use: (s) => goScene(s, 'hub'),
        }),
      ];
    case 'sariDoor':
      return [
        hotspot('pintuSari', 'Pintu Bu Sari', 400, 120, 220, 340, {
          look: (s) => narrate(s, [s.flags.keyFound ? 'Pintu kayu Bu Sari. Kuncinya sudah di tanganmu.' : 'Pintu kayu terkunci. Tidak ada bel — hanya ketukan.']),
          use: (s) => {
            if (hasItem(s, 'kunci')) {
              goScene(s, 'sariRoom', 0);
              narrate(s, ['Klek. Pintu terbuka — di dalam gelap gulita.']);
            } else {
              sfx.locked();
              narrate(s, ['Terkunci. Pak RT bilang kuncinya di bawah pot bunga teras.']);
            }
          },
        }),
        hotspot('pot', 'Pot Bunga', 300, 380, 90, 80, {
          when: (s) => !s.flags.keyFound,
          look: (s) => narrate(s, ['Pot bunga basah. Ada sesuatu mengilap di bawahnya…']),
          use: (s) => {
            s.flags.keyFound = true;
            giveItem(s, 'kunci');
            addJournal(s, 'Kunci Bu Sari di bawah pot bunga');
            narrate(s, ['Di bawah pot: kunci kecil berkarat. Kunci Bu Sari!']);
            sfx.pickup();
          },
        }),
        hotspot('jendela', 'Jendela', 650, 180, 130, 120, {
          look: (s) => narrate(s, ['Dari jendela: ruang tamu gelap. Bu Sari pasti tidur di kursi goyangnya.']),
          use: (s) => narrate(s, ['Jendelanya terkunci dari dalam. Lewat pintu saja.']),
        }),
        hotspot('kembali', '← Gang Melati', 12, 86, 150, 46, {
          use: (s) => goScene(s, 'street'),
        }),
      ];
    case 'sariRoom':
      return [
        hotspot('buSari', 'Bu Sari', 470, 190, 140, 250, {
          look: (s) => {
            if (!s.flags.roomLit) { narrate(s, ['Gelap. Ada sosok di kursi goyang — tapi kau butuh cahaya untuk memastikan.']); return; }
            narrate(s, ['Bu Sari di kursi goyang, selimut di lutut. Ia tersenyum begitu melihat tas paketmu.']);
          },
          use: (s) => {
            if (s.delivered.A) { say(s, 'Bu Sari', '#fbcfe8', ['Terima kasih, Nak. Paketnya sudah sampai. Subuh-subuh begini masih kerja… hati-hati pulang.']); return; }
            if (!s.flags.roomLit) {
              narrate(s, ['Terlalu gelap untuk mengantar paket. Nyalakan senter (gabung senter + baterai) atau lampu dinding.']);
              return;
            }
            say(s, 'Bu Sari', '#fbcfe8', [
              'Oh, paketku! Sudah kutunggu dari sore.',
              'Ini COD-nya, Nak — pas, kuhitung sendiri. Terima kasih sudah datang meski hujan.',
              '(Bu Sari membayar tunai di tempat.)',
            ], () => deliver(s, 'A', 540, 220));
          },
          talk: (s) => hotspotsFor(s).find((h) => h.id === 'buSari').use(s),
        }),
        hotspot('meja', 'Meja Tamu', 200, 320, 160, 120, {
          look: (s) => {
            addJournal(s, 'Bu Sari menunggu paket sejak sore');
            narrate(s, ['Di meja: segelas teh yang sudah dingin dan secarik kertas — “Paket: 1. Ditunggu sejak sore.”']);
          },
          use: (s) => narrate(s, ['Tehnya sudah dingin. Biar saja — itu teh Bu Sari.']),
        }),
        hotspot('lampu', 'Lampu Dinding', 700, 140, 120, 120, {
          look: (s) => narrate(s, ['Sakelar lampu dinding. Lampunya masih bagus — tinggal dinyalakan.']),
          use: (s) => {
            if (s.flags.lampOn) { narrate(s, ['Lampunya sudah menyala.']); return; }
            s.flags.lampOn = true;
            s.flags.roomLit = true;
            narrate(s, ['Klik — lampu menyala. Ruang tamu Bu Sari terlihat: kursi goyang, meja, dan Bu Sari sendiri.']);
            sfx.pickup();
          },
        }),
        hotspot('kembali', '← Pintu Keluar', 852, 60, 160, 46, {
          use: (s) => goScene(s, 'sariDoor'),
        }),
      ];
    case 'darsoDoor':
      return [
        hotspot('pintuDarso', 'Pintu Pak Darso', 400, 120, 220, 340, {
          look: (s) => narrate(s, ['Pintu besi Pak Darso. Di sampingnya ada bel — dan teras kecil beratap, cukup untuk satu paket.']),
          use: (s) => {
            if (s.delivered.B) { narrate(s, ['Paket Pak Darso sudah terkirim. Pintunya tertutup rapat.']); return; }
            if (s.tasCount === 0) { narrate(s, ['Tidak ada paket untuk Pak Darso di tasmu.']); return; }
            openDarsoDecision(s);
          },
        }),
        hotspot('bel', 'Bel Pintu', 640, 220, 60, 80, {
          look: (s) => narrate(s, ['Bel berkarat. Sekali pencet, seisi rumah terbangun.']),
          use: (s) => {
            if (s.delivered.B) { narrate(s, ['Sudah terkirim — jangan bangunkan Pak Darso lagi.']); return; }
            knockDarso(s);
          },
        }),
        hotspot('teras', 'Teras', 660, 380, 200, 90, {
          look: (s) => narrate(s, ['Teras beratap. Paket bisa ditinggal di sini — kalau disegel dari hujan.']),
          use: (s) => {
            if (s.delivered.B) { narrate(s, ['Teras sudah kosong. Paketnya aman di dalam.']); return; }
            if (s.tasCount === 0) { narrate(s, ['Tidak ada paket untuk Pak Darso di tasmu.']); return; }
            leaveOnPorch(s);
          },
        }),
        hotspot('kembali', '← Gang Melati', 12, 86, 150, 46, {
          use: (s) => goScene(s, 'street'),
        }),
      ];
    case 'warung':
      return [
        hotspot('buTini', 'Bu Tini', 420, 200, 140, 240, {
          look: (s) => narrate(s, ['Bu Tini di balik etalase, mengaduk panci. Warungnya tidak pernah benar-benar tidur.']),
          talk: (s) => {
            if (s.delivered.C) {
              say(s, 'Bu Tini', '#fde68a', ['Paketnya sudah sampai, Nak. Warungku aman. Mampir lagi kalau lapar — teh hangat gratis untuk kurir.']);
              return;
            }
            say(s, 'Bu Tini', '#fde68a', [
              'Fajar! Paketku akhirnya datang. Sini, Nak.',
              'Di sini hujan tidak masuk — etalaseku kuat. Bayar COD sekarang, ya.',
            ], () => {
              if (!s.flags.gotIkan) {
                s.flags.gotIkan = true;
                giveItem(s, 'ikan');
                say(s, 'Bu Tini', '#fde68a', [
                  'Ini, bawa ikan asin satu. Untuk Mochi, kucing gudang itu — ia suka mengintip warungku.',
                  '(Ikan asin masuk tas. Mochi pasti senang.)',
                ], () => deliver(s, 'C', 490, 220));
              } else {
                deliver(s, 'C', 490, 220);
              }
            });
          },
          use: (s) => hotspotsFor(s).find((h) => h.id === 'buTini').talk(s),
        }),
        hotspot('etalase', 'Etalase', 180, 280, 200, 140, {
          look: (s) => narrate(s, ['Etalase: gorengan hangat, kerupuk, dan permen. Semua tertata rapi di balik kaca.']),
          use: (s) => narrate(s, ['Bukan waktunya jajan — paket dulu, gorengan belakangan.']),
        }),
        hotspot('panci', 'Panci Uap', 600, 300, 160, 120, {
          look: (s) => narrate(s, ['Panci besar mengepul. Bau soto hangat melawan dinginnya hujan.']),
          use: (s) => narrate(s, ['Jangan dipegang — panas. Tapi uapnya menghangatkan tangan.']),
        }),
        hotspot('kembali', '← Gang Melati', 12, 86, 150, 46, {
          use: (s) => goScene(s, 'street'),
        }),
      ];
    default:
      return [];
  }
}

// ---------- the decision moment (the gap none of the dissected entries shows) ----------

function openDarsoDecision(state) {
  const hasTape = hasItem(state, 'lakban');
  state.decision = {
    title: 'PINTU PAK DARSO — KEPUTUSAN',
    body: 'Pak Darso tidur di dalam. Paket B ada di tasmu. Hujan di luar makin deras. Bagaimana kamu mengantarnya?',
    choices: [
      {
        id: 'ketuk',
        label: 'KETUK PINTU',
        sub: 'Cepat — ia langsung membayar. Tapi ia marah dibangunkan: kesabaran −1, waktu −15 dtk.',
        apply: (s) => knockDarso(s),
      },
      {
        id: 'teras',
        label: 'TINGGALKAN DI TERAS',
        sub: hasTape
          ? 'Aman — segel dengan lakban, ia bayar saat bangun. Tanpa ribut, tanpa kehilangan waktu.'
          : 'RISIKO: hujan bisa merusak paket tanpa lakban. Cari lakban dulu di gudang!',
        disabled: !hasTape,
        apply: (s) => leaveOnPorch(s),
      },
    ],
  };
  sfx.talk();
}

function knockDarso(state) {
  state.decision = null;
  state.patience = Math.max(0, state.patience - 1);
  spendTime(state, 15, 'Pak Darso mengomel 15 detik');
  say(state, 'Pak Darso', '#fca5a5', [
    'SIAPA?! Jam segini mengetuk pintu orang?!',
    '…Oh. Paketku. Hmph. Ini uangnya — pas. Lain kali ketuknya pelan-pelan, Nak.',
    '(Ia membayar tunai, lalu pintu dibanting. Kesabaran warga berkurang — tapi paket TERKIRIM.)',
  ], () => deliver(state, 'B', 510, 200));
}

function leaveOnPorch(state) {
  state.decision = null;
  if (!hasItem(state, 'lakban')) {
    narrate(state, ['Tanpa lakban, hujan deras akan merusak paket di teras. Cari lakban dulu — ada di gudang.']);
    sfx.locked();
    return;
  }
  takeItem(state, 'lakban');
  say(state, 'Pak Darso', '#fca5a5', [
    '(Keesokan paginya, Pak Darso menemukan paket tersegel rapi di teras — dan membayar lewat transfer.)',
    '“Kurir semalam rapi sekali…” gumamnya. Paket 2 dari 3 — TERKIRIM, tanpa membangunkan siapa pun.',
  ], () => deliver(state, 'B', 760, 400));
}

// ---------- verbs, hints, clicks ----------

export function verbLabel(state) {
  return VERB_LABELS[state.verb];
}

export function hintFor(state) {
  if (state.screen !== 'play') return '';
  if (state.tasCount === 0) return 'Ambil tas paket di rak gudang — lalu bicara dengan Satpam Budi.';
  if (!state.flags.gateOpen) return 'Bicara dengan Satpam Budi untuk membuka gerbang.';
  if (state.scene === 'street' && !state.flags.talkedRT) return 'Pak RT di bawah lampu jalan tahu banyak soal gang ini.';
  if (!state.delivered.A && !hasItem(state, 'kunci') && !state.flags.keyFound) return 'Pintu Bu Sari terkunci — kuncinya di bawah pot bunga.';
  if (!state.delivered.A && !state.flags.roomLit) return 'Ruang Bu Sari gelap — gabung SENTER + BATERAI, atau nyalakan lampu dinding.';
  if (!state.delivered.B) return 'Pak Darso: ketuk pintu, atau titip di teras (butuh lakban).';
  if (!state.delivered.C) return 'Warung Bu Tini masih buka — ia menunggu paketnya.';
  return 'Semua paket terkirim! Subuh hampir tiba.';
}

export function showHint(state) {
  const hint = hintFor(state);
  state.hintText = hint;
  narrate(state, [`💡 HINT: ${hint}`]);
}

export function visibleHotspots(state) {
  return hotspotsFor(state).filter((h) => !h.when || h.when(state));
}

/** Resolve a click on a hotspot with the current verb. */
export function clickHotspot(state, hs) {
  if (state.dialogue) return;
  if (state.decision) return;
  const verb = state.verb;
  const action = hs[verb] || hs.use;
  if (action) action(state);
  // Courier strolls toward the clicked spot.
  state.courier.tx = Math.min(980, Math.max(40, hs.x + hs.w / 2));
  state.courier.ty = 452;
}

/** One fixed step of the world (called at 60 Hz while playing). */
export function stepWorld(state, dt) {
  state.time += dt;
  if (state.screen !== 'play') return;
  state.elapsed += dt;
  state.dawnIn = Math.max(0, state.dawnIn - dt);
  if (state.dawnIn <= 0) {
    finishShift(state, false);
    return;
  }
  // Rain drifts and changes every ~25 s.
  state.rainClock += dt;
  if (state.rainClock > 25) {
    state.rainClock = 0;
    state.rain = state.random ? state.random.pick([0, 1, 1, 2]) : (state.rain + 1) % 3;
  }
  // Lightning in a storm.
  if (state.rain === 2) {
    state.thunderIn -= dt;
    if (state.thunderIn <= 0) {
      state.thunderIn = 14 + (state.random ? state.random.next() * 10 : 5);
      state.lightning = 0.25;
      sfx.thunder();
    }
  }
  if (state.lightning > 0) state.lightning = Math.max(0, state.lightning - dt);
  // Courier stroll.
  const c = state.courier;
  const dx = c.tx - c.x;
  if (Math.abs(dx) > 2) {
    c.x += Math.sign(dx) * Math.min(Math.abs(dx), 140 * dt);
    c.face = dx > 0 ? 1 : -1;
  }
  // Popups fade.
  for (const p of state.popups) p.t += dt;
  state.popups = state.popups.filter((p) => p.t < 2.2);
  // Rain drops recycle (visual state, kept here so shots are deterministic).
  if (state.rainDrops.length === 0 && state.random) {
    for (let i = 0; i < 90; i += 1) {
      state.rainDrops.push({
        x: state.random.range(0, 1024),
        y: state.random.range(0, 576),
        l: state.random.range(10, 22),
        s: state.random.range(380, 620),
      });
    }
  }
  for (const d of state.rainDrops) {
    d.y += d.s * dt;
    d.x -= d.s * 0.18 * dt;
    if (d.y > 576) {
      d.y = -20;
      d.x = state.random ? state.random.range(0, 1100) : d.x;
    }
  }
}

export function statusLine(state) {
  if (state.screen === 'title') return 'Paket Terakhir. Klik MULAI SHIFT atau tekan Spasi.';
  if (state.screen === 'win') return `Terkirim 3/3. Total ${rupiah(state.cod)}. Skor ${state.score}.`;
  if (state.screen === 'lose') return `Subuh tiba. ${3 - parcelsLeft(state)}/3 terkirim. Coba lagi.`;
  return `${SCENE_NAMES[state.scene]} · ${clockString(state.elapsed)} · Subuh ${dawnCountdown(state.dawnIn)} · ${rupiah(state.cod)} · ${3 - parcelsLeft(state)}/3 terkirim`;
}
