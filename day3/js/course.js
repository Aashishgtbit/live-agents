/* Day 3 course map: modules in order, each listing lesson ids in order. */
LB.lessons = [];
LB.lesson = (def) => LB.lessons.push(def); // lesson files load before the player, so the registry lives here
LB.BOOK = { day: 3, key: 'la-d3', days: [[1, 'LLM basics'], [2, 'RAG and memory'], [3, 'Agent patterns']] };
LB.COURSE = [
  { n: '01', title: 'Agent patterns', group: 'matter', lessons: ['route', 'plan', 'reflect'] },
  { n: '02', title: 'LangGraph', group: 'laws', lessons: ['graph', 'human'] },
];
