#!/usr/bin/env python3
"""Assemble the Day 3 lesson player into one self-contained page.

    python3 build.py               -> index.html (open it straight in a browser)
                                      dist/live-agents-day3.html (body-only version for the Artifact)
    python3 build.py --out X.html  -> write only X.html (a private preview while editing)

Inputs: template.html, css/app.css + css/*.css, js/kit.js, js/scene.js, js/course.js, lessons/*.js (sorted), js/player.js.
Each script file gets its own <script>, so a mistake in one lesson cannot stop the others.
"""
import argparse
import re
import os
import pathlib
import tempfile

HERE = pathlib.Path(__file__).resolve().parent


def _split_selectors(sel: str) -> list:
    """Split a selector list on top-level commas (commas inside :is()/:where() stay)."""
    parts, depth, cur = [], 0, ""
    for ch in sel:
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth -= 1
        if ch == "," and depth == 0:
            parts.append(cur.strip())
            cur = ""
        else:
            cur += ch
    parts.append(cur.strip())
    return [p for p in parts if p]


def _parse_block(s: str, i: int):
    """Parse CSS from s[i] until the matching '}' (or the end). Items:
    ('decl', text) | ('rule', prelude, items) | ('raw', text) for @keyframes/@font-face kept verbatim."""
    items, buf, paren = [], "", 0
    n = len(s)
    while i < n:
        ch = s[i]
        if ch in "\"'":  # copy strings whole
            j = i + 1
            while j < n and s[j] != ch:
                j += 2 if s[j] == "\\" else 1
            buf += s[i : j + 1]
            i = j + 1
            continue
        if ch == "(":
            paren += 1
        elif ch == ")":
            paren -= 1
        if ch == "{" and paren == 0:
            prelude = buf.strip()
            buf = ""
            if re.match(r"@(-webkit-)?keyframes|@font-face|@property", prelude):
                depth, j = 1, i + 1
                while depth and j < n:
                    depth += {"{": 1, "}": -1}.get(s[j], 0)
                    j += 1
                items.append(("raw", prelude + " " + s[i:j]))
                i = j
                continue
            children, i = _parse_block(s, i + 1)
            items.append(("rule", prelude, children))
            continue
        if ch == "}" and paren == 0:
            if buf.strip():
                items.append(("decl", buf.strip()))
            return items, i + 1
        if ch == ";" and paren == 0:
            if buf.strip():
                items.append(("decl", buf.strip() + ";"))
            buf = ""
        else:
            buf += ch
        i += 1
    if buf.strip():
        items.append(("decl", buf.strip()))
    return items, i


def _emit(items, parents, out):
    """Write items as flat CSS. parents = resolved selector list of the enclosing rule, or None at top level."""
    decls = [it[1] for it in items if it[0] == "decl"]
    if decls:
        if parents:
            out.append(f"{', '.join(parents)} {{ {' '.join(decls)} }}")
        else:
            out.extend(decls)  # @import and the like
    for it in items:
        if it[0] == "raw":
            out.append(it[1])
        elif it[0] == "rule":
            prelude, children = it[1], it[2]
            if prelude.startswith("@"):
                inner = []
                _emit(children, parents, inner)
                out.append(f"{prelude} {{\n" + "\n".join(inner) + "\n}")
            else:
                sels = []
                for c in _split_selectors(prelude):
                    if not parents:
                        sels.append(c.replace("&", ":root") if "&" in c else c)
                    else:
                        for p in parents:
                            sels.append(c.replace("&", p) if "&" in c else f"{p} {c}")
                _emit(children, sels, out)


def flatten_css(css: str) -> str:
    """Unnest CSS nesting so the page also styles correctly in browsers from before 2023."""
    css = re.sub(r"/\*.*?\*/", "", css, flags=re.S)
    items, _ = _parse_block(css, 0)
    nested = any(
        it[0] == "rule" and not it[1].startswith("@") and any(ch[0] == "rule" for ch in it[2])
        for it in items
    ) or any(
        it[0] == "rule" and it[1].startswith("@")
        and any(ch[0] == "rule" and not ch[1].startswith("@") and any(g[0] == "rule" for g in ch[2]) for ch in it[2])
        for it in items
    )
    if not nested:
        return css
    out = []
    _emit(items, None, out)
    return "\n".join(out)


def assemble() -> str:
    tpl = (HERE / "template.html").read_text(encoding="utf-8")
    css_files = [HERE / "css" / "app.css"] + sorted(p for p in (HERE / "css").glob("*.css") if p.name != "app.css")
    css = "\n".join(f"/* ---- {p.name} ---- */\n{flatten_css(p.read_text(encoding='utf-8'))}" for p in css_files)
    js_files = [HERE / "js" / "kit.js", HERE / "js" / "scene.js", HERE / "js" / "sound.js", HERE / "js" / "course.js"]
    js_files += sorted((HERE / "lessons").glob("*.js"))
    js_files += [HERE / "js" / "player.js"]
    scripts = "\n".join(
        f"<script>/* ---- {p.relative_to(HERE)} ---- */\n{p.read_text(encoding='utf-8')}\n</script>" for p in js_files
    )
    return tpl.replace("/*CSS*/", css).replace("<!--SCRIPTS-->", scripts)


def write_atomic(path: pathlib.Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=path.parent, suffix=".tmp")
    with os.fdopen(fd, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


def full_document(body: str) -> str:
    return (
        '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n'
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n'
        "</head>\n<body>\n" + body + "\n</body>\n</html>\n"
    )


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", help="write only this file (full document)")
    args = ap.parse_args()
    body = assemble()
    if args.out:
        write_atomic(pathlib.Path(args.out), full_document(body))
        print("wrote", args.out)
        return
    write_atomic(HERE / "index.html", full_document(body))
    write_atomic(HERE / "dist" / "live-agents-day3.html", body)
    print(f"wrote index.html and dist/live-agents-day3.html ({len(body) / 1024:.0f} KB)")


if __name__ == "__main__":
    main()
