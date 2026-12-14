/* Day 1 course map: modules in order, each listing lesson ids in order. */
LB.lessons = [];
LB.lesson = (def) => LB.lessons.push(def); // lesson files load before the player, so the registry lives here
LB.BOOK = { day: 1, key: 'la-d1', days: [[1, 'LLM basics'], [2, 'RAG and memory'], [3, 'Agent patterns']] };
LB.COURSE = [
  { n: '01', title: 'How a model works', group: 'matter', lessons: ['tokens', 'context'] },
  { n: '02', title: 'From model to agent', group: 'laws', lessons: ['structured', 'tools', 'loop'] },
];
