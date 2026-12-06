import time
import uuid

ROOMS = {
    "paystack": {
        "id": "paystack",
        "name": "Paystack & B2B Ops",
        "business": "B2B Automation ($10k Stream A)",
        "x": -9.5,
        "z": 7.5,
        "color": "#ef4444",
        "lead": "Unassigned",
        "stats": {"today": 0, "running": 0, "turnaround": "—"},
        "tools": [],
    },
    "dev": {
        "id": "dev",
        "name": "Apps & Problem Solver",
        "business": "Global Apps & SaaS ($10k Stream B)",
        "x": 9.5,
        "z": -9.5,
        "color": "#22c55e",
        "lead": "Unassigned",
        "stats": {"today": 0, "running": 0, "turnaround": "—"},
        "tools": [],
    },
    "inbox": {
        "id": "inbox",
        "name": "Outreach & Closing",
        "business": "Client & Contract Pipeline",
        "x": -9.5,
        "z": -9.5,
        "color": "#f59e0b",
        "lead": "Unassigned",
        "stats": {"today": 0, "running": 0, "turnaround": "—"},
        "tools": [],
    },
    "research": {
        "id": "research",
        "name": "Market & Lead Intel",
        "business": "Opportunity Discovery",
        "x": 0.0,
        "z": -11.5,
        "color": "#3b82f6",
        "lead": "Unassigned",
        "stats": {"today": 0, "running": 0, "turnaround": "—"},
        "tools": [],
    },
    "cliporbit": {
        "id": "cliporbit",
        "name": "ClipOrbit Media",
        "business": "Audience & Inbound Funnel",
        "x": 9.5,
        "z": 7.5,
        "color": "#8b5cf6",
        "lead": "Unassigned",
        "stats": {"today": 0, "running": 0, "turnaround": "—"},
        "tools": [],
    },
    "analytics": {
        "id": "analytics",
        "name": "Revenue & QA Ops",
        "business": "$10,000 Goal Controller",
        "x": 0.0,
        "z": 11.5,
        "color": "#14b8a6",
        "lead": "Unassigned",
        "stats": {"today": 0, "running": 0, "turnaround": "—"},
        "tools": [],
    },
}

AGENTS = {}
TASKS = []
TEAM_MESSAGES = []
PROPOSALS = []
REVENUE_ENTRIES = []
PORTFOLIO_APPS = []

BRAIN_STATE = {
    "notes_count": 0,
    "recent_memories": [],
    "revenue_goal_usd": 10000,
}

STATION_MAP = {
    "hunter": "research",
    "scout": "research",
    "profiler": "research",
    "writer": "inbox",
    "outreach": "inbox",
    "editor": "cliporbit",
    "publisher": "cliporbit",
    "paystack": "paystack",
    "dev": "dev",
    "analyst": "analytics",
}

# Real, concrete playbooks assigned automatically when an agent finishes & becomes idle
DEPARTMENT_BACKLOG = {
    "paystack": {
        "task": (
            "Scan Nigerian e-commerce & logistics merchants for Paystack +"
            " WhatsApp receipt automation leads"
        ),
        "repo_key": "paystack",
        "handoff_to": "inbox",
        "handoff_msg": (
            "Completed merchant audit batch. Passing qualified B2B Paystack"
            " leads to Outreach for tailored 4-sentence pitches."
        ),
    },
    "research": {
        "task": (
            "Scrape & qualify remote Python/Node.js/AI backend contracts and"
            " high-fit internship leads"
        ),
        "repo_key": "inbox",
        "handoff_to": "inbox",
        "handoff_msg": (
            "New verified technical roles profiled in PostgreSQL. Ready for"
            " personalized pitch drafting."
        ),
    },
    "inbox": {
        "task": (
            "Draft grounded 4-sentence outreach pitches for PROFILED B2B and"
            " remote engineering leads"
        ),
        "repo_key": "inbox",
        "handoff_to": "analytics",
        "handoff_msg": (
            "Queued new PENDING_REVIEW outreach drafts. Requesting Dee's"
            " approval to push pipeline toward $10k."
        ),
    },
    "dev": {
        "task": (
            "Audit active problem-solving app repos, run health checks, and"
            " prepare next feature milestone"
        ),
        "repo_key": "dev",
        "handoff_to": "analytics",
        "handoff_msg": (
            "Verified deployment health and updated portfolio build metrics."
        ),
    },
    "cliporbit": {
        "task": (
            "Process & score high-retention short-form clips to drive inbound"
            " brand & client traffic"
        ),
        "repo_key": "cliporbit",
        "handoff_to": "analytics",
        "handoff_msg": (
            "Clip batch scored and staged for Dee's publishing approval."
        ),
    },
    "analytics": {
        "task": (
            "Reconcile $10,000 revenue pipeline, detect idle bottlenecks, and"
            " verify team SLA"
        ),
        "repo_key": "dev",
        "handoff_to": "research",
        "handoff_msg": (
            "Pipeline coverage checked against $10k target. Prioritizing"
            " high-ticket B2B & contract leads."
        ),
    },
}


