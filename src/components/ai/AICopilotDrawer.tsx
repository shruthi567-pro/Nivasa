import React, { useState, useRef, useEffect } from 'react';
import { Project, AIChatMessage } from '../../types';
import { askAICopilot } from '../../services/api';
import { calculateVastuAudit } from '../../services/vastuEngine';
import {
  Bot,
  Send,
  Sparkles,
  X,
  Compass,
  Wind,
  DollarSign,
  Layers,
  Building2,
  Hammer,
  RefreshCw,
  Copy,
  Check,
  RotateCcw,
  Maximize2,
  Minimize2,
  PanelRightClose,
  Palette
} from 'lucide-react';

interface AICopilotDrawerProps {
  project: Project;
  isOpen: boolean;
  onClose: () => void;
}

type CopilotSizeMode = 'expanded' | 'fullscreen' | 'compact';

function renderInlineFormatted(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-slate-950 border border-slate-700 text-emerald-300 font-mono text-[11px]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={idx} className="italic text-emerald-200">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderMarkdownBlocks(markdown: string): React.ReactNode {
  const lines = markdown.split('\n');
  const elements: React.ReactNode[] = [];
  let listItems: { ordered: boolean; content: string; indent: boolean }[] = [];

  const flushList = (keyPrefix: string) => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    if (isOrdered) {
      elements.push(
        <ol key={keyPrefix} className="list-decimal pl-5 space-y-1.5 my-2 text-slate-200">
          {listItems.map((li, idx) => (
            <li key={idx} className="leading-relaxed">
              {renderInlineFormatted(li.content)}
            </li>
          ))}
        </ol>
      );
    } else {
      elements.push(
        <ul key={keyPrefix} className="space-y-1.5 my-2">
          {listItems.map((li, idx) => (
            <li
              key={idx}
              className={`flex items-start gap-2.5 leading-relaxed ${
                li.indent ? 'pl-5 text-slate-300' : 'text-slate-200'
              }`}
            >
              <span className="text-emerald-400 font-bold mt-0.5 shrink-0">•</span>
              <span>{renderInlineFormatted(li.content)}</span>
            </li>
          ))}
        </ul>
      );
    }
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();

    if (!trimmed) {
      flushList(`list-${index}`);
      return;
    }

    if (/^---+$/.test(trimmed)) {
      flushList(`list-${index}`);
      elements.push(<hr key={`hr-${index}`} className="border-slate-700/80 my-3" />);
      return;
    }

    if (trimmed.startsWith('### ')) {
      flushList(`list-${index}`);
      elements.push(
        <h3
          key={`h3-${index}`}
          className="text-xs sm:text-sm font-extrabold text-emerald-300 uppercase tracking-wider mt-3 mb-1.5 flex items-center gap-1.5"
        >
          <span>{renderInlineFormatted(trimmed.slice(4))}</span>
        </h3>
      );
      return;
    }

    if (trimmed.startsWith('## ') || trimmed.startsWith('# ')) {
      flushList(`list-${index}`);
      const clean = trimmed.replace(/^#+\s*/, '');
      elements.push(
        <h2 key={`h2-${index}`} className="text-sm sm:text-base font-bold text-white mt-2.5 mb-1.5">
          {renderInlineFormatted(clean)}
        </h2>
      );
      return;
    }

    const bulletMatch = rawLine.match(/^(\s*)([-*•])\s+(.+)$/);
    if (bulletMatch) {
      const isIndented = bulletMatch[1].length >= 2;
      if (listItems.length > 0 && listItems[0].ordered) {
        flushList(`list-${index}`);
      }
      listItems.push({ ordered: false, content: bulletMatch[3].trim(), indent: isIndented });
      return;
    }

    const orderedMatch = trimmed.match(/^\d+[.)]\s+(.+)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) {
        flushList(`list-${index}`);
      }
      listItems.push({ ordered: true, content: orderedMatch[1].trim(), indent: false });
      return;
    }

    flushList(`list-${index}`);
    elements.push(
      <p key={`p-${index}`} className="leading-relaxed text-slate-200 my-1.5">
        {renderInlineFormatted(trimmed)}
      </p>
    );
  });

  flushList('list-final');
  return elements;
}

