import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Search,
  MessageSquare,
  Pencil,
  Trash2,
  Check,
  X,
  FileText,
  Upload,
  RefreshCw,
  CheckCircle2,
  FileDiff,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  Maximize2,
  Minimize2,
  Paperclip,
  Mic,
  MicOff,
  Send,
  ShieldCheck,
  Loader2,
  Minus,
} from 'lucide-react';
import { compareApi } from './api';
import './compare.css';

const SLOTS = [
  { slot: 'A', title: 'Document A', badge: 'Original', badgeCls: 'green' },
  { slot: 'B', title: 'Document B', badge: 'Revised', badgeCls: 'blue' },
  { slot: 'C', title: 'Document C', badge: 'Latest', badgeCls: 'green' },
];

const VERSION_BADGE = { A: 'V1', B: 'V2', C: 'V3' };

function formatBytes(bytes) {
  if (!bytes) return '0 KB';
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  return kb < 1024 ? `${Math.round(kb)} KB` : `${(kb / 1024).toFixed(1)} MB`;
}

function formatTime(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

function ViewerCard({
  conversationId,
  doc,
  highlightMap,
  targetBlockId,
  changePage,
  syncScroll,
  scrollRatio,
  onScrollRatioChange,
}) {
  const [page, setPage] = useState(1);
  const [zoom, setZoom] = useState(1.0);
  const [viewMode, setViewMode] = useState('text');
  const [fullscreen, setFullscreen] = useState(false);
  const scrollRef = useRef(null);
  const programmatic = useRef(false);

  const totalPages = doc.page_count_reliable ? doc.page_count || 1 : null;

  useEffect(() => {
    setPage(1);
  }, [doc.id]);

  useEffect(() => {
    if (changePage && doc.page_count_reliable) {
      setPage(Math.max(1, Math.min(changePage, totalPages || 1)));
    }
  }, [changePage, doc.page_count_reliable, totalPages]);

  useEffect(() => {
    if (!targetBlockId || !scrollRef.current) return;
    const el = scrollRef.current.querySelector(`[data-block-id="${targetBlockId}"]`);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [targetBlockId, page, viewMode]);

  useEffect(() => {
    if (!syncScroll || !scrollRef.current || scrollRatio == null) return;
    const el = scrollRef.current;
    const max = el.scrollHeight - el.clientHeight;
    if (max <= 0) return;
    programmatic.current = true;
    el.scrollTop = scrollRatio * max;
    const t = setTimeout(() => {
      programmatic.current = false;
    }, 50);
    return () => clearTimeout(t);
  }, [scrollRatio, syncScroll]);

  const handleScroll = () => {
    if (!syncScroll || programmatic.current || !scrollRef.current) return;
    const el = scrollRef.current;
    const max = el.scrollHeight - el.clientHeight;
    if (max > 0) onScrollRatioChange(el.scrollTop / max);
  };

  const visibleBlocks =
    doc.file_type === 'pdf' && doc.page_count_reliable
      ? doc.blocks.filter((b) => b.page === page)
      : doc.blocks;

  const cardInner = (isModal) => (
    <div
      className="dc-viewer-card"
      style={isModal ? { height: '100%' } : undefined}
    >
      <div className="dc-viewer-head">
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          Document {doc.slot} — {doc.original_filename}
        </span>
        <span className="dc-pill green">{VERSION_BADGE[doc.slot]}</span>
      </div>
      <div className="dc-viewer-controls">
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            type="button"
            className="dc-icon-btn"
            disabled={!totalPages || page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
          >
            <ChevronLeft size={14} />
          </button>
          <span>{totalPages ? `${page} / ${totalPages}` : 'Flow View'}</span>
          <button
            type="button"
            className="dc-icon-btn"
            disabled={!totalPages || page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            <ChevronRight size={14} />
          </button>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          {doc.file_type === 'pdf' && (
            <button
              type="button"
              onClick={() => setViewMode((m) => (m === 'text' ? 'pdf_page' : 'text'))}
              style={{
                border: '1px solid #d1ddd6',
                background: '#fff',
                borderRadius: 5,
                padding: '2px 6px',
                fontSize: 10,
                cursor: 'pointer',
                color: '#2e6b4e',
                fontWeight: 600,
              }}
            >
              {viewMode === 'text' ? 'PDF View' : 'Text View'}
            </button>
          )}
          <button
            type="button"
            className="dc-icon-btn"
            onClick={() => setZoom((z) => Math.max(0.7, +(z - 0.1).toFixed(2)))}
          >
            <ZoomOut size={14} />
          </button>
          <button
            type="button"
            className="dc-icon-btn"
            onClick={() => setZoom((z) => Math.min(1.6, +(z + 0.1).toFixed(2)))}
          >
            <ZoomIn size={14} />
          </button>
          <button
            type="button"
            className="dc-icon-btn"
            onClick={() => setFullscreen((v) => !v)}
          >
            {fullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>
        </div>
      </div>
      <div
        ref={isModal ? null : scrollRef}
        onScroll={isModal ? undefined : handleScroll}
        className="dc-viewer-body"
      >
        {viewMode === 'pdf_page' && doc.file_type === 'pdf' ? (
          <div style={{ position: 'relative', width: `${Math.round(zoom * 100)}%`, margin: '0 auto' }}>
            <img
              src={compareApi.getPdfPageImageUrl(conversationId, doc.id, page, 1.5)}
              alt={`${doc.original_filename} page ${page}`}
              style={{ width: '100%', display: 'block', border: '1px solid #e5e7eb' }}
            />
            {visibleBlocks.map((b) => {
              const ct = highlightMap[b.block_id];
              if (!ct || !b.bbox) return null;
              const [x0, y0, x1, y1] = b.bbox;
              const bg =
                ct === 'addition'
                  ? 'rgba(220,252,231,0.55)'
                  : ct === 'deletion'
                  ? 'rgba(254,226,226,0.55)'
                  : 'rgba(254,243,199,0.55)';
              return (
                <div
                  key={b.block_id}
                  style={{
                    position: 'absolute',
                    left: `${x0 * 100}%`,
                    top: `${y0 * 100}%`,
                    width: `${Math.max(1, (x1 - x0) * 100)}%`,
                    height: `${Math.max(1, (y1 - y0) * 100)}%`,
                    background: bg,
                    pointerEvents: 'none',
                  }}
                />
              );
            })}
          </div>
        ) : (
          <div style={{ fontSize: `${Math.round(zoom * 12.5)}px` }}>
            {visibleBlocks.map((b) => {
              const ct = highlightMap[b.block_id];
              const isTarget = targetBlockId === b.block_id;
              return (
                <p
                  key={b.block_id}
                  data-block-id={b.block_id}
                  className={`dc-block ${b.kind === 'heading' ? 'heading' : ''} ${
                    ct ? `hl-${ct}` : ''
                  } ${isTarget ? 'target-ring' : ''}`}
                >
                  {b.text}
                </p>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {cardInner(false)}
      {fullscreen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(0,0,0,0.5)',
            padding: 24,
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
          }}
        >
          <div style={{ width: '100%', maxWidth: 960, height: '88vh' }}>{cardInner(true)}</div>
        </div>
      )}
    </>
  );
}

export default function DocumentCompareModule() {
  const [health, setHealth] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [activeConvId, setActiveConvId] = useState(null);
  const [activeConv, setActiveConv] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [messages, setMessages] = useState([]);
  const [comparison, setComparison] = useState(null);

  const [compareMode, setCompareMode] = useState('ALL_THREE');
  const [activePair, setActivePair] = useState('A->B');
  const [selectedChange, setSelectedChange] = useState(null);
  const [filterType, setFilterType] = useState('all');
  const [syncScroll, setSyncScroll] = useState(true);
  const [scrollRatio, setScrollRatio] = useState(0);

  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');

  const [uploadProgress, setUploadProgress] = useState({});
  const [errorMsg, setErrorMsg] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [promptText, setPromptText] = useState('');
  const [isListening, setIsListening] = useState(false);

  const activeConvIdRef = useRef(activeConvId);
  activeConvIdRef.current = activeConvId;
  const slotInputRefs = useRef({});
  const attachInputRef = useRef(null);
  const recognitionRef = useRef(null);

  const SpeechAPI =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const refreshList = useCallback(async (q = '') => {
    const list = await compareApi.listConversations(q);
    setConversations(list);
    return list;
  }, []);

  const loadConv = useCallback(async (id) => {
    const detail = await compareApi.getConversation(id);
    setActiveConvId(id);
    setActiveConv(detail.conversation);
    setDocuments(detail.documents || []);
    setMessages(detail.messages || []);
    setComparison(detail.comparison || null);
    setSelectedChange(null);
    setErrorMsg('');
    if (detail.comparison) {
      setCompareMode(detail.comparison.mode);
      setActivePair(detail.comparison.active_pair);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const h = await compareApi.getHealth();
        if (!mounted) return;
        setHealth(h);
        const list = await refreshList('');
        if (!mounted) return;
        if (list.length > 0) {
          await loadConv(list[0].id);
        } else {
          const created = await compareApi.createConversation('New Chat');
          if (!mounted) return;
          await refreshList('');
          await loadConv(created.id);
        }
      } catch (err) {
        if (mounted) setErrorMsg(err.message);
      }
    })();
    return () => {
      mounted = false;
    };
  }, [loadConv, refreshList]);

  useEffect(() => {
    const t = setTimeout(() => {
      refreshList(searchQuery).catch(() => {});
    }, 200);
    return () => clearTimeout(t);
  }, [searchQuery, refreshList]);

  const runCompare = async (convId, mode, pair = null) => {
    try {
      const res = await compareApi.compareDocuments(convId, mode, pair);
      if (activeConvIdRef.current === convId) {
        setComparison(res);
        setCompareMode(res.mode);
        setActivePair(res.active_pair);
        setSelectedChange(null);
      }
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleUpload = async (file, slot = null) => {
    if (!activeConvId) return;
    setErrorMsg('');
    const ext = file.name.split('.').pop()?.toLowerCase();
    if (!['pdf', 'docx'].includes(ext)) {
      setErrorMsg(`Unsupported file type ".${ext}". Please upload PDF or DOCX.`);
      return;
    }
    const targetSlot = slot || ['A', 'B', 'C'].find((s) => !documents.some((d) => d.slot === s));
    if (!targetSlot) {
      setErrorMsg('Maximum of 3 documents per conversation reached.');
      return;
    }
    const cid = activeConvId;
    setUploadProgress((p) => ({ ...p, [targetSlot]: 10 }));
    try {
      await compareApi.uploadDocument(cid, file, targetSlot, (pct) => {
        setUploadProgress((p) => ({ ...p, [targetSlot]: pct }));
      });
      const detail = await compareApi.getConversation(cid);
      if (activeConvIdRef.current === cid) {
        setDocuments(detail.documents || []);
        setComparison(detail.comparison || null);
      }
      await refreshList(searchQuery);
      const docs = detail.documents || [];
      if (docs.length >= 2) {
        const slots = docs.map((d) => d.slot);
        let autoMode = 'ALL_THREE';
        if (slots.length === 2) {
          if (slots.includes('A') && slots.includes('B')) autoMode = 'A_B';
          else if (slots.includes('B') && slots.includes('C')) autoMode = 'B_C';
          else if (slots.includes('A') && slots.includes('C')) autoMode = 'A_C';
        }
        await runCompare(cid, autoMode);
      }
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setUploadProgress((p) => {
        const next = { ...p };
        delete next[targetSlot];
        return next;
      });
    }
  };

  const handleRemoveDoc = async (docId) => {
    if (!activeConvId) return;
    try {
      await compareApi.deleteDocument(activeConvId, docId);
      await loadConv(activeConvId);
      await refreshList(searchQuery);
    } catch (err) {
      setErrorMsg(err.message);
    }
  };

  const handleSend = async (e) => {
    e.preventDefault();
    const prompt = promptText.trim();
    if (!prompt || !activeConvId || isSending) return;
    const cid = activeConvId;
    setPromptText('');
    setIsSending(true);
    setErrorMsg('');
    try {
      const res = await compareApi.sendChat(cid, prompt, true, null);
      if (activeConvIdRef.current === cid) {
        setMessages((prev) => [...prev, res.user_message, res.assistant_message]);
        if (res.comparison_updated && res.comparison) {
          setComparison(res.comparison);
          setCompareMode(res.comparison.mode);
          setActivePair(res.comparison.active_pair);
        }
        setActiveConv((prev) => (prev ? { ...prev, title: res.conversation_title } : prev));
      }
      await refreshList(searchQuery);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setIsSending(false);
    }
  };

  const toggleVoice = () => {
    if (!SpeechAPI) return;
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const rec = new SpeechAPI();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.onresult = (evt) => {
      let t = '';
      for (let i = 0; i < evt.results.length; i++) t += evt.results[i][0].transcript;
      setPromptText(t);
    };
    rec.onerror = () => setIsListening(false);
    rec.onend = () => setIsListening(false);
    recognitionRef.current = rec;
    rec.start();
    setIsListening(true);
  };

  const docsBySlot = useMemo(() => {
    const m = {};
    for (const d of documents) m[d.slot] = d;
    return m;
  }, [documents]);

  const highlightMaps = useMemo(() => {
    const maps = { A: {}, B: {}, C: {} };
    const pr = comparison?.pairs?.[activePair];
    if (!pr) return maps;
    for (const ch of pr.changes) {
      if (ch.source_block_id) maps[ch.source_slot][ch.source_block_id] = ch.type;
      if (ch.target_block_id) maps[ch.target_slot][ch.target_block_id] = ch.type;
    }
    return maps;
  }, [comparison, activePair]);

  const pairResult = comparison?.pairs?.[activePair];
  const stats = pairResult?.stats || { additions: 0, deletions: 0, modifications: 0, total: 0 };
  const filteredChanges = (pairResult?.changes || []).filter((c) =>
    filterType === 'all' ? true : c.type === filterType
  );

  return (
    <div className="dc-root">
      {/* Recent Chats Sidebar */}
      <aside className="dc-chats-sidebar">
        <div className="dc-new-chat-wrap">
          <button
            type="button"
            className="dc-new-chat-btn"
            onClick={async () => {
              const created = await compareApi.createConversation('New Chat');
              await refreshList(searchQuery);
              await loadConv(created.id);
            }}
          >
            <Plus size={15} /> New Chat
          </button>
        </div>
        <div className="dc-chats-header">
          <span>Recent Chats</span>
          <button
            type="button"
            className="dc-icon-btn"
            onClick={() => {
              setShowSearch((v) => !v);
              if (showSearch) setSearchQuery('');
            }}
          >
            <Search size={14} />
          </button>
        </div>
        {showSearch && (
          <input
            className="dc-search-input"
            placeholder="Search chats..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        )}
        <div className="dc-chats-list">
          {conversations.map((c) => (
            <div
              key={c.id}
              className={`dc-chat-item ${c.id === activeConvId ? 'active' : ''}`}
              onClick={() => loadConv(c.id)}
            >
              <MessageSquare size={14} style={{ marginTop: 2, flexShrink: 0 }} />
              <div className="dc-chat-meta">
                {editingId === c.id ? (
                  <div
                    style={{ display: 'flex', gap: 4 }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      style={{ width: '100%', fontSize: 11 }}
                    />
                    <button
                      type="button"
                      className="dc-icon-btn"
                      onClick={async () => {
                        if (editTitle.trim()) {
                          await compareApi.updateConversation(c.id, { title: editTitle.trim() });
                          await refreshList(searchQuery);
                        }
                        setEditingId(null);
                      }}
                    >
                      <Check size={12} />
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="dc-chat-title">{c.title}</div>
                    <div className="dc-chat-time">{formatTime(c.updated_at)}</div>
                  </>
                )}
              </div>
              <div
                style={{ display: 'flex', gap: 2 }}
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  className="dc-icon-btn"
                  onClick={() => {
                    setEditingId(c.id);
                    setEditTitle(c.title);
                  }}
                >
                  <Pencil size={12} />
                </button>
                <button
                  type="button"
                  className="dc-icon-btn"
                  onClick={async () => {
                    await compareApi.deleteConversation(c.id);
                    const list = await refreshList(searchQuery);
                    if (list.length > 0) await loadConv(list[0].id);
                    else {
                      const created = await compareApi.createConversation('New Chat');
                      await refreshList(searchQuery);
                      await loadConv(created.id);
                    }
                  }}
                >
                  <Trash2 size={12} />
                </button>
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* Main Comparison Workspace */}
      <div className="dc-main">
        {health && (
          <div className="dc-status-bar">
            <span className={`dc-pill ${health.ai_configured ? 'green' : 'amber'}`}>
              {health.ai_configured
                ? `AI Ready (${health.ai_model})`
                : 'Deterministic Mode (No API Key)'}
            </span>
          </div>
        )}

        {errorMsg && <div className="dc-error">{errorMsg}</div>}

        {/* Three Upload Cards */}
        <div className="dc-upload-grid">
          {SLOTS.map(({ slot, title, badge, badgeCls }) => {
            const doc = docsBySlot[slot];
            const pct = uploadProgress[slot];
            return (
              <div
                key={slot}
                className="dc-upload-card"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  if (e.dataTransfer.files?.[0]) handleUpload(e.dataTransfer.files[0], slot);
                }}
              >
                <input
                  ref={(el) => (slotInputRefs.current[slot] = el)}
                  type="file"
                  accept=".pdf,.docx"
                  hidden
                  onChange={(e) => {
                    if (e.target.files?.[0]) handleUpload(e.target.files[0], slot);
                    e.target.value = '';
                  }}
                />
                <div className="dc-upload-head">
                  <div className="dc-upload-title">
                    <FileText size={15} color="#2e6b4e" />
                    <span>{title}</span>
                    <span className={`dc-pill ${badgeCls}`}>{badge}</span>
                  </div>
                  {doc && (
                    <div>
                      <button
                        type="button"
                        className="dc-icon-btn"
                        onClick={() => slotInputRefs.current[slot]?.click()}
                      >
                        <RefreshCw size={13} />
                      </button>
                      <button
                        type="button"
                        className="dc-icon-btn"
                        onClick={() => handleRemoveDoc(doc.id)}
                      >
                        <X size={13} />
                      </button>
                    </div>
                  )}
                </div>
                {typeof pct === 'number' ? (
                  <div style={{ fontSize: 11, color: '#4b5563' }}>Uploading ({pct}%)...</div>
                ) : doc ? (
                  <div className="dc-file-row">
                    <span className={`dc-type-badge ${doc.file_type}`}>{doc.file_type}</span>
                    <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {doc.original_filename}
                    </span>
                    <span style={{ color: '#6b7280', fontSize: 11 }}>({formatBytes(doc.file_size)})</span>
                    <CheckCircle2 size={15} color="#22c55e" />
                  </div>
                ) : (
                  <button
                    type="button"
                    className="dc-drop-btn"
                    onClick={() => slotInputRefs.current[slot]?.click()}
                  >
                    <Upload size={13} color="#4a7d62" /> Drop PDF/DOCX or click
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {/* Changes + Dynamic Document Viewers */}
        <div className="dc-workspace-row">
          <div className="dc-changes-panel">
            <div className="dc-panel-head">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <FileDiff size={15} color="#2e6b4e" /> Changes
              </span>
              {documents.length >= 2 && (
                <button
                  type="button"
                  onClick={() => runCompare(activeConvId, compareMode)}
                  style={{ border: 'none', background: 'transparent', color: '#2e6b4e', fontSize: 11, cursor: 'pointer', fontWeight: 600 }}
                >
                  Refresh
                </button>
              )}
            </div>
            <div style={{ padding: 10, borderBottom: '1px solid #edf3ef' }}>
              <div className="dc-pair-grid">
                {['A->B', 'B->C', 'A->C'].map((pair) => {
                  const enabled = comparison?.available_pairs?.includes(pair);
                  return (
                    <button
                      key={pair}
                      type="button"
                      disabled={!enabled}
                      className={`dc-pair-btn ${activePair === pair ? 'active' : ''}`}
                      onClick={() => {
                        setActivePair(pair);
                        setSelectedChange(null);
                      }}
                    >
                      {pair.replace('->', ' → ')}
                    </button>
                  );
                })}
              </div>
              <div className="dc-stats-grid">
                <div className="dc-stat-box" style={{ background: '#dcfce7', color: '#166534' }}>
                  <strong>{stats.additions}</strong>
                  <span>Additions</span>
                </div>
                <div className="dc-stat-box" style={{ background: '#fee2e2', color: '#991b1b' }}>
                  <strong>{stats.deletions}</strong>
                  <span>Deletions</span>
                </div>
                <div className="dc-stat-box" style={{ background: '#fef3c7', color: '#92400e' }}>
                  <strong>{stats.modifications}</strong>
                  <span>Modifications</span>
                </div>
              </div>
              <div style={{ fontSize: 11, fontWeight: 600 }}>Total Changes: {stats.total}</div>
            </div>

            <div style={{ padding: '6px 10px', display: 'flex', gap: 4, flexWrap: 'wrap', borderBottom: '1px solid #edf3ef' }}>
              {['all', 'addition', 'deletion', 'modification'].map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setFilterType(f)}
                  style={{
                    border: 'none',
                    borderRadius: 999,
                    padding: '2px 8px',
                    fontSize: 10,
                    cursor: 'pointer',
                    background: filterType === f ? '#2e6b4e' : '#f3f7f5',
                    color: filterType === f ? '#fff' : '#4b5563',
                  }}
                >
                  {f === 'all' ? 'All' : `${f.charAt(0).toUpperCase() + f.slice(1)}s`}
                </button>
              ))}
            </div>

            <div className="dc-changes-list">
              {filteredChanges.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  className={`dc-change-item ${selectedChange?.id === ch.id ? 'selected' : ''}`}
                  onClick={() => setSelectedChange(ch)}
                >
                  <span
                    className={`dc-pill ${
                      ch.type === 'addition' ? 'green' : ch.type === 'deletion' ? 'red' : 'amber'
                    }`}
                    style={{ padding: '2px 6px' }}
                  >
                    {ch.type === 'addition' ? <Plus size={11} /> : ch.type === 'deletion' ? <Minus size={11} /> : '~'}
                  </span>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 11, fontWeight: 600, textTransform: 'capitalize' }}>{ch.type} (p.{ch.page})</div>
                    <div style={{ fontSize: 11, color: '#4b5563', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {ch.description}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>

          <div className="dc-viewers-panel">
            <div className="dc-viewers-toolbar">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span>Compare:</span>
                <select
                  value={compareMode}
                  disabled={documents.length < 2}
                  onChange={(e) => runCompare(activeConvId, e.target.value)}
                  style={{ padding: '4px 8px', borderRadius: 6, border: '1px solid #d1ddd6', fontSize: 12 }}
                >
                  {docsBySlot.A && docsBySlot.B && docsBySlot.C && (
                    <option value="ALL_THREE">All Three Versions</option>
                  )}
                  {docsBySlot.A && docsBySlot.B && <option value="A_B">Document A → B</option>}
                  {docsBySlot.B && docsBySlot.C && <option value="B_C">Document B → C</option>}
                  {docsBySlot.A && docsBySlot.C && <option value="A_C">Document A → C</option>}
                </select>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={syncScroll}
                    onChange={(e) => setSyncScroll(e.target.checked)}
                  />
                  <span>Sync Scroll</span>
                </label>
                <span className="dc-pill green">Added</span>
                <span className="dc-pill red">Deleted</span>
                <span className="dc-pill amber">Modified</span>
              </div>
            </div>

            {documents.length === 0 ? (
              <div style={{ padding: 40, textAlign: 'center', color: '#6b7280', fontSize: 13 }}>
                Upload 1 to 3 PDF or DOCX documents above to inspect, compare, and ask AXIS AI questions.
              </div>
            ) : (
              <div className={`dc-viewers-grid cols-${Math.min(3, documents.length)}`}>
                {documents.map((doc) => {
                  let targetBlockId = null;
                  let changePage = null;
                  if (selectedChange) {
                    if (selectedChange.source_slot === doc.slot) {
                      targetBlockId = selectedChange.source_block_id;
                      changePage = selectedChange.page;
                    } else if (selectedChange.target_slot === doc.slot) {
                      targetBlockId = selectedChange.target_block_id;
                      changePage = selectedChange.target_page || selectedChange.page;
                    }
                  }
                  return (
                    <ViewerCard
                      key={doc.id}
                      conversationId={activeConvId}
                      doc={doc}
                      highlightMap={highlightMaps[doc.slot] || {}}
                      targetBlockId={targetBlockId}
                      changePage={changePage}
                      syncScroll={syncScroll}
                      scrollRatio={scrollRatio}
                      onScrollRatioChange={setScrollRatio}
                    />
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Chat Area */}
        <div className="dc-chat-section">
          {health?.ai_configured && !activeConv?.ai_consent_granted && documents.length > 0 && (
            <div className="dc-consent">
              <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <ShieldCheck size={16} /> Allow sending relevant document excerpts to the configured AI model?
              </span>
              <button
                type="button"
                onClick={async () => {
                  const upd = await compareApi.updateConversation(activeConvId, {
                    ai_consent_granted: true,
                  });
                  setActiveConv(upd);
                }}
                style={{
                  background: '#2e6b4e',
                  color: '#fff',
                  border: 'none',
                  borderRadius: 6,
                  padding: '5px 10px',
                  fontSize: 11,
                  cursor: 'pointer',
                }}
              >
                Allow External AI
              </button>
            </div>
          )}

          {(messages.length > 0 || isSending) && (
            <div className="dc-messages-box">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={m.role === 'user' ? 'dc-msg-user' : 'dc-msg-assistant'}
                >
                  <div style={{ fontSize: 11, fontWeight: 600, marginBottom: 3, color: '#4b5563' }}>
                    {m.role === 'user' ? 'You' : 'AXIS AI'} · {formatTime(m.created_at)}
                  </div>
                  <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.5 }}>{m.content}</div>
                </div>
              ))}
              {isSending && (
                <div className="dc-msg-assistant" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Loader2 size={15} /> Analyzing documents...
                </div>
              )}
            </div>
          )}

          <form className="dc-prompt-bar" onSubmit={handleSend}>
            <input
              ref={attachInputRef}
              type="file"
              accept=".pdf,.docx"
              hidden
              onChange={(e) => {
                if (e.target.files?.[0]) handleUpload(e.target.files[0], null);
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="dc-icon-btn"
              disabled={documents.length >= 3}
              onClick={() => attachInputRef.current?.click()}
            >
              <Paperclip size={16} />
            </button>
            <input
              className="dc-prompt-input"
              value={promptText}
              onChange={(e) => setPromptText(e.target.value)}
              placeholder="Ask AXIS AI to compare, summarize, or analyze your documents..."
            />
            <button
              type="button"
              className="dc-icon-btn"
              disabled={!SpeechAPI}
              onClick={toggleVoice}
            >
              {SpeechAPI ? <Mic size={16} color={isListening ? '#16a34a' : undefined} /> : <MicOff size={16} />}
            </button>
            <button
              type="submit"
              className="dc-send-btn"
              disabled={!promptText.trim() || isSending}
            >
              <Send size={15} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