def get_full_state_bundle() -> dict:
  return {
      "rooms": ROOMS,
      "agents": AGENTS,
      "tasks": TASKS[:60],
      "brain": BRAIN_STATE,
      "team_messages": TEAM_MESSAGES[:60],
      "proposals": PROPOSALS[:30],
      "revenue_entries": REVENUE_ENTRIES[:100],
      "portfolio_apps": PORTFOLIO_APPS[:50],
  }


def post_team_message(
    sender: str,
    recipient: str,
    text: str,
    kind: str = "handoff",
    room: str = "analytics",
) -> dict:
  msg = {
      "id": f"msg_{uuid.uuid4().hex[:8]}",
      "sender": sender,
      "recipient": recipient,
      "text": text,
      "kind": kind,
      "room": room,
      "timestamp": int(time.time()),
  }
  TEAM_MESSAGES.insert(0, msg)
  del TEAM_MESSAGES[60:]
  return msg


def create_or_update_agent(payload: dict, agent_id: str | None = None) -> dict:
  """Creates a brand-new agent or updates an existing agent directly from the UI."""
  aid = (
      agent_id
      or payload.get("id")
      or f"ag_{uuid.uuid4().hex[:6]}"
  ).strip()
  room_id = payload.get("room", "dev")
  if room_id not in ROOMS:
    room_id = "dev"

  existing = AGENTS.get(aid, {})
  tools_raw = payload.get("tools", existing.get("tools", []))
  if isinstance(tools_raw, str):
    tools_list = [t.strip() for t in tools_raw.split(",") if t.strip()]
  else:
    tools_list = list(tools_raw)

  name = (payload.get("name") or existing.get("name") or aid).strip()
  agent_obj = {
      "id": aid,
      "name": name,
      "room": room_id,
      "business": payload.get(
          "business", existing.get("business", ROOMS[room_id]["business"])
      ),
      "role": payload.get("role", existing.get("role", "Autonomous Specialist")),
      "color": payload.get("color", existing.get("color", ROOMS[room_id]["color"])),
      "state": payload.get("state", existing.get("state", "working")),
      "progress": int(payload.get("progress", existing.get("progress", 10))),
      "task": payload.get(
          "task",
          existing.get("task")
          or DEPARTMENT_BACKLOG.get(room_id, {}).get(
              "task", "Initializing mission"
          ),
      ),
      "mission": payload.get(
          "mission",
          existing.get(
              "mission",
              "Drive measurable progress toward Dee's $10,000 revenue goal"
              " and real-world app portfolio.",
          ),
      ),
      "tools": tools_list,
      "rule": payload.get(
          "rule",
          existing.get(
              "rule",
              "Never execute external sends, deploys, or financial mutations"
              " without Dee's approval.",
          ),
      ),
      "auto_work": bool(payload.get("auto_work", existing.get("auto_work", True))),
      "tasks_completed": int(existing.get("tasks_completed", 0)),
      "last_active": int(time.time()),
  }
  AGENTS[aid] = agent_obj

  if ROOMS[room_id]["lead"] == "Unassigned":
    ROOMS[room_id]["lead"] = name

  if not existing:
    TASKS.insert(
        0,
        {
            "id": f"tsk_{uuid.uuid4().hex[:6]}",
            "title": agent_obj["task"],
            "room": room_id,
            "agent": name,
            "status": "running",
            "progress": agent_obj["progress"],
        },
    )
    post_team_message(
        sender=name,
        recipient="All Agents",
        text=(
            f"Online in {ROOMS[room_id]['name']}. Active mission:"
            f" {agent_obj['task']}"
        ),
        kind="status",
        room=room_id,
    )

  return agent_obj


def delete_agent(agent_id: str) -> bool:
  if agent_id not in AGENTS:
    return False
  removed = AGENTS.pop(agent_id)
  for rm in ROOMS.values():
    if rm["lead"] == removed["name"]:
      remaining = [a["name"] for a in AGENTS.values() if a["room"] == rm["id"]]
      rm["lead"] = remaining[0] if remaining else "Unassigned"
  return True


