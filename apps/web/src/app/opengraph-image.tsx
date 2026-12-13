import { ImageResponse } from 'next/og';

// The preview card shown when a Paycen link is shared.
export const alt = 'Paycen — buy airtime and data, pay bills in Nigeria';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
          justifyContent: 'center', padding: 90, background: '#0f172a', color: '#fff',
        }}
      >
        <div style={{ fontSize: 56, color: '#60a5fa' }}>Paycen</div>
        <div style={{ fontSize: 76, marginTop: 24, lineHeight: 1.15 }}>Pay bills and buy airtime in Nigeria</div>
        <div style={{ fontSize: 34, marginTop: 36, color: '#94a3b8' }}>Airtime · Data · Electricity · Cable TV · Exam pins</div>
      </div>
    ),
    size,
  );
}
