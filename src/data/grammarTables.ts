import type { GrammarTableId, GrammarTableSelection } from '../types/vocab';

export interface GrammarColumnDef {
  index: number;
  label: string;
  shortLabel: string;
}

export interface PronounRowDef {
  key: string;
  label: string; // Subject pronoun label e.g. I, We...
  cells: [string, string, string, string, string];
}

export interface TenseRowDef {
  key: 'past' | 'present' | 'future';
  label: string;
  cells: [
    { formula: string; tokens: string[]; note?: string; muted?: boolean },
    { formula: string; tokens: string[]; note?: string; muted?: boolean },
    { formula: string; tokens: string[]; note?: string; muted?: boolean },
    { formula: string; tokens: string[]; note?: string; muted?: boolean },
  ];
}

export const PRONOUN_COLUMNS: GrammarColumnDef[] = [
  { index: 0, label: 'Đại từ chủ ngữ', shortLabel: 'Chủ ngữ (S)' },
  { index: 1, label: 'Đại từ Tân ngữ', shortLabel: 'Tân ngữ (O)' },
  { index: 2, label: 'Tính từ sở hữu', shortLabel: 'TTSH' },
  { index: 3, label: 'Đại từ sở hữu', shortLabel: 'ĐTSH' },
  { index: 4, label: 'Đại từ phản thân', shortLabel: 'Phản thân' },
];

export const PRONOUN_ROWS: PronounRowDef[] = [
  { key: 'I', label: 'I (Tôi)', cells: ['I', 'me', 'my', 'mine', 'myself'] },
  { key: 'We', label: 'We (Chúng tôi)', cells: ['We', 'us', 'our', 'ours', 'ourselves'] },
  { key: 'You', label: 'You (Bạn / Các bạn)', cells: ['You', 'you', 'your', 'yours', 'yourself/ yourselves'] },
  { key: 'They', label: 'They (Họ)', cells: ['They', 'Them', 'their', 'theirs', 'themselves'] },
  { key: 'He', label: 'He (Anh ấy)', cells: ['He', 'Him', 'his', 'his', 'himself'] },
  { key: 'She', label: 'She (Cô ấy)', cells: ['She', 'Her', 'her', 'hers', 'herself'] },
  { key: 'It', label: 'It (Nó)', cells: ['It', 'It', 'its', 'its', 'itself'] },
];

export const TENSE_COLUMNS: GrammarColumnDef[] = [
  { index: 0, label: 'ĐƠN', shortLabel: 'Đơn' },
  { index: 1, label: 'TIẾP DIỄN', shortLabel: 'Tiếp diễn' },
  { index: 2, label: 'HOÀN THÀNH', shortLabel: 'Hoàn thành' },
  { index: 3, label: 'HOÀN THÀNH TIẾP DIỄN', shortLabel: 'HT Tiếp diễn' },
];

export const ACTIVE_VOICE_ROWS: TenseRowDef[] = [
  {
    key: 'past',
    label: 'QUÁ KHỨ',
    cells: [
      { formula: 'S + V2/ed', tokens: ['S', 'V2/ed'] },
      { formula: 'S + was/were + Ving', tokens: ['S', 'was/were', 'Ving'] },
      { formula: 'S + had + V3/ed', tokens: ['S', 'had', 'V3/ed'] },
      { formula: 'S + had + been + Ving', tokens: ['S', 'had', 'been', 'Ving'], muted: true },
    ],
  },
  {
    key: 'present',
    label: 'HIỆN TẠI',
    cells: [
      { formula: 'S + V1', tokens: ['S', 'V1'] },
      { formula: 'S + am/is/are + Ving', tokens: ['S', 'am/is/are', 'Ving'] },
      { formula: 'S + have/has + V3/ed', tokens: ['S', 'have/has', 'V3/ed'] },
      { formula: 'S + have/has + been + Ving', tokens: ['S', 'have/has', 'been', 'Ving'], muted: true },
    ],
  },
  {
    key: 'future',
    label: 'TƯƠNG LAI',
    cells: [
      { formula: 'S + will + V0', tokens: ['S', 'will', 'V0'] },
      { formula: 'S + will be + Ving', tokens: ['S', 'will', 'be', 'Ving'] },
      { formula: 'S + will + have + V3/ed', tokens: ['S', 'will', 'have', 'V3/ed'] },
      { formula: 'S + will have been + Ving', tokens: ['S', 'will', 'have', 'been', 'Ving'], muted: true },
    ],
  },
];

