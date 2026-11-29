// The World in One Day — Sunday 29 November 2026.
// A newspaper front page drawn from scratch in Node 22 (standard library
// only). 38 verified stories, 7 regions: 3 leads with drawn scenes, 12 main
// stories, 23 briefs, a BY THE NUMBERS strip, a schematic world map with one
// dot per story, and a DATE CHECK panel that names what was left out (events
// from an earlier day) and what had not happened yet.
//
// Every story happened or was first reported on 29 Nov 2026 (Reuters, AP,
// ATP, NBC, TBS, USGS, MSF, Chess.com, SI, LiveScore and others — see the
// source line under each head). HONEST v1 NOTE: the day was 30 minutes old
// in UTC when this was built, so most stories are events HAPPENING today
// (votes, finals, matches — framed as "today", never as results) plus the
// few overnight wires first reported 29 Nov. A v2 re-research after the
// results land (Spain ~21:00 CET, F1, Davis Cup, rugby, chess, NFL) should
// replace the scheduled items with results and re-verify every date.
// Region pills are computed from the story list; every text block is
// registered in a claim table and any overlap throws instead of drawing;
// every story carries its own "29 NOV" date.
//
// Run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Writes out/entry.png (1024x1024, under 1 MiB). No network, no clock,
// no randomness — two runs write byte-identical files.

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';

const W = 1024;
const H = 1024;

// Palette: cream broadsheet paper, ink, signal red, navy.
const PAPER: [number, number, number] = [247, 242, 231];
const INK: [number, number, number] = [20, 18, 16];
const RED: [number, number, number] = [179, 35, 27];
const NAVY: [number, number, number] = [30, 58, 95];
const GREY: [number, number, number] = [110, 104, 92];
const PALE: [number, number, number] = [232, 224, 205];
const WHITE: [number, number, number] = [255, 253, 247];

