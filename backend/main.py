from dotenv import load_dotenv
load_dotenv()  # add this line
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from groq import Groq
import os
from typing import List
import uuid

app = FastAPI(title="AI Chatbot API")

# Allow frontend to talk to backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Groq client
client = Groq(api_key=os.environ.get("GROQ_API_KEY"))

# In-memory session store
# { session_id: [ {role, content}, ... ] }
sessions: dict = {}

# ── Models ──────────────────────────────
class ChatRequest(BaseModel):
    session_id: str
    message: str

class ChatResponse(BaseModel):
    session_id: str
    reply: str
    history: List[dict]

class NewSessionResponse(BaseModel):
    session_id: str

# ── Routes ──────────────────────────────

@app.get("/")
def health():
    return {"status": "ok", "message": "AI Chatbot API running"}

@app.post("/session/new", response_model=NewSessionResponse)
def new_session():
    """Create a new chat session"""
    session_id = str(uuid.uuid4())
    sessions[session_id] = [
        {
            "role": "system",
            "content": (
                "You are a helpful, friendly AI assistant. "
                "You remember the full conversation and give "
                "context-aware responses. Be concise but thorough."
            )
        }
    ]
    return {"session_id": session_id}

@app.post("/chat", response_model=ChatResponse)
def chat(req: ChatRequest):
    """Send a message and get a response"""

    # Check session exists
    if req.session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found. Create a new session first.")

    # Add user message to history
    sessions[req.session_id].append({
        "role": "user",
        "content": req.message
    })

    # Call Groq LLM API
    try:
        response = client.chat.completions.create(
            model="llama-3.3-70b-versatile",  # free model on Groq
            messages=sessions[req.session_id],
            max_tokens=1024,
            temperature=0.7,
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"LLM API error: {str(e)}")

    # Extract reply
    reply = response.choices[0].message.content

    # Save assistant reply to history
    sessions[req.session_id].append({
        "role": "assistant",
        "content": reply
    })

    # Return reply + full history (exclude system prompt)
    history = [
        msg for msg in sessions[req.session_id]
        if msg["role"] != "system"
    ]

    return {
        "session_id": req.session_id,
        "reply": reply,
        "history": history
    }

@app.get("/history/{session_id}")
def get_history(session_id: str):
    """Get full conversation history for a session"""
    if session_id not in sessions:
        raise HTTPException(status_code=404, detail="Session not found")
    history = [
        msg for msg in sessions[session_id]
        if msg["role"] != "system"
    ]
    return {"session_id": session_id, "history": history}

@app.delete("/session/{session_id}")
def delete_session(session_id: str):
    """Clear/reset a session"""
    if session_id in sessions:
        del sessions[session_id]
    return {"message": "Session cleared"}