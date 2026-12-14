# Live Agents

Agentic AI as short interactive lessons. Every lesson is one animated scene with a "Your turn" step where you change the inputs and watch what happens.

| Day | Topic | Lessons |
|---|---|---|
| 1 | LLM basics | Tokens and temperature, the context window, structured output, tool calling, the agent loop |
| 2 | RAG and memory | Embeddings, chunking, RAG, keyword / vector / hybrid search, agent memory |
| 3 | Agent patterns | Chain and route, ReAct and plan-first, reflection, LangGraph graphs, checkpoints and approval |

## Open it

Open `day1/index.html` in a browser. No server or install is needed. The days link to each other.

## Edit it

Each day is a folder: `lessons/*.js` (one file per lesson), `js/` (the player), `css/`, `template.html`.

```bash
cd day3 && python3 build.py
```

This writes `index.html` and a standalone copy in `dist/`.

Check a page for console errors with headless Chrome:

```bash
node tools/shoot.mjs day3/index.html --errors-only
```

## Note

Scores, rankings, token counts and call counts in the scenes are illustrative. They are chosen to teach the idea, not measured from a real model.