export const PASSIVE_VOICE_ROWS: TenseRowDef[] = [
  {
    key: 'past',
    label: 'QUÁ KHỨ',
    cells: [
      { formula: 'S + was/were + V3/ed', tokens: ['S', 'was/were', 'V3/ed'] },
      { formula: 'S + was/were + being + V3/ed', tokens: ['S', 'was/were', 'being', 'V3/ed'] },
      { formula: 'S + had + been + V3/ed', tokens: ['S', 'had', 'been', 'V3/ed'] },
      {
        formula: 'S + had + been + being + V3/ed',
        tokens: ['S', 'had', 'been', 'being', 'V3/ed'],
        note: 'ít dùng',
        muted: true,
      },
    ],
  },
  {
    key: 'present',
    label: 'HIỆN TẠI',
    cells: [
      { formula: 'S + am/is/are + V3/ed', tokens: ['S', 'am/is/are', 'V3/ed'] },
      { formula: 'S + am/is/are + being + V3/ed', tokens: ['S', 'am/is/are', 'being', 'V3/ed'] },
      { formula: 'S + have/has + been + V3/ed', tokens: ['S', 'have/has', 'been', 'V3/ed'] },
      {
        formula: 'S + have/has + been + being + V3/ed',
        tokens: ['S', 'have/has', 'been', 'being', 'V3/ed'],
        note: 'ít dùng',
        muted: true,
      },
    ],
  },
  {
    key: 'future',
    label: 'TƯƠNG LAI',
    cells: [
      { formula: 'S + will + be + V3/ed', tokens: ['S', 'will', 'be', 'V3/ed'] },
      {
        formula: 'S + will + be + being + V3/ed',
        tokens: ['S', 'will', 'be', 'being', 'V3/ed'],
        note: 'ít dùng',
        muted: true,
      },
      { formula: 'S + will + have + been + V3/ed', tokens: ['S', 'will', 'have', 'been', 'V3/ed'] },
      {
        formula: 'S + will + have + been + being + V3/ed',
        tokens: ['S', 'will', 'have', 'been', 'being', 'V3/ed'],
        note: 'ít dùng',
        muted: true,
      },
    ],
  },
];

