#!/usr/bin/env python3
"""GitHub Project #6 automation and reconciliation script.

Uses pure Python 3 stdlib (zero pip installs).
Never logs or prints tokens/secrets.
"""

import argparse
import json
import os
import re
import sys
import urllib.error
import urllib.parse
import urllib.request

REPO_OWNER = os.environ.get("REPO_OWNER", "Naily1st")
REPO_NAME = os.environ.get(
    "REPO_NAME", "if13pp13-helpdeks-layanan-akademik-kelompok-04"
)
PROJECT_OWNER = os.environ.get("PROJECT_OWNER", "Naily1st")
PROJECT_NUMBER = int(os.environ.get("PROJECT_NUMBER", "6"))
ALLOWED_ACC_ACTORS = {"Naily1st", "emsandisatuwiyanto"}

STATUS_EPIC = "Epic"
STATUS_BACKLOG = "Backlog"
STATUS_READY = "Ready"
STATUS_IN_PROGRESS = "In progress"
STATUS_IN_REVIEW = "In review"
STATUS_DONE = "Done"

TAMPIL_SHOW = "Show"
TAMPIL_HIDE = "Hide"

PREFIX_RE = re.compile(r"^\[(EP|PB|UI|DB|IMP|QA|INT)", re.IGNORECASE)
EP_RE = re.compile(r"^\[EP-(\d+)\]", re.IGNORECASE)
PB_RE = re.compile(r"^\[PB-(\d+)\]", re.IGNORECASE)
BRANCH_ISSUE_RE = re.compile(
    r"^(?:ui|db|imp|qa|int|feat|fix)/(\d+)(?:[-_/].*)?$", re.IGNORECASE
)
CLOSES_RE = re.compile(
    r"(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?)\s+#(\d+)", re.IGNORECASE
)


def ep_index(title: str):
    m = EP_RE.match(title.strip())
    return int(m.group(1)) if m else None


def sub_stage(title: str) -> int:
    """Return execution stage for sequential gating (EP-03+):
    1: UI / DB
    2: IMP / INT
    3: QA
    """
    m = PREFIX_RE.match(title.strip())
    if not m:
        return 2
    p = m.group(1).upper()
    if p in ("UI", "DB"):
        return 1
    if p == "QA":
        return 3
    return 2