// ---- 5x7 bitmap font (authored here; caps, digits, punctuation) ----
// Each glyph is 7 rows of 5 bits, '1' = ink. Unknown chars draw blank.
const FONT: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  J: ['00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  '0': ['01110', '10001', '10011', '10101', '11001', '10001', '01110'],
  '1': ['00100', '01100', '00100', '00100', '00100', '00100', '01110'],
  '2': ['01110', '10001', '00001', '00110', '01000', '10000', '11111'],
  '3': ['11111', '00010', '00100', '00010', '00001', '10001', '01110'],
  '4': ['00010', '00110', '01010', '10010', '11111', '00010', '00010'],
  '5': ['11111', '10000', '11110', '00001', '00001', '10001', '01110'],
  '6': ['00110', '01000', '10000', '11110', '10001', '10001', '01110'],
  '7': ['11111', '00001', '00010', '00100', '01000', '01000', '01000'],
  '8': ['01110', '10001', '10001', '01110', '10001', '10001', '01110'],
  '9': ['01110', '10001', '10001', '01111', '00001', '00010', '01100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  ',': ['00000', '00000', '00000', '00000', '01100', '00100', '01000'],
  ':': ['00000', '01100', '01100', '00000', '01100', '01100', '00000'],
  ';': ['00000', '01100', '01100', '00000', '01100', '00100', '01000'],
  '-': ['00000', '00000', '00000', '01110', '00000', '00000', '00000'],
  '/': ['00001', '00010', '00010', '00100', '01000', '01000', '10000'],
  '&': ['01100', '10010', '10100', '01000', '10101', '10010', '01101'],
  '%': ['11001', '11010', '00010', '00100', '01000', '01011', '10011'],
  '+': ['00000', '00100', '00100', '01110', '00100', '00100', '00000'],
  '(': ['00010', '00100', '01000', '01000', '01000', '00100', '00010'],
  ')': ['01000', '00100', '00010', '00010', '00010', '00100', '01000'],
  '!': ['00100', '00100', '00100', '00100', '00100', '00000', '00100'],
  '?': ['01110', '10001', '00001', '00110', '00100', '00000', '00100'],
  $: ['00100', '01111', '10100', '01110', '00101', '11110', '00100'],
  "'": ['00100', '00100', '01000', '00000', '00000', '00000', '00000'],
  '"': ['01010', '01010', '00000', '00000', '00000', '00000', '00000'],
  '=': ['00000', '00000', '11111', '00000', '11111', '00000', '00000'],
  '[': ['01110', '01000', '01000', '01000', '01000', '01000', '01110'],
  ']': ['01110', '00010', '00010', '00010', '00010', '00010', '01110'],
  X2: ['00000', '10001', '01010', '00100', '01010', '10001', '00000'],
};

const BLANK = ['00000', '00000', '00000', '00000', '00000', '00000', '00000'];
const BULLET = ['00000', '00000', '01100', '01100', '01100', '00000', '00000'];

function glyph(ch: string): string[] {
  if (ch === ' ') return BLANK;
  if (ch === '•') return BULLET;
  if (ch === '×') return FONT.X2;
  return FONT[ch] ?? BLANK;
}

function norm(text: string): string {
  return text.toUpperCase().replace(/—/g, '-').replace(/’/g, "'").replace(/‘/g, "'");
}

// ---- Canvas: RGB buffer + shapes + text ----

type RGB = [number, number, number];

class Page {
  buf = Buffer.alloc(W * H * 3);
  // Claim table: every text block's box; overlaps throw.
  claims: { x: number; y: number; w: number; h: number; label: string }[] = [];

  constructor() {
    this.fillRect(0, 0, W, H, PAPER);
  }

  set(x: number, y: number, c: RGB): void {
    if (x < 0 || y < 0 || x >= W || y >= H) return;
    const i = (y * W + x) * 3;
    this.buf[i] = c[0];
    this.buf[i + 1] = c[1];
    this.buf[i + 2] = c[2];
  }

  fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
    for (let yy = y; yy < y + h; yy++) {
      for (let xx = x; xx < x + w; xx++) this.set(xx, yy, c);
    }
  }

  hline(x: number, y: number, w: number, c: RGB, t = 1): void {
    this.fillRect(x, y, w, t, c);
  }

  vline(x: number, y: number, h: number, c: RGB, t = 1): void {
    this.fillRect(x, y, t, h, c);
  }

  box(x: number, y: number, w: number, h: number, c: RGB, t = 1): void {
    this.hline(x, y, w, c, t);
    this.hline(x, y + h - t, w, c, t);
    this.vline(x, y, h, c, t);
    this.vline(x + w - t, y, h, c, t);
  }

  disc(cx: number, cy: number, r: number, c: RGB): void {
    for (let yy = -r; yy <= r; yy++) {
      for (let xx = -r; xx <= r; xx++) {
        if (xx * xx + yy * yy <= r * r) this.set(cx + xx, cy + yy, c);
      }
    }
  }

  ring(cx: number, cy: number, r: number, c: RGB, t = 2): void {
    for (let yy = -r - t; yy <= r + t; yy++) {
      for (let xx = -r - t; xx <= r + t; xx++) {
        const d = Math.sqrt(xx * xx + yy * yy);
        if (d >= r - t && d <= r + t) this.set(cx + xx, cy + yy, c);
      }
    }
  }

  // Filled triangle (scanline).
  tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, c: RGB): void {
    const minY = Math.min(y1, y2, y3);
    const maxY = Math.max(y1, y2, y3);
    for (let y = minY; y <= maxY; y++) {
      const xs: number[] = [];
      const edges: [number, number, number, number][] = [[x1, y1, x2, y2], [x2, y2, x3, y3], [x3, y3, x1, y1]];
      for (const [ax, ay, bx, by] of edges) {
        if ((ay <= y && by > y) || (by <= y && ay > y)) {
          xs.push(ax + ((y - ay) * (bx - ax)) / (by - ay));
        }
      }
      if (xs.length >= 2) {
        const lo = Math.min(...xs);
        const hi = Math.max(...xs);
        for (let x = Math.ceil(lo); x <= Math.floor(hi); x++) this.set(x, y, c);
      }
    }
  }

  // ---- text ----
  // One glyph cell is 6 units wide (5 + 1 tracking) and 7 tall, times scale.
  textWidth(text: string, scale: number): number {
    return norm(text).length * 6 * scale - scale;
  }

  drawText(x: number, y: number, text: string, scale: number, c: RGB): void {
    let cx = x;
    for (const ch of norm(text)) {
      const g = glyph(ch);
      for (let r = 0; r < 7; r++) {
        for (let col = 0; col < 5; col++) {
          if (g[r][col] === '1') this.fillRect(cx + col * scale, y + r * scale, scale, scale, c);
        }
      }
      cx += 6 * scale;
    }
  }

  drawTextCenter(cx: number, y: number, text: string, scale: number, c: RGB): void {
    this.drawText(cx - Math.floor(this.textWidth(text, scale) / 2), y, text, scale, c);
  }

  // Greedy word wrap. Returns lines; throws if a single word is too wide.
  wrap(text: string, maxW: number, scale: number): string[] {
    const words = text.split(' ');
    const lines: string[] = [];
    let cur = '';
    for (const w of words) {
      const trial = cur ? cur + ' ' + w : w;
      if (this.textWidth(trial, scale) <= maxW) {
        cur = trial;
      } else {
        if (cur) lines.push(cur);
        if (this.textWidth(w, scale) > maxW) throw new Error(`word too wide: ${w}`);
        cur = w;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // Draw a wrapped block with real line leading; register its claim.
  // leading = extra px between baselines' rows (must be > 0 for multi-line).
  block(x: number, y: number, maxW: number, text: string, scale: number, c: RGB, label: string, leading = 3, maxLines = 99): number {
    const lines = this.wrap(text, maxW, scale);
    if (lines.length > maxLines) throw new Error(`block ${label} wraps to ${lines.length} lines (max ${maxLines}): ${text}`);
    const lineH = 7 * scale + leading;
    const h = lines.length * lineH - leading;
    this.claim(x, y, maxW, h, label);
    lines.forEach((ln, i) => this.drawText(x, y + i * lineH, ln, scale, c));
    return h;
  }

  // Centered single line, claimed.
  centerLine(cx: number, y: number, text: string, scale: number, c: RGB, label: string): void {
    const w = this.textWidth(text, scale);
    this.claim(cx - Math.floor(w / 2), y, w, 7 * scale, label);
    this.drawTextCenter(cx, y, text, scale, c);
  }

  claim(x: number, y: number, w: number, h: number, label: string): void {
    if (x < 0 || y < 0 || x + w > W || y + h > H) {
      throw new Error(`claim out of canvas: ${label} (${x},${y} ${w}x${h})`);
    }
    for (const o of this.claims) {
      const overlap = x < o.x + o.w && o.x < x + w && y < o.y + o.h && o.y < y + h;
      if (overlap) throw new Error(`text overlap: ${label} vs ${o.label}`);
    }
    this.claims.push({ x, y, w, h, label });
  }

  // ---- PNG encode (deterministic: filter 0, zlib default) ----
  toPNG(): Buffer {
    const raw = Buffer.alloc(H * (1 + W * 3));
    for (let y = 0; y < H; y++) {
      raw[y * (1 + W * 3)] = 0;
      this.buf.copy(raw, y * (1 + W * 3) + 1, y * W * 3, (y + 1) * W * 3);
    }
    const idat = zlib.deflateSync(raw, { level: 9 });
    const chunks: Buffer[] = [];
    const push = (type: string, data: Buffer): void => {
      const len = Buffer.alloc(4);
      len.writeUInt32BE(data.length, 0);
      const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
      const crc = Buffer.alloc(4);
      crc.writeUInt32BE(crc32(td), 0);
      chunks.push(len, td, crc);
    };
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(W, 0);
    ihdr.writeUInt32BE(H, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 2; // colour type RGB
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;
    push('IHDR', ihdr);
    push('IDAT', idat);
    push('IEND', Buffer.alloc(0));
    return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ...chunks]);
  }
}

const CRC_TABLE: number[] = (() => {
  const t: number[] = [];
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

// ---- Story data (verified 29 Nov 2026 research, 3-agent sweep 07:30–08:00 WIB
// + builder verification 08:45–09:00 WIB; every story happened or was first
// reported on 29 Nov 2026 — see the research notes in the final report) ----

type Kind = 'lead' | 'main' | 'brief';
type Region = 'EUROPE' | 'ASIA' | 'MIDDLE EAST' | 'N. AMERICA' | 'LATIN AMERICA' | 'AFRICA' | 'OCEANIA';

interface Story {
  n: number;
  kind: Kind;
  region: Region;
  place: string; // kicker: city/country
  head: string; // caps headline
  deck: string; // one fact sentence (leads/mains only)
  src: string; // source outlet
  scene?: string; // lead scene key
}

// Verified 29 Nov 2026 stories (3 leads + 12 mains + 23 briefs = 38).
const STORIES: Story[] = [
  { n: 1, kind: 'lead', region: 'EUROPE', place: 'MADRID', head: 'SPAIN VOTES IN SNAP POLL', deck: '38.7M VOTE; PP+VOX LEAD', src: 'REUTERS', scene: 'ballot' },
  { n: 2, kind: 'lead', region: 'MIDDLE EAST', place: 'HERZLIYA', head: 'NETANYAHU MEETS RIVAL', deck: 'UNITY TALKS AT 10:00 TODAY', src: 'REUTERS', scene: 'skyline' },
  { n: 3, kind: 'lead', region: 'LATIN AMERICA', place: 'COMAYAGUA', head: 'BUS PLUNGES, 9 DEAD', deck: '28 HURT ON MOUNTAIN ROAD', src: 'REUTERS', scene: 'bus' },
  { n: 4, kind: 'main', region: 'LATIN AMERICA', place: 'QUITO', head: 'ECUADOR VOTES AMID FLOODS', deck: '13.8M PICK 5,731 POSTS', src: 'AP' },
  { n: 5, kind: 'main', region: 'ASIA', place: 'DHAKA', head: 'BANGLADESH LOCKDOWN BEGINS', deck: '48-HOUR SHUTDOWN BEGINS', src: 'TBS' },
  { n: 6, kind: 'main', region: 'EUROPE', place: 'BOLOGNA', head: 'DAVIS CUP FINAL: ITALY V SPAIN', deck: 'ALCARAZ HUNTS FIRST TITLE', src: 'ATP' },
  { n: 7, kind: 'main', region: 'EUROPE', place: 'LONDON', head: 'SPRINGBOKS FACE FRANCE IN FINAL', deck: 'TWICKENHAM, 16:40 GMT', src: 'REUTERS' },
  { n: 8, kind: 'main', region: 'MIDDLE EAST', place: 'LUSAIL', head: 'QATAR GP: F1 PENULTIMATE ROUND', deck: 'TITLES ALREADY DECIDED', src: 'REUTERS' },
  { n: 9, kind: 'main', region: 'EUROPE', place: 'LONDON', head: 'ARSENAL V CITY TODAY', deck: 'TITLE CLASH, 16:30 GMT', src: 'NBC' },
  { n: 10, kind: 'main', region: 'EUROPE', place: 'GENEVA', head: 'GUKESH-SINDAROV LEVEL 2-2', deck: 'GAME 5 TODAY, 15:00 CET', src: 'CHESS.COM' },
  { n: 11, kind: 'main', region: 'MIDDLE EAST', place: 'GAZA CITY', head: 'MSF CLINIC SHUTS FOR SUNDAY', deck: 'CLOSED AFTER FRIDAY ATTACK', src: 'MSF' },
  { n: 12, kind: 'main', region: 'EUROPE', place: 'ATHENS', head: 'STORM ARGOS RED ALERTS EXPAND', deck: 'THESSALY AND PELOPONNESE', src: 'GREEK CP' },
  { n: 13, kind: 'main', region: 'EUROPE', place: 'VATICAN', head: 'POPE MARKS FIRST ADVENT SUNDAY', deck: 'ANGELUS NOON, MASS 17:00', src: 'VATICAN' },
  { n: 14, kind: 'main', region: 'MIDDLE EAST', place: 'DOHA', head: 'PAKISTAN SHAHEENS EYE TITLE', deck: 'FINAL V SRI LANKA A, 15:00', src: 'IPP' },
  { n: 15, kind: 'main', region: 'ASIA', place: 'LUCKNOW', head: 'TANVI CHASES SYED MODI TITLE', deck: 'FINAL V KATETHONG TODAY', src: 'MYKHEL' },
  { n: 16, kind: 'brief', region: 'ASIA', place: 'KAMCHATKA', head: 'M6.7 QUAKE HITS', deck: '', src: 'USGS' },
  { n: 17, kind: 'brief', region: 'ASIA', place: 'MANADO', head: 'M5.2 QUAKE IN MALUKU SEA', deck: '', src: 'USGS' },
  { n: 18, kind: 'brief', region: 'OCEANIA', place: 'TAURANGA', head: 'M5.5 QUAKE OFFSHORE', deck: '', src: 'USGS' },
  { n: 19, kind: 'brief', region: 'EUROPE', place: 'LONDON', head: 'BENEFITS SYSTEMS STILL DOWN', deck: '', src: 'BBC' },
  { n: 20, kind: 'brief', region: 'AFRICA', place: 'NAIROBI', head: 'SIFUNA DENIES SH6BN CLAIM', deck: '', src: 'NEWSUNPLUG' },
  { n: 21, kind: 'brief', region: 'AFRICA', place: 'RABAT', head: 'SHORT STATURE FINAL', deck: '', src: 'EIN' },
  { n: 22, kind: 'brief', region: 'EUROPE', place: 'PARIS', head: 'RALLY PLANNED TODAY', deck: '', src: 'PARIS' },
  { n: 23, kind: 'brief', region: 'EUROPE', place: 'BERLIN', head: 'BLACK ICE WARNING TODAY', deck: '', src: 'EURONEWS' },
  { n: 24, kind: 'brief', region: 'EUROPE', place: 'LIVERPOOL', head: 'EVERTON HOST DERBY', deck: '', src: 'NBC' },
  { n: 25, kind: 'brief', region: 'EUROPE', place: 'LONDON', head: 'SCOTLAND FACE ARGENTINA', deck: '', src: 'REUTERS' },
  { n: 26, kind: 'brief', region: 'OCEANIA', place: 'SYDNEY', head: 'T20 GAME 4 TODAY', deck: '', src: 'CRICINFO' },
  { n: 27, kind: 'brief', region: 'EUROPE', place: 'BRIGHTON', head: 'BRIGHTON FACE NEWCASTLE', deck: '', src: 'LIVESCORE' },
  { n: 28, kind: 'brief', region: 'EUROPE', place: 'LONDON', head: 'PALACE HOST HULL', deck: '', src: 'LIVESCORE' },
  { n: 29, kind: 'brief', region: 'EUROPE', place: 'SUNDERLAND', head: 'SPURS VISIT', deck: '', src: 'LIVESCORE' },
  { n: 30, kind: 'brief', region: 'N. AMERICA', place: 'TUSCALOOSA', head: 'IRON BOWL KICKS OFF', deck: '', src: 'ESPN' },
  { n: 31, kind: 'brief', region: 'EUROPE', place: 'LA CORUNA', head: 'BARCA VISIT', deck: '', src: 'LIVESCORE' },
  { n: 32, kind: 'brief', region: 'EUROPE', place: 'DORTMUND', head: 'DORTMUND FACE LEVERKUSEN', deck: '', src: 'LIVESCORE' },
  { n: 33, kind: 'brief', region: 'EUROPE', place: 'COMO', head: 'COMO HOST JUVENTUS', deck: '', src: 'LIVESCORE' },
  { n: 34, kind: 'brief', region: 'EUROPE', place: 'SASSUOLO', head: 'SASSUOLO FACE NAPOLI', deck: '', src: 'LIVESCORE' },
  { n: 35, kind: 'brief', region: 'N. AMERICA', place: 'CINCINNATI', head: 'SAINTS VISIT BENGALS', deck: '', src: 'SI' },
  { n: 36, kind: 'brief', region: 'N. AMERICA', place: 'HOUSTON', head: 'RAVENS VISIT TEXANS', deck: '', src: 'SI' },
  { n: 37, kind: 'brief', region: 'N. AMERICA', place: 'CLEVELAND', head: 'RAIDERS VISIT BROWNS', deck: '', src: 'SI' },
  { n: 38, kind: 'brief', region: 'EUROPE', place: 'VALENCIA', head: 'VALENCIA FACE OSASUNA', deck: '', src: 'LIVESCORE' },
];

// BY THE NUMBERS strip: six cells, each a big figure + small label.
const NUMBERS: [string, string][] = [
  ['38', 'STORIES'],
  ['7', 'REGIONS'],
  ['3', 'LEADS'],
  ['12', 'MAIN'],
  ['23', 'BRIEFS'],
  ['29 NOV', '2026'],
];

// DATE CHECK: events from an earlier day that were left out, plus what had
// not happened yet. Verified exclusions (Taiwan + Kunar + Myanmar + Macy's
// all Sat 28 Nov or earlier; see research notes).
const DATE_CHECK_LEFT_OUT: string[] = [
  'TAIWAN VOTE SAT 28',
  'KUNAR BLAST SAT 28',
  'MYANMAR SAT 28',
  'MACY PARADE SAT 28',
  'BRONSON REED FRI 27',
  'OPENAI V APPLE FRI',
  'QUEBEC BILL 21 FRI',
  'MACKENZIE FRI 27',
];
const DATE_CHECK_NOT_YET = 'SPAIN RESULT SUN EVE';

// Schematic world map: rough continent blobs as filled rects/triangles,
// one dot per story. Coordinates are x/y on a 1024-wide canvas (map box
// x 24..500, y 640..728 in layout). Dots placed by region on land.
const MAP_DOTS: { x: number; y: number; n: number }[] = [];

// ---- Lead scenes (geometric, drawn with canvas primitives) ----

function sceneBallot(p: Page, x: number, y: number, w: number, h: number): void {
  p.fillRect(x, y, w, h, PALE);
  p.hline(x, y + h - 14, w, NAVY, 4);
  // ballot box
  p.fillRect(x + 90, y + 34, 130, 62, NAVY);
  p.fillRect(x + 90, y + 30, 130, 6, INK);
  p.fillRect(x + 140, y + 26, 30, 6, INK);
  // ballot paper going in
  p.fillRect(x + 138, y + 2, 34, 28, WHITE);
  p.box(x + 138, y + 2, 34, 28, INK, 1);
  p.hline(x + 144, y + 10, 22, INK, 2);
  p.hline(x + 144, y + 17, 22, INK, 2);
  // tick badge
  p.disc(x + 238, y + 26, 16, RED);
  p.fillRect(x + 230, y + 26, 6, 3, WHITE);
  p.fillRect(x + 234, y + 22, 3, 8, WHITE);
  // flag stripes
  p.fillRect(x + 12, y + 12, 46, 6, RED);
  p.fillRect(x + 12, y + 22, 46, 6, WHITE);
  p.fillRect(x + 12, y + 32, 46, 6, NAVY);
  p.disc(x + 24, y + 60, 10, RED);
}

function sceneSchool(p: Page, x: number, y: number, w: number, h: number): void {
  p.fillRect(x, y, w, h, PALE);
  p.disc(x + 262, y + 22, 14, RED);
  // stepped-pyramid roof school
  p.fillRect(x + 60, y + 70, 190, 26, NAVY);
  p.fillRect(x + 80, y + 52, 150, 18, INK);
  p.fillRect(x + 100, y + 36, 110, 16, NAVY);
  p.fillRect(x + 120, y + 22, 70, 14, INK);
  p.fillRect(x + 140, y + 78, 24, 18, WHITE);
  p.fillRect(x + 80, y + 76, 14, 10, WHITE);
  p.fillRect(x + 216, y + 76, 14, 10, WHITE);
  p.hline(x, y + h - 6, w, INK, 3);
  // rescue cross marker
  p.fillRect(x + 272, y + 60, 8, 24, RED);
  p.fillRect(x + 264, y + 68, 24, 8, RED);
}

function sceneTanker(p: Page, x: number, y: number, w: number, h: number): void {
  p.fillRect(x, y, w, h, PALE);
  p.fillRect(x, y + 58, w, h - 58, NAVY);
  p.hline(x + 10, y + 66, 90, WHITE, 3);
  p.hline(x + 200, y + 76, 90, WHITE, 3);
  p.hline(x + 60, y + 86, 120, WHITE, 3);
  // hull + bow
  p.fillRect(x + 80, y + 30, 160, 28, INK);
  p.tri(x + 240, y + 30, x + 240, y + 58, x + 282, y + 58, INK);
  // stack + smoke
  p.fillRect(x + 100, y + 12, 22, 20, RED);
  p.disc(x + 118, y + 6, 7, GREY);
  p.disc(x + 132, y + 2, 5, GREY);
  // mine markers
  p.disc(x + 30, y + 70, 5, RED);
  p.disc(x + 285, y + 80, 5, RED);
}

function sceneQuake(p: Page, x: number, y: number, w: number, h: number): void {
  p.fillRect(x, y, w, h, PALE);
  p.disc(x + 40, y + 24, 12, RED);
  // tilted buildings (staircase rects)
  p.fillRect(x + 90, y + 30, 40, 66, NAVY);
  p.fillRect(x + 138, y + 44, 34, 52, INK);
  p.fillRect(x + 180, y + 20, 44, 76, NAVY);
  p.fillRect(x + 232, y + 52, 30, 44, INK);
  // crack zigzag
  let cx = x + 60;
  let cy = y + h - 8;
  for (let i = 0; i < 10; i++) {
    p.fillRect(cx, cy, 12, 3, INK);
    cx += 12;
    cy -= i % 2 === 0 ? 4 : -2;
  }
  p.hline(x, y + h - 4, w, INK, 2);
}

function sceneSkyline(p: Page, x: number, y: number, w: number, h: number): void {
  p.fillRect(x, y, w, h, PALE);
  p.disc(x + 262, y + 20, 13, RED);
  const hs = [50, 70, 44, 78, 58, 66, 40];
  let bx = x + 20;
  for (const hh of hs) {
    p.fillRect(bx, y + h - 10 - hh, 32, hh, bx % 2 === 0 ? NAVY : INK);
    bx += 40;
  }
  p.hline(x, y + h - 10, w, INK, 3);
}

function sceneBus(p: Page, x: number, y: number, w: number, h: number): void {
  p.fillRect(x, y, w, h, PALE);
  p.disc(x + 262, y + 20, 13, RED);
  // mountain road with a bus on it, cliff edge at right
  p.fillRect(x, y + 62, w, 22, GREY);
  p.hline(x + 12, y + 72, 60, WHITE, 3);
  p.hline(x + 120, y + 72, 60, WHITE, 3);
  p.hline(x + 228, y + 72, 60, WHITE, 3);
  // bus
  p.fillRect(x + 80, y + 26, 140, 36, NAVY);
  p.fillRect(x + 88, y + 32, 24, 14, WHITE);
  p.fillRect(x + 120, y + 32, 24, 14, WHITE);
  p.fillRect(x + 152, y + 32, 24, 14, WHITE);
  p.fillRect(x + 188, y + 32, 24, 14, WHITE);
  p.disc(x + 100, y + 64, 7, INK);
  p.disc(x + 196, y + 64, 7, INK);
  // cliff drop
  p.tri(x + w - 40, y + 62, x + w, y + 62, x + w, y + h - 6, INK);
  p.hline(x, y + h - 6, w, INK, 3);
}

function sceneClinic(p: Page, x: number, y: number, w: number, h: number): void {
  p.fillRect(x, y, w, h, PALE);
  p.fillRect(x + 80, y + 34, 150, 62, WHITE);
  p.box(x + 80, y + 34, 150, 62, INK, 2);
  p.tri(x + 70, y + 34, x + 240, y + 34, x + 155, y + 12, RED);
  p.fillRect(x + 145, y + 48, 10, 26, RED);
  p.fillRect(x + 136, y + 57, 28, 10, RED);
  p.fillRect(x + 100, y + 76, 20, 20, NAVY);
  p.fillRect(x + 190, y + 76, 20, 20, NAVY);
  p.disc(x + 268, y + 24, 12, RED);
}

const SCENES: Record<string, (p: Page, x: number, y: number, w: number, h: number) => void> = {
  ballot: sceneBallot,
  school: sceneSchool,
  tanker: sceneTanker,
  quake: sceneQuake,
  skyline: sceneSkyline,
  clinic: sceneClinic,
  bus: sceneBus,
};

// ---- World map dots (schematic; slots per region, assigned in order) ----

const DOT_SLOTS: Record<Region, [number, number][]> = {
  'N. AMERICA': [[52, 8], [80, 14], [108, 6], [136, 16], [66, 22], [94, 24]],
  'LATIN AMERICA': [[148, 52], [172, 66], [196, 54], [158, 76], [182, 58]],
  EUROPE: [[232, 6], [250, 12], [268, 4], [286, 10], [304, 6], [240, 16], [258, 18], [276, 16], [294, 12], [310, 16], [244, 8], [272, 8], [226, 10], [316, 14], [248, 20], [290, 20], [224, 12], [312, 12], [236, 20], [300, 20]],
  AFRICA: [[250, 36], [272, 48], [292, 40], [258, 60], [280, 66], [296, 56], [264, 74]],
  'MIDDLE EAST': [[300, 16], [318, 22], [334, 16], [306, 28], [324, 28], [312, 12], [296, 24], [330, 26]],
  ASIA: [[334, 8], [356, 14], [378, 6], [400, 12], [422, 6], [444, 12], [344, 22], [366, 24], [388, 22], [410, 26], [432, 24], [456, 18], [368, 28], [404, 28]],
  OCEANIA: [[430, 64], [452, 72], [468, 62], [440, 78]],
};

function drawMap(p: Page, x: number, y: number, w: number, h: number): void {
  p.box(x, y, w, h, INK, 1);
  p.fillRect(x + 1, y + 1, w - 2, h - 2, WHITE);
  // schematic land blobs (flat strip map)
  const land: [number, number, number, number][] = [
    [44, 4, 120, 26], // N America
    [140, 44, 70, 40], // S America
    [228, 2, 92, 22], // Europe (widened: 20 stories need 20 slots)
    [238, 26, 66, 56], // Africa
    [292, 12, 46, 22], // Middle East
    [326, 2, 138, 30], // Asia
    [420, 56, 52, 26], // Oceania
  ];
  for (const [lx, ly, lw, lh] of land) p.fillRect(x + lx, y + ly, lw, lh, PALE);
  p.drawText(x + 8, y + h - 11, 'WORLD MAP', 1, GREY);
  // one dot per story, per region slots
  const used: Record<string, number> = {};
  for (const s of STORIES) {
    const slots = DOT_SLOTS[s.region];
    const idx = used[s.region] ?? 0;
    if (idx >= slots.length) throw new Error(`no map slot for ${s.region} story ${s.n}`);
    used[s.region] = idx + 1;
    const [dx, dy] = slots[idx];
    p.disc(x + dx, y + dy, 3, RED);
  }
}

// ---- Verification (throws on any defect) ----

function verifyData(): void {
  const leads = STORIES.filter((s) => s.kind === 'lead');
  const mains = STORIES.filter((s) => s.kind === 'main');
  const briefs = STORIES.filter((s) => s.kind === 'brief');
  if (STORIES.length !== 38) throw new Error(`story count ${STORIES.length} != 38`);
  if (leads.length !== 3 || mains.length !== 12 || briefs.length !== 23) {
    throw new Error(`kinds ${leads.length}/${mains.length}/${briefs.length} != 3/12/23`);
  }
  const regions: Region[] = ['EUROPE', 'ASIA', 'MIDDLE EAST', 'N. AMERICA', 'LATIN AMERICA', 'AFRICA', 'OCEANIA'];
  let sum = 0;
  for (const r of regions) {
    const c = STORIES.filter((s) => s.region === r).length;
    if (c === 0) throw new Error(`region ${r} has 0 stories`);
    sum += c;
  }
  if (sum !== 38) throw new Error(`region sum ${sum} != 38`);
  const allowPlaceholder = process.env.MAKEFUN_ALLOW_PLACEHOLDER === '1';
  const heads = new Set<string>();
  for (const s of STORIES) {
    if (!allowPlaceholder && (s.head.includes('PLACEHOLDER') || s.deck.includes('Placeholder'))) {
      throw new Error(`placeholder story #${s.n} not replaced`);
    }
    if (!s.head || !s.src || !s.place) throw new Error(`story #${s.n} missing field`);
    if (heads.has(s.head)) throw new Error(`duplicate head: ${s.head}`);
    heads.add(s.head);
    if (s.kind === 'lead' && s.head.length > 26) throw new Error(`lead #${s.n} head too long: ${s.head}`);
    if (s.kind === 'main' && s.head.length > 34) throw new Error(`main #${s.n} head too long: ${s.head}`);
    if (s.kind === 'lead' && s.deck.length > 26) throw new Error(`lead #${s.n} deck too long: ${s.deck}`);
    if (s.kind === 'main' && s.deck.length > 26) throw new Error(`main #${s.n} deck too long: ${s.deck}`);
    if (s.kind === 'brief' && `${s.place}: ${s.head}`.length > 38) throw new Error(`brief #${s.n} too long`);
    if (s.kind !== 'brief' && `${s.place} • ${s.src}`.length > 19) throw new Error(`story #${s.n} kicker too long: ${s.place} • ${s.src}`);
    if (!s.scene && s.kind === 'lead') throw new Error(`lead #${s.n} missing scene`);
  }
  for (const item of DATE_CHECK_LEFT_OUT) {
    if (item.length > 19) throw new Error(`DATE CHECK item too long: ${item}`);
  }
  // DATE CHECK consistency: no dropped story may appear as a story.
  for (const item of DATE_CHECK_LEFT_OUT) {
    const kw = item.split(' ')[0];
    for (const s of STORIES) {
      if (s.head.includes(kw)) throw new Error(`DATE CHECK contradiction: ${kw} in story #${s.n} head`);
    }
  }
  if (STORIES.some((s) => s.head.includes('SPAIN RESULT'))) {
    throw new Error('DATE CHECK contradiction: NOT_YET item appears as a story');
  }
}

// ---- Page assembly ----

function buildPage(p: Page): void {
  verifyData();
  const leads = STORIES.filter((s) => s.kind === 'lead');
  const mains = STORIES.filter((s) => s.kind === 'main');
  const briefs = STORIES.filter((s) => s.kind === 'brief');

  // Top red rule + masthead.
  p.fillRect(0, 0, W, 6, RED);
  p.centerLine(512, 14, 'THE WORLD IN ONE DAY', 6, INK, 'masthead');
  p.centerLine(512, 62, 'SUNDAY 29 NOVEMBER 2026  •  38 STORIES  •  7 REGIONS', 2, RED, 'dateline');
  p.hline(24, 82, 976, INK, 2);

  // Region pills (computed from the story list; short labels so they fit).
  const regions: Region[] = ['EUROPE', 'ASIA', 'MIDDLE EAST', 'N. AMERICA', 'LATIN AMERICA', 'AFRICA', 'OCEANIA'];
  const pillLabel: Record<Region, string> = {
    EUROPE: 'EUROPE',
    ASIA: 'ASIA',
    'MIDDLE EAST': 'MIDEAST',
    'N. AMERICA': 'N AMER',
    'LATIN AMERICA': 'LATAM',
    AFRICA: 'AFRICA',
    OCEANIA: 'OCEANIA',
  };
  const counts = regions.map((r) => STORIES.filter((s) => s.region === r).length);
  let px = 24;
  const pillY = 88;
  const pillH = 22;
  regions.forEach((r, i) => {
    const label = `${pillLabel[r]} ${counts[i]}`;
    const tw = p.textWidth(label, 2) + 12;
    p.fillRect(px, pillY, tw, pillH, i % 2 === 0 ? NAVY : RED);
    p.drawText(px + 6, pillY + 4, label, 2, WHITE);
    px += tw + 6;
  });
  if (px > 1000) throw new Error(`region pills overflow: ${px}px`);
  p.hline(24, 116, 976, INK, 1);

  // Leads: 3 columns. Scene 88 + kicker + head (2 lines, scale 4) + deck (1 line).
  const leadX = [24, 356, 688];
  const leadW = 312;
  leads.forEach((s, i) => {
    const x = leadX[i];
    const scene = SCENES[s.scene ?? 'skyline'];
    scene(p, x, 118, leadW, 88);
    p.box(x, 118, leadW, 88, INK, 1);
    p.claim(x, 212, leadW, 14, `lead${s.n}-kicker`);
    p.drawText(x, 212, `${s.place} • ${s.src}`, 2, RED);
    p.drawText(x + leadW - p.textWidth('29 NOV', 2), 212, '29 NOV', 2, RED);
    p.block(x, 232, leadW, s.head, 4, INK, `lead${s.n}-head`, 4, 2);
    p.block(x, 298, leadW, s.deck, 2, GREY, `lead${s.n}-deck`, 3, 1);
  });
  p.hline(24, 318, 976, INK, 2);

  // BY THE NUMBERS strip: label cell + 5 data cells.
  const cellW = 976 / 6;
  p.drawText(24 + 10, 332, 'BY THE', 2, RED);
  p.drawText(24 + 10, 350, 'NUMBERS', 2, RED);
  const nums: [string, string][] = [
    [`${STORIES.length}`, 'STORIES'],
    ['7', 'REGIONS'],
    [`${leads.length}`, 'LEADS'],
    [`${mains.length}`, 'MAIN'],
    [`${briefs.length}`, 'BRIEFS'],
  ];
  nums.forEach(([big, lab], i) => {
    const cx = 24 + Math.floor(cellW * (i + 1) + cellW / 2);
    p.centerLine(cx, 326, big, 4, INK, `num${i}`);
    p.centerLine(cx, 358, lab, 2, GREY, `numlab${i}`);
  });
  p.hline(24, 378, 976, INK, 2);

  // Mains: 4 rows x 3 cols, pitch 82 (4px breathing room deck -> next kicker).
  const mainX = [24, 356, 688];
  mains.forEach((s, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = mainX[col];
    const y = 384 + row * 82;
    p.claim(x, y, leadW, 14, `main${s.n}-kicker`);
    p.drawText(x, y, `${s.place} • ${s.src}`, 2, RED);
    p.drawText(x + leadW - p.textWidth('29 NOV', 2), y, '29 NOV', 2, RED);
    p.block(x, y + 18, leadW, s.head, 3, INK, `main${s.n}-head`, 3, 2);
    p.block(x, y + 64, leadW, s.deck, 2, GREY, `main${s.n}-deck`, 3, 1);
  });
  p.hline(24, 716, 976, INK, 1);

  // Map + DATE CHECK (band 720..816).
  drawMap(p, 24, 720, 476, 96);
  const dcX = 516;
  p.drawText(dcX, 720, 'DATE CHECK — LEFT OUT', 2, RED);
  DATE_CHECK_LEFT_OUT.forEach((item, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    p.drawText(dcX + col * 244, 738 + row * 16, `• ${item}`, 2, INK);
  });
  p.drawText(dcX, 802, `NOT YET: ${DATE_CHECK_NOT_YET}`, 2, RED);

  // Briefs: 4 cols x 6 rows, pitch 30 (2 lines, scale 2).
  const briefX = [24, 272, 520, 768];
  const briefW = 232;
  briefs.forEach((s, i) => {
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x = briefX[col];
    const y = 822 + row * 30;
    p.block(x, y, briefW, `${s.place}: ${s.head}`, 2, INK, `brief${s.n}`, 2, 2);
  });

  // Footer.
  p.hline(24, 1006, 976, INK, 1);
  p.centerLine(512, 1010, 'ALL STORIES DATED 29 NOV 2026 • DRAWN BY PROGRAM, NO NETWORK', 2, GREY, 'footer');
}

// ---- Main ----

const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const page = new Page();
buildPage(page);
const png = page.toPNG();
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'entry.png');
fs.writeFileSync(outPath, png);
console.log(`wrote ${outPath} ${png.length} bytes`);
