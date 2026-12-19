export default function DemoNotice() {
  if (!process.env.NEXT_PUBLIC_FIREBASE_EMULATOR_HOST) return null;
  return (
    <aside className="demo-notice">
      <span>
        <strong>Local demo</strong> · Only orders from the local test app appear here.
      </span>
      <a
        href="https://aquacart-9ca16.vercel.app/"
        target="_blank"
        rel="noopener noreferrer"
      >
        View live APK orders ↗
      </a>
    </aside>
  );
}