def create_agent_proposal(data: dict) -> dict:
  """Allows an agent (or Dee) to propose hiring a new specialist or upgrading an existing agent."""
  proposal = {
      "id": f"prop_{uuid.uuid4().hex[:6]}",
      "proposed_by": data.get("proposed_by", "Team Orchestrator"),
      "action_type": data.get("action_type", "hire"),  # "hire" or "upgrade"
      "target_agent_id": data.get("target_agent_id", ""),
      "agent_name": data.get("agent_name", "New Specialist"),
      "room": data.get("room", "paystack"),
      "role": data.get("role", "Specialist Agent"),
      "mission": data.get("mission", ""),
      "tools": data.get("tools", ["Neon PostgreSQL", "Gemini API"]),
      "reason": data.get(
          "reason",
          "Detected workload bottleneck blocking $10,000 pipeline velocity.",
      ),
      "status": "pending",
      "created_at": int(time.time()),
  }
  PROPOSALS.insert(0, proposal)
  post_team_message(
      sender=proposal["proposed_by"],
      recipient="Dee (CEO)",
      text=(
          f"Team Proposal ({proposal['action_type'].upper()}):"
          f" {proposal['agent_name']} — {proposal['reason']}"
      ),
      kind="proposal",
      room=proposal["room"],
  )
  return proposal


def resolve_proposal(proposal_id: str, approve: bool) -> dict | None:
  prop = next((p for p in PROPOSALS if p["id"] == proposal_id), None)
  if not prop or prop["status"] != "pending":
    return None

  if not approve:
    prop["status"] = "rejected"
    return prop

  prop["status"] = "approved"
  target_id = (
      prop["target_agent_id"]
      if prop["action_type"] == "upgrade" and prop["target_agent_id"]
      else None
  )
  agent = create_or_update_agent(
      {
          "name": prop["agent_name"],
          "room": prop["room"],
          "role": prop["role"],
          "mission": prop["mission"],
          "tools": prop["tools"],
          "state": "working",
          "progress": 10,
      },
      agent_id=target_id,
  )
  post_team_message(
      sender="Dee (CEO)",
      recipient=agent["name"],
      text=f"Approved {prop['action_type']} request. Execute immediately.",
      kind="approval",
      room=agent["room"],
  )
  return prop


def add_revenue_entry(data: dict) -> dict:
  entry = {
      "id": f"rev_{uuid.uuid4().hex[:6]}",
      "client_or_source": data.get("client_or_source", "").strip(),
      "stream": data.get("stream", "B2B Paystack/WhatsApp Automation"),
      "amount_usd": float(data.get("amount_usd", 0)),
      "status": data.get("status", "invoiced"),  # "paid" or "invoiced"
      "notes": data.get("notes", ""),
      "created_at": int(time.time()),
  }
  REVENUE_ENTRIES.insert(0, entry)
  BRAIN_STATE["notes_count"] += 1
  BRAIN_STATE["recent_memories"].insert(
      0,
      {
          "id": f"mem_{int(time.time() * 1000)}",
          "source": "Revenue Ledger",
          "text": (
              f"${entry['amount_usd']:,.2f} ({entry['status'].upper()}) —"
              f" {entry['client_or_source']} [{entry['stream']}]"
          ),
      },
  )
  return entry


def add_portfolio_app(data: dict) -> dict:
  app_item = {
      "id": f"app_{uuid.uuid4().hex[:6]}",
      "name": data.get("name", "").strip(),
      "problem_solved": data.get("problem_solved", "").strip(),
      "stack": data.get("stack", "Python, Node.js, PostgreSQL"),
      "live_url": data.get("live_url", "").strip(),
      "repo_url": data.get("repo_url", "").strip(),
      "status": data.get("status", "building"),  # building | live | monetizing
      "created_at": int(time.time()),
  }
  PORTFOLIO_APPS.insert(0, app_item)
  return app_item


