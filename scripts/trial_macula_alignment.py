#!/usr/bin/env python3
"""
Phase 4 Trial: Align MACULA Greek (Nestle 1904 Lowfat XML) to OpenGNT v3.3 for 1 John (Book 62).

Alignment policy (per SYNTAXIS Reliability Plan):
- Align strictly by (chapter, verse) AND normalized Greek form (Unicode NFD, diacritics/punctuation stripped).
- NEVER align by token position alone (OpenGNT is NA28-equivalent; MACULA Greek is Nestle 1904).
- Log every unmatched token from either dataset with verse reference and Greek form.
- Extract clause boundaries, subject ('s'), object ('o'/'io'), predicate ('p'), and verbal copula ('vc') roles.

Attribution & Pinned Versions:
- OpenGNT v3.3 (eliranwong/OpenGNT, CC BY-SA 4.0)
- MACULA Greek Nestle 1904 Lowfat Syntax Trees (Clear-Bible/macula-greek, CC BY 4.0)
"""

import io
import json
import re
import unicodedata
import xml.etree.ElementTree as ET
import zipfile
from collections import defaultdict
from pathlib import Path


def normalize_greek(text: str) -> str:
    """Lowercase, normalize final sigma, strip diacritics and non-Greek punctuation."""
    if not text:
        return ""
    # Replace final sigma with standard sigma before NFD
    text = text.replace("ς", "σ").replace("’", "").replace("'", "").replace("᾽", "")
    nfd = unicodedata.normalize("NFD", text.lower())
    stripped = "".join(ch for ch in nfd if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^α-ω]", "", stripped)


def load_opengnt_1john(zip_path: Path):
    verses = defaultdict(list)

    def strip_b(s: str) -> str:
        s = s.strip()
        if s.startswith("〔"):
            s = s[1:]
        if s.endswith("〕"):
            s = s[:-1]
        return s

    with zipfile.ZipFile(zip_path) as zf:
        csv_name = [n for n in zf.namelist() if n.endswith(".csv") and not n.startswith("__MACOSX")][0]
        with io.TextIOWrapper(zf.open(csv_name), encoding="utf-8") as f:
            for i, line in enumerate(f):
                if i == 0:
                    continue
                cols = line.split("\t")
                if len(cols) < 12:
                    continue
                bcv = strip_b(cols[6]).split("｜")
                if len(bcv) < 3 or int(bcv[0]) != 62:
                    continue
                cv = f"{int(bcv[1])}:{int(bcv[2])}"
                gk = strip_b(cols[7]).split("｜")
                word = gk[2] if len(gk) > 2 else ""
                lemma = gk[3] if len(gk) > 3 else ""
                rmac = gk[4] if len(gk) > 4 else ""
                verses[cv].append({
                    "idx": len(verses[cv]),
                    "word": word,
                    "norm": normalize_greek(word),
                    "lemma": lemma,
                    "rmac": rmac,
                })
    return verses


def load_macula_1john(xml_path: Path):
    tree = ET.parse(xml_path)
    root = tree.getroot()
    verses = defaultdict(list)
    clause_counter = [0]

    def walk(elem, clause_id=None, inherited_role=None, clause_rule=None):
        tag = elem.tag
        cur_clause = clause_id
        cur_rule = clause_rule
        cur_role = elem.attrib.get("role") or inherited_role

        if tag == "wg" and elem.attrib.get("class") == "cl":
            clause_counter[0] += 1
            cur_clause = f"mcl_{clause_counter[0]}"
            cur_rule = elem.attrib.get("rule", "")
            # Reset inherited role at new clause boundary unless this wg itself has a role
            cur_role = elem.attrib.get("role")

        if tag == "w":
            ref = elem.attrib.get("ref", "")  # e.g., "1JN 4:8!10"
            m = re.match(r"1JN\s+(\d+):(\d+)!(\d+)", ref)
            if m:
                cv = f"{int(m.group(1))}:{int(m.group(2))}"
                form = (elem.text or elem.attrib.get("unicode") or "").strip()
                verses[cv].append({
                    "macula_id": elem.attrib.get("xml:id", ""),
                    "ref": ref,
                    "word": form,
                    "norm": normalize_greek(form),
                    "lemma": elem.attrib.get("lemma", ""),
                    "role": elem.attrib.get("role") or cur_role or "",
                    "clause_id": cur_clause or "",
                    "clause_rule": cur_rule or "",
                })
            return

        for child in elem:
            walk(child, cur_clause, cur_role, cur_rule)

    walk(root)
    return verses


