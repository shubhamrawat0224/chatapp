export default function Header({ connected }) {
  return (
    <header className="header">
      <div className="title">Radius Chat</div>
      <div className="status">{connected ? "Online" : "Offline"}</div>
    </header>
  );
}
