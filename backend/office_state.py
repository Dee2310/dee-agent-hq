import math
import time
import uuid
from backend.llm_worker import execute_agent_thought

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
    "athletics": {
        "id": "athletics",
        "name": "Athletics & Volleyball",
        "business": "Setter Performance & Recovery",
        "x": -12.0,
        "z": -1.0,
        "color": "#06b6d4",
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
    "volleyball": "athletics",
    "coach": "athletics",
    "analyst": "analytics",
}

DEPARTMENT_BACKLOG = {
    "paystack": {
        "task": (
            "Audit Nigerian SME WhatsApp ordering bottlenecks and structure a"
            " Paystack + WhatsApp receipt pitch"
        ),
        "repo_key": "paystack",
        "handoff_to": "inbox",
        "handoff_msg": (
            "Prepared B2B Paystack automation audit. Passing to Outreach for"
            " 4-sentence merchant pitch."
        ),
    },
    "research": {
        "task": (
            "Identify high-fit remote Python/Node.js/AI backend roles and"
            " technical stack requirements"
        ),
        "repo_key": "inbox",
        "handoff_to": "inbox",
        "handoff_msg": (
            "New remote backend/AI contract criteria documented for Outreach."
        ),
    },
    "inbox": {
        "task": (
            "Draft a grounded 4-sentence outreach pitch highlighting Paystack"
            " webhooks & AI automation"
        ),
        "repo_key": "inbox",
        "handoff_to": "analytics",
        "handoff_msg": (
            "Staged new outreach pitch in Waiting Approvals for Dee's review."
        ),
    },
    "dev": {
        "task": (
            "Design architecture & reliability checklist for Dee's next"
            " problem-solving portfolio app"
        ),
        "repo_key": "dev",
        "handoff_to": "analytics",
        "handoff_msg": "Updated portfolio build spec and verified system health.",
    },
    "cliporbit": {
        "task": (
            "Outline high-retention short-form tech & volleyball hooks to drive"
            " inbound leads"
        ),
        "repo_key": "cliporbit",
        "handoff_to": "analytics",
        "handoff_msg": "Short-form content hooks logged in The Brain.",
    },
    "athletics": {
        "task": (
            "Build today's indoor setter footwork, isometric patellar/shin"
            " pre-hab warmup, and recovery block"
        ),
        "repo_key": "dev",
        "handoff_to": "analytics",
        "handoff_msg": (
            "Logged today's tendon-safe setter conditioning & recovery plan in"
            " The Brain."
        ),
    },
    "analytics": {
        "task": (
            "Audit $10,000 revenue stream velocity and check team capacity"
            " across all studios"
        ),
        "repo_key": "dev",
        "handoff_to": "research",
        "handoff_msg": (
            "Reviewed $10k milestone progress and prioritized highest-leverage"
            " tasks."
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


def create_studio(payload: dict) -> dict:
  """Creates a new department/studio dynamically from the UI with radial 3D placement."""
  raw_id = (payload.get("id") or payload.get("name") or "").strip().lower()
  sid = "".join(c if c.isalnum() else "_" for c in raw_id).strip("_")
  if not sid:
    sid = f"studio_{uuid.uuid4().hex[:5]}"
  if sid in ROOMS:
    sid = f"{sid}_{uuid.uuid4().hex[:3]}"

  idx = len(ROOMS)
  angle = (idx * 2.39996) % (2 * math.pi)  # Golden-angle radial distribution
  radius = 11.8
  studio = {
      "id": sid,
      "name": (payload.get("name") or "New Studio").strip(),
      "business": (payload.get("business") or "Custom Operations").strip(),
      "x": round(math.cos(angle) * radius, 2),
      "z": round(math.sin(angle) * radius, 2),
      "color": payload.get("color", "#6366f1"),
      "lead": "Unassigned",
      "stats": {"today": 0, "running": 0, "turnaround": "—"},
      "tools": [],
  }
  ROOMS[sid] = studio
  return studio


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
  aid = (
      agent_id or payload.get("id") or f"ag_{uuid.uuid4().hex[:6]}"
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
      "progress": int(payload.get("progress", existing.get("progress", 15))),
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
  proposal = {
      "id": f"prop_{uuid.uuid4().hex[:6]}",
      "proposed_by": data.get("proposed_by", "Team Orchestrator"),
      "action_type": data.get("action_type", "hire"),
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
          "progress": 15,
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
      "stream": data.get("stream", "Stream A: Paystack & WhatsApp B2B Automation"),
      "amount_usd": float(data.get("amount_usd", 0)),
      "status": data.get("status", "invoiced"),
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
      "status": data.get("status", "building"),
      "created_at": int(time.time()),
  }
  PORTFOLIO_APPS.insert(0, app_item)
  return app_item


async def run_autonomous_cycle() -> dict:
  """Executes real Gemini work for active agents, wakes idle agents, and posts team handoffs."""
  now = int(time.time())
  dispatched_rooms = set()
  alerts = []
  latest_waiting_task_id = None

  for ag in list(AGENTS.values()):
    if not ag.get("auto_work", True):
      continue

    room_id = ag.get("room", "dev")
    studio = ROOMS.get(room_id, ROOMS["dev"])
    backlog = DEPARTMENT_BACKLOG.get(room_id, DEPARTMENT_BACKLOG["dev"])

    if ag.get("state") == "idle" or not ag.get("task"):
      ag["state"] = "working"
      ag["progress"] = 20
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
              "progress": 20,
          },
      )
      post_team_message(
          sender="Team Orchestrator",
          recipient=ag["name"],
          text=f"Zero-idle activation: {ag['task']}",
          kind="dispatch",
          room=room_id,
      )
    elif ag.get("state") == "working":
      # Execute real Gemini reasoning to produce a concrete deliverable
      deliverable = await execute_agent_thought(ag, studio["name"])
      ag["tasks_completed"] = int(ag.get("tasks_completed", 0)) + 1
      ag["last_active"] = now
      studio["stats"]["today"] += 1

      BRAIN_STATE["notes_count"] += 1
      BRAIN_STATE["recent_memories"].insert(
          0,
          {
              "id": f"mem_{uuid.uuid4().hex[:8]}",
              "source": f"{ag['name']} • {studio['name']}",
              "text": deliverable,
          },
      )
      del BRAIN_STATE["recent_memories"][40:]

      for t in TASKS:
        if t["agent"] == ag["name"] and t["status"] == "running":
          t["status"] = "done"
          t["progress"] = 100
          t["time"] = "Just now"

      # Queue deliverable in Waiting Approvals if it's an outreach/client action
      if room_id in ("inbox", "paystack", "cliporbit"):
        wait_id = f"tsk_{uuid.uuid4().hex[:6]}"
        latest_waiting_task_id = wait_id
        TASKS.insert(
            0,
            {
                "id": wait_id,
                "title": f"[{ag['name']}] {deliverable[:110]}...",
                "room": room_id,
                "agent": ag["name"],
                "status": "waiting",
                "action": "Approve",
            },
        )

      target_room = backlog["handoff_to"]
      target_lead = ROOMS.get(target_room, {}).get("lead", "Team")
      post_team_message(
          sender=ag["name"],
          recipient=target_lead,
          text=f"{backlog['handoff_msg']} Output: {deliverable[:160]}",
          kind="handoff",
          room=room_id,
      )

      # Immediately load next task so the agent stays active
      ag["progress"] = 15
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
              "progress": 15,
          },
      )
      alerts.append(f"{ag['name']}: {deliverable[:95]}")

  # Propose hiring if critical revenue studios have 0 agents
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
      "latest_waiting_task_id": latest_waiting_task_id,
  }


def apply_agent_event(data: dict) -> dict:
  agent_id = data.get("agent_id")
  if not agent_id:
    return {"type": "NOOP", "tasks": TASKS, "brain": BRAIN_STATE}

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
            "progress": 10,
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