export default function PresenceList({ users, myId, onSelect }) {
  return (
    <aside className="sidebar">
      <div className="sidebarTitle">Online</div>
      <ul className="list">
        {users.map((u) => (
          <li key={u.userId} className="listItem" onClick={() => onSelect(u.userId)} style={{ cursor: "pointer" }}>
            {u.name}{u.userId === myId ? " (you)" : ""}
          </li>
        ))}
      </ul>
    </aside>
  );
}
