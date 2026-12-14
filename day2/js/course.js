/* Day 2 course map: modules in order, each listing lesson ids in order. */
LB.lessons = [];
LB.lesson = (def) => LB.lessons.push(def); // lesson files load before the player, so the registry lives here
LB.BOOK = { day: 2, key: 'la-d2', days: [[1, 'LLM basics'], [2, 'RAG and memory'], [3, 'Agent patterns']] };
LB.COURSE = [
  { n: '01', title: 'Finding the right text', group: 'matter', lessons: ['embed', 'chunk'] },
  { n: '02', title: 'Answering from it', group: 'laws', lessons: ['rag', 'search', 'memory'] },
];
