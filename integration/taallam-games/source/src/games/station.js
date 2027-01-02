// Shared station engine (first config: ب with the duck). Built from a clean background plate (source/generated/stations/station_b_plate4.png,
// AI-edited from the reference scene with pilot/duck/plane/signs removed) plus separate sprites. Every element has its own motion.
// Pilot, plane and duck are the existing sprites in assets/parts (kept unchanged per the main-agent relay of Taha's instruction), not the ones drawn in the reference scene.
import { el, audio, store, PENDING, disp } from '../core/core.js';
import { isBlockedAudio } from '../core/blocked_audio.js';
import { pilotStandX } from './pilot_geom.js';
import { createRoam, frameUrl } from './roam.js';
// engine hum: low sawtooth with a rising/falling pitch, respects the sound setting (no file needed)
function engine(sec, f0 = 70, f1 = 140) { if (!store.s.sound) return; try { const c = audio.ctx = audio.ctx || new (window.AudioContext || window.webkitAudioContext)(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + sec * .6); o.frequency.linearRampToValueAtTime(f0, t + sec); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.035, t + .4); g.gain.linearRampToValueAtTime(0, t + sec); o.connect(g); g.connect(c.destination); o.start(t); o.stop(t + sec + .05); audio.track(o, g); } catch (e) {} }
const P = 'assets/parts/';
// Station configs: everything that differs between stations is data. A new letter station = a plate (dir/plate.webp),
// optional sprites, and an entry here. Shared: plane landing/takeoff, door, stairs, pilot walk, signs, sounds, motion CSS.
export const STATIONS = {
  2: { dir: 'assets/stations/b/', plate: 'plate_v2.webp', pole: [330, 150, 30, 190], sock: [345, 156, 100, 42],
       ripples: [[780, 335], [950, 345], [1100, 338], [870, 352]], lotus: [[0, 740, 340, 56], [1, 900, 352, 68], [2, 1050, 338, 52], [1, 1130, 348, 50]],
       actor: 'duck', static: ['assets/parts/duck_happy.webp', 150, 470, 240], pilotK: .30, gap: 40,
       plane: [880, 408], standY: 585, walkY: [590, 600], clouds: [['fx_cloud_a', 40, 60, 70], ['fx_cloud_b', 150, 22, 95], ['fx_cloud_a', 560, 110, 80]] } };
STATIONS[9] = { dir: 'assets/stations/z/', plate: 'plate.webp', clouds: [], ripples: [], lotus: [], actor: 'wolf', static: ['assets/stations/z/wolf_stand.webp', 260, 410, 270], pilotK: .27, gap: 130,
  plane: [660, 478], standY: 640, walkY: [640, 650], moon: [1232, 78] };
