"""Publish verified Gitea releases using the GitHub job token."""
import hashlib
import json
import re
import subprocess
from urllib.request import urlopen

PROJECT = "brent/chatgpt-desktop-extra"
SOURCE = "https://build.maxwell.cloud/" + PROJECT
REPO = "BrentJMaxwell/chatgpt-desktop-extra"
RELEASES = f"repos/{REPO}/releases"


def run(*args, data=None):
    return subprocess.check_output(args, input=data).decode().strip()


def api(path, method="GET", data=None, **fields):
    args = ["gh", "api", "-X", method, path]
    if fields:
        data = json.dumps(fields).encode()
    elif data is not None:
        # The release upload endpoint rejects chunked input from stdin.
        args.extend(["-H", f"Content-Length: {len(data)}"])
    if data is not None:
        args.extend(["--input", "-", "-H", "Content-Type: " +
                     ("application/json" if fields else "application/octet-stream")])
    return json.loads(run(*args, data=data))


def download(tag, name):
    with urlopen(f"{SOURCE}/releases/download/{tag}/{name}", timeout=90) as response:
        return response.read()


def ensure_tag(tag):
    ref = "refs/tags/" + tag
    expected = run("git", "ls-remote", "--exit-code", SOURCE + ".git", ref)
    existing = run("git", "ls-remote", "origin", ref)
    if not existing:
        run("git", "fetch", "--no-tags", SOURCE + ".git", ref)
        if run("git", "rev-parse", "FETCH_HEAD") != expected.split()[0]:
            raise ValueError("Source tag changed")
        run("git", "push", "origin", "FETCH_HEAD:" + ref)
        existing = run("git", "ls-remote", "origin", ref)
    if existing != expected:
        raise ValueError("Tag mismatch for " + tag)


def digests(release):
    return {a["name"]: a["digest"] for a in release["assets"]}


def copy_release(source, draft):
    tag = source["tag_name"]
    if not re.fullmatch(r"v\d+\.\d+\.\d+(?:-[a-zA-Z0-9.-]+)?", tag):
        raise ValueError("Unexpected tag")
    files = {}
    for asset in source["assets"]:
        name = asset["name"]
        if not re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._-]*", name) or name in files:
            raise ValueError("Unsafe or duplicate filename")
        files[name] = download(tag, name)
        if len(files[name]) != asset["size"]:
            raise ValueError("Incomplete download")
    hashes = {n: hashlib.sha256(b).hexdigest() for n, b in files.items()}
    sums = {n: h for h, n in (line.split() for line in files["SHA256SUMS"].decode().splitlines())}
    if len(sums) < 2 or sums != {n: h for n, h in hashes.items() if n != "SHA256SUMS"}:
        raise ValueError("Incomplete release or invalid checksums")
    ensure_tag(tag)
    metadata = {k: source[k] for k in ("tag_name", "name", "body", "prerelease")}
    if draft is None:
        draft = api(RELEASES, "POST", draft=True, **metadata)
    if not draft["draft"] or any(draft[k] != v for k, v in metadata.items()):
        raise ValueError("Conflicting GitHub release")
    release_id = draft["id"]
    for name in files.keys() - digests(draft).keys():
        api(f"https://uploads.github.com/{RELEASES}/{release_id}/assets?name={name}",
            "POST", data=files[name])
    path = f"{RELEASES}/{release_id}"
    current = api(path)
    if not current["draft"] or any(current[k] != v for k, v in metadata.items()):
        raise ValueError("Draft changed")
    if digests(current) != {n: "sha256:" + h for n, h in hashes.items()}:
        raise ValueError("Uploaded files differ")
    api(path, "PATCH", draft=False, make_latest="legacy")
    print("Published", tag)


def main():
    github = json.loads(run("gh", "api", "--paginate", "--slurp", RELEASES))
    existing = {r["tag_name"]: r for page in github for r in page}
    pending = []
    page = 1
    while True:
        with urlopen(f"https://build.maxwell.cloud/api/v1/repos/{PROJECT}/releases?page={page}",
                     timeout=30) as response:
            releases = json.load(response)
        if not releases:
            break
        for release in releases:
            match = existing.get(release["tag_name"])
            if not release["draft"] and (not match or match["draft"]):
                pending.append((release, match))
        page += 1
    failures = []
    for source, draft in reversed(pending):
        try:
            copy_release(source, draft)
        except (ValueError, KeyError, OSError, subprocess.CalledProcessError) as error:
            failures.append(f"{source['tag_name']!r} ({type(error).__name__})")
    if failures:
        raise SystemExit("Could not mirror " + ", ".join(failures))
    print("Releases copied:", len(pending))


if __name__ == "__main__":
    main()
