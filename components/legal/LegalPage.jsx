export default function LegalPage({ title, updated, sections }) {
  return (
    <main style={{ height: '100dvh', overflowY: 'auto', background: '#FFFFFF', color: 'var(--ink)' }}>
      <div style={{ maxWidth: 720, margin: '0 auto', padding: '48px max(5vw, 20px) 72px', lineHeight: 1.75, fontSize: 16 }}>
        <a href="/" className="jua" style={{ color: '#43302E', textDecoration: 'none', fontSize: 20 }}>뭉게트립</a>
        <h1 className="jua" style={{ fontSize: 34, lineHeight: 1.25, margin: '28px 0 6px' }}>{title}</h1>
        <p style={{ margin: '0 0 32px', color: '#6B5F5C', fontSize: 14 }}>시행일 {updated}</p>
        {sections.map(([h, body]) => (
          <section key={h} style={{ marginBottom: 28 }}>
            <h2 style={{ fontSize: 18, margin: '0 0 8px' }}>{h}</h2>
            {(Array.isArray(body) ? body : [body]).map((p, i) => <p key={i} style={{ margin: '0 0 8px' }}>{p}</p>)}
          </section>
        ))}
        <p style={{ marginTop: 40, fontSize: 14 }}>
          <a href="/privacy" style={{ color: '#6F98BC' }}>개인정보처리방침</a>{'  ·  '}
          <a href="/terms" style={{ color: '#6F98BC' }}>서비스 약관</a>{'  ·  '}
          <a href="/" style={{ color: '#6F98BC' }}>앱으로 돌아가기</a>
        </p>
      </div>
    </main>
  );
}
