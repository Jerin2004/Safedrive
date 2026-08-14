import { DEMO_RIDE, timerPercent } from "../constants/ride";

// Standard ride request card with Accept/Reject buttons — the UX both phones
// show when the driver is stopped or slow.
export default function RideCard({ timerSec, onAccept, onReject }) {
  return (
    <div className="pride-card">
      <div className="prc-header">
        <div className="prc-dot" />
        <span className="prc-title">New Ride</span>
        <span className="timer-label">{timerSec}s</span>
      </div>
      <div className="prc-row"><div className="prc-pip g" /><span>{DEMO_RIDE.pickup}</span></div>
      <div className="prc-row" style={{ marginTop: 3 }}><div className="prc-pip r" /><span>{DEMO_RIDE.drop}</span></div>
      <div className="prc-fare">{DEMO_RIDE.fare} <span>{DEMO_RIDE.distance} · {DEMO_RIDE.duration}</span></div>
      <div className="ptimer-bar"><div className="ptimer-fill" style={{ width: timerPercent(timerSec) + "%" }} /></div>
      <div className="pbtns">
        <button className="pbtn rej" onClick={onReject}>Reject</button>
        <button className="pbtn acc" onClick={onAccept}>Accept</button>
      </div>
    </div>
  );
}