class GitHubClient:
    def __init__(self, token: str, dry_run: bool = False):
        self.token = token
        self.dry_run = dry_run
        self.mutations = 0

    def rest(self, method: str, path: str, payload=None):
        if method != "GET" and self.dry_run:
            self.mutations += 1
            print(f"[DRY-RUN] REST {method} {path} -> {json.dumps(payload, ensure_ascii=False)[:180]}")
            return {}
        url = f"https://api.github.com/repos/{REPO_OWNER}/{REPO_NAME}/{path}"
        data = json.dumps(payload).encode("utf-8") if payload is not None else None
        req = urllib.request.Request(
            url,
            data=data,
            method=method,
            headers={
                "Authorization": f"Bearer {self.token}",
                "Accept": "application/vnd.github+json",
                "X-GitHub-Api-Version": "2022-11-28",
                "Content-Type": "application/json",
                "User-Agent": "pppl-project-automation",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                if method != "GET":
                    self.mutations += 1
                raw = resp.read().decode("utf-8")
                return json.loads(raw) if raw else {}
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", "replace")
            raise RuntimeError(f"REST {method} {path} HTTP {exc.code}: {body}") from exc

    def gql(self, query: str, variables=None, is_mutation: bool = False):
        if is_mutation and self.dry_run:
            self.mutations += 1
            print(f"[DRY-RUN] GQL {query.strip().splitlines()[0]} vars={json.dumps(variables, ensure_ascii=False)}")
            return {}
        payload = {"query": query}
        if variables:
            payload["variables"] = variables
        req = urllib.request.Request(
            "https://api.github.com/graphql",
            data=json.dumps(payload).encode("utf-8"),
            method="POST",
            headers={
                "Authorization": f"Bearer {self.token}",
                "Accept": "application/vnd.github+json",
                "GraphQL-Features": "sub_issues",
                "Content-Type": "application/json",
                "User-Agent": "pppl-project-automation",
            },
        )
        try:
            with urllib.request.urlopen(req, timeout=30) as resp:
                if is_mutation:
                    self.mutations += 1
                data = json.loads(resp.read().decode("utf-8"))
        except urllib.error.HTTPError as exc:
            body = exc.read().decode("utf-8", "replace")
            raise RuntimeError(f"GQL HTTP {exc.code}: {body}") from exc
        if "errors" in data:
            raise RuntimeError(f"GQL errors: {data['errors']}")
        return data["data"]


def fetch_project_meta(client: GitHubClient):
    q = """
    query($owner: String!, $number: Int!) {
      user(login: $owner) {
        projectV2(number: $number) {
          id
          title
          fields(first: 50) {
            nodes {
              ... on ProjectV2FieldCommon { id name dataType }
              ... on ProjectV2SingleSelectField {
                id
                name
                options { id name }
              }
            }
          }
        }
      }
    }
    """
    data = client.gql(q, {"owner": PROJECT_OWNER, "number": PROJECT_NUMBER})
    proj = data["user"]["projectV2"]
    if not proj:
        raise RuntimeError(f"Project #{PROJECT_NUMBER} not found for {PROJECT_OWNER}")
    fields = {}
    for f in proj["fields"]["nodes"]:
        if "name" not in f:
            continue
        entry = {"id": f["id"], "dataType": f.get("dataType")}
        if "options" in f:
            entry["options"] = {opt["name"]: opt["id"] for opt in f["options"]}
        fields[f["name"]] = entry
    if "Status" not in fields:
        raise RuntimeError("Project field 'Status' not found")
    if "Tampil" not in fields:
        raise RuntimeError("Project field 'Tampil' not found (create Single Select: Show, Hide)")
    return proj["id"], fields


def fetch_project_items(client: GitHubClient):
    items_by_issue = {}
    cursor = None
    q = """
    query($owner: String!, $number: Int!, $cursor: String) {
      user(login: $owner) {
        projectV2(number: $number) {
          items(first: 100, after: $cursor) {
            pageInfo { hasNextPage endCursor }
            nodes {
              id
              type
              isArchived
              fieldValues(first: 20) {
                nodes {
                  ... on ProjectV2ItemFieldSingleSelectValue {
                    name
                    field { ... on ProjectV2FieldCommon { name } }
                  }
                }
              }
              content {
                ... on Issue { number }
              }
            }
          }
        }
      }
    }
    """
    while True:
        data = client.gql(
            q, {"owner": PROJECT_OWNER, "number": PROJECT_NUMBER, "cursor": cursor}
        )
        conn = data["user"]["projectV2"]["items"]
        for node in conn["nodes"]:
            if node["type"] != "ISSUE":
                continue
            content = node.get("content") or {}
            num = content.get("number")
            if num is None:
                continue
            fvals = {}
            for fv in node["fieldValues"]["nodes"]:
                fname = (fv.get("field") or {}).get("name")
                if fname:
                    fvals[fname] = fv.get("name")
            items_by_issue[num] = {
                "item_id": node["id"],
                "is_archived": bool(node.get("isArchived")),
                "status": fvals.get("Status"),
                "tampil": fvals.get("Tampil"),
            }
        if not conn["pageInfo"]["hasNextPage"]:
            break
        cursor = conn["pageInfo"]["endCursor"]
    return items_by_issue


def fetch_all_issues(client: GitHubClient):
    issues = {}
    cursor = None
    q = """
    query($owner: String!, $name: String!, $cursor: String) {
      repository(owner: $owner, name: $name) {
        issues(first: 100, after: $cursor, orderBy: {field: CREATED_AT, direction: ASC}) {
          pageInfo { hasNextPage endCursor }
          nodes {
            id
            number
            title
            state
            labels(first: 30) { nodes { name } }
            assignees(first: 10) { nodes { login } }
            parent { number }
            subIssues(first: 50) { nodes { number } }
          }
        }
      }
    }
    """
    while True:
        data = client.gql(
            q, {"owner": REPO_OWNER, "name": REPO_NAME, "cursor": cursor}
        )
        conn = data["repository"]["issues"]
        for node in conn["nodes"]:
            issues[node["number"]] = {
                "id": node["id"],
                "number": node["number"],
                "title": node["title"],
                "state": node["state"],
                "labels": {l["name"] for l in node["labels"]["nodes"]},
                "assignees": [a["login"] for a in node["assignees"]["nodes"]],
                "parent": node["parent"]["number"] if node.get("parent") else None,
                "children": [c["number"] for c in (node.get("subIssues") or {}).get("nodes", [])],
            }
        if not conn["pageInfo"]["hasNextPage"]:
            break
        cursor = conn["pageInfo"]["endCursor"]
    return issues


def set_single_select(client, project_id, fields, item, field_name, value):
    key = field_name.lower()
    if item.get(key) == value:
        return False
    field_meta = fields[field_name]
    option_id = field_meta["options"].get(value)
    if not option_id:
        raise RuntimeError(f"Option '{value}' missing on field '{field_name}'")
    mut = """
    mutation($projectId: ID!, $itemId: ID!, $fieldId: ID!, $optionId: String!) {
      updateProjectV2ItemFieldValue(input: {
        projectId: $projectId,
        itemId: $itemId,
        fieldId: $fieldId,
        value: { singleSelectOptionId: $optionId }
      }) {
        projectV2Item { id }
      }
    }
    """
    client.gql(
        mut,
        {
            "projectId": project_id,
            "itemId": item["item_id"],
            "fieldId": field_meta["id"],
            "optionId": option_id,
        },
        is_mutation=True,
    )
    item[key] = value
    return True


def add_item_to_project(client, project_id, issue_node_id):
    mut = """
    mutation($projectId: ID!, $contentId: ID!) {
      addProjectV2ItemById(input: { projectId: $projectId, contentId: $contentId }) {
        item { id }
      }
    }
    """
    data = client.gql(
        mut, {"projectId": project_id, "contentId": issue_node_id}, is_mutation=True
    )
    if client.dry_run:
        return None
    return data["addProjectV2ItemById"]["item"]["id"]


def close_issue(client, issue, reason="completed", comment=None):
    if issue["state"] != "CLOSED":
        client.rest(
            "PATCH",
            f"issues/{issue['number']}",
            {"state": "closed", "state_reason": reason},
        )
        issue["state"] = "CLOSED"
    if comment:
        client.rest("POST", f"issues/{issue['number']}/comments", {"body": comment})


def ensure_label(client, issue, label):
    if label in issue["labels"]:
        return False
    client.rest("POST", f"issues/{issue['number']}/labels", {"labels": [label]})
    issue["labels"].add(label)
    return True


def remove_label(client, issue, label):
    if label not in issue["labels"]:
        return False
    encoded = urllib.parse.quote(label, safe="")
    client.rest("DELETE", f"issues/{issue['number']}/labels/{encoded}")
    issue["labels"].discard(label)
    return True


def maybe_open_pb_draft_pr(client, pb_issue, subs, issues):
    m = PB_RE.match(pb_issue["title"].strip())
    codes = {str(pb_issue["number"])}
    if m:
        codes.add(m.group(1))
        codes.add(m.group(1).lstrip("0") or "0")

    branches = client.rest("GET", "branches?per_page=100")
    if not isinstance(branches, list):
        return
    matched_branch = None
    for b in branches:
        bname = b["name"]
        for code in codes:
            if re.match(rf"^feat/pb-0*{re.escape(code)}(?:-|$)", bname, re.IGNORECASE):
                matched_branch = bname
                break
        if matched_branch:
            break
    if not matched_branch:
        return

    open_prs = client.rest(
        "GET",
        f"pulls?state=open&base=main&head={urllib.parse.quote(REPO_OWNER + ':' + matched_branch, safe='')}",
    )
    if isinstance(open_prs, list) and len(open_prs) > 0:
        return

    cmp_data = client.rest("GET", f"compare/main...{urllib.parse.quote(matched_branch, safe='/')}")
    if not isinstance(cmp_data, dict) or cmp_data.get("ahead_by", 0) <= 0:
        return

    sub_lines = "\n".join(
        f"- [x] #{s_num} {issues[s_num]['title']}" for s_num in subs
    )
    body = (
        f"Otomatis dibuat karena seluruh sub-issue untuk **#{pb_issue['number']}** telah selesai.\n\n"
        f"### Sub-issue Selesai\n{sub_lines}\n\n"
        f"### Checklist ACC\n"
        f"- [ ] Review & ACC Naila (beri label `acc:naila` pada issue #{pb_issue['number']})\n"
        f"- [ ] Review & ACC Dosen (beri label `acc:dosen` pada issue #{pb_issue['number']})\n\n"
        f"Closes #{pb_issue['number']}"
    )
    client.rest(
        "POST",
        "pulls",
        {
            "title": f"{pb_issue['title']} (Siap Review)",
            "head": matched_branch,
            "base": "main",
            "draft": True,
            "body": body,
        },
    )


def find_ancestor_ep(issue_num, issues):
    seen = set()
    cur = issue_num
    while cur and cur not in seen:
        seen.add(cur)
        iss = issues.get(cur)
        if not iss:
            break
        if EP_RE.match(iss["title"].strip()) and "duplicate" not in iss["labels"]:
            return cur
        cur = iss.get("parent")
    return None


def handle_branch_create(client, project_id, fields, issues, items, ref, sender):
    if not ref:
        return
    m = BRANCH_ISSUE_RE.match(ref.strip())
    if not m:
        print(f"Branch '{ref}' does not contain issue number prefix; skipping direct move.")
        return
    issue_num = int(m.group(1))
    issue = issues.get(issue_num)
    if not issue or issue["state"] != "OPEN" or "duplicate" in issue["labels"]:
        return
    ep_num = find_ancestor_ep(issue_num, issues)
    if ep_num is not None:
        ep_iss = issues[ep_num]
        ep_it = items.get(ep_num)
        ep_active = (ep_it and ep_it.get("status") == STATUS_BACKLOG) or (
            "sprint-active" in ep_iss["labels"]
        )
        if not ep_active:
            print(
                f"Branch '{ref}' references #{issue_num} under inactive EP #{ep_num}; "
                "skipping direct move to save API mutations."
            )
            return
        ep_idx = ep_index(ep_iss["title"])
        pb_num = issue.get("parent")
        if ep_idx is not None and ep_idx >= 3 and pb_num and pb_num in issues:
            my_stage = sub_stage(issue["title"])
            blocking = [
                c
                for c in issues[pb_num]["children"]
                if c in issues
                and "duplicate" not in issues[c]["labels"]
                and issues[c]["state"] == "OPEN"
                and sub_stage(issues[c]["title"]) < my_stage
            ]
            if blocking:
                print(
                    f"Branch '{ref}' references #{issue_num} (stage {my_stage}), "
                    f"blocked by open earlier-stage sub-issues {blocking}; skipping move."
                )
                return
    item = items.get(issue_num)
    if not item or item["is_archived"]:
        return
    set_single_select(client, project_id, fields, item, "Status", STATUS_IN_PROGRESS)
    set_single_select(client, project_id, fields, item, "Tampil", TAMPIL_SHOW)
    if not issue["assignees"] and sender:
        client.rest("POST", f"issues/{issue_num}/assignees", {"assignees": [sender]})
        issue["assignees"].append(sender)
    print(f"Branch create '{ref}' -> #{issue_num} moved to '{STATUS_IN_PROGRESS}' (Show)")


def handle_pr_closed(client, issues, pr_number, merged, base_ref, head_ref, pr_body):
    if not merged or not base_ref:
        return
    nums = set()
    for m in CLOSES_RE.finditer(pr_body or ""):
        nums.add(int(m.group(1)))
    m_head = BRANCH_ISSUE_RE.match((head_ref or "").strip())
    if m_head:
        nums.add(int(m_head.group(1)))
    for num in sorted(nums):
        issue = issues.get(num)
        if issue and issue["state"] == "OPEN" and "duplicate" not in issue["labels"]:
            close_issue(
                client,
                issue,
                reason="completed",
                comment=f"Ditutup otomatis setelah PR #{pr_number} (`{head_ref}` → `{base_ref}`) di-merge.",
            )
            print(f"PR #{pr_number} merged into '{base_ref}' -> closed issue #{num}")


def handle_issue_event(client, issues, action, issue_number, label, sender):
    if action == "labeled" and label == "acc:naila" and sender not in ALLOWED_ACC_ACTORS:
        issue = issues.get(issue_number)
        if issue:
            remove_label(client, issue, "acc:naila")
            client.rest(
                "POST",
                f"issues/{issue_number}/comments",
                {
                    "body": (
                        f"@{sender} Label `acc:naila` hanya dapat diberikan oleh "
                        f"`Naily1st` (atau admin yang ditunjuk). Label telah dilepas otomatis."
                    )
                },
            )
            print(f"Removed unauthorized 'acc:naila' added by '{sender}' on #{issue_number}")
    elif action == "assigned":
        print(f"Assignee added on #{issue_number} by '{sender}'; reconciling PB readiness.")


def reconcile(client, project_id, fields, issues, items):
    # 1. Auto-add any non-duplicate prefixed issue missing from Project #6
    for num, issue in sorted(issues.items()):
        if "duplicate" in issue["labels"]:
            continue
        if num not in items and PREFIX_RE.match(issue["title"].strip()):
            item_id = add_item_to_project(client, project_id, issue["id"])
            if item_id:
                items[num] = {
                    "item_id": item_id,
                    "is_archived": False,
                    "status": None,
                    "tampil": None,
                }
            print(f"Added missing issue #{num} to Project #{PROJECT_NUMBER}")

    def active_item(num):
        it = items.get(num)
        if not it or it["is_archived"]:
            return None
        return it

    def set_both(num, status=None, tampil=None):
        it = active_item(num)
        if not it:
            return
        if status is not None:
            set_single_select(client, project_id, fields, it, "Status", status)
        if tampil is not None:
            set_single_select(client, project_id, fields, it, "Tampil", tampil)

    # 2. Classify non-duplicate hierarchy
    eps = sorted(
        num
        for num, iss in issues.items()
        if "duplicate" not in iss["labels"] and EP_RE.match(iss["title"].strip())
    )
    ep_set = set(eps)
    pb_set = set()
    sub_set = set()

    ep_to_pbs = {}
    pb_to_subs = {}

    for ep_num in eps:
        pbs = [
            c
            for c in issues[ep_num]["children"]
            if c in issues and "duplicate" not in issues[c]["labels"]
        ]
        # Also include issues that declare parent=ep_num even if subIssues pagination lagged
        for n, iss in issues.items():
            if iss["parent"] == ep_num and "duplicate" not in iss["labels"] and n not in pbs:
                pbs.append(n)
        pbs = sorted(pbs)
        ep_to_pbs[ep_num] = pbs
        for pb_num in pbs:
            pb_set.add(pb_num)
            subs = [
                c
                for c in issues[pb_num]["children"]
                if c in issues and "duplicate" not in issues[c]["labels"]
            ]
            for n, iss in issues.items():
                if iss["parent"] == pb_num and "duplicate" not in iss["labels"] and n not in subs:
                    subs.append(n)
            subs = sorted(subs)
            pb_to_subs[pb_num] = subs
            sub_set.update(subs)

    # 3. Duplicate issues: always Hide
    for num, iss in issues.items():
        if "duplicate" in iss["labels"]:
            set_both(num, tampil=TAMPIL_HIDE)

    # 4. Drag-to-Done sync for OPEN sub-issues
    for sub_num in sorted(sub_set):
        iss = issues[sub_num]
        it = active_item(sub_num)
        if it and iss["state"] == "OPEN" and it.get("status") == STATUS_DONE:
            close_issue(
                client,
                iss,
                reason="completed",
                comment="Ditutup otomatis karena kartu dipindahkan ke kolom **Done** di Project Board.",
            )
            print(f"Drag-to-Done -> closed sub-issue #{sub_num}")

    # 5. Apply EP -> PB -> Sub-issue rules
    for ep_num in eps:
        ep = issues[ep_num]
        ep_it = active_item(ep_num)
        pbs = ep_to_pbs[ep_num]
        all_pbs_acc = len(pbs) > 0 and all(
            "acc:naila" in issues[p]["labels"] and "acc:dosen" in issues[p]["labels"]
            for p in pbs
        )
        ep_active = (ep_it and ep_it.get("status") == STATUS_BACKLOG) or (
            "sprint-active" in ep["labels"]
        )

        if all_pbs_acc:
            close_issue(client, ep, reason="completed")
            set_both(ep_num, status=STATUS_DONE, tampil=TAMPIL_SHOW)
            for pb_num in pbs:
                close_issue(client, issues[pb_num], reason="completed")
                set_both(pb_num, status=STATUS_IN_REVIEW, tampil=TAMPIL_HIDE)
                for s_num in pb_to_subs[pb_num]:
                    set_both(s_num, status=STATUS_IN_PROGRESS, tampil=TAMPIL_HIDE)

        elif ep_active:
            ensure_label(client, ep, "sprint-active")
            set_both(ep_num, status=STATUS_BACKLOG, tampil=TAMPIL_HIDE)

            for pb_num in pbs:
                pb = issues[pb_num]
                pb_it = active_item(pb_num)
                subs = pb_to_subs[pb_num]
                has_acc = (
                    "acc:naila" in pb["labels"] and "acc:dosen" in pb["labels"]
                )
                all_subs_closed = len(subs) > 0 and all(
                    issues[s]["state"] == "CLOSED" for s in subs
                )
                any_sub_started = any(
                    issues[s]["state"] == "CLOSED"
                    or (
                        active_item(s)
                        and active_item(s).get("status")
                        in (STATUS_READY, STATUS_IN_PROGRESS, STATUS_IN_REVIEW)
                    )
                    for s in subs
                )
                any_sub_closed_or_active = any(
                    issues[s]["state"] == "CLOSED"
                    or (
                        active_item(s)
                        and active_item(s).get("status")
                        in (STATUS_IN_PROGRESS, STATUS_IN_REVIEW)
                    )
                    for s in subs
                )

                if has_acc:
                    # PB never enters Done; stays in In review until entire EP is ACC'd
                    close_issue(client, pb, reason="completed")
                    set_both(pb_num, status=STATUS_IN_REVIEW, tampil=TAMPIL_SHOW)
                    for s_num in subs:
                        set_both(s_num, status=STATUS_IN_PROGRESS, tampil=TAMPIL_HIDE)

                elif all_subs_closed:
                    set_both(pb_num, status=STATUS_IN_REVIEW, tampil=TAMPIL_SHOW)
                    for s_num in subs:
                        set_both(s_num, status=STATUS_IN_PROGRESS, tampil=TAMPIL_HIDE)
                    if not client.dry_run:
                        try:
                            maybe_open_pb_draft_pr(client, pb, subs, issues)
                        except Exception as exc:
                            print(f"Note: Draft PR check skipped for PB #{pb_num}: {exc}")

                else:
                    cur_pb_st = pb_it.get("status") if pb_it else None
                    all_subs_assigned = len(subs) > 0 and all(
                        len(issues[s]["assignees"]) > 0 for s in subs
                    )
                    pb_started = (
                        cur_pb_st
                        in (STATUS_READY, STATUS_IN_PROGRESS, STATUS_IN_REVIEW)
                    ) or any_sub_started or all_subs_assigned

                    if pb_started:
                        target_pb_st = (
                            STATUS_IN_PROGRESS if any_sub_closed_or_active else STATUS_READY
                        )
                        set_both(pb_num, status=target_pb_st, tampil=TAMPIL_HIDE)
                        ep_idx = ep_index(ep["title"])
                        use_stage_gate = ep_idx is not None and ep_idx >= 3

                        if use_stage_gate:
                            open_stages = [
                                sub_stage(issues[s]["title"])
                                for s in subs
                                if issues[s]["state"] == "OPEN"
                            ]
                            active_stage = min(open_stages) if open_stages else 99
                            for s_num in subs:
                                s_iss = issues[s_num]
                                s_it = active_item(s_num)
                                if s_iss["state"] == "CLOSED":
                                    set_both(s_num, status=STATUS_IN_PROGRESS, tampil=TAMPIL_SHOW)
                                elif sub_stage(s_iss["title"]) <= active_stage:
                                    cur_s_st = s_it.get("status") if s_it else None
                                    target_s_st = (
                                        STATUS_IN_PROGRESS
                                        if cur_s_st in (STATUS_IN_PROGRESS, STATUS_IN_REVIEW)
                                        else STATUS_READY
                                    )
                                    set_both(s_num, status=target_s_st, tampil=TAMPIL_SHOW)
                                else:
                                    # Locked until previous stage (UI/DB -> IMP/INT -> QA) is 100% closed
                                    set_both(s_num, status=STATUS_BACKLOG, tampil=TAMPIL_HIDE)
                        else:
                            # EP-01/EP-02: show ALL sub-issues until 100% of this PB's sub-issues are closed
                            for s_num in subs:
                                s_iss = issues[s_num]
                                s_it = active_item(s_num)
                                if s_iss["state"] == "CLOSED":
                                    set_both(s_num, status=STATUS_IN_PROGRESS, tampil=TAMPIL_SHOW)
                                else:
                                    cur_s_st = s_it.get("status") if s_it else None
                                    target_s_st = (
                                        STATUS_IN_PROGRESS
                                        if cur_s_st in (STATUS_IN_PROGRESS, STATUS_IN_REVIEW)
                                        else STATUS_READY
                                    )
                                    set_both(s_num, status=target_s_st, tampil=TAMPIL_SHOW)
                    else:
                        set_both(pb_num, status=STATUS_BACKLOG, tampil=TAMPIL_SHOW)
                        for s_num in subs:
                            set_both(s_num, status=STATUS_BACKLOG, tampil=TAMPIL_HIDE)

        else:
            set_both(ep_num, status=STATUS_EPIC, tampil=TAMPIL_SHOW)
            for pb_num in pbs:
                pb_iss = issues[pb_num]
                if pb_iss["state"] == "CLOSED":
                    set_both(pb_num, status=STATUS_IN_REVIEW, tampil=TAMPIL_HIDE)
                else:
                    set_both(pb_num, status=STATUS_BACKLOG, tampil=TAMPIL_HIDE)
                for s_num in pb_to_subs[pb_num]:
                    s_iss = issues[s_num]
                    if s_iss["state"] == "CLOSED":
                        set_both(s_num, status=STATUS_IN_PROGRESS, tampil=TAMPIL_HIDE)
                    else:
                        set_both(s_num, status=STATUS_BACKLOG, tampil=TAMPIL_HIDE)

    # 6. Legacy / orphan issues (not in EP/PB/Sub hierarchy and not duplicate)
    managed = ep_set | pb_set | sub_set
    for num, iss in sorted(issues.items()):
        if num in managed or "duplicate" in iss["labels"]:
            continue
        if iss["state"] == "CLOSED":
            set_both(num, status=STATUS_DONE, tampil=TAMPIL_HIDE)
        else:
            set_both(num, tampil=TAMPIL_HIDE)


def main():
    parser = argparse.ArgumentParser(description="Sync GitHub Project #6 automation")
    parser.add_argument(
        "--event",
        choices=["sync", "create", "pull_request_closed", "issues"],
        default="sync",
    )
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    token = os.environ.get("PROJECT_TOKEN", "").strip()
    if not token:
        if os.environ.get("GITHUB_ACTIONS") == "true":
            print(
                "::warning::PROJECT_TOKEN secret belum diset di Settings -> Secrets and variables -> Actions. "
                "Otomasi Project #6 dilewati sampai PAT (scope repo + project) ditambahkan."
            )
            return 0
        print("ERROR: PROJECT_TOKEN environment variable is required.", file=sys.stderr)
        return 1

    client = GitHubClient(token=token, dry_run=args.dry_run)
    project_id, fields = fetch_project_meta(client)
    items = fetch_project_items(client)
    issues = fetch_all_issues(client)

    print(
        f"Loaded Project #{PROJECT_NUMBER} ({len(items)} issue items), "
        f"{len(issues)} repo issues | event={args.event} | dry_run={args.dry_run}"
    )

    # Read event payload safely from environment variables (avoids shell injection)
    if args.event == "create":
        if os.environ.get("EV_REF_TYPE") == "branch":
            handle_branch_create(
                client,
                project_id,
                fields,
                issues,
                items,
                os.environ.get("EV_REF", ""),
                os.environ.get("EV_SENDER", ""),
            )
    elif args.event == "pull_request_closed":
        handle_pr_closed(
            client,
            issues,
            os.environ.get("EV_PR_NUMBER", ""),
            os.environ.get("EV_PR_MERGED", "").lower() == "true",
            os.environ.get("EV_BASE_REF", ""),
            os.environ.get("EV_HEAD_REF", ""),
            os.environ.get("EV_PR_BODY", ""),
        )
    elif args.event == "issues":
        issue_num_raw = os.environ.get("EV_ISSUE_NUMBER", "").strip()
        if issue_num_raw.isdigit():
            handle_issue_event(
                client,
                issues,
                os.environ.get("EV_ACTION", ""),
                int(issue_num_raw),
                os.environ.get("EV_LABEL", ""),
                os.environ.get("EV_SENDER", ""),
            )

    reconcile(client, project_id, fields, issues, items)
    print(f"Done. Total mutations {'planned' if args.dry_run else 'executed'}: {client.mutations}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
