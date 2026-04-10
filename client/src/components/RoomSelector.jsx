export default function RoomSelector({ room, onChange }) {
  return (
    <div className="room">
      <span className="roomLabel">Room:</span>
      <select className="select" value={room} onChange={(e) => onChange(e.target.value)}>
        <option value="lobby">lobby</option>
        <option value="tech">tech</option>
        <option value="random">random</option>
      </select>
    </div>
  );
}
