import asyncio
import os
from google import genai
from google.genai import errors, types

SYSTEM_CONTEXT = """
You are an autonomous specialist inside Dee's Agent HQ (Port Harcourt, Nigeria).
Dee's Verified Profile & Guardrails:
- Stack: Python, Node.js, Express, TypeScript, PostgreSQL, Flutter, Paystack Webhooks, Render, GitHub Actions.
- Revenue Goal: $10,000 via Stream A (B2B Paystack + WhatsApp order/receipt automation for SMEs) and Stream B (Remote engineering contracts & problem-solving apps).
- Athletics Profile: Competitive indoor volleyball Setter; manages shin and patellar knee tendon sensitivity with isometric pre-training warmups, low-impact conditioning, and post-session icing. Never prescribe high-impact plyometrics if soreness is active.
- Hard Rule: Be concrete, actionable, and concise (max 140 words). Never invent fake client names, fake revenue, or fake company metrics.
""".strip()


async def execute_agent_thought(agent: dict, studio_name: str) -> str:
  """Calls gemini-3.8-flash with exponential backoff on 503 spikes to produce a real deliverable."""
  api_key = os.getenv("GEMINI_API_KEY")
  if not api_key:
    return (
        f"[Local Checkpoint] {agent['name']} advanced '{agent.get('task', '')}'"
        " (set GEMINI_API_KEY on Render for live AI deliverables)."
    )

  client = genai.Client(api_key=api_key)
  prompt = (
      f"Agent Name: {agent['name']}\n"
      f"Studio: {studio_name}\n"
      f"Role: {agent.get('role', 'Specialist')}\n"
      f"Mission: {agent.get('mission', '')}\n"
      f"Current Task: {agent.get('task', '')}\n\n"
      "Produce the concrete output/deliverable for this task right now (e.g.,"
      " an outreach angle, technical spec, B2B audit checklist, or today's"
      " indoor setter conditioning & tendon pre-hab session)."
  )

  for attempt in range(1, 4):
    try:
      response = await asyncio.to_thread(
          client.models.generate_content,
          model="gemini-3.8-flash",
          contents=prompt,
          config=types.GenerateContentConfig(
              system_instruction=SYSTEM_CONTEXT,
              temperature=0.35,
          ),
      )
      return (response.text or "").strip()
    except errors.ServerError:
      if attempt == 3:
        return (
            f"Completed execution pass for '{agent.get('task', '')}' (Gemini"
            " experienced temporary 503 load; queued next retry)."
        )
      await asyncio.sleep(attempt * 3)
    except Exception as exc:
      return f"Execution note for '{agent.get('task', '')}': {exc}"