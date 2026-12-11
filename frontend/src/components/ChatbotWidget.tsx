import React, { useEffect, useRef, useState } from 'react';
import { MapPin, MessageCircle, X } from 'lucide-react';
import { CaseItem } from '../types';
import { getLocationPrecision } from '../utils/locationPrecision';

interface ChatbotWidgetProps {
  userLocation: [number, number];
  onSelectCase: (c: CaseItem) => void;
}

interface ChatMessage {
  role: 'bot' | 'user';
  text: string;
  cases?: CaseItem[];
}

const SUGGESTION_PRESETS = [
  'Gần tôi nhất',
  'Chưa được hỗ trợ',
  'Bệnh hiểm nghèo',
  'Trẻ em mồ côi',
  'Người già neo đơn',
  'Tai nạn',
];

export const ChatbotWidget: React.FC<ChatbotWidgetProps> = ({ userLocation, onSelectCase }) => {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      role: 'bot',
      text: 'Xin chào! Chọn một gợi ý bên dưới để mình tìm nhanh các hoàn cảnh phù hợp gần vị trí của bạn nhất.',
    },
  ]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const sendSuggestion = async (preset: string) => {
    if (loading) return;

    setMessages((prev) => [...prev, { role: 'user', text: preset }]);
    setLoading(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: preset,
          userLat: userLocation[0],
          userLng: userLocation[1],
        }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          role: 'bot',
          text: data.reply || 'Mình đã tìm thấy các hoàn cảnh phù hợp bên dưới.',
          cases: data.cases || [],
        },
      ]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: 'bot', text: 'Không thể kết nối tới trợ lý lúc này.' },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {open && (
        <div className="chatbot-drawer">
          <div className="chatbot-header">
            <div style={{ fontWeight: 700, fontSize: 14 }}>Trợ lý tìm hoàn cảnh gần nhất</div>
            <button
              onClick={() => setOpen(false)}
              style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}
              aria-label="Đóng chat"
            >
              <X size={18} />
            </button>
          </div>

          <div className="chatbot-messages">
            {messages.map((m, idx) => (
              <div key={idx} className={`chat-msg ${m.role}`}>
                <div style={{ whiteSpace: 'pre-line' }}>{m.text}</div>
                {m.cases &&
                  m.cases.map((c) => {
                    const precision = getLocationPrecision(c);
                    const distText =
                      precision === 'unverified' || c.distanceKm == null
                        ? 'Chưa có tọa độ'
                        : precision === 'estimated'
                          ? `~${c.distanceKm.toFixed(1)} km · Vị trí ước lượng`
                          : `${c.distanceKm.toFixed(1)} km`;
                    return (
                      <button
                        key={c.id}
                        className="chat-case-chip"
                        onClick={() => {
                          onSelectCase(c);
                          setOpen(false);
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: 13, display: 'flex', alignItems: 'center', gap: 5 }}>
                          <MapPin size={13} color="#e11d48" />
                          {c.fullName} ({distText})
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                          {c.address} · {c.source}
                        </div>
                      </button>
                    );
                  })}
              </div>
            ))}
            {loading && <div className="chat-msg bot">Đang tìm kiếm...</div>}
            <div ref={messagesEndRef} />
          </div>

          <div
            style={{
              padding: '10px 12px',
              borderTop: '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
            }}
          >
            <div
              style={{
                fontSize: 11.5,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                marginBottom: 7,
              }}
            >
              Chọn gợi ý nhanh:
            </div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              {SUGGESTION_PRESETS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  disabled={loading}
                  onClick={() => sendSuggestion(preset)}
                  className="filter-chip"
                  style={{ fontSize: 11.5 }}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      <button className="chatbot-fab" onClick={() => setOpen((o) => !o)}>
        <MessageCircle size={18} />
        <span>Hỏi hoàn cảnh gần nhất</span>
      </button>
    </>
  );
};