export interface ContextSentenceBankItem {
  table: GrammarTableId;
  colIndex: number;
  sentence: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const CONTEXT_SENTENCES: ContextSentenceBankItem[] = [
  // Pronouns — col 0 (Subject)
  {
    table: 'pronouns',
    colIndex: 0,
    sentence: '______ work together on the new marketing plan every morning.',
    options: ['They', 'Them', 'Their', 'Themselves'],
    correctIndex: 0,
    explanation: 'Đầu câu làm chủ ngữ đứng trước động từ "work" → dùng đại từ chủ ngữ "They".',
  },
  {
    table: 'pronouns',
    colIndex: 0,
    sentence: '______ reviewed all the financial reports before the meeting.',
    options: ['She', 'Her', 'Hers', 'Herself'],
    correctIndex: 0,
    explanation: 'Đứng đầu câu làm chủ ngữ cho động từ "reviewed" → dùng "She".',
  },
  // Pronouns — col 1 (Object)
  {
    table: 'pronouns',
    colIndex: 1,
    sentence: 'Please send the updated schedule to ______ before Friday.',
    options: ['me', 'I', 'my', 'mine'],
    correctIndex: 0,
    explanation: 'Sau giới từ "to" cần đại từ tân ngữ → dùng "me".',
  },
  {
    table: 'pronouns',
    colIndex: 1,
    sentence: 'The manager asked ______ to prepare the presentation.',
    options: ['us', 'we', 'our', 'ours'],
    correctIndex: 0,
    explanation: 'Đứng sau ngoại động từ "asked" làm tân ngữ → dùng "us".',
  },
  // Pronouns — col 2 (Possessive Adj)
  {
    table: 'pronouns',
    colIndex: 2,
    sentence: 'Don’t forget to bring ______ employee ID card to the seminar.',
    options: ['your', 'you', 'yours', 'yourself'],
    correctIndex: 0,
    explanation: 'Đứng trước cụm danh từ "employee ID card" → dùng tính từ sở hữu "your".',
  },
  {
    table: 'pronouns',
    colIndex: 2,
    sentence: 'The company announced ______ quarterly profits yesterday.',
    options: ['its', 'it', 'itself', 'theirs'],
    correctIndex: 0,
    explanation: 'Đứng trước danh từ "quarterly profits" chỉ sở hữu của "The company" → dùng "its".',
  },
  // Pronouns — col 3 (Possessive Pronoun)
  {
    table: 'pronouns',
    colIndex: 3,
    sentence: 'Our office is on the 3rd floor, and ______ is right above us.',
    options: ['theirs', 'their', 'them', 'they'],
    correctIndex: 0,
    explanation: 'Đứng một mình thay thế cho "their office" làm chủ ngữ → dùng đại từ sở hữu "theirs".',
  },
  {
    table: 'pronouns',
    colIndex: 3,
    sentence: 'This laptop is not _____; mine is still in the conference room.',
    options: ['hers', 'her', 'she', 'herself'],
    correctIndex: 0,
    explanation: 'Không có danh từ theo sau, mang nghĩa "của cô ấy" → dùng đại từ sở hữu "hers".',
  },
  // Pronouns — col 4 (Reflexive)
  {
    table: 'pronouns',
    colIndex: 4,
    sentence: 'The CEO ______ welcomed all the international guests at the gate.',
    options: ['himself', 'him', 'his', 'he'],
    correctIndex: 0,
    explanation: 'Nhấn mạnh chính chủ ngữ "The CEO" tự làm → dùng đại từ phản thân "himself".',
  },
  {
    table: 'pronouns',
    colIndex: 4,
    sentence: 'We fixed the network issue by ______ without calling IT support.',
    options: ['ourselves', 'our', 'ours', 'us'],
    correctIndex: 0,
    explanation: 'Cụm "by + đại từ phản thân" mang nghĩa tự mình làm → dùng "ourselves".',
  },

  // Active Voice
  {
    table: 'active',
    colIndex: 0,
    sentence: 'Our sales team ______ the annual target last month.',
    options: ['exceeded', 'was exceeded', 'exceeds', 'will exceed'],
    correctIndex: 0,
    explanation: 'Chủ động (sales team thực hiện hành động) + "last month" (Quá khứ đơn: S + V2/ed) → "exceeded".',
  },
  {
    table: 'active',
    colIndex: 0,
    sentence: 'Ms. Linh ______ our clients every Monday morning.',
    options: ['calls', 'is calling', 'called', 'is called'],
    correctIndex: 0,
    explanation: 'Thói quen lặp lại "every Monday" ở Hiện tại đơn chủ động (S + V1) → "calls".',
  },
  {
    table: 'active',
    colIndex: 1,
    sentence: 'Listen! The director ______ the new policy right now.',
    options: ['is explaining', 'explains', 'is explained', 'explained'],
    correctIndex: 0,
    explanation: 'Dấu hiệu "Listen! ... right now" → Hiện tại tiếp diễn chủ động (S + am/is/are + Ving).',
  },
  {
    table: 'active',
    colIndex: 1,
    sentence: 'At 9 a.m. yesterday, they ______ the new software on all laptops.',
    options: ['were installing', 'installed', 'were installed', 'are installing'],
    correctIndex: 0,
    explanation: 'Thời điểm xác định trong quá khứ "At 9 a.m. yesterday" → Quá khứ tiếp diễn (S + was/were + Ving).',
  },
  {
    table: 'active',
    colIndex: 2,
    sentence: 'She ______ three proposals for this client since January.',
    options: ['has written', 'wrote', 'has been written', 'writes'],
    correctIndex: 0,
    explanation: '"since January" + chủ động → Hiện tại hoàn thành (S + have/has + V3/ed).',
  },
  {
    table: 'active',
    colIndex: 2,
    sentence: 'By the time the train arrived, we ______ already ______ our tickets.',
    options: ['had / bought', 'have / bought', 'were / buying', 'had / been bought'],
    correctIndex: 0,
    explanation: 'Hành động xảy ra trước một mốc quá khứ → Quá khứ hoàn thành (S + had + V3/ed).',
  },
  {
    table: 'active',
    colIndex: 3,
    sentence: 'They ______ on this project continuously for 3 hours.',
    options: ['have been working', 'are working', 'have been worked', 'will work'],
    correctIndex: 0,
    explanation: 'Nhấn mạnh quá trình liên tục kéo dài đến hiện tại ("for 3 hours") → Hiện tại hoàn thành tiếp diễn.',
  },

  // Passive Voice
  {
    table: 'passive',
    colIndex: 0,
    sentence: 'The new bridge ______ by local engineers in 2024.',
    options: ['was built', 'built', 'has built', 'is building'],
    correctIndex: 0,
    explanation: '"The new bridge" là vật chịu tác động (Bị động) + "in 2024" → Quá khứ đơn bị động (S + was/were + V3/ed).',
  },
  {
    table: 'passive',
    colIndex: 0,
    sentence: 'All orders ______ within 24 hours after payment.',
    options: ['are processed', 'process', 'processing', 'have processed'],
    correctIndex: 0,
    explanation: 'Quy trình chung ở hiện tại + chủ ngữ "All orders" (Bị động) → Hiện tại đơn bị động (S + am/is/are + V3/ed).',
  },
  {
    table: 'passive',
    colIndex: 0,
    sentence: 'The final results ______ next Monday at 8 a.m.',
    options: ['will be announced', 'will announce', 'are announced', 'announced'],
    correctIndex: 0,
    explanation: '"next Monday" + chủ ngữ "The final results" (Bị động) → Tương lai đơn bị động (S + will + be + V3/ed).',
  },
  {
    table: 'passive',
    colIndex: 1,
    sentence: 'Please use the stairs because the elevator ______ right now.',
    options: ['is being repaired', 'is repairing', 'repaired', 'has been repaired'],
    correctIndex: 0,
    explanation: '"right now" + thang máy đang được sửa (Bị động) → Hiện tại tiếp diễn bị động (S + am/is/are + being + V3/ed).',
  },
  {
    table: 'passive',
    colIndex: 1,
    sentence: 'When I entered the room, the documents ______ by the assistant.',
    options: ['were being printed', 'were printing', 'printed', 'had printed'],
    correctIndex: 0,
    explanation: 'Đang diễn ra tại một thời điểm quá khứ + bị động → Quá khứ tiếp diễn bị động (S + was/were + being + V3/ed).',
  },
  {
    table: 'passive',
    colIndex: 2,
    sentence: 'All the invitations ______ to our VIP customers already.',
    options: ['have been sent', 'have sent', 'are sending', 'were sending'],
    correctIndex: 0,
    explanation: '"already" + "invitations" (được gửi đi) → Hiện tại hoàn thành bị động (S + have/has + been + V3/ed).',
  },
  {
    table: 'passive',
    colIndex: 2,
    sentence: 'By next Friday, the new warehouse ______ completely.',
    options: ['will have been finished', 'will finish', 'has been finished', 'was finished'],
    correctIndex: 0,
    explanation: '"By next Friday" (trước mốc tương lai) + bị động → Tương lai hoàn thành bị động (S + will + have + been + V3/ed).',
  },
];

export const DEFAULT_GRAMMAR_SELECTION: GrammarTableSelection = {
  pronouns: [0, 1, 2, 3, 4],
  active: [0, 1, 2, 3],
  passive: [0, 1, 2],
};