def align_book(ognt_verses, mac_verses):
    aligned = {}
    unmatched = []
    total_ognt = 0
    total_mac = 0
    matched_count = 0

    all_cvs = sorted(
        set(ognt_verses.keys()) | set(mac_verses.keys()),
        key=lambda s: tuple(int(x) for x in s.split(":"))
    )

    for cv in all_cvs:
        o_toks = ognt_verses.get(cv, [])
        m_toks = mac_verses.get(cv, [])
        total_ognt += len(o_toks)
        total_mac += len(m_toks)

        # Ordered greedy match by normalized Greek form within the same verse (never by index alone)
        m_used = set()
        verse_aligned = {}
        m_cursor = 0

        for o in o_toks:
            found_j = None
            # Search forward from m_cursor first to preserve order on repeated words
            for j in range(m_cursor, len(m_toks)):
                if j not in m_used and m_toks[j]["norm"] == o["norm"] and o["norm"]:
                    found_j = j
                    break
            # Fallback: search earlier unused tokens in the same verse (handles word-order variants)
            if found_j is None:
                for j in range(0, m_cursor):
                    if j not in m_used and m_toks[j]["norm"] == o["norm"] and o["norm"]:
                        found_j = j
                        break

            if found_j is not None:
                m_used.add(found_j)
                if found_j >= m_cursor:
                    m_cursor = found_j + 1
                mt = m_toks[found_j]
                verse_aligned[str(o["idx"])] = {
                    "word": o["word"],
                    "macula_id": mt["macula_id"],
                    "clause_id": mt["clause_id"],
                    "clause_rule": mt["clause_rule"],
                    "role": mt["role"],
                }
                matched_count += 1
            else:
                unmatched.append({
                    "verse": f"1 John {cv}",
                    "source": "OpenGNT",
                    "idx": o["idx"],
                    "word": o["word"],
                    "norm": o["norm"],
                    "reason": "No matching normalized Greek form in MACULA Nestle1904 verse",
                })

        for j, mt in enumerate(m_toks):
            if j not in m_used:
                unmatched.append({
                    "verse": f"1 John {cv}",
                    "source": "MACULA",
                    "ref": mt["ref"],
                    "word": mt["word"],
                    "norm": mt["norm"],
                    "reason": "No matching normalized Greek form in OpenGNT v3.3 verse",
                })

        aligned[f"62:{cv}"] = verse_aligned

    return aligned, unmatched, {
        "book": "1 John (62)",
        "opengnt_version": "OpenGNT v3.3 (NA28-equivalent, CC BY-SA 4.0)",
        "macula_version": "Clear-Bible/macula-greek Nestle1904 lowfat 23-1john.xml (CC BY 4.0)",
        "opengnt_tokens": total_ognt,
        "macula_tokens": total_mac,
        "matched_tokens": matched_count,
        "match_rate_opengnt": round(matched_count / total_ognt * 100, 2) if total_ognt else 0.0,
        "unmatched_opengnt": sum(1 for u in unmatched if u["source"] == "OpenGNT"),
        "unmatched_macula": sum(1 for u in unmatched if u["source"] == "MACULA"),
    }


def main():
    base = Path("artifacts/file_generation/ttl=63d/intermediate")
    ognt = load_opengnt_1john(base / "opengnt/OpenGNT_BASE_TEXT.zip")
    mac = load_macula_1john(base / "syntaxis_project/data/macula_23_1john.xml")
    aligned, unmatched, stats = align_book(ognt, mac)

    out_dir = base / "syntaxis_project/data"
    with open(out_dir / "macula_1john_aligned.json", "w", encoding="utf-8") as f:
        json.dump({"meta": stats, "verses": aligned}, f, ensure_ascii=False, indent=2)
    with open(out_dir / "macula_1john_unmatched.log", "w", encoding="utf-8") as f:
        f.write(f"# MACULA Greek <-> OpenGNT v3.3 Unmatched Tokens Log (1 John)\n")
        f.write(f"# OpenGNT: {stats['opengnt_tokens']} | MACULA: {stats['macula_tokens']} | Matched: {stats['matched_tokens']} ({stats['match_rate_opengnt']}%)\n\n")
        for u in unmatched:
            f.write(json.dumps(u, ensure_ascii=False) + "\n")

    print(json.dumps(stats, indent=2))
    print("\nSample alignment — 1 John 4:8 (62:4:8):")
    for idx, info in aligned.get("62:4:8", {}).items():
        print(f"  [{idx:>2s}] {info['word']:12s} role={info['role']:4s} clause={info['clause_id']} ({info['clause_rule']})")
    print(f"\nFirst 5 unmatched entries (textual variants between NA28 & Nestle1904):")
    for u in unmatched[:5]:
        print(" ", u)


if __name__ == "__main__":
    main()