export const AICopilotDrawer: React.FC<AICopilotDrawerProps> = ({
  project,
  isOpen,
  onClose
}) => {
  const vastuAudit = calculateVastuAudit(project);
  const activeStyle = project.advancedOptions?.floorPlanStyle || 'Modern';

  const buildWelcomeMessage = (proj: Project): AIChatMessage => {
    const score = calculateVastuAudit(proj).overallScore;
    const style = proj.advancedOptions?.floorPlanStyle || 'Modern';
    return {
      id: 'welcome',
      sender: 'assistant',
      text: `### NIVASA Universal AI Copilot
Connected to **${proj.title}** (**${proj.plot.width}' × ${proj.plot.length}' ${proj.plot.facing}-facing** · **${proj.floors.length} Floor${proj.floors.length > 1 ? 's' : ''}** · **${style} Style** · **${score}% Vastu**).

Ask me **anything you need** — just like a complete AI assistant:
- **Custom House Plans & Multi-Floor Zoning**: Any plot size, BHK, Duplex, 2nd/3rd/4th floor options, and room dimensions.
- **100% Vastu & 3D Styles**: All 8 directions, remedies, and Minimal / Traditional / Luxury / Modern specifications.
- **Civil BOQ, Materials & EMI**: Turnkey cost tiers, cement/steel/sand quantities, solar, structural RCC, and Home Loan EMI.
- **Project Viva, Coding, Math & General Topics**: Project abstract/viva Q&A, programming, engineering, or any general question.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };
  };

  const [messages, setMessages] = useState<AIChatMessage[]>(() => [buildWelcomeMessage(project)]);
  const [input, setInput] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  // Expanded wide studio workspace by default as requested
  const [sizeMode, setSizeMode] = useState<CopilotSizeMode>('expanded');
  const feedEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (isOpen) {
      feedEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, isLoading, isOpen]);

  useEffect(() => {
    setMessages((prev) => {
      if (prev.length === 1 && prev[0].id === 'welcome') {
        return [buildWelcomeMessage(project)];
      }
      return prev;
    });
  }, [
    project.id,
    project.floors.length,
    project.plot.width,
    project.plot.length,
    project.plot.facing,
    project.advancedOptions?.floorPlanStyle
  ]);

  if (!isOpen) return null;

  const handleResetChat = () => {
    setMessages([buildWelcomeMessage(project)]);
    setInput('');
  };

  const handleCopyMessage = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors in restricted frames
    }
  };

  const handleSend = async (textToSend?: string) => {
    const query = (textToSend ?? input).trim();
    if (!query || isLoading) return;

    const userMsg: AIChatMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    const updatedHistory = [...messages, userMsg];
    setMessages(updatedHistory);
    if (!textToSend) setInput('');
    setIsLoading(true);

    try {
      const reply = await askAICopilot(query, project, updatedHistory);
      const assistantMsg: AIChatMessage = {
        id: `reply-${Date.now()}`,
        sender: 'assistant',
        text: reply,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          sender: 'assistant',
          text: 'Unable to reach the AI Copilot server right now. Please try sending your question again.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const QUICK_PROMPTS = [
    {
      label: 'Vastu Room Arrangement',
      sub: 'Suggest a Vastu-compliant room arrangement',
      icon: Compass,
      prompt: `Suggest a Vastu-compliant room arrangement for my ${project.plot.width}' × ${project.plot.length}' ${project.plot.facing}-facing house plan across all floors.`
    },
    {
      label: 'Improve House Design',
      sub: 'Improve my house design & space flow',
      icon: Sparkles,
      prompt: `Analyze and improve my house design for ${project.title}. Suggest architectural enhancements, daylighting, and spatial flow optimization.`
    },
    {
      label: 'Change Kitchen Location',
      sub: 'Relocate kitchen with Vastu alignment',
      icon: Building2,
      prompt: `Where should I change my kitchen location according to Vastu Shastra for my ${project.plot.facing}-facing plot, and what are the best Southeast (Agni) or Northwest options?`
    },
    {
      label: 'Add Another Bedroom',
      sub: 'Plan an extra bedroom with attached bath',
      icon: Layers,
      prompt: `How can I add another bedroom to my ${project.title} without violating Vastu rules or exceeding the built-up area?`
    },
    {
      label: 'Make House More Luxurious',
      sub: 'Upgrade finishes, double-height & materials',
      icon: Palette,
      prompt: `Suggest specific ways to make my house more luxurious in terms of architectural features, double-height ceiling, Italian marble, premium glass, and ambient lighting.`
    },
    {
      label: 'Reduce Unnecessary Open Spaces',
      sub: 'Maximize usable carpet area efficiency',
      icon: DollarSign,
      prompt: `Analyze the floor plan of ${project.title} and suggest how to reduce unnecessary open spaces, wasted passages, and optimize every square foot of carpet area.`
    },
    {
      label: 'Explain The Floor Plan',
      sub: 'Walkthrough of room dimensions & circulation',
      icon: Compass,
      prompt: `Explain the floor plan of ${project.title} room by room, including room dimensions, circulation path, door placements, and Vastu zoning rationale.`
    },
    {
      label: 'Better Furniture Placement',
      sub: 'Vastu-compliant bed, sofa & dining layout',
      icon: Hammer,
      prompt: `Suggest better furniture placement for living room, master bedroom, kitchen counters, and dining table based on architectural ergonomics and Vastu direction guidelines.`
    }
  ];

  const containerDimensionsClass =
    sizeMode === 'fullscreen'
      ? 'fixed inset-2 sm:inset-4 rounded-2xl border border-slate-700'
      : sizeMode === 'expanded'
        ? 'fixed inset-y-0 right-0 w-full md:w-[740px] lg:w-[880px] xl:w-[980px] border-l border-slate-700'
        : 'fixed inset-y-0 right-0 w-full sm:w-[460px] border-l border-slate-800';

  return (
    <>
      {/* Subtle backdrop when expanded or fullscreen so the expanded AI studio commands focus */}
      {sizeMode !== 'compact' && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/55 z-40 transition-opacity"
          aria-hidden="true"
        />
      )}

      <div
        className={`${containerDimensionsClass} bg-slate-900 shadow-2xl z-50 flex flex-col transition-all duration-200 overflow-hidden`}
      >
        {/* Expanded Studio Header */}
        <div className="px-5 py-3.5 border-b border-slate-800 bg-slate-950 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/35 flex items-center justify-center text-emerald-400 shrink-0">
              <Bot className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-sm sm:text-base font-bold text-white truncate">
                  NIVASA AI House-Planning Copilot
                </h2>
                <span className="px-2 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-300">
                  EXPANDED STUDIO
                </span>
              </div>
              <p className="text-xs text-slate-400 truncate mt-0.5">
                {project.title} · {project.plot.width}&apos;×{project.plot.length}&apos; {project.plot.facing}-Facing ·{' '}
                {activeStyle} Style · {vastuAudit.overallScore}% Vastu
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Workspace Width Switcher */}
            <div className="hidden sm:flex items-center bg-slate-900 border border-slate-800 rounded-lg p-0.5 mr-1">
              <button
                type="button"
                onClick={() => setSizeMode('compact')}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  sizeMode === 'compact'
                    ? 'bg-slate-800 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Compact Side Panel"
              >
                <PanelRightClose className="w-3.5 h-3.5" />
                <span>Side</span>
              </button>
              <button
                type="button"
                onClick={() => setSizeMode('expanded')}
                className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  sizeMode === 'expanded'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Expanded Wide Copilot"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                <span>Expanded</span>
              </button>
              <button
                type="button"
                onClick={() => setSizeMode('fullscreen')}
                className={`px-2 py-1 rounded text-[11px] font-semibold flex items-center gap-1 transition-colors ${
                  sizeMode === 'fullscreen'
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
                title="Full-Screen Studio"
              >
                <Maximize2 className="w-3.5 h-3.5" />
                <span>Full</span>
              </button>
            </div>

            <button
              type="button"
              onClick={handleResetChat}
              title="Start New Conversation"
              className="px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white rounded-lg border border-slate-800 hover:bg-slate-800 flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">New Chat</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition-colors"
              title="Close Copilot"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Expanded Smart Prompt Grid */}
        <div className="px-5 py-3 border-b border-slate-800 bg-slate-950/60 shrink-0">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] text-slate-300 font-bold uppercase tracking-wider flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span>One-Click Architectural &amp; Vastu Prompts</span>
            </span>
            <div className="flex items-center gap-2 text-[11px] font-mono text-slate-400">
              <span>{project.floors.length} Floor{project.floors.length > 1 ? 's' : ''}</span>
              <span>·</span>
              <span className="text-emerald-400 font-bold">{vastuAudit.overallScore}% Vastu</span>
            </div>
          </div>

          <div
            className={`grid gap-2 ${
              sizeMode === 'compact'
                ? 'grid-cols-2'
                : sizeMode === 'expanded'
                  ? 'grid-cols-2 lg:grid-cols-3'
                  : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-6'
            }`}
          >
            {QUICK_PROMPTS.map((qp) => {
              const Icon = qp.icon;
              return (
                <button
                  key={qp.label}
                  type="button"
                  onClick={() => handleSend(qp.prompt)}
                  disabled={isLoading}
                  className="p-2.5 rounded-xl bg-slate-900 hover:bg-emerald-600/15 text-left border border-slate-800 hover:border-emerald-500/40 transition-all disabled:opacity-50 group flex items-start gap-2.5"
                >
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 shrink-0 mt-0.5">
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100 group-hover:text-emerald-300 truncate">
                      {qp.label}
                    </div>
                    {sizeMode !== 'compact' && (
                      <div className="text-[10px] text-slate-400 truncate mt-0.5">{qp.sub}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Spacious Message Feed */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 text-xs sm:text-sm">
          <div className={sizeMode === 'fullscreen' ? 'max-w-5xl mx-auto space-y-5' : 'space-y-5'}>
            {messages.map((m) => {
              const isUser = m.sender === 'user';
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`${
                      isUser ? 'max-w-[85%] sm:max-w-[75%]' : 'w-full max-w-[96%]'
                    } p-4 sm:p-5 rounded-2xl shadow-md ${
                      isUser
                        ? 'bg-emerald-600 text-white rounded-tr-sm whitespace-pre-wrap leading-relaxed font-medium'
                        : 'bg-slate-800/90 text-slate-100 border border-slate-700/80 rounded-tl-sm font-sans'
                    }`}
                  >
                    {isUser ? m.text : renderMarkdownBlocks(m.text)}
                  </div>
                  <div className="flex items-center gap-2.5 mt-1.5 px-1">
                    <span className="text-[10px] text-slate-500 font-mono">{m.timestamp}</span>
                    {!isUser && (
                      <button
                        type="button"
                        onClick={() => handleCopyMessage(m.id, m.text)}
                        className="text-[11px] text-slate-400 hover:text-emerald-300 flex items-center gap-1 transition-colors"
                        title="Copy response"
                      >
                        {copiedId === m.id ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy Response</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {isLoading && (
              <div className="flex items-center gap-2.5 text-xs sm:text-sm text-emerald-300 bg-slate-800/90 px-4 py-3 rounded-xl border border-emerald-500/30 w-fit">
                <RefreshCw className="w-4 h-4 animate-spin text-emerald-400" />
                <span>Synthesizing complete architectural, Vastu &amp; engineering guidance...</span>
              </div>
            )}
            <div ref={feedEndRef} />
          </div>
        </div>

        {/* Expanded Prompt Composer */}
        <div className="px-5 py-4 border-t border-slate-800 bg-slate-950 shrink-0">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className={
              sizeMode === 'fullscreen'
                ? 'max-w-5xl mx-auto flex items-end gap-3'
                : 'flex items-end gap-3'
            }
          >
            <textarea
              rows={sizeMode === 'compact' ? 2 : 3}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
              placeholder="Ask anything — custom house plans, 100% Vastu, 3D styles, BOQ & EMI, project viva Q&A, coding, math, or general questions..."
              disabled={isLoading}
              className="flex-1 resize-none bg-slate-900 border border-slate-700 rounded-xl px-4 py-3 text-xs sm:text-sm text-white placeholder-slate-400 focus:outline-none focus:border-emerald-500 leading-relaxed"
            />
            <button
              type="submit"
              disabled={!input.trim() || isLoading}
              className="px-4 py-3.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white rounded-xl transition-colors shrink-0 shadow-lg shadow-emerald-600/20 flex items-center gap-2 font-bold text-xs sm:text-sm"
              title="Send message"
            >
              <Send className="w-4 h-4" />
              <span className="hidden sm:inline">Ask Copilot</span>
            </button>
          </form>
        </div>
      </div>
    </>
  );
};
