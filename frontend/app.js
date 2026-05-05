const API = "http://localhost:8000";
let sessionId = null;

const chatBox     = document.getElementById("chat-box");
const userInput   = document.getElementById("user-input");
const sendBtn     = document.getElementById("send-btn");
const statusDot   = document.getElementById("status-dot");
const statusText  = document.getElementById("status-text");
const sessionDisp = document.getElementById("session-id-display");
const newChatBtn  = document.getElementById("new-chat-btn");

// ── Init ────────────────────────────────
async function init() {
  await checkHealth();
  await createSession();
}

async function checkHealth() {
  try {
    const res = await fetch(`${API}/`);
    if (res.ok) {
      statusDot.className  = "dot online";
      statusText.textContent = "Connected";
    }
  } catch {
    statusDot.className  = "dot offline";
    statusText.textContent = "Backend offline";
  }
}

async function createSession() {
  try {
    const res  = await fetch(`${API}/session/new`, { method: "POST" });
    const data = await res.json();
    sessionId  = data.session_id;
    sessionDisp.textContent = sessionId.slice(0, 8) + "...";
    chatBox.innerHTML = `<div class="welcome"><p>New session started. Ask me anything!</p></div>`;
  } catch (e) {
    appendMessage("error", "Could not connect to backend. Is it running?");
  }
}

// ── Send message ────────────────────────
async function sendMessage() {
  const text = userInput.value.trim();
  if (!text || !sessionId) return;

  appendMessage("user", text);
  userInput.value = "";
  userInput.style.height = "auto";
  sendBtn.disabled = true;

  // Show typing indicator
  const typing = showTyping();

  try {
    const res  = await fetch(`${API}/chat`, {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ session_id: sessionId, message: text }),
    });

    const data = await res.json();
    typing.remove();

    if (res.ok) {
      appendMessage("assistant", data.reply);
    } else {
      appendMessage("error", data.detail || "Something went wrong");
    }
  } catch {
    typing.remove();
    appendMessage("error", "Network error — is the backend running?");
  }

  sendBtn.disabled = false;
  userInput.focus();
}

// ── Helpers ─────────────────────────────
function appendMessage(role, text) {
  // Remove welcome msg on first real message
  const welcome = chatBox.querySelector(".welcome");
  if (welcome) welcome.remove();

  const div = document.createElement("div");
  div.className = `message ${role}`;
  div.textContent = text;
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
}

function showTyping() {
  const div = document.createElement("div");
  div.className = "typing";
  div.innerHTML = "<span></span><span></span><span></span>";
  chatBox.appendChild(div);
  chatBox.scrollTop = chatBox.scrollHeight;
  return div;
}

// ── Events ──────────────────────────────
sendBtn.addEventListener("click", sendMessage);

userInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && !e.shiftKey) {
    e.preventDefault();
    sendMessage();
  }
});

// Auto-resize textarea
userInput.addEventListener("input", () => {
  userInput.style.height = "auto";
  userInput.style.height = userInput.scrollHeight + "px";
});

newChatBtn.addEventListener("click", createSession);

// ── Start ───────────────────────────────
init();