def run_autonomous_cycle() -> dict:
  """Ensures zero agents stay idle: advances active work, triggers inter-agent handoffs, and proposes upgrades when bottlenecks appear."""
  now = int(time.time())
  dispatched_rooms = set()
  alerts = []

  # 1. Re-activate any idle agent with an auto-work mission from its department backlog
  for ag in AGENTS.values():
    if not ag.get("auto_work", True):
      continue

    room_id = ag.get("room", "dev")
    backlog = DEPARTMENT_BACKLOG.get(room_id, DEPARTMENT_BACKLOG["dev"])

    if ag.get("state") == "idle" or not ag.get("task"):
      ag["state"] = "working"
      ag["progress"] = 15
      ag["task"] = ag.get("mission") or backlog["task"]
      ag["last_active"] = now
      dispatched_rooms.add(backlog["repo_key"])

      TASKS.insert(
          0,
          {
              "id": f"tsk_{uuid.uuid4().hex[:6]}",
              "title": ag["task"],
              "room": room_id,
              "agent": ag["name"],
              "status": "running",
              "progress": 15,
          },
      )
      post_team_message(
          sender="Team Orchestrator",
          recipient=ag["name"],
          text=f"Zero-idle dispatch: {ag['task']}",
          kind="dispatch",
          room=room_id,
      )
    elif ag.get("state") == "working":
      # Advance cycle checkpoint & post real inter-agent handoff on completion
      next_prog = min(100, int(ag.get("progress", 0)) + 25)
      ag["progress"] = next_prog
      ag["last_active"] = now

      for t in TASKS:
        if t["agent"] == ag["name"] and t["status"] == "running":
          t["progress"] = next_prog

      if next_prog >= 100:
        ag["tasks_completed"] = int(ag.get("tasks_completed", 0)) + 1
        ROOMS[room_id]["stats"]["today"] += 1
        for t in TASKS:
          if t["agent"] == ag["name"] and t["status"] == "running":
            t["status"] = "done"
            t["time"] = "Just now"

        target_room = backlog["handoff_to"]
        target_lead = ROOMS.get(target_room, {}).get("lead", "Team")
        post_team_message(
            sender=ag["name"],
            recipient=target_lead,
            text=backlog["handoff_msg"],
            kind="handoff",
            room=room_id,
        )

        # Immediately rotate to next concrete mission so the agent never goes idle
        ag["progress"] = 10
        ag["task"] = backlog["task"]
        dispatched_rooms.add(backlog["repo_key"])
        TASKS.insert(
            0,
            {
                "id": f"tsk_{uuid.uuid4().hex[:6]}",
                "title": ag["task"],
                "room": room_id,
                "agent": ag["name"],
                "status": "running",
                "progress": 10,
            },
        )
        alerts.append(
            f"{ag['name']} completed a cycle and handed off to {target_lead}."
        )

  # 2. Check coverage gaps across key $10k revenue studios and propose hiring if unstaffed
  if AGENTS:
    active_rooms = {a["room"] for a in AGENTS.values()}
    pending_rooms = {
        p["room"] for p in PROPOSALS if p["status"] == "pending"
    }
    for critical_room, spec in [
        (
            "paystack",
            {
                "agent_name": "Paystack B2B Closer",
                "role": "B2B Automation & Merchant Lead",
                "mission": (
                    "Identify Nigerian SMEs losing orders on WhatsApp and"
                    " pitch turnkey Paystack + WhatsApp receipt portals."
                ),
                "reason": (
                    "Paystack & B2B Ops has 0 active specialists—hiring this"
                    " agent unlocks Stream A toward the $10,000 goal."
                ),
            },
        ),
        (
            "dev",
            {
                "agent_name": "Solution Architect",
                "role": "Problem-Solving App Builder",
                "mission": (
                    "Build, test, and document real-world problem-solving apps"
                    " for Dee's commercial portfolio."
                ),
                "reason": (
                    "Apps & Problem Solver studio is unstaffed—needed to"
                    " ship portfolio proof for high-ticket clients."
                ),
            },
        ),
    ]:
      if critical_room not in active_rooms and critical_room not in pending_rooms:
        lead_agent = next(iter(AGENTS.values()))
        prop = create_agent_proposal({
            "proposed_by": lead_agent["name"],
            "action_type": "hire",
            "room": critical_room,
            **spec,
        })
        alerts.append(
            f"{lead_agent['name']} proposed hiring {prop['agent_name']}."
        )

  return {
      "dispatched_rooms": list(dispatched_rooms),
      "alerts": alerts,
  }


