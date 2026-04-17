// ============================================
// StadiumIQ — AI Chat Assistant
// Gemini-powered conversational stadium guide
// Secured via Cloud Function proxy (no API key on client)
// ============================================

import React, { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send, X, Bot, User, Loader, Sparkles } from 'lucide-react';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { getApp } from 'firebase/app';
import { useSimulationStore } from '../store/simulationStore';
import type { SimulationState } from '../types';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: number;
}

const WELCOME_MESSAGE: ChatMessage = {
  id: 'welcome',
  role: 'assistant',
  content: "Hi! I'm your StadiumIQ AI assistant. I can help you find food, restrooms, navigate crowds, or find the fastest exit. What do you need?",
  timestamp: 0,
};

function createChatMessage(role: ChatMessage['role'], content: string, idPrefix: string): ChatMessage {
  const timestamp = Date.now();
  return {
    id: `${idPrefix}-${timestamp}`,
    role,
    content,
    timestamp,
  };
}

// ── Cloud Function reference (cached) ────────
let _chatFn: ReturnType<typeof httpsCallable> | null = null;

function getChatFn() {
  if (!_chatFn) {
    const functions = getFunctions(getApp());
    _chatFn = httpsCallable(functions, 'geminiChatProxy');
  }
  return _chatFn;
}

function buildSystemContext(state: SimulationState): string {
  const topZones = [...state.zones]
    .filter(z => z.type !== 'field')
    .sort((a, b) => b.density - a.density)
    .slice(0, 5)
    .map(z => `${z.name}: ${Math.round(z.density * 100)}% (${z.trend})`)
    .join(', ');

  const topQueues = [...state.queues]
    .sort((a, b) => b.waitTimeMinutes - a.waitTimeMinutes)
    .slice(0, 4)
    .map(q => `${q.name}: ${Math.round(q.waitTimeMinutes)}min`)
    .join(', ');

  const fastestFood = [...state.queues]
    .filter(q => q.type === 'food')
    .sort((a, b) => a.waitTimeMinutes - b.waitTimeMinutes)[0];

  const fastestRestroom = [...state.queues]
    .filter(q => q.type === 'restroom')
    .sort((a, b) => a.waitTimeMinutes - b.waitTimeMinutes)[0];

  const optimalExit = [...state.zones]
    .filter(z => z.type === 'gate')
    .sort((a, b) => a.density - b.density)[0];

  return `You are StadiumIQ AI Assistant, a friendly and concise stadium companion.
You help fans navigate the stadium, find short lines, and stay safe.

LIVE STADIUM DATA (right now):
- Total attendance: ${state.totalPopulation.toLocaleString()} / ${state.totalCapacity.toLocaleString()} (${state.capacityPercent}%)
- Safety status: ${state.safetyLevel.toUpperCase()}
- Event phase: ${state.eventPhase}
- Active scenario: ${state.activeScenario || 'none'}

TOP CONGESTED ZONES: ${topZones}
BUSIEST QUEUES: ${topQueues}
FASTEST FOOD: ${fastestFood ? `${fastestFood.name} (${Math.round(fastestFood.waitTimeMinutes)}min)` : 'N/A'}
FASTEST RESTROOM: ${fastestRestroom ? `${fastestRestroom.name} (${Math.round(fastestRestroom.waitTimeMinutes)}min)` : 'N/A'}
OPTIMAL EXIT: ${optimalExit ? `${optimalExit.name} (${Math.round(optimalExit.density * 100)}% load)` : 'N/A'}

${state.activeScenario === 'medical-emergency' ? 'WARNING: Medical emergency active near North Stand. Direct fans AWAY from that area.' : ''}
${state.activeScenario === 'crowd-fight' ? 'WARNING: Security incident near SE Corner. Avoid that zone.' : ''}

RULES:
- Keep responses under 3 sentences.
- Use real data from above.
- Be warm, helpful, and specific (mention actual zone names and wait times).
- If safety is critical, prioritize safety guidance over everything.
- Never make up data — only use what's provided above.`;
}

async function callGemini(userMessage: string, systemContext: string): Promise<string> {
  try {
    const fn = getChatFn();
    const result = await fn({ prompt: userMessage, systemContext });
    const data = result.data as { reply: string };
    return data.reply || getFallbackResponse(userMessage);
  } catch {
    return getFallbackResponse(userMessage);
  }
}

