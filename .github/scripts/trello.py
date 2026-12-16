import json
import os
import re
import subprocess
import sys

BOARD_ID = "67f50ecb3df09c4f0be008a3"
BRANCH_CARD = re.compile(r"^(?:trello[-_])?#?([1-9]\d*)(?:[-_]|$)", re.IGNORECASE)
COMMIT_CARD = re.compile(r"(?:\btrello[ \t:_-]*#?|^#?)([1-9]\d*)(?=[\s:,-]|$)", re.IGNORECASE)


def gh(*args: str) -> str:
    result = subprocess.run(
        ["gh", *args],
        capture_output=True,
        text=True,
        timeout=30,
        check=True,
    )
    return result.stdout


def get_items(endpoint: str) -> list[dict]:
    pages = gh("api", f"repos/{{owner}}/{{repo}}/{endpoint}?per_page=100", "--paginate", "--slurp")
    return [item for page in json.loads(pages) for item in page]


def find_card_number(branch: str, pr_number: str) -> str | None:
    match = BRANCH_CARD.match(branch.split("/")[-1])
    if match:
        return match.group(1)

    # Nyeste treff først. Ignorer GitHub-referanser som «Fiks beregning (#1234)».
    for commit in reversed(get_items(f"pulls/{pr_number}/commits")):
        match = COMMIT_CARD.search(commit["commit"]["message"])
        if match:
            return match.group(1)
    return None


def has_trello_comment(pr_number: str, url: str) -> bool:
    return any(
        comment["user"]["login"] == "github-actions[bot]" and url in comment["body"]
        for comment in get_items(f"issues/{pr_number}/comments")
    )


def main() -> None:
    pr_number = os.environ["PR_NUMBER"]
    card_number = find_card_number(os.environ["GITHUB_HEAD_REF"], pr_number)
    if not card_number:
        return

    url = f"https://trello.com/search?q={card_number}%20board:{BOARD_ID}"
    if not has_trello_comment(pr_number, url):
        gh("pr", "comment", pr_number, "--body", f"📋 [Trello #{card_number}]({url})")


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as error:
        sys.exit(f"GitHub CLI ({error.cmd[1]}) feilet med statuskode {error.returncode}")
    except subprocess.TimeoutExpired as error:
        sys.exit(f"GitHub CLI ({error.cmd[1]}) svarte ikke innen {error.timeout} sekunder")
