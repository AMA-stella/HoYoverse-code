"""
GameWith のコード一覧ページから候補コードを抽出する簡易スクレイパー。
ページ構造変更やサイト側のアクセス制限で失敗する可能性があります。
取得したコードは自動的に交換済み・有効と断定せず、公式ページで確認してください。
"""
import json, re, time
from datetime import datetime, timezone
from pathlib import Path
import requests
from bs4 import BeautifulSoup

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "codes.json"
SOURCES = {
    "genshin": ("https://gamewith.jp/genshin/article/show/231856", "原神"),
    "zzz": ("https://gamewith.jp/zenless/452252", "ゼンゼロ"),
    "hsr": ("https://gamewith.jp/houkaistarrail/article/show/396232", "スタレ"),
}
HEADERS = {"User-Agent": "Mozilla/5.0 (compatible; HoyoCodeManager/1.0; +https://github.com/)"}
CODE_RE = re.compile(r"(?<![A-Z0-9])([A-Z0-9]{6,24})(?![A-Z0-9])")
REWARD_RE = re.compile(r"([^\n×x]{1,35}?)\s*[×x]\s*([\d,]+)")
SKIP = {"GAMEWITH", "GENSHIN", "ZENLESS", "HOYOLAB", "REDEMPTION", "SERIAL", "CODE", "LATEST", "UPDATE", "NEW"}

def fetch(game, url, label):
    print("Fetching", label, url)
    response = requests.get(url, headers=HEADERS, timeout=30)
    response.raise_for_status()
    soup = BeautifulSoup(response.text, "html.parser")
    text = soup.get_text("\n", strip=True)
    # コード一覧の見出し以降だけを対象にし、期限切れ一覧より前を優先
    start = text.find("最新のシリアルコード")
    if start < 0: start = text.find("交換コード(シリアルコード)一覧")
    if start < 0: start = text.find("シリアルコード一覧")
    section = text[start:] if start >= 0 else text
    for marker in ("期限切れの交換コード",):
        pos = section.find(marker)
        if pos > 0: section = section[:pos]
    found = []
    seen = set()
    # GameWithの記事テキストはコードと報酬が近接するため、前後の短い範囲を候補として抽出
    for match in CODE_RE.finditer(section):
        code = match.group(1).upper()
        if code in SKIP or code in seen: continue
        if not re.search(r"[A-Z]", code) or not re.search(r"\d", code) and len(code) < 9: continue
        # コード候補周辺のテキストから報酬を拾う。曖昧な場合は空配列にする。
        context = section[match.end():match.end()+260]
        rewards = []
        for rm in REWARD_RE.finditer(context):
            name = re.sub(r"\s+", " ", rm.group(1)).strip(" ・|")
            if not name or len(name) > 30: continue
            if any(x in name for x in ("期限", "入力", "コード", "自動", "こちら")): continue
            rewards.append({"name": name, "quantity": int(rm.group(2).replace(",", ""))})
            if len(rewards) >= 6: break
        # 明らかに記事本文由来の単語を除外し、実在のコード形式を優先
        if len(code) < 8 and not any(ch.isdigit() for ch in code): continue
        seen.add(code)
        found.append({
            "game": game, "code": code, "rewards": rewards,
            "expiry": None, "sourceName": "GameWith",
            "sourceUrl": url
        })
    print("Found", len(found), "codes for", label)
    return found

def main():
    codes = []
    for game, (url, label) in SOURCES.items():
        try:
            codes.extend(fetch(game, url, label))
        except Exception as exc:
            print("WARN:", label, exc)
        time.sleep(2)
    # 取得失敗時に既存データを空で上書きしない
    if not codes:
        print("No codes extracted; keeping previous data.")
        return
    old = {}
    if OUT.exists():
        try:
            old = {f"{x['game']}:{x['code']}": x for x in json.loads(OUT.read_text(encoding="utf-8")).get("codes", [])}
        except Exception: pass
    merged = {}
    for item in codes:
        key = f"{item['game']}:{item['code']}"
        prev = old.get(key, {})
        if not item["rewards"] and prev.get("rewards"): item["rewards"] = prev["rewards"]
        if prev.get("expiry"): item["expiry"] = prev["expiry"]
        merged[key] = item
    # 既存データの手動情報を維持
    for key, item in old.items():
        if key not in merged: merged[key] = item
    payload = {"updatedAt": datetime.now(timezone.utc).isoformat(), "codes": list(merged.values())}
    OUT.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print("Wrote", len(payload["codes"]), "codes")

if __name__ == "__main__":
    main()