function getFallbackResponse(query: string): string {
  const q = query.toLowerCase();
  if (q.includes('food') || q.includes('eat') || q.includes('hungry')) {
    return "Food Court South currently has the shortest wait at about 5 minutes. Head down the West Concourse for the fastest route!";
  }
  if (q.includes('restroom') || q.includes('bathroom') || q.includes('toilet')) {
    return "Restroom Block S has virtually no wait right now. It's located near the South Stand entrance — a great time to go!";
  }
  if (q.includes('exit') || q.includes('leave') || q.includes('gate')) {
    return "Gate West is the least congested exit right now. I'd recommend heading there to skip the crowd.";
  }
  if (q.includes('crowd') || q.includes('busy') || q.includes('packed')) {
    return "The North Stand and SE Corner are currently the most congested areas. I'd recommend avoiding those zones if possible.";
  }
  if (q.includes('safe') || q.includes('emergency') || q.includes('help')) {
    return "Your safety is our priority. If you see an emergency, alert the nearest staff member. Our Safety Agent is actively monitoring all zones.";
  }
  return "I can help you find food, restrooms, exits, or navigate around congestion. What are you looking for?";
}

const QUICK_ACTIONS = [
  { label: '🍔 Nearest food', query: 'Where can I get food with the shortest wait?' },
  { label: '🚻 Restrooms', query: 'Which restroom has the shortest line?' },
  { label: '🚪 Best exit', query: 'What is the fastest exit right now?' },
  { label: '👥 Crowd status', query: 'Which areas are most crowded right now?' },
];

const AIChat: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([WELCOME_MESSAGE]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (text?: string) => {
    const query = text || input.trim();
    if (!query || isLoading) return;

    const userMsg = createChatMessage('user', query, 'user');

    setMessages(prev => [...prev, userMsg]);
    setInput('');
    setIsLoading(true);

    // Read Zustand store snapshot only when sending a message (not on every tick)
    const storeState = useSimulationStore.getState();
    const stateSnapshot: SimulationState = {
      zones: storeState.zones,
      queues: storeState.queues,
      alerts: storeState.alerts,
      agentStatuses: storeState.agentStatuses,
      incentives: storeState.incentives,
      fanNotifications: storeState.fanNotifications,
      totalPopulation: storeState.totalPopulation,
      totalCapacity: storeState.totalCapacity,
      capacityPercent: storeState.capacityPercent,
      eventPhase: storeState.eventPhase,
      elapsedSeconds: storeState.elapsedSeconds,
      safetyLevel: storeState.safetyLevel,
      activeScenario: storeState.activeScenario,
      tickCount: storeState.tickCount,
    };
    const systemContext = buildSystemContext(stateSnapshot);
    const reply = await callGemini(query, systemContext);

    const assistantMsg = createChatMessage('assistant', reply, 'ai');

    setMessages(prev => [...prev, assistantMsg]);
    setIsLoading(false);
  };

  if (!isOpen) {
    return (
      <button
        onClick={() => setIsOpen(true)}
        className="chat-fab"
        aria-label="Open AI Chat Assistant"
      >
        <MessageCircle size={22} />
        <span className="chat-fab-badge">AI</span>
      </button>
    );
  }

  return (
    <div className="chat-panel" role="dialog" aria-label="AI Chat Assistant">
      {/* Header */}
      <div className="chat-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div className="chat-avatar">
            <Sparkles size={14} color="white" />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: '0.82rem' }}>StadiumIQ Assistant</div>
            <div style={{ fontSize: '0.6rem', color: 'var(--color-success)' }}>● Powered by Gemini AI</div>
          </div>
        </div>
        <button
          onClick={() => setIsOpen(false)}
          style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '0.25rem' }}
          aria-label="Close chat"
        >
          <X size={16} color="var(--text-secondary)" />
        </button>
      </div>

      {/* Messages */}
      <div className="chat-messages" ref={scrollRef} aria-live="polite">
        {messages.map(msg => (
          <div key={msg.id} className={`chat-msg ${msg.role}`}>
            <div className="chat-msg-icon">
              {msg.role === 'assistant' ? <Bot size={13} /> : <User size={13} />}
            </div>
            <div className="chat-msg-bubble">
              {msg.content}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="chat-msg assistant">
            <div className="chat-msg-icon"><Bot size={13} /></div>
            <div className="chat-msg-bubble" style={{ color: 'var(--text-muted)' }}>
              <Loader size={13} style={{ animation: 'spin 1s linear infinite' }} />
              <span style={{ marginLeft: '0.35rem' }}>Thinking...</span>
            </div>
          </div>
        )}
      </div>

      {/* Quick Actions */}
      <div className="chat-quick-actions">
        {QUICK_ACTIONS.map(action => (
          <button
            key={action.label}
            className="chat-quick-btn"
            onClick={() => handleSend(action.query)}
            disabled={isLoading}
          >
            {action.label}
          </button>
        ))}
      </div>

      {/* Input */}
      <div className="chat-input-bar">
        <input
          type="text"
          className="chat-input"
          placeholder="Ask about food, exits, crowds..."
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          disabled={isLoading}
          aria-label="Chat message input"
        />
        <button
          className="chat-send-btn"
          onClick={() => handleSend()}
          disabled={!input.trim() || isLoading}
          aria-label="Send message"
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
};

export default AIChat;
