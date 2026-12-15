"""Rebuild the offline inflection and collocation index from the bundled ECDICT shards."""
import gzip
import json
from pathlib import Path
import re
import string

folder = Path(__file__).resolve().parents[1] / "public/vendor/ecdict"
forms = {}
phrases = []
# Limit automatic selection to common patterns. Leave technical terms and loose
# noun sequences available through manual selection in the full dictionary.
patterns = re.compile(
    r"(?:(?:ask|back|blow|break|bring|build|burn|buy|call|carry|catch|check|clear|close|come|cut|deal|die|"
    r"draw|drop|end|fall|figure|fill|find|follow|get|give|go|grow|hand|hang|head|hold|keep|lay|leave|let|"
    r"look|make|move|pass|pay|pick|play|point|pull|push|put|reach|roll|rule|run|sell|set|show|shut|slow|"
    r"sort|speak|stand|step|stick|sum|take|tear|throw|track|try|turn|wake|walk|wear|wind|work|write) "
    r"(?:apart|around|away|back|down|off|out|over|through|up)"
    r"|(?:in|on|for|at|by|to|with|as) (?:the |a )?[a-z]+ (?:of|for|to|with|as)"
    r"|(?:come|go|keep|look|make|put|run|stand|take|get|catch|fall|cut) (?:up|down|out|away|back) (?:of|for|to|with|from|on))"
)
for initial in string.ascii_lowercase:
    with gzip.open(folder / (initial + ".gz"), "rt", encoding="utf-8") as stream:
        entries = json.load(stream)
    for word, entry in entries.items():
        if isinstance(entry, list):
            if re.fullmatch("[a-z-]+", word) and re.fullmatch("[a-z-]+", entry[1]):
                forms[word] = entry[1]
        elif patterns.fullmatch(word) and not entry.startswith(("[", "【")):
            phrases.append(word)

data = json.dumps({"forms": forms, "phrases": phrases}, separators=(",", ":")).encode()
(folder / "reading.gz").write_bytes(gzip.compress(data, mtime=0))
print(len(forms), "forms,", len(phrases), "expressions")