// quadruped stations share the wolf layout; each has its own zones: [key, label, text, x, y, w, h, kind, putX, putY]. kinds: enter (walks into it, calls), eat (head down), sit (rests), call (rears up and calls)
export const ACT_H = { lion: 245, bear: 250, fox: 220, horse: 270, sheep: 230, camel: 280, croc: 190, peacock: 260, deer: 270, frog: 200, rumman: 200, zahra: 260, sayyara: 215, shams: 220, sarukh: 270, qamar: 220, kitab: 150, laymun: 200, najma: 220, warda: 260, yad: 260, fanus: 270, ghassala: 270, mawza: 240, hudhud: 310, usfur: 220 };
export const OBJ = { rumman: 1, zahra: 1, sayyara: 1, shams: 1, sarukh: 1, qamar: 1, kitab: 1, laymun: 1, najma: 1, warda: 1, yad: 1, fanus: 1, ghassala: 1, mawza: 1, hudhud: 1, usfur: 1 }; // object stations: one sprite, poses are CSS effects
const Q = (dir, actor, w, zones, extra = {}) => ({ ...STATIONS[9], dir: 'assets/stations/' + dir + '/', actor, static: ['assets/stations/' + dir + '/' + actor + '_stand.webp', 250, 420, w], gap: 150, moon: null, zones, ...extra });
STATIONS[9].zones = [['cave', 'الْكَهْف', 'أُووو! عَادَ الذِّئْبُ إِلَى الكَهْفِ', 50, 150, 360, 280, 'enter', 340, 340], ['stream', 'الجَدْوَل', 'الذِّئْبُ يَشْرَبُ المَاءَ.', 880, 420, 330, 150, 'eat', 790, 380], ['forest', 'الغَابَة', 'الذِّئْبُ تَحْتَ الأَشْجَارِ!', 430, 250, 360, 200, 'sit']];
STATIONS[8] = Q('d', 'bear', 300, [['cave', 'الْكَهْف', 'عَادَ الدُّبُّ إِلَى الكَهْفِ', 50, 150, 360, 280, 'enter', 250, 340], ['stream', 'الجَدْوَل', 'مَاءٌ بَارِدٌ!', 880, 420, 330, 150, 'eat', 790, 330], ['forest', 'الغَابَة', 'الدُّبُّ بَيْنَ الأَشْجَارِ!', 430, 250, 360, 200, 'sit']]);
STATIONS[4] = Q('fox', 'fox', 206, [['cave', 'الجُحْر', 'عَادَ الثَّعْلَبُ إِلَى جُحْرِهِ', 870, 160, 330, 240, 'enter', 930, 300], ['stream', 'الزُّهُور', 'الثَّعْلَبُ يَشُمُّ الزُّهُورَ!', 60, 440, 400, 170, 'eat', 90, 390], ['forest', 'الشَّجَرَة', 'يَسْتَرِيحُ الثَّعْلَبُ تَحْتَ الشَّجَرَةِ!', 10, 20, 300, 330, 'sit']]);
STATIONS[6] = Q('horse', 'horse', 274, [['cave', 'الإِسْطَبْل', 'عَادَ الحِصَانُ إِلَى الإِسْطَبْلِ', 880, 30, 340, 280, 'enter', 930, 260], ['stream', 'العُشْب', 'الحِصَانُ يَأْكُلُ العُشْبَ!', 270, 440, 420, 170, 'eat', 300, 385], ['forest', 'الشَّجَرَة', 'يَسْتَرِيحُ الحِصَانُ تَحْتَ الشَّجَرَةِ!', 10, 10, 300, 340, 'sit']]);
STATIONS[7] = Q('sheep', 'sheep', 227, [['cave', 'السِّيَاج', 'مَاعْ مَاعْ!', 560, 170, 400, 160, 'call', 560, 340], ['stream', 'العُشْب', 'الخَرُوفُ يَأْكُلُ العُشْبَ.', 300, 410, 420, 200, 'eat', 300, 385], ['forest', 'الشَّجَرَة', 'يَسْتَرِيحُ الخَرُوفُ تَحْتَ الشَّجَرَةِ!', 10, 60, 280, 320, 'sit']]);
STATIONS[5] = Q('camel', 'camel', 288, [['cave', 'الكُثْبَان', 'يَسِيرُ الجَمَلُ فِي الصَّحْرَاءِ!', 560, 190, 560, 190, 'call', 340, 360], ['stream', 'النَّبَاتَات', 'الجَمَلُ يَشُمُّ النَّبَاتَ!', 900, 410, 320, 200, 'eat', 880, 385], ['forest', 'النَّخْلَة', 'يَسْتَرِيحُ الجَمَلُ تَحْتَ النَّخْلَةِ!', 10, 10, 300, 340, 'sit', 140, 330]]);
STATIONS[3] = Q('croc', 'croc', 271, [['cave', 'الكُوخ', 'عَادَ التِّمْسَاحُ إِلَى كُوخِهِ', 1000, 170, 210, 190, 'enter', 1020, 330], ['stream', 'الْبِرْكَة', 'التِّمْسَاحُ يَسْبَحُ فِي الْمَاءِ.', 200, 330, 550, 160, 'eat', 300, 340], ['forest', 'الشَّجَرَة', 'يَسْتَرِيحُ التِّمْسَاحُ تَحْتَ الشَّجَرَةِ!', 10, 10, 300, 300, 'sit']]);
STATIONS[16] = Q('peacock', 'peacock', 266, [['cave', 'الشَّلَّال', 'يَفْتَحُ الطَّاووسُ رِيشَهُ!', 880, 300, 320, 200, 'call', 830, 380], ['stream', 'الزُّهُور', 'الطَّاوُوسُ يَنْقُرُ فِي الْعُشْبِ.', 10, 370, 300, 240, 'eat', 120, 350], ['forest', 'الشَّجَرَة', 'يَسْتَرِيحُ الطَّاووسُ تَحْتَ الشَّجَرَةِ!', 10, 10, 260, 400, 'sit']]);
STATIONS[17] = Q('deer', 'deer', 216, [['cave', 'السَّهْل', 'يَقْفِزُ الظَّبْيُ بِخِفَّةٍ!', 420, 200, 480, 200, 'call', 450, 340], ['stream', 'الْبِرْكَة', 'يَشْرَبُ الظَّبْيُ المَاءَ!', 800, 410, 400, 200, 'eat', 740, 390], ['forest', 'الشَّجَرَة', 'ظِلٌّ جَمِيلٌ!', 10, 10, 250, 360, 'sit']]);
STATIONS[15] = Q('frog', 'frog', 190, [['cave', 'الْبِرْكَة', 'الضِّفْدَعُ فِي البِرْكَةِ!', 380, 330, 520, 200, 'call', 480, 310], ['stream', 'اللُّوتُس', 'الضِّفْدَعُ قُرْبَ زَهْرَةِ اللُّوتُسِ.', 10, 360, 320, 200, 'eat', 200, 340], ['forest', 'الشَّجَرَة', 'يَسْتَرِيحُ الضِّفْدَعُ تَحْتَ الشَّجَرَةِ!', 10, 20, 300, 330, 'sit', 30, 260]], { plane: [905, 440] });
STATIONS[10] = Q('rumman', 'rumman', 220, [['cave', 'الجِذْع', 'الرُّمَّانُ فَوْقَ الجِذْعِ!', 20, 430, 900, 180, 'call', 300, 330], ['stream', 'الزُّهُور', 'مَا أَجْمَلَ الزُّهُورَ!', 760, 330, 420, 200, 'eat', 800, 250], ['forest', 'الشَّجَرَة', 'الرُّمَّانُ تَحْتَ الشَّجَرَةِ!', 10, 0, 380, 220, 'sit', 60, 250]]);
STATIONS[11] = Q('zahra', 'zahra', 235, [['cave', 'التُّرْبَة', 'الزَّهْرَةُ تُحِبُّ التُّرَابَ!', 160, 430, 640, 180, 'call', 380, 330], ['stream', 'المَمَرّ', 'نُزْهَةٌ فِي الحَدِيقَةِ!', 880, 400, 400, 160, 'eat', 900, 220], ['forest', 'الشَّجَرَة', 'الزَّهْرَةُ تَحْتَ الشَّجَرَةِ!', 0, 0, 300, 330, 'sit', 40, 240]]);
STATIONS[12] = Q('sayyara', 'sayyara', 200, [['cave', 'الطَّرِيق', 'تَسِيرُ السَّيَّارَةُ عَلَى الطَّرِيقِ!', 100, 420, 1000, 190, 'call', 500, 345], ['stream', 'الزُّهُور', 'تَسِيرُ السَّيَّارَةُ بَيْنَ الزُّهُورِ!', 1020, 380, 260, 200, 'eat', 1000, 260], ['forest', 'الشَّجَرَة', 'السَّيَّارَةُ تَقِفُ تَحْتَ الشَّجَرَةِ!', 0, 0, 320, 380, 'sit', 40, 240]]);
STATIONS[13] = Q('shams', 'shams', 220, [['cave', 'السِّيَاج', 'تَسْطَعُ الشَّمْسُ فَوْقَ السِّيَاجِ!', 560, 230, 640, 200, 'call', 700, 225], ['stream', 'الزُّهُور', 'الشَّمْسُ تُدَفِّئُ الزُّهُورَ!', 1000, 300, 280, 250, 'eat', 1000, 240], ['forest', 'الشَّجَرَة', 'الشَّمْسُ تَلْمَعُ بَيْنَ الأَغْصَانِ!', 0, 0, 330, 210, 'sit', 40, 250]]);
STATIONS[14] = Q('sarukh', 'sarukh', 165, [['cave', 'مَنَصَّةُ الإِطْلَاق', 'الصَّارُوخُ يَنْطَلِقُ.', 330, 420, 540, 180, 'call', 520, 310], ['stream', 'المِنْظَار', 'الصَّارُوخُ بِجَانِبِ المِنْظَارِ!', 940, 170, 260, 260, 'eat', 940, 210], ['forest', 'لَوْحَةُ التَّحَكُّم', 'الصَّارُوخُ قُرْبَ لَوْحَةِ التَّحَكُّمِ!', 10, 250, 260, 230, 'sit', 40, 320]]);
STATIONS[21] = Q('qamar', 'qamar', 200, [['cave', 'الْبَيْت', 'القَمَرُ فَوْقَ البَيْتِ!', 10, 400, 330, 210, 'call', 110, 190], ['stream', 'السَّحَاب', 'القَمَرُ بَيْنَ السُّحُبِ!', 700, 330, 380, 190, 'eat', 720, 230], ['forest', 'الجِبَال', 'يُضِيءُ فَوْقَ الجِبَالِ!', 330, 330, 340, 200, 'sit', 380, 230]]);
STATIONS[22] = Q('kitab', 'kitab', 255, [['cave', 'الطَّاوِلَة', 'الكِتَابُ فَوْقَ الطَّاوِلَةِ!', 300, 440, 700, 170, 'call', 400, 340], ['stream', 'الكُتُب', 'بِجَانِبِ الكُتُبِ!', 10, 330, 330, 220, 'eat', 40, 330], ['forest', 'الرَّفّ', 'الكِتَابُ عَلَى الرَّفِّ!', 10, 0, 520, 300, 'sit', 100, 160]]);
STATIONS[23] = Q('laymun', 'laymun', 240, [['cave', 'الطَّاوِلَة', 'اللَّيْمُونُ فَوْقَ الطَّاوِلَةِ!', 300, 430, 650, 180, 'call', 380, 330], ['stream', 'الشَّجَرَة', 'لَيْمُونٌ عَلَى الشَّجَرَةِ!', 10, 10, 420, 260, 'eat', 40, 60], ['forest', 'السِّيَاج', 'اللَّيْمُونُ قُرْبَ السِّيَاجِ!', 300, 300, 700, 140, 'sit', 520, 200]]);
STATIONS[25] = Q('najma', 'najma', 230, [['cave', 'النَّافِذَة', 'النَّجْمَةُ فِي السَّمَاءِ!', 300, 60, 520, 330, 'call', 450, 120], ['stream', 'المِنْظَار', 'النَّجْمَةُ تَلْمَعُ قُرْبَ المِنْظَارِ!', 100, 250, 260, 230, 'eat', 130, 230], ['forest', 'الطَّاوِلَة', 'النَّجْمَةُ تُضِيءُ فَوْقَ الطَّاوِلَةِ!', 360, 430, 520, 170, 'sit', 450, 330]]);
STATIONS[27] = Q('warda', 'warda', 195, [['cave', 'الحَدِيقَة', 'مَا أَجْمَلَ الحَدِيقَةَ!', 300, 330, 600, 250, 'call', 450, 320], ['stream', 'الزُّهُور', 'مَا أَجْمَلَ الزُّهُورَ!', 10, 380, 300, 220, 'eat', 60, 340], ['forest', 'الشَّجَرَة', 'الوَرْدَةُ تَحْتَ الشَّجَرَةِ!', 0, 0, 330, 330, 'sit', 40, 240]]);
STATIONS[28] = Q('yad', 'yad', 210, [['cave', 'الحَدِيقَة', 'اليَدُ تُلَوِّحُ بِالتَّحِيَّةِ!', 300, 330, 600, 250, 'call', 330, 170], ['stream', 'الزُّهُور', 'لَمْسَةٌ لَطِيفَةٌ لِلزُّهُورِ!', 10, 380, 300, 220, 'eat', 60, 340], ['forest', 'الشَّجَرَة', 'اليَدُ قُرْبَ الشَّجَرَةِ!', 0, 0, 330, 330, 'sit', 40, 240]]);
STATIONS[18] = Q('usfur', 'usfur', 220, [['cave', 'العُشّ', 'يَعُودُ العُصْفُورُ إِلَى العُشِّ!', 220, 130, 240, 170, 'call', 250, 120], ['stream', 'الحُبُوب', 'العُصْفُورُ يَلْتَقِطُ الحُبُوبَ!', 520, 430, 420, 150, 'eat', 600, 340], ['forest', 'الأَغْصَان', 'يَقِفُ عَلَى الغُصْنِ!', 330, 20, 380, 130, 'sit', 420, 20]]);
STATIONS[20] = Q('fanus', 'fanus', 270, [['cave', 'الطَّاوِلَة', 'الفَانُوسُ فَوْقَ الطَّاوِلَةِ!', 300, 430, 600, 180, 'call', 440, 330], ['stream', 'النَّافِذَة', 'ضَوْءُ الفَانُوسِ وَالقَمَرِ!', 700, 60, 340, 260, 'eat', 720, 200], ['forest', 'السَّجَّادَة', 'الفَانُوسُ فَوْقَ السَّجَّادَةِ!', 0, 420, 260, 200, 'sit', 20, 330]]);
STATIONS[19] = Q('ghassala', 'ghassala', 270, [['cave', 'الحَصِيرَة', 'الغَسَّالَةُ تَدُورُ!', 330, 440, 500, 180, 'call', 460, 330], ['stream', 'النَّافِذَة', 'نُورُ الشَّمْسِ لِلْغَسِيلِ!', 20, 60, 360, 250, 'eat', 50, 200], ['forest', 'الدُّرْج', 'الغَسَّالَةُ قُرْبَ الدَّرَجِ!', 820, 300, 200, 200, 'sit', 840, 230]]);
STATIONS[24] = Q('mawza', 'mawza', 240, [['cave', 'الطَّاوِلَة', 'المَوْزُ فَوْقَ الطَّاوِلَةِ!', 200, 430, 700, 180, 'call', 420, 330], ['stream', 'النَّافِذَة', 'مَوْزَةٌ صَفْرَاءُ!', 380, 60, 420, 250, 'eat', 460, 200], ['forest', 'الرَّفّ', 'المَوْزَةُ عَلَى الرَّفِّ!', 0, 40, 330, 300, 'sit', 40, 200]]);
STATIONS[26] = Q('hudhud', 'hudhud', 310, [['cave', 'العُشْب', 'الهُدْهُدُ عَلَى العُشْبِ!', 250, 430, 700, 180, 'call', 420, 340], ['stream', 'الأَزْهَار', 'يُحِبُّ الزُّهُورَ!', 850, 360, 190, 150, 'eat', 880, 250], ['forest', 'الشُّجَيْرَات', 'يَخْتَبِئُ بَيْنَ الشُّجَيْرَاتِ!', 0, 150, 300, 300, 'sit', 30, 200]]);
// the word the station's character stands for (sign text, audio and journey all use this, so picture, label and sound always match)
const STATION_WORD = { 1: 'أسد', 2: 'بطة', 3: 'تمساح', 4: 'ثعلب', 5: 'جمل', 6: 'حصان', 7: 'خروف', 8: 'دب', 9: 'ذئب', 16: 'طاووس', 17: 'ظبي', 10: 'رمان', 11: 'زهرة', 12: 'سيارة', 13: 'شمس', 14: 'صاروخ', 15: 'ضفدع', 21: 'قمر', 22: 'كتاب', 23: 'ليمون', 25: 'نجمة', 27: 'وردة', 28: 'يد', 20: 'فانوس', 19: 'غسالة', 24: 'موزة', 26: 'هدهد', 18: 'عصفور' };
// fully vocalized station words for the sign (plain word -> vocalized)
export const SIGNV = { 'أسد': 'أَسَد', 'بطة': 'بَطَّة', 'تمساح': 'تِمْسَاح', 'ثعلب': 'ثَعْلَب', 'جمل': 'جَمَل', 'حصان': 'حِصَان', 'خروف': 'خَرُوف', 'دب': 'دُبّ', 'ذئب': 'ذِئْب', 'رمان': 'رُمَّان', 'زهرة': 'زَهْرَة', 'سيارة': 'سَيَّارَة', 'شمس': 'شَمْس', 'صاروخ': 'صَارُوخ', 'ضفدع': 'ضِفْدَع', 'طاووس': 'طَاوُوس', 'ظبي': 'ظَبْي', 'عصفور': 'عُصْفُور', 'غسالة': 'غَسَّالَة', 'فانوس': 'فَانُوس', 'قمر': 'قَمَر', 'كتاب': 'كِتَاب', 'ليمون': 'لَيْمُون', 'موزة': 'مَوْزَة', 'نجمة': 'نَجْمَة', 'هدهد': 'هُدْهُد', 'وردة': 'وَرْدَة', 'يد': 'يَد' };
export const stationWord = (l, fallback) => (STATION_WORD[l.id] && l.words.find(w => w.word === STATION_WORD[l.id] && w.emojiImg)) || fallback;
// a station whose word audio is still pending (synthetic, not yet confirmed by the teacher) is hidden from students; the teacher panel can switch it on
export const stationPending = id => !!(STATION_WORD[id] && PENDING.list.some(p => isBlockedAudio(p.path) && p.word === STATION_WORD[id]));
export const hasStation = id => !!STATIONS[id] && (!stationPending(id) || !!store.s.showPending);
const img = (src, cls, st) => { const i = document.createElement('img'); i.src = src; i.className = cls; i.draggable = false; if (st) i.style.cssText = st; return i; };
export function buildStation(sc, l, word, opts = {}) {
  const C = STATIONS[l.id], S = C.dir;
  const world = el('div', 'stb-world'); sc.appendChild(world);
  world.appendChild(img(S + C.plate, 'stb-plate'));
  // drifting clouds
  C.clouds.forEach(([n, x, y, d], i) => world.appendChild(img(P + n + '.webp', 'stb-cloud', `left:${x}px;top:${y}px;animation-duration:${d}s;animation-delay:-${i * 23}s`)));
  // windsock: pole + sock swinging from the ring
  if (C.pole) world.appendChild(img(S + 'pole.webp', 'stb-pole', `left:${C.pole[0]}px;top:${C.pole[1]}px;width:${C.pole[2]}px;height:${C.pole[3]}px`));
  if (C.sock) world.appendChild(img(S + 'sock.webp', 'stb-sock', `left:${C.sock[0]}px;top:${C.sock[1]}px;width:${C.sock[2]}px;height:${C.sock[3]}px`));
  // pond: ripples and lotus that bob
  C.ripples.forEach(([x, y], i) => world.appendChild(el('div', 'stb-rip', '')).style.cssText = `left:${x}px;top:${y}px;animation-delay:-${i * 0.9}s`);
  C.lotus.forEach(([k, x, y, w], i) => world.appendChild(img(S + 'lotus' + k + '.webp', 'stb-lotus', `left:${x - w / 2}px;top:${y - w * .42}px;width:${w}px;animation-delay:-${i * .7}s`)));
  let sImg = null;
  if (opts.static && C.static) { const d = img(C.static[0], 'stb-duck', `left:${C.static[1]}px;top:${C.static[2]}px;width:${C.static[3]}px;position:absolute;z-index:3`); sImg = d; world.appendChild(d); }
  if (C.moon) world.appendChild(el('div', 'stb-moonglow', '')).style.cssText = `left:${C.moon[0] - 150}px;top:${C.moon[1] - 150}px`;
  // plane on the runway built from the approved parts
  const plane = el('div', 'stb-plane'); const pin = el('div', 'stb-pin'); plane.appendChild(pin); world.appendChild(plane);
  const add = (n, x, y, w, extra = '') => { const i = img(P + n + '.webp', 'stb-pp ' + extra, `left:${x}px;top:${y}px;` + (w ? `width:${w}px` : '')); pin.appendChild(i); return i; };
  const sh = el('div', 'stb-shadow'); pin.appendChild(sh);
  add('plane_gear_main', 130, 205, 95); add('plane_gear_nose', 455, 210, 85);
  // wheels that really turn: the approved wheel sprite sits on each tyre with a small white mark so the rotation is visible
  const wheel = (cx, cy, d) => { const w = el('div', 'stb-wheel'); w.style.cssText = `left:${cx - d / 2}px;top:${cy - d / 2}px;width:${d}px;height:${d}px`; w.innerHTML = `<img src="${P}plane_wheel.webp" draggable="false"><i></i>`; pin.appendChild(w); };
  wheel(177, 308, 91); wheel(502, 312, 75);
  add('plane_wing', 215, 30, 270, 'wing'); const fus = add('plane_fuselage_closed', 0, 0, 634);
  const door = add('plane_door', 358, 136, 108, 'door'); door.style.opacity = 0;
  const stairs = add('plane_stairs', 205, 150, 165, 'stairs'); stairs.style.cssText += ';transform:scaleX(-1) translateY(-30px);opacity:0;transition:opacity .7s,transform .9s;transform-origin:50% 0';
  const prop = add('plane_prop', 536, 86, 172, 'prop');
  let [PX, PY] = C.plane; const PX0 = PX, SC = .46; plane.style.left = PX + 'px'; plane.style.top = PY + 'px';
  const wx = x => PX + SC * x, wy = y => PY + SC * y;
  // walking pilot: feet-anchored, size follows depth (y), walk cycle pw0..pw7 (faces right, mirrored when going left)
  const pil = img(P + 'pp0.webp', 'stb-pilot'); world.appendChild(pil);
  const psh = el('div', 'stb-pshadow'); world.insertBefore(psh, pil);
  const place = (x, y, face = -1) => { pil.style.left = x + 'px'; pil.style.top = y + 'px'; { const hh = Math.round(y * C.pilotK * (+pil.dataset.hk || 1)); psh.style.cssText = `left:${x - hh * .3}px;top:${y - hh * .05}px;width:${hh * .6}px;height:${hh * .1}px;display:${pil.style.display === 'none' ? 'none' : ''}`; } pil.style.height = Math.round(y * C.pilotK * (+pil.dataset.hk || 1)) + 'px'; pil.style.setProperty('--f', face); };
  const wait = ms => new Promise(r => setTimeout(r, ms));
  let alive = true, busy = true, frame = 0; const stationLife = new AbortController();
  const HK = { pj0: .87, pj1: .91, pj2: .89, pj3: .89 }, setF = n => { pil.dataset.hk = HK[n] || 1; const left = /^(pw[0-7]|p[cdj][0-3])$/.test(n) && parseFloat(pil.style.getPropertyValue('--f')) < 0; if (left) { pil.dataset.nf = '1'; pil.src = P + n.slice(0, 2) + 'l' + n.slice(2) + '.webp'; } else { delete pil.dataset.nf; pil.src = P + n + '.webp'; } }; // walking left uses real left-facing frames (pwl0..7) instead of the mirrored right-facing ones
  const walk = async (pts, set, speed = .13, keep, stairs) => { let stairIdx = 0; set = set || ['pw0','pw1','pw2','pw3','pw4','pw5','pw6','pw7']; pil.classList.remove('breathe'); for (const [tx, ty] of pts) {
    let x = parseFloat(pil.style.left), y = parseFloat(pil.style.top); const d = Math.hypot(tx - x, ty - y), dur = d / speed, t0 = performance.now(), x0 = x, y0 = y;
    await new Promise(res => { const f = t => { if (!alive) return res(); let k = Math.max(0, Math.min(1, (t - t0) / dur)); if (stairs) { const n = set.length, i = Math.min(n - 1, Math.floor(k * n)), u = k * n - i; k = (i + Math.min(1, u / .6)) / n; stairIdx = i; } place(x0 + (tx - x0) * k, y0 + (ty - y0) * k, tx < x0 - 1 ? -1 : tx > x0 + 1 ? 1 : parseFloat(pil.style.getPropertyValue('--f') || -1)); setF(stairs ? set[stairIdx] : set[Math.max(0, Math.floor((t - t0) / (set.length === 8 ? Math.max(70, Math.round(.72 * (parseFloat(pil.style.height) || 170) / (speed * 8))) : 130))) % set.length]); pil.style.translate = '0 ' + (-Math.abs(Math.sin((t - t0) / 90 * Math.PI / 4 * 1)) * 5).toFixed(1) + 'px'; pil.style.rotate = (Math.sin((t - t0) / 90 * Math.PI / 4) * (ty > y0 + 20 ? 4 : 1.5)).toFixed(1) + 'deg'; k < 1 ? requestAnimationFrame(f) : res(); }; requestAnimationFrame(f); }); }
    pil.style.translate = ''; pil.style.rotate = ''; if (!keep) setF('pp0'); };
  let DOORX = wx(405); const DOORY = wy(268); let SBX = wx(250); const SBY = wy(292); const setHome = px => { PX = px; plane.style.left = px + 'px'; DOORX = wx(405); SBX = wx(250); }; const STAND = [580, C.standY];
  const pilotReact = () => { if (busy) return; pil.src = P + 'pp2.webp'; pil.classList.add('hop'); setTimeout(() => { pil.src = P + 'pp0.webp'; pil.classList.remove('hop'); }, 1300); };
  const signs = () => { hang.classList.add('show'); ws.classList.add('show'); };
  // sequence: fly in, land, door opens, stairs down, pilot walks to the duck, open exploration; clicking the plane sends the pilot back and the plane takes off
  async function land() {
    if (!alive) return;
    busy = true; pil.style.display = 'none'; fus.src = P + 'plane_fuselage_closed.webp'; door.style.opacity = 0; stairs.style.opacity = 0;
    plane.className = 'stb-plane fly-in'; plane.classList.add('flying'); let glide = null; const A0 = world.parentElement && world.parentElement.querySelector('.fr-an'); let r0 = A0 && A0.offsetParent ? A0.getBoundingClientRect() : null, t0x = A0 ? +A0.dataset.tx || 0 : 0, t0y = A0 ? +A0.dataset.ty || 0 : 0;
    const clr = homeBox ? clearDuck('land') : null; /* the plane is already off to the side: the duck slides out of the landing path while it flies in */
    if (r0 && A0) { /* the glide adapts to the duck's FINAL spot: a duck left of the landing spot is overflown, the plane passes above its head and then comes down beside it (no duck move, wheels end on the same ground line) */
      const wr = world.getBoundingClientRect(), k = world.offsetWidth ? wr.width / world.offsetWidth : 1, W = 640 * SC, Hh = 300 * SC, fsc = A0.offsetParent ? A0.offsetParent.getBoundingClientRect().width / (A0.offsetParent.offsetWidth || 1) : 1, ddx = ((+A0.dataset.tx || 0) - t0x) * fsc, ddy = ((+A0.dataset.ty || 0) - t0y) * fsc;
      const dl = (r0.left + ddx - wr.left) / k, dr = (r0.right + ddx - wr.left) / k, dt = (r0.top + ddy - wr.top) / k, lift = PY + Hh - dt + 8;
      if (dl < PX + W * .2 && dr > -200 && lift > 0 && lift < PY - 6) { const ax1 = Math.max(dl - W - 24 - PX, -880), ax2 = Math.min(Math.max(dr + 24 - PX, ax1 + 60), 0), y0 = -Math.max(330, lift + 60);
        glide = [{ transform: `translate(-900px,${y0}px) scale(.46) rotate(-4deg)`, offset: 0 }, { transform: `translate(${ax1}px,${-lift}px) scale(.46) rotate(-2deg)`, offset: .45 }, { transform: `translate(${ax2}px,${-lift}px) scale(.46) rotate(2deg)`, offset: .72 }, { transform: 'translate(0px,0px) scale(.46) rotate(0deg)', offset: 1 }]; } }
    let glideAnim = null; if (glide) { plane.style.animation = 'none'; glideAnim = plane.animate(glide, { duration: 4200, easing: 'cubic-bezier(.3,.6,.5,1)', fill: 'forwards' }); }
    await wait(4200); if (clr) await clr; if (glideAnim) { glideAnim.cancel(); plane.style.animation = ''; } if (!alive) return;
    plane.className = 'stb-plane'; plane.classList.add('rolling'); await wait(1300); plane.classList.remove('rolling'); if (!alive) return; if (await clearDuck('settle')) return; /* a duck the child dropped under the landing plane slides out sideways (no lift) */
    fus.src = P + 'plane_fuselage_open.webp'; door.style.opacity = 1; door.style.transformOrigin = '0 50%'; door.style.transform = 'scaleX(.05)'; door.style.transition = 'transform .8s'; void door.offsetWidth; door.style.transform = 'scaleX(.06)'; door.style.opacity = 0; await wait(500);
    if (!alive) return; stairs.style.opacity = 1; stairs.style.transform = 'scaleX(-1)'; audio.pop(); await wait(900); if (!alive) return;
    place(DOORX, DOORY, -1); pil.style.display = ''; pil.classList.remove('hop');
    const an = sc.querySelector('.fr-an') || world.querySelector('.stb-duck'), wr = world.getBoundingClientRect();
    let tx = STAND[0]; if (an) { const r = an.getBoundingClientRect(), k = (world.offsetWidth ? wr.width / world.offsetWidth : 0) || .844; tx = pilotStandX({ L: (r.left - wr.left) / k, R: (r.right - wr.left) / k, gap: C.gap, hh: Math.round(C.walkY[1] * C.pilotK), W: world.offsetWidth || 1366 }); }
    await walk([[SBX + 8, SBY]], ['pd0','pd1','pd2','pd3'], .05, true, true); await walk([[SBX - 20, C.walkY[0]], [tx, C.walkY[1]]]);
    pil.style.setProperty('--f', 1); if (an) { an.classList.add('hop'); setTimeout(() => an.classList.remove('hop'), 1300); } if (!alive) return; audio.pop(); /* STALE-SOUND GUARD (owner night directive section 15): every sound of the landing/take-off sequence plays only while this station is alive; a quick leave + return never hears the old station */
    for (const [n, ms, up] of [['pj0', 200, 0], ['pj1', 230, 34], ['pj2', 260, 46], ['pj3', 260, 0], ['pk0', 450, 0], ['pk1', 600, 0]]) { setF(n); pil.style.translate = '0 ' + (-up) + 'px'; place(parseFloat(pil.style.left), parseFloat(pil.style.top), 1); await wait(ms); if (!alive) return; }
    pil.style.translate = ''; setF('pp0');
    pil.classList.add('breathe'); busy = false; signs(); onArrive && onArrive(); startRoam();
  }
  /* keep the flight paths clear: a duck inside the take-off or landing path is moved smoothly (never through the plane) to the nearest free side, no child error, no row.
     When the move would cross the plane's own box it first steps below (or above) the plane, then slides sideways. Returns true only if the scene was left. */
  // A held friend owns its position. The plane waits for release/cancel or the scene's end, never for a timeout that overrides the hand.
  const held = A => A.classList.contains('dragging');
  const stationSignal = stationLife.signal;
  const isGone = A => !alive || !A.isConnected;
  const ifStationLives = (A, quietMs) => new Promise(resolve => {
    if (isGone(A)) { resolve('left'); return; }
    let timer, obs;
    const finish = result => { if (timer !== undefined) clearTimeout(timer); if (obs) obs.disconnect(); A.removeEventListener('pointerdown', grab, true); stationSignal.removeEventListener('abort', quit); resolve(result); };
    const quit = () => finish('left');
    const grab = e => { if (e.isTrusted && !A.dataset.locked && !held(A)) finish('regrab'); };
    stationSignal.addEventListener('abort', quit, { once: true });
    if (held(A)) {
      // The product's draggable removes this class on native pointerup/cancel. Do not manufacture a drop.
      obs = new MutationObserver(() => { if (isGone(A)) quit(); else if (!held(A)) finish('released'); });
      obs.observe(A, { attributes: true, attributeFilter: ['class'] });
    } else {
      A.addEventListener('pointerdown', grab, true);
      timer = setTimeout(() => finish(isGone(A) ? 'left' : held(A) ? 'regrab' : 'settled'), quietMs);
    }
  });
  async function waitForChild(A, needsQuiet = false) {
    for (;;) {
      if (isGone(A)) return false;
      if (!held(A) && !needsQuiet) return true;
      const result = await ifStationLives(A, 450); // Existing drop/cancel settles, including the delayed scene clamp.
      if (result === 'left') return false;
      if (result === 'settled') return true;
      needsQuiet = true; // Release or regrab restarts the quiet window; a long hold does not expire.
    }
  }
  const slideForPlane = (A, tx, ty, ms) => new Promise(resolve => {
    if (isGone(A) || held(A)) { resolve(false); return; }
    let timer;
    const done = finished => { if (timer !== undefined) clearTimeout(timer); A.removeEventListener('pointerdown', hand, true); stationSignal.removeEventListener('abort', quit); resolve(finished); };
    const quit = () => done(false);
    const hand = e => {
      if (!e.isTrusted || A.dataset.locked || held(A)) return;
      // Capture runs before draggable takes its origin. Freeze at the rendered position, not the old animated destination.
      const m = new DOMMatrixReadOnly(getComputedStyle(A).transform);
      A.style.transition = 'none'; A.dataset.tx = m.m41; A.dataset.ty = m.m42;
      A.style.transform = `translate(${m.m41}px,${m.m42}px)`;
      void A.offsetWidth; A.style.transition = '';
      done(false);
    };
    A.addEventListener('pointerdown', hand, true);
    stationSignal.addEventListener('abort', quit, { once: true });
    A.dataset.tx = tx; A.dataset.ty = ty;
    A.style.transition = `transform ${ms}ms ease`; A.style.transform = `translate(${tx}px,${ty}px)`;
    timer = setTimeout(() => { if (!isGone(A)) A.style.transition = ''; done(!isGone(A)); }, ms + 60);
  });
  let homeBox = null;
  async function clearDuck(kind) {
    const A = world.parentElement && world.parentElement.querySelector('.fr-an'); if (!A || !A.offsetParent) return false;
    // A renewed grab interrupts any pending leg. Wait for the child again, then measure new bounds and recalculate.
    let needsQuiet = false;
    for (;;) {
      if (!(await waitForChild(A, needsQuiet))) return true;
      const result = await clearDuckPass(kind, A);
      if (result !== 'regrab') return result === 'left' || !alive;
      needsQuiet = true;
    }
  }
  async function clearDuckPass(kind, A) {
    if (isGone(A)) return 'left'; if (held(A)) return 'regrab';
    const wr = world.getBoundingClientRect(), ws = world.offsetWidth ? wr.width / world.offsetWidth : 1, sr = A.offsetParent.getBoundingClientRect(), r = A.getBoundingClientRect(), pr = plane.getBoundingClientRect();
    if (kind === 'takeoff') homeBox = { l: pr.left, r: pr.right, t: pr.top, b: pr.bottom };
    if (!homeBox && kind !== 'settle') return false;
    const h = homeBox || { l: pr.left, r: pr.right, t: pr.top, b: pr.bottom }, path = kind === 'settle' ? { l: pr.left + 4, r: pr.right - 4, t: pr.top + 4, b: pr.bottom - 4 } : kind === 'takeoff' ? { l: h.l - 4, r: h.r + 380 * ws, t: h.t - 20 * ws, b: h.b + 20 * ws } : { l: sr.left, r: h.r + 4, t: h.t - 20 * ws, b: h.b + 20 * ws };
    if (!(r.right > path.l && r.left < path.r && r.bottom > path.t && r.top < path.b)) return false;
    const dR = path.r + 8 - r.left, dL = path.l - 8 - r.right, okR = r.right + dR <= sr.right, okL = r.left + dL >= sr.left;
    const cand = []; if (okR) cand.push(dR); if (okL) cand.push(dL); cand.sort((u, v) => Math.abs(u) - Math.abs(v)); if (!cand.length && kind === 'land') { /* narrow scene: the duck has no free side, so the PLANE lands beside it instead (no duck move, no resize): home x shifts to the nearer free side of the duck, wheels stay on the ground line */
      const k = ws || 1, dl = (r.left - wr.left) / k, dr = (r.right - wr.left) / k, W = 640 * SC, M = 24, ww = world.offsetWidth || 1e9, opts = [dr + M, dl - M - W].filter(x => x >= 8 && x + W <= ww - 8).sort((a, b) => Math.abs(a - PX) - Math.abs(b - PX));
      if (opts.length) { const dxw = opts[0] - PX; setHome(opts[0]); homeBox = { l: homeBox.l + dxw * k, r: homeBox.r + dxw * k, t: homeBox.t, b: homeBox.b }; return false; } }
    const cx = r.left + r.width / 2, pcx = (h.l + h.r) / 2, planeHere = kind === 'takeoff';
    (window.__clr = window.__clr || []).push({ kind, r: [r.left, r.right, r.top, r.bottom].map(Math.round), sr: [sr.left, sr.right].map(Math.round), path: [path.l, path.r].map(Math.round), cand: cand.map(Math.round), ws }); /* diagnostics only */
    const fs = sr.width / (A.offsetParent.offsetWidth || sr.width) || 1;
    const go = (dx, dy, ms) => slideForPlane(A, (+A.dataset.tx || 0) + dx / fs, (+A.dataset.ty || 0) + dy / fs, ms);
    const interrupted = () => isGone(A) ? 'left' : 'regrab';
    for (const dx of cand) {
      const crosses = planeHere && ((cx < pcx) !== (cx + dx < pcx));
      if (!crosses) { return await go(dx, 0, 500) ? false : interrupted(); }
      const dDn = h.b + 8 - r.top, dUp = h.t - 8 - r.bottom;
      const dy = r.bottom + dDn <= sr.bottom ? dDn : r.top + dUp >= sr.top ? dUp : null;
      if (dy === null) continue;
      if (!(await go(0, dy, 350)) || !(await go(dx, 0, 550)) || !(await go(0, -dy, 350))) return interrupted(); /* back down to the ground line */ return false;
    }
    if (!cand.length || planeHere) { const dDn = h.b + 8 - r.top; if (r.bottom + dDn <= sr.bottom && kind === 'takeoff') { return await go(0, dDn, 450) ? false : interrupted(); } }
    return false;
  }
  async function depart() {
    if (busy) return; busy = true; plane.classList.add('ready');
    await walk([[SBX + 8, SBY]], null, .13, true); await walk([[DOORX, DOORY]], ['pc0','pc1','pc2','pc3'], .05, false, true); if (!alive) return;
    const boardingFriend = world.parentElement?.querySelector('.fr-an');
    if (boardingFriend?.isConnected && !(await waitForChild(boardingFriend))) return;
    if (!alive) return;
    pil.style.display = 'none'; door.style.opacity = 1; door.style.transform = 'scaleX(1)'; await wait(800); fus.src = P + 'plane_fuselage_closed.webp'; door.style.opacity = 0; stairs.style.opacity = 0; await wait(700); if (!alive) return; audio.pop();
    if (await clearDuck('takeoff')) return;
    if (!alive) return; plane.classList.add('takeoff'); engine(3.2, 80, 180); await wait(3200); if (!alive) return; plane.classList.remove('takeoff', 'ready'); land();
  }
  let onArrive = null;
  // Explore: after the landing the animal wanders on its own ground line (same art and gait as the Friends drag); it stops and turns instead of touching the pilot, and rests while the plane is busy.
  function startRoam() {
    if (!sImg || !opts.static || store.s.calm || store.s.reduce) return;
    const w = C.static[3], x0 = C.static[1], R = createRoam({ actor: C.actor, x: x0, minX: 60, maxX: Math.max(x0, Math.min(x0 + 300, PX - w - 24)) });
    ['walk0', 'walk1', 'sit', 'blink'].forEach((n, i) => { const im = new Image(); im.src = frameUrl(C, n.startsWith('walk') ? 'walk' : n, i); }); for (let i = 0; i < 6; i++) { const im = new Image(); im.src = frameUrl(C, 'walk', i); }
    const blocked = nx => { if (pil.style.display === 'none') return false; const px = parseFloat(pil.style.left), ph = (parseFloat(pil.style.height) || 170) * .345 + 10; return !(nx + w <= px - ph || nx >= px + ph); };
    let last = performance.now(), shown = '';
    const loop = t => { if (!alive || !sImg.isConnected) return; const dt = Math.min(.1, (t - last) / 1000); last = t;
      if (busy) { if (shown !== 'stand') { sImg.src = frameUrl(C, 'stand'); shown = 'stand'; sImg.style.translate = ''; sImg.style.rotate = ''; } }
      else { const o = R.step(dt, blocked); sImg.style.left = o.x + 'px'; sImg.style.scale = o.flip ? '-1 1' : '1 1'; sImg.style.translate = o.bob ? '0 ' + o.bob + 'px' : ''; sImg.style.rotate = o.tilt ? o.tilt + 'deg' : ''; const key = o.frame === 'walk' ? 'walk' + (o.i % 6) : o.frame; if (key !== shown) { sImg.src = frameUrl(C, o.frame, o.i); shown = key; } }
      requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  plane.onclick = e => { e.stopPropagation(); depart(); };
  pil.onclick = () => { pilotReact(); audio.pop(); };
  // hanging sign (letter) and word sign: text is typed in code, never inside a generated image
  const hang = el('div', 'stb-hang', `<i></i><i></i><b>${disp(l)}</b>`); sc.appendChild(hang);
  const ws = el('div', 'stb-wsign'); { const FAM = { 'ا': 'اأإآٱ', 'ي': 'يى' }[l.glyph] || l.glyph, MK = /[\u064B-\u0652\u0670\u0640]/, cs = [...(SIGNV[word] || word)]; let k = 0, h = ''; while (k < cs.length) { let j = k + 1; while (j < cs.length && MK.test(cs[j])) j++; const seg = cs.slice(k, j).join(''); h += FAM.includes(cs[k]) ? `<span class="hl">${seg}</span>` : seg; k = j; } ws.innerHTML = h; } sc.appendChild(ws);
  setTimeout(land, 300);
  return { pilotReact, plane, prop, destroy() { alive = false; stationLife.abort(); }, set onArrive(f) { onArrive = f; } };
}

STATIONS[1] = Q('lion', 'lion', 232, [['cave', 'السَّهْل', 'يَزْأَرُ الأَسَدُ: أُووو!', 380, 400, 420, 160, 'call', 540, 420], ['stream', 'الْبِرْكَة', 'مَاءٌ عَذْبٌ!', 1000, 290, 240, 140, 'eat', 960, 400], ['forest', 'الشَّجَرَة', 'يَسْتَرِيحُ الأَسَدُ تَحْتَ الشَّجَرَةِ!', 0, 20, 330, 380, 'sit', 60, 300]], { plane: [660, 478], standY: 640, walkY: [640, 650], pilotK: .27, gap: 150 });
