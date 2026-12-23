// Practice essays: 30 minutes of writing, a rating on five criteria, and a request for feedback.
import { SECTIONS } from './score.js';

const LIMIT = SECTIONS.w.minutes * 60_000;

// The criteria follow the official scoring guide for "Analyze an Issue", in our own words.
export const CRITERIA = [
  { id: 'posisi', name: 'Posisi', 6: 'Sikapmu jelas, tajam, menjawab tepat apa yang diminta tugas, dan memperhitungkan kasus yang membantahnya.', 4: 'Sikapmu jelas dan sesuai tugas, tetapi umum.', 2: 'Sikapmu kabur, atau tugasnya tidak terjawab.' },
  { id: 'alasan', name: 'Alasan dan contoh', 6: 'Alasannya meyakinkan, contohnya spesifik, dan kaitannya dengan sikapmu dijelaskan sampai tuntas.', 4: 'Alasannya relevan, tetapi contohnya masih umum atau berhenti di permukaan.', 2: 'Alasannya sedikit, tidak relevan, atau hanya mengulang sikapmu.' },
  { id: 'susunan', name: 'Susunan', 6: 'Setiap paragraf punya satu tugas dan setiap langkah mengikuti langkah sebelumnya.', 4: 'Susunannya bisa diikuti, tetapi sebagian perpindahan terasa meloncat.', 2: 'Pembaca harus menebak hubungan antarbagian.' },
  { id: 'bahasa', name: 'Kata dan kalimat', 6: 'Kata dipilih dengan tepat dan panjang kalimatnya bervariasi.', 4: 'Maksudnya sampai, dengan kata yang aman dan pola kalimat yang mirip.', 2: 'Kata yang kurang tepat sering mengaburkan maksud.' },
  { id: 'tata', name: 'Tata bahasa', 6: 'Hampir tanpa kesalahan, dan yang ada tidak mengganggu.', 4: 'Ada beberapa kesalahan, tetapi maksudnya tetap jelas.', 2: 'Kesalahannya sering dan mengganggu pembaca.' },
];

export const newEssay = ({ id, prompt, now }) => ({ id, prompt, text: '', at: now, deadline: now + LIMIT, rating: null });
export const isWriting = (essay, now) => essay.deadline != null && now < essay.deadline;

const change = (list, id, step) => list.map(e => (e.id === id ? { ...e, ...step(e) } : e));
export const writeEssay = (list, id, text, now) => change(list, id, e => (isWriting(e, now) ? { text } : {}));
export const finishEssay = (list, id, now) => change(list, id, e => (isWriting(e, now) ? { deadline: now } : {}));
export const rateEssay = (list, id, criterion, points) => change(list, id, e => ({ rating: { ...e.rating, [criterion]: points } }));

export function essayScore(rating) {
  const points = CRITERIA.map(c => rating?.[c.id]);
  return points.every(Boolean) ? Math.round(points.reduce((a, b) => a + b) / points.length * 2) / 2 : null;
}

export const words = text => text.split(/\s+/).filter(Boolean).length;

/** Text to paste into a chat with Claude; it asks for the same criteria as the self-rating. */
export function request({ statement, task }, text) {
  return `Nilai esai GRE (Analyze an Issue) ini seketat penilai resmi. Jangan menaikkan skor supaya saya senang.

Topik:
${statement}

Tugas:
${task}

Yang saya minta, dalam bahasa Indonesia:
1. Skor 0 sampai 6 dengan kelipatan 0,5, dan alasannya dalam dua kalimat.
2. Skor 1 sampai 6 untuk tiap kriteria: ${CRITERIA.map(c => c.name).join('; ')}.
3. Tiga hal yang paling menahan skornya. Kutip kalimat saya untuk masing-masing, lalu tulis perbaikannya dalam bahasa Inggris.
4. Satu paragraf saya yang ditulis ulang setara skor 6, dengan ide yang sama.

Esai saya (${words(text)} kata):
${text}`;
}