def apply_agent_event(data: dict) -> dict:
  agent_id = data.get("agent_id")
  if not agent_id:
    return {
        "type": "NOOP",
        "tasks": TASKS,
        "brain": BRAIN_STATE,
    }

  raw_room = data.get("room") or data.get("station", "dev")
  room_id = STATION_MAP.get(raw_room, raw_room)
  if room_id not in ROOMS:
    room_id = "dev"

  state = data.get("state", "working")
  progress = int(data.get("progress", 0))
  task = data.get("task", "")
  message = data.get("message", task)
  agent_name = data.get("agent_name", agent_id.replace("_", " ").title())

  if agent_id not in AGENTS:
    create_or_update_agent(
        {
            "name": agent_name,
            "room": room_id,
            "business": data.get("business", ROOMS[room_id]["business"]),
            "role": data.get("role", "Live Specialist"),
            "color": data.get("color", ROOMS[room_id]["color"]),
            "state": state,
            "progress": progress,
            "task": task,
            "mission": data.get("mission", ""),
            "tools": data.get("tools", []),
            "rule": data.get("rule", ""),
        },
        agent_id=agent_id,
    )
  else:
    AGENTS[agent_id].update({
        "room": room_id,
        "state": state,
        "progress": progress,
        "task": task or AGENTS[agent_id].get("task", ""),
        "last_active": int(time.time()),
    })
    if "mission" in data:
      AGENTS[agent_id]["mission"] = data["mission"]
    if "tools" in data:
      AGENTS[agent_id]["tools"] = data["tools"]
    if "rule" in data:
      AGENTS[agent_id]["rule"] = data["rule"]

  if data.get("proposal"):
    create_agent_proposal({
        "proposed_by": agent_name,
        "room": room_id,
        **data["proposal"],
    })

  if data.get("team_message"):
    post_team_message(
        sender=agent_name,
        recipient=data.get("recipient", "Team"),
        text=data["team_message"],
        kind="handoff",
        room=room_id,
    )

  for tool_name in data.get("tools", []):
    if not any(t["name"] == tool_name for t in ROOMS[room_id]["tools"]):
      ROOMS[room_id]["tools"].append({"name": tool_name, "status": "Live"})

  if data.get("needs_approval"):
    TASKS.insert(
        0,
        {
            "id": f"tsk_{uuid.uuid4().hex[:6]}",
            "title": task,
            "room": room_id,
            "agent": AGENTS[agent_id]["name"],
            "status": "waiting",
            "action": "Approve",
            "video_id": data.get("video_id", ""),
            "clip_path": data.get("clip_path", ""),
        },
    )
  elif state == "working" and task:
    existing = next(
        (
            t
            for t in TASKS
            if t["agent"] == AGENTS[agent_id]["name"]
            and t["status"] == "running"
        ),
        None,
    )
    if existing:
      existing["title"] = task
      existing["progress"] = progress
    else:
      TASKS.insert(
          0,
          {
              "id": f"tsk_{uuid.uuid4().hex[:6]}",
              "title": task,
              "room": room_id,
              "agent": AGENTS[agent_id]["name"],
              "status": "running",
              "progress": progress,
          },
      )

  if progress >= 100 and state == "idle":
    ROOMS[room_id]["stats"]["today"] += 1
    AGENTS[agent_id]["tasks_completed"] = (
        int(AGENTS[agent_id].get("tasks_completed", 0)) + 1
    )
    for t in TASKS:
      if t["agent"] == AGENTS[agent_id]["name"] and t["status"] == "running":
        t["status"] = "done"
        t["time"] = "Just now"

    if message:
      BRAIN_STATE["notes_count"] += 1
      BRAIN_STATE["recent_memories"].insert(
          0,
          {
              "id": f"mem_{int(time.time() * 1000)}",
              "source": ROOMS[room_id]["name"],
              "text": f"{AGENTS[agent_id]['name']}: {message}",
          },
      )
      del BRAIN_STATE["recent_memories"][30:]

  return {
      "type": "AGENT_UPDATE",
      "event_id": f"evt_{int(time.time() * 1000)}",
      "agent": AGENTS[agent_id],
      "room": ROOMS[room_id],
      "tasks": TASKS[:40],
      "brain": BRAIN_STATE,
      "team_messages": TEAM_MESSAGES[:40],
      "proposals": PROPOSALS[:20],
      "message": message,
  }


def spawn_subagents(room_id: str, prompt: str) -> dict:
  if room_id not in ROOMS:
    room_id = "dev"

  created_subs = []
  for idx in range(1, 4):
    sub_id = f"sub_{room_id}_{idx}_{uuid.uuid4().hex[:4]}"
    sub_agent = create_or_update_agent(
        {
            "name": f"Sub-{idx} • {room_id[:4].upper()}",
            "room": room_id,
            "role": "Parallel Sub-Agent",
            "state": "working",
            "progress": 5,
            "task": prompt,
            "mission": prompt,
        },
        agent_id=sub_id,
    )
    sub_agent["is_subagent"] = True
    sub_agent["slot"] = idx - 1
    created_subs.append(sub_agent)

  return {
      "type": "PARALLEL_SPAWN",
      "room_id": room_id,
      "subagents": created_subs,
      "tasks": TASKS[:40],
      "brain": BRAIN_STATE,
      "team_messages": TEAM_MESSAGES[:40],
      "message": f"Dispatched 3 sub-agents in {ROOMS[room_id]['name']}",
  }