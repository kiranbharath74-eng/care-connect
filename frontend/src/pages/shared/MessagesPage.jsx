import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Plus, Send } from 'lucide-react';
import LoadingSpinner from '../../components/LoadingSpinner';
import UserAvatar from '../../components/UserAvatar';
import { useAuth } from '../../hooks/useAuth';
import { useLanguage } from '../../hooks/useLanguage';
import { apiRequest, buildWsUrl, getStoredToken } from '../../services/api';

export default function MessagesPage() {
  const { user } = useAuth();
  const { tName, tSpec } = useLanguage();
  const [conversations, setConversations] = useState([]);
  const [selectedConv, setSelectedConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Start new conversation modal state
  const [newOpen, setNewOpen] = useState(false);
  const [contacts, setContacts] = useState([]);
  const [error, setError] = useState('');

  const bottomRef = useRef(null);
  const selectedConvRef = useRef(null);
  selectedConvRef.current = selectedConv;

  const loadConversations = async () => {
    try {
      const data = await apiRequest('/messages/conversations');
      setConversations(data);
      if (!selectedConvRef.current && data.length > 0) {
        setSelectedConv(data[0]);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadConversations();
  }, []);

  useEffect(() => {
    if (!selectedConv) return;
    apiRequest(`/messages/conversations/${selectedConv.id}`)
      .then((msgs) => {
        setMessages(msgs);
        setConversations((prev) =>
          prev.map((c) => (c.id === selectedConv.id ? { ...c, unread_count: 0 } : c))
        );
      })
      .catch((err) => setError(err.message));
  }, [selectedConv?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Real-time WebSocket listener
  useEffect(() => {
    const token = getStoredToken();
    if (!token) return;
    let ws;
    try {
      ws = new WebSocket(buildWsUrl(token));
      ws.onmessage = (evt) => {
        try {
          const data = JSON.parse(evt.data);
          if (data.event === 'new_message' && data.message) {
            const incoming = data.message;
            if (selectedConvRef.current?.id === incoming.conversation_id) {
              setMessages((prev) =>
                prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
              );
            }
            loadConversations();
          }
        } catch {}
      };
    } catch {}
    return () => {
      try {
        ws?.close();
      } catch {}
    };
  }, []);

  const handleSend = async (e) => {
    e.preventDefault();
    if (!text.trim() || !selectedConv) return;
    setSending(true);
    setError('');
    try {
      const sent = await apiRequest(`/messages/conversations/${selectedConv.id}/send`, {
        method: 'POST',
        body: JSON.stringify({ content: text.trim() }),
      });
      setMessages((prev) => (prev.some((m) => m.id === sent.id) ? prev : [...prev, sent]));
      setText('');
      loadConversations();
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  };

  const openNewConversation = async () => {
    setNewOpen(true);
    try {
      if (user.role === 'patient') {
        const res = await apiRequest('/public/doctors?page=1&page_size=50');
        setContacts(res.items || []);
      } else if (user.role === 'doctor') {
        const res = await apiRequest('/doctor/patients');
        setContacts(res.items || []);
      }
    } catch (err) {
      setError(err.message);
    }
  };

  const startConversationWith = async (targetId) => {
    try {
      const payload = user.role === 'patient' ? { doctor_id: targetId } : { patient_id: targetId };
      const conv = await apiRequest('/messages/conversations', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setNewOpen(false);
      await loadConversations();
      setSelectedConv(conv);
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <LoadingSpinner label="Loading conversations..." />;

  return (
    <div className="space-y-4">
      {error && (
        <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
          {error}
        </div>
      )}

      <div className="glass-card overflow-hidden grid md:grid-cols-12 min-h-[540px]">
        {/* Left Conversation List */}
        <div className="md:col-span-4 border-r border-slate-200/80 flex flex-col bg-white/50">
          <div className="p-4 border-b border-slate-200/70 flex items-center justify-between">
            <h2 className="font-display font-bold text-slate-900">Conversations</h2>
            <button type="button" onClick={openNewConversation} className="btn-primary text-xs py-1.5 px-3">
              <Plus className="w-3.5 h-3.5" />
              New Chat
            </button>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {conversations.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                No conversations yet. Click &ldquo;New Chat&rdquo; to start messaging.
              </p>
            ) : (
              conversations.map((conv) => {
                const peerName = user.role === 'patient' ? tName(conv.doctor_name) : tName(conv.patient_name);
                const peerSub =
                  user.role === 'patient' ? tSpec(conv.doctor_specialization) : 'Registered Patient';
                const peerAvatar =
                  user.role === 'patient' ? conv.doctor_avatar : conv.patient_avatar;
                const active = selectedConv?.id === conv.id;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedConv(conv)}
                    className={`w-full text-left p-3.5 flex items-center gap-3 transition ${
                      active ? 'bg-cyan-50/90 border-l-4 border-care-royal' : 'hover:bg-slate-50'
                    }`}
                  >
                    <UserAvatar
                      avatarUrl={peerAvatar}
                      name={peerName}
                      className="w-10 h-10 rounded-xl shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-semibold text-sm text-slate-900 truncate">{peerName}</p>
                        {conv.unread_count > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-care-royal text-white text-[10px] font-bold">
                            {conv.unread_count}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-cyan-700 truncate">{peerSub}</p>
                      <p className="text-xs text-slate-500 truncate mt-0.5">
                        {conv.last_message || 'No messages yet'}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Chat Area */}
        <div className="md:col-span-8 flex flex-col bg-gradient-to-b from-slate-50/50 to-white/70">
          {selectedConv ? (
            <>
              <div className="p-4 border-b border-slate-200/70 flex items-center gap-3 bg-white/75">
                <UserAvatar
                  avatarUrl={user.role === 'patient' ? selectedConv.doctor_avatar : selectedConv.patient_avatar}
                  name={user.role === 'patient' ? selectedConv.doctor_name : selectedConv.patient_name}
                  className="w-10 h-10 rounded-xl"
                />
                <div>
                  <h3 className="font-display font-bold text-slate-900 text-sm">
                    {user.role === 'patient' ? tName(selectedConv.doctor_name) : tName(selectedConv.patient_name)}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {user.role === 'patient'
                      ? tSpec(selectedConv.doctor_specialization)
                      : 'Patient Consultation Thread'}
                  </p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3 max-h-[390px]">
                {messages.length === 0 ? (
                  <div className="text-center py-12 text-xs text-slate-400">
                    Start the conversation by sending a message below.
                  </div>
                ) : (
                  messages.map((m) => {
                    const isMine = m.sender_user_id === user.id;
                    return (
                      <div key={m.id} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-sm shadow-sm ${
                            isMine
                              ? 'bg-gradient-to-r from-care-navy via-care-royal to-care-teal text-white rounded-br-sm'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{m.content}</p>
                          <p
                            className={`text-[10px] mt-1 ${
                              isMine ? 'text-cyan-100 text-right' : 'text-slate-400'
                            }`}
                          >
                            {new Date(m.created_at).toLocaleString()}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              <form onSubmit={handleSend} className="p-3.5 border-t border-slate-200/70 flex gap-2 bg-white">
                <input
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Type a secure message..."
                  className="input-field flex-1"
                />
                <button type="submit" disabled={sending || !text.trim()} className="btn-primary px-4">
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Send</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-8 text-slate-400">
              <MessageSquare className="w-12 h-12 mb-2 text-cyan-300" />
              <p className="text-sm font-medium">Select a conversation to view messages</p>
            </div>
          )}
        </div>
      </div>

      {newOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="glass-card max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display font-bold text-lg text-slate-900">
                Start New Conversation
              </h3>
              <button
                type="button"
                onClick={() => setNewOpen(false)}
                className="text-xs text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
              {contacts.map((c) => (
                <button
                  key={c.id || c.patient_id}
                  type="button"
                  onClick={() => startConversationWith(c.id || c.patient_id)}
                  className="w-full text-left py-2.5 px-2 hover:bg-cyan-50 rounded-xl flex items-center gap-3"
                >
                  <UserAvatar
                    avatarUrl={c.avatar_url}
                    name={c.full_name}
                    className="w-9 h-9 rounded-xl"
                  />
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{tName(c.full_name)}</p>
                    <p className="text-xs text-slate-500">
                      {c.specialization ? tSpec(c.specialization) : `${c.patient_code} • ${c.village}`}
                    </p>
                  </div>
                </button>
              ))}
              {contacts.length === 0 && (
                <p className="text-xs text-slate-500 py-4 text-center">No contacts available yet.</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